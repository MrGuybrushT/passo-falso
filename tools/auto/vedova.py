"""Vedova: coupé compatta e muscolosa, doppia narice e carreggiate larghe."""
from interior import *

class Vedova(Cabin):
    id = 'vedova'; scale = .985; nose_z, tail_z = 0.0, 1.95
    axles = (1.3465, -1.3465); radius = (.331, .334); arch = (.374, .374); wheel_out = (.912, .924); tyre = (.245, .270)
    bottom = .165; blend = .012; grip = (.55, -1.62, 1.45); eye_z = 1.0; beam = (.60, .68, 2.08)
    cabin = dict(crown=.030, base=.97)
    hood = staticmethod(spline([(2.13, .69), (2.06, .755), (1.95, .80), (1.75, .853), (1.4, .912), (1.0, .955), (.75, .975), (.3, .978), (-.5, .988), (-1.3, 1.012), (-1.7, 1.045), (-2.0, 1.062), (-2.2, 1.072), (-2.33, 1.092)]))
    nose = staticmethod(spline([(.15, 2.03), (.22, 2.09), (.32, 2.115), (.46, 2.122), (.56, 2.112), (.66, 2.092), (.76, 2.062), (.9, 2.0)]))
    tail = staticmethod(spline([(.15, 2.20), (.28, 2.28), (.42, 2.335), (.54, 2.347), (.63, 2.343), (.69, 2.322), (.75, 2.296), (.88, 2.278), (1.0, 2.292), (1.1, 2.325)]))
    _side = staticmethod(spline([(.15, -.055), (.21, -.012), (.27, 0), (.33, -.006), (.43, -.030), (.55, -.024), (.68, -.012), (.80, 0), (.90, .012)]))
    roof = staticmethod(spline([(.92, .90), (.80, .963), (.60, 1.066), (.35, 1.190), (.10, 1.298), (-.08, 1.360), (-.28, 1.396), (-.50, 1.408), (-.72, 1.402), (-.95, 1.368), (-1.15, 1.312), (-1.40, 1.215), (-1.65, 1.112), (-1.85, 1.02)]))
    belt = staticmethod(spline([(.9, .665), (.5, .705), (0, .745), (-.5, .765), (-1.0, .757), (-1.4, .722), (-1.9, .64)]))
    lids = {'hood': (polygon([(-1, .84), (.735, .84), (.735, 1.0), (.705, 1.55), (.59, 1.79), (.35, 1.95), (-1, 1.985)], .03), .71),
            'roof': (polygon([(-1, -.94), (.42, -.94), (.50, -.7), (.48, -.26), (.36, -.16), (-1, -.11)], .02), 1.26),
            'trunk': (polygon([(-1, -1.80), (.62, -1.80), (.62, -2.6), (-1, -2.6)], .02), .985)}

    # La forma approvata come pilota: ha formule sue invece dei parametri comuni.
    def body(self, x, y, z):
        x = np.abs(x); yc = y + .024 * z / 1.5 - .012; over = np.maximum(0, yc - .805); axle = self.axles[0]
        w = .868 + self._side(np.minimum(yc, .805)) - .20 * over - 1.7 * over ** 2 - .022 * smooth(.2, 1.9, np.abs(z))
        w = w + .062 * np.exp(-((z - axle) / .40) ** 4) * (1 - smooth(.62, .86, y)) + .082 * np.exp(-(np.abs(z + axle - .02) / .52) ** 3) * (1 - smooth(.74, 1.03, y))
        ridge = np.interp(z, [.8, 2.05], [.54, .30]); dome = .016 * (1 - smooth(ridge - .035, ridge + .035, x)) * smooth(.7, 1.0, z)
        top = self.hood(z) + dome - .050 * (x / .75) ** 2.4 * smooth(-.2, .8, np.abs(z)) - .012 * smooth(.35, .75, x)
        f = smax((x - w) * .98, (y - top) * .95, .075)
        f = smax(f, z - (self.nose(y) - .055 * (x / .6) ** 2 - .34 * np.maximum(0, (x - .52) / .36) ** 2.1), .05)
        f = smax(f, -z - (self.tail(y) - .040 * (x / .6) ** 2 - .26 * np.maximum(0, (x - .58) / .32) ** 2.2), .035)
        return smax(f, self.bottom - y, .02)

    def green(self, x, y, z):
        x = np.abs(x); shift = (x / .6) ** 2; zs = z + .150 * shift * smooth(-.5, .1, z) - .11 * shift * (1 - smooth(-1.3, -.8, z)); t = np.clip((y - .97) / .40, -.3, 1.3)
        wall_x = self.belt(z) - .165 * np.sign(t) * np.abs(t) ** 1.25
        f = smax((x - wall_x) * .93, (y - (self.roof(zs) - .030 * (x / .5) ** 2)) * .86, .060)
        return smax(smax(f, (self.hood(z) - .012 - self.roof(z)) * .8, .03), .90 - y, .02)

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.5), (lambda p: p[:, 2] < -1.7), (lambda p: (p[:, 0] > .5) & (np.abs(p[:, 2]) < 1.9))
        # Mascherina a due narici con i listelli verticali.
        kidney = polygon([(.018, .572), (.018, .730), (.225, .748), (.300, .714), (.276, .588), (.240, .564)], .022)
        self.recess(kidney, front, .055, 'dark', .012, 'chrome')
        for x in np.linspace(.05, .262, 8):
            lo, hi = .588, .730 if x < .22 else .708; self.add('black', tube([(x, y, self.z_face(x, y, 1) - .016) for y in np.linspace(lo, hi, 4)], .0045, 5))
        # Fari scuri con due anelli, prese del paraurti.
        lamp = polygon([(.338, .622), (.330, .690), (.350, .712), (.56, .742), (.79, .782), (.842, .765), (.822, .700), (.74, .655), (.56, .622)], .014)
        m = self.lens(lamp, front); m = self.ring(m, .440, .668, .043); m = self.ring(m, .655, .694, .049)
        brow, m, _ = split(m, np.interp(m.p[:, 0], [.33, .56, .84], [.700, .731, .772]) - m.p[:, 1]); self.add('chrome', brow); self.add('black', m)
        self.recess(polygon([(-1, .225), (-1, .405), (.315, .405), (.385, .225)], .012), front, .06, 'grille')
        self.recess(polygon([(.465, .235), (.440, .330), (.475, .455), (.520, .490), (.760, .512), (.800, .455), (.775, .275), (.735, .232)], .02), front, .07, 'grille')
        self.sills(.200, 'lower')
        # Fanali a L, targa, estrattore.
        m = self.lens(polygon([(.425, .800), (.420, .885), (.440, .905), (.62, .922), (.93, .935), (.93, .755), (.700, .742), (.672, .757), (.655, .790)], .010), rear, sink=.003)
        m = self.bar(m, polygon([(.455, .868), (.455, .888), (.845, .908), (.875, .790), (.850, .772), (.715, .766), (.715, .785), (.835, .792), (.815, .885)], .003), 'redglow'); self.add('red', m)
        self.recess(polygon([(-1, .748), (-1, .892), (.285, .892), (.275, .748)], .012), rear, .022, 'black'); self.plate(.815, gap=-.016)
        self.inset(polygon([(-1, .0), (-1, .365), (.56, .365), (.635, .30), (.66, .0)], .01), rear, XY, 'black')
        self.inset(polygon([(.60, .448), (.60, .474), (.86, .492), (.86, .466)], .004), rear, XY, 'red')
        for x in (.12, .30): self.add('dark', box((.012, .12, .10), (x, .235, -2.285)))
        self.inset(polygon([(.925, .705), (.925, .752), (.735, .765), (.700, .752), (.760, .705)], .008), side, ZY, 'dark', .02)
        self.seam(polygon([(.655, .262), (.735, .50), (.735, .78), (.60, 1.5), (-.665, 1.5), (-.665, .93), (-.735, .76), (-.70, .55), (-.56, .36), (-.45, .262)], .03), side, ZY)
        self.seam(polygon([(-1, 2.005), (.20, 2.005), (.36, 1.965), (.60, 1.80), (.715, 1.55), (.745, 1.0), (.745, .4), (-1, .4)], .02), lambda p: (p[:, 1] > .70) & (p[:, 2] > .75), XZ)
        self.seam(polygon([(-1, .705), (.40, .705), (.555, .80), (.60, .95), (.63, 1.3), (-1, 1.3)], .02), lambda p: (p[:, 2] < -1.7) & (p[:, 1] < 1.04), XY)
        self.seam(polygon([(-1, -1.76), (.64, -1.76), (.64, -2.7), (-1, -2.7)], .02), lambda p: (p[:, 1] > .98) & (p[:, 2] < -1.65), XZ)
        self.seam(polygon([(-1.76, .1), (-1.76, .690), (-3, .690), (-3, .1)], .01), lambda p: (p[:, 2] < -1.6) & (p[:, 0] > .45), ZY)
        self.seam(polygon([(1.785, .1), (1.785, .60), (1.70, .72), (1.72, .80), (3, .80), (3, .1)], .02), lambda p: (p[:, 0] > .60) & (p[:, 2] > 1.5), ZY)
        self.window(polygon([(.470, .975), (.300, 1.080), (.080, 1.190), (-.130, 1.272), (-.330, 1.312), (-.560, 1.322), (-.800, 1.302), (-1.000, 1.258), (-1.170, 1.196), (-1.285, 1.128), (-1.290, 1.105), (-1.225, 1.062), (-1.180, 1.020), (-1.140, 1.008)], .012), lambda p: (p[:, 0] > .42) & (p[:, 1] > .9), ZY, .013, [(-.638, -.12, .020)])
        self.window(polygon([(-1, .90), (-1, 1.352), (.10, 1.350), (.40, 1.338), (.535, 1.318), (.690, .97), (.70, .90)], .02), lambda p: (p[:, 2] > -.20) & (p[:, 2] < 1.1), XY, .016)
        self.window(polygon([(-1, 1.074), (-1, 1.322), (.30, 1.316), (.435, 1.296), (.590, 1.092), (.575, 1.074)], .02), lambda p: (p[:, 2] < -.95) & (p[:, 2] > -1.9), XY, .016)
        self.mirror((.900, 1.050, .455)); self.handle(.845, -.545); self.floor(.50, -2.05, 1.95)
        self.cockpit()

    def options(self):
        self.lip('wing_stock', .60, -2.285, .030, .09, 'black')
        self.lip('wing_duck', .64, -2.320, .100, .28)
        self.gt_wing(.80, 1.365, -2.19, chord=.29, feet=(.46, -2.06))
        self.vents([(.36, 1.42, .10, .11)]); self.scoop(1.62, .52, .22, .070, 'engine2'); self.scoop(1.68, .64, .29, .105, 'engine3')
        for level, r in enumerate((.044, .050, .057, .064)): self.pipes(level, (.375, .505), .285, r)
        self.cooler(.33, .245, .390, .045, hook=(.41, .300))
        self.notaia()

    def notaia(self):
        """Kit della Notaia: carrozzeria allargata, veneziana sul lunotto e filetti dorati."""
        g = 'kit'; self.arch_flares(g, 'paint', (.050, .052), (.080, .088))
        flank = lambda p: (p[:, 0] > .4) & (np.abs(p[:, 2]) < 2.05)
        away = lambda p: np.minimum(np.hypot(p[:, 2] - self.axles[0], p[:, 1] - .334), np.hypot(p[:, 2] - self.axles[1], p[:, 1] - .334)) > .462
        for y, w in ((.632, .007), (.652, .0025)): self.pinstripe(y, lambda p: flank(p) & away(p), w, 'accent', g)
        for i in range(7):
            y = 1.300 - i * .036; zf = float(self.hit([0, y, -2.6], [0, 0, 1], 2.4)[0, 2]); half = np.interp(y, [1.08, 1.30], [.545, .420]); xs = np.linspace(0, half, 10)
            z = np.array([float(self.hit([x, y, -2.6], [0, 0, 1], 2.4)[0, 2]) for x in xs])
            self.add('dark', grid(np.stack([np.c_[xs, np.full(10, y + .004), z - .006], np.c_[xs, np.full(10, y + .012), z - .085], np.c_[xs, np.full(10, y + .006), z - .085], np.c_[xs, np.full(10, y - .004), z - .006]])), g)
        self.splitter(g, 'accent', .135, .075, .84, .010); self.splitter(g, 'carbon', .120, .085, .85); self.skirt(g, 'carbon', .060, (.130, .172)); self.diffuser(g, 'carbon', .60, .15, 5, .08)
        for y, z in ((.360, 1.90), (.455, 1.86)):
            x = self.x_side(y, z); rows = [[(x - .04 + d * .115, y + .040 * k + d * .012, z + .11 - .22 * k) for d in (0, .5, 1)] for k in np.linspace(0, 1, 6)]; self.add('accent', grid(np.array(rows)), g)

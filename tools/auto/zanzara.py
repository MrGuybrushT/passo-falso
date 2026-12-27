"""Zanzara: citycar a motore posteriore, muso cortissimo e ruote agli angoli."""
from interior import *

class Zanzara(Cabin):
    id = 'zanzara'; tail_z = 1.42; scale = .95
    axles = (1.246, -1.246); radius = (.299, .299); arch = (.332, .334); wheel_out = (.808, .812); tyre = (.185, .205)
    half = .792; shoulder = .93; slope = -.020; tumble = (.25, 1.6); k_top = .085; k_nose = .075; k_tail = .06
    crown = (.055, .75, 2.4)
    flare_f = (.026, .37, .60, .86); flare_r = (.034, .40, .62, .92)
    nose_plan = (.075, .34, .48, 2.1); tail_plan = (.035, .24, .56, 2.1)
    cabin = dict(lean=.125, base=1.06, span=.42, front=.15, back=.06, crown=.030, k=.085, fade=(.4, -1.55)); blend = .03
    seat_at = (.335, .62, .10); floor_y = .56; belt_y = 1.035; dash = (.94, 1.000, .52); wheel_at = (.335, .920, .405); hoop_z = -.44
    screen = ((.62, 1.075, .84), (.50, 1.455, .24)); stay = (.46, 1.055, -1.42); bench = (-.80, -1.10, .70); shelf = (-1.15, -1.60, 1.035); cards = (-1.52, 1.00)
    grip = (.62, -1.20, 1.25); fine = (.026, 116, 50); eye_z = 1.12; beam = (.58, .74, 1.88)
    hood = staticmethod(spline([(1.89, .66), (1.84, .765), (1.74, .845), (1.58, .915), (1.40, .962), (1.2, 1.000), (1.0, 1.022), (.7, 1.03), (0, 1.02), (-.8, 1.050), (-1.3, 1.070), (-1.72, 1.075)]))
    nose = staticmethod(spline([(.15, 1.79), (.24, 1.845), (.38, 1.874), (.55, 1.876), (.68, 1.862), (.78, 1.825), (.88, 1.745), (1.0, 1.58)]))
    tail = staticmethod(spline([(.15, 1.62), (.26, 1.685), (.40, 1.718), (.56, 1.719), (.70, 1.700), (.85, 1.690), (1.0, 1.675), (1.1, 1.650)]))
    roof = staticmethod(spline([(1.28, .90), (1.10, .995), (.85, 1.150), (.55, 1.345), (.35, 1.448), (.10, 1.522), (-.25, 1.553), (-.65, 1.552), (-1.05, 1.520), (-1.30, 1.480), (-1.46, 1.425), (-1.56, 1.300), (-1.64, 1.130), (-1.70, .97)]))
    belt = staticmethod(spline([(1.2, .62), (.7, .690), (0, .722), (-.6, .722), (-1.2, .695), (-1.7, .630)]))
    _side = staticmethod(spline([(.15, -.050), (.21, -.014), (.28, -.004), (.45, -.026), (.62, -.022), (.80, -.004), (.93, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.030 * smooth(.9, 1.8, z) - .012 * smooth(1.0, 1.7, -z)
    lids = {'hood': (polygon([(-1, 1.10), (.50, 1.10), (.56, 1.40), (.42, 1.72), (-1, 1.77)], .03), .80),
            'roof': (polygon([(-1, -1.26), (.46, -1.26), (.50, -.9), (.50, .05), (.36, .14), (-1, .18)], .03), 1.42)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.35), (lambda p: p[:, 2] < -1.30), (lambda p: (p[:, 0] > .5) & (np.abs(p[:, 2]) < 1.65))
        # Faro squadrato e tondeggiante, listello nero fra i fari, quattro led nel paraurti.
        m = self.lens(polygon([(.455, .655), (.435, .760), (.475, .845), (.600, .880), (.735, .880), (.765, .800), (.735, .690), (.640, .640)], .045), front)
        m = self.ring(m, .600, .762, .078, (.92, 1), .12, 'chrome', 'black', .50); self.add('clear', m)
        self.recess(polygon([(-1, .705), (-1, .762), (.375, .770), (.375, .712)], .012), front, .02, 'black'); self.slats((.738,), 0, .345, sink=.012, mat='chrome')
        self.recess(polygon([(-1, .225), (-1, .400), (.40, .400), (.475, .330), (.440, .225)], .02), front, .06, 'grille', .010)
        self.slats((.285, .345), 0, .42)
        self.recess(polygon([(.505, .395), (.520, .485), (.735, .515), (.755, .455), (.720, .390)], .02), front, .012, 'black')
        for x in (.575, .665): self.add('glow', lathe_z([(0, .028), (.012, .026), (.014, 0)], (x, .450 + (x - .575) * .12, self.z_face(x, .45, 1) - .018), 18))
        # Portellone tutto di vetro, fanali verticali incastonati nelle spalle.
        hatch = polygon([(-1, .815), (-1, 1.425), (.36, 1.420), (.490, 1.385), (.560, 1.120), (.545, .880), (.500, .815)], .03); self.inset(lambda u, v: np.maximum(hatch(u, v), v - 1.045), rear, XY, 'glass')
        pane = lambda u, v: np.maximum(hatch(u, v), 1.045 - v); self.openings.append((lambda p: pane(p[:, 0], p[:, 1]), rear)); self.inset(pane, rear, XY, self.glazing)
        m = self.lens(polygon([(.578, .800), (.590, 1.055), (.690, 1.075), (.775, 1.040), (.80, .900), (.775, .800), (.680, .775)], .035), rear)
        m = self.bar(m, polygon([(.625, .835), (.630, 1.020), (.735, 1.005), (.735, .985), (.652, .995), (.648, .855), (.745, .850), (.745, .832)], .004), 'redglow')
        m = self.bar(m, oval(.695, .925, .030, .045), 'clear'); self.add('red', m)
        self.inset(polygon([(-1, .695), (-1, .795), (.50, .795), (.50, .695)], .01), rear, XY, 'paint', group='trunk')
        self.recess(polygon([(-1, .520), (-1, .660), (.300, .660), (.300, .520)], .02), rear, .020, 'black'); self.plate(.590, gap=-.016)
        self.inset(polygon([(-1, 0), (-1, .360), (.52, .360), (.62, .300), (.80, .290), (.80, 0)], .01), rear, XY, 'black')
        self.inset(polygon([(.62, .395), (.62, .425), (.78, .440), (.78, .410)], .004), rear, XY, 'red')
        self.sills(.250, 'lower')
        # Presa del motore sul fianco, porte (la maniglia dietro è nascosta nel montante).
        self.inset(polygon([(-.86, .905), (-.88, .985), (-1.16, .995), (-1.12, .935)], .02), side, ZY, 'black', .015)
        self.seam(polygon([(.815, .270), (.850, .55), (.80, .95), (.66, 1.6), (-.265, 1.6), (-.265, .270)], .03), side, ZY)
        self.seam(polygon([(-.270, .270), (-.270, 1.6), (-1.15, 1.6), (-1.12, 1.10), (-1.00, .84), (-.86, .60), (-.76, .270)], .03), side, ZY)
        self.seam(polygon([(-1, 1.06), (.54, 1.06), (.60, 1.38), (.44, 1.755), (-1, 1.80)], .03), lambda p: (p[:, 1] > .79) & (p[:, 2] > .9), XZ)
        self.seam(polygon([(-1, .675), (.530, .675), (.560, .78), (.572, 1.10), (.50, 1.44), (-1, 1.45)], .03), rear, XY)
        self.window(polygon([(.690, 1.065), (.560, 1.165), (.400, 1.285), (.200, 1.395), (-.02, 1.455), (-.35, 1.480), (-.75, 1.470), (-1.00, 1.430), (-1.12, 1.340), (-1.12, 1.230), (-1.00, 1.150), (-.60, 1.085), (-.30, 1.060)], .02), lambda p: (p[:, 0] > .42) & (p[:, 1] > .95), ZY, .014, [(-.275, 0, .030)])
        self.window(polygon([(-1, .9), (-1, 1.482), (.24, 1.478), (.50, 1.455), (.555, 1.42), (.690, 1.05), (.690, .9)], .03), lambda p: (p[:, 2] > .02) & (p[:, 2] < 1.4), XY)
        self.mirror((.875, 1.130, .60), (.092, .070, .060)); self.handle(.895, -.13, .09)
        self.floor(.50, -1.55, 1.65)
        self.cockpit()

    def options(self):
        self.lip('wing_stock', .52, -1.560, .010, .22, y=1.462, curve=.02, tip=.8, drop=.040, slope=.16)
        self.lip('wing_duck', .55, -1.690, .040, .36, y=1.462, curve=.03, tip=.8, drop=.050, slope=.08, mat='lower')
        self.gt_wing(.66, 1.665, -1.46, chord=.24, feet=(.38, -1.24), plate=.07)
        # Il motore è dietro: gli sfoghi stanno sul bordo del tetto, la presa sopra la testa.
        self.vents([(.28, 1.42, .11, .07)]); self.scoop(-.55, .55, .20, .075, 'engine2'); self.scoop(-.45, .70, .27, .110, 'engine3')
        for level, r in enumerate((.030, .036, .043, .043)): self.pipes(level, (.12, .22) if level == 3 else (.17,), .275, r)
        self.cooler(.40, .240, .385, .045, hook=(.36, .290))
        self.nonna()

    def nonna(self):
        """Kit della Nonna: paraurti cromati, fascia chiara, cestino sul tetto e gerani, perché in discesa si va anche al cimitero."""
        g = 'kit'; self.arch_flares(g, 'white', (.036, .042), (.052, .056))
        flank = lambda p: (p[:, 0] > .4) & (np.abs(p[:, 2]) < 1.55)
        hole = lambda u, v: np.minimum(np.hypot(u - 1.246, v - .299), np.hypot(u + 1.246, v - .299)) - .400
        # Fascia a smerli, come il centrino sotto il televisore.
        self.decal(lambda u, v: np.maximum(np.maximum(.455 - v, v - .600 - .022 * np.abs(np.sin(u * 22))), -hole(u, v)), flank, ZY, 'white', .0025, g)
        for end, y in ((1, .47), (-1, .46)):
            xs = np.linspace(0, .74, 9); self.add('chrome', tube([(x, y, self.z_face(min(x, .66), y, end) + end * (.055 - .06 * smooth(.6, .74, x))) for x in xs], .021, 12), g)
            self.add('chrome', tube([(.30, y - .13, self.z_face(.30, y, end) + end * .050), (.30, y + .13, self.z_face(.30, y, end) + end * .050)], .016, 10), g)
        # Portapacchi, cestino col manico e cassetta dei gerani.
        roof = lambda x, zz: self.y_top(x, zz) + .070
        for x in (0, .18, .36): self.add('chrome', tube([(x, roof(x, zz), zz) for zz in (.05, -.35, -.75, -1.15)], .011, 8), g)
        for zz in (.05, -.55, -1.15): self.add('chrome', tube([(x, roof(x, zz), zz) for x in (0, .2, .36)] + [(.46, roof(.36, zz) - .02, zz), (.52, roof(.36, zz) - .10, zz)], .012, 8), g)
        r = roof(0, -.25); self.add('accent', blob((0, r + .085, -.25), (.24, .080, .17), 4), g); self.add('white', blob((0, r + .158, -.25), (.215, .022, .148), 4), g)
        self.add('accent', tube([(.235 * np.cos(a), r + .12 + .17 * np.sin(a), -.25) for a in np.linspace(0, np.pi / 2, 9)], .011, 8), g)
        r = roof(0, -.85); self.add('dark', blob((0, r + .055, -.86), (.36, .052, .095), 7), g)
        for x, dy, dz in ((.05, .150, .01), (.17, .135, -.03), (.28, .155, .02), (.11, .185, -.02), (.23, .190, .0)): self.add('red', blob((x, r + dy, -.86 + dz), (.055, .045, .055), 2.2, (8, 14)), g)

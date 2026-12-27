"""Tarantola: berlina integrale a tre volumi, presa sul cofano e ala alta."""
from interior import *

class Tarantola(Cabin):
    id = 'tarantola'; tail_z = 1.90; scale = .97
    axles = (1.2625, -1.2625); radius = (.317, .317); arch = (.358, .358); wheel_out = (.852, .848); tyre = (.225, .225)
    half = .830; shoulder = .82; slope = -.022; tumble = (.22, 1.8); k_top = .060; k_nose = .055; k_tail = .035
    crown = (.040, .75, 2.6)
    flare_f = (.042, .39, .66, .86); flare_r = (.042, .41, .68, .90)
    nose_plan = (.060, .34, .54, 2.1); tail_plan = (.030, .24, .60, 2.2)
    cabin = dict(lean=.140, base=1.00, span=.40, front=.14, back=.08, crown=.028, k=.055, fade=(.3, -1.5)); blend = .018
    seat_at = (.345, .56, .05); floor_y = .53; belt_y = .955; dash = (.84, .930, .42); wheel_at = (.345, .850, .305); hoop_z = -.50
    screen = ((.58, .985, .72), (.47, 1.355, -.02)); stay = (.46, .975, -1.42); bench = (-.86, -1.10, .62); shelf = (-1.15, -1.64, .990); cards = (-1.20, .92)
    grip = (.55, -1.65, 1.50); eye_z = 1.0; beam = (.60, .72, 2.14)
    hood = staticmethod(spline([(2.18, .700), (2.10, .768), (1.95, .806), (1.60, .855), (1.26, .900), (1.0, .935), (.80, .957), (0, .950), (-.8, .978), (-1.4, 1.008), (-1.7, 1.022), (-2.0, 1.028), (-2.25, 1.026)]))
    nose = staticmethod(spline([(.14, 2.05), (.22, 2.125), (.34, 2.165), (.55, 2.170), (.66, 2.152), (.74, 2.115), (.82, 2.03), (.95, 1.85)]))
    tail = staticmethod(spline([(.15, 2.11), (.26, 2.200), (.42, 2.243), (.60, 2.245), (.67, 2.225), (.72, 2.195), (.90, 2.190), (1.0, 2.185), (1.1, 2.17)]))
    roof = staticmethod(spline([(1.12, .86), (.92, .955), (.65, 1.108), (.35, 1.275), (.10, 1.378), (-.15, 1.425), (-.45, 1.440), (-.75, 1.428), (-.98, 1.385), (-1.15, 1.312), (-1.35, 1.192), (-1.55, 1.068), (-1.72, .96)]))
    belt = staticmethod(spline([(1.0, .650), (.5, .705), (0, .728), (-.6, .728), (-1.1, .702), (-1.5, .645)]))
    _side = staticmethod(spline([(.15, -.040), (.21, -.008), (.28, 0), (.45, -.022), (.62, -.016), (.74, .000), (.82, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.016 * smooth(1.0, 2.1, np.abs(z))
    lids = {'hood': (polygon([(-1, .87), (.62, .87), (.64, 1.4), (.58, 1.86), (.40, 2.02), (-1, 2.05)], .03), .76),
            'roof': (polygon([(-1, -.92), (.42, -.92), (.50, -.6), (.50, -.15), (.38, -.06), (-1, -.01)], .02), 1.28),
            'trunk': (polygon([(-1, -1.64), (.58, -1.64), (.58, -2.6), (-1, -2.6)], .02), .985)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.5), (lambda p: p[:, 2] < -1.65), (lambda p: (p[:, 0] > .5) & (np.abs(p[:, 2]) < 1.85))
        # Mascherina trapezoidale, fari grandi e panciuti, bocca enorme con i fendinebbia tondi.
        self.recess(polygon([(-1, .640), (-1, .752), (.265, .752), (.310, .705), (.275, .640)], .012), front, .045, 'grille', .012, 'chrome')
        self.slats((.697,), 0, .280, sink=.014, r=.007, mat='chrome')
        m = self.lens(polygon([(.360, .640), (.350, .735), (.440, .778), (.600, .800), (.780, .805), (.845, .770), (.835, .690), (.760, .625), (.620, .600), (.450, .605)], .030), front)
        m = self.ring(m, .480, .690, .062, (1, 1), .12, 'chrome', 'clear', .60); m = self.ring(m, .645, .700, .070, (1, 1), .12, 'chrome', 'black', .62)
        m = self.bar(m, polygon([(.745, .640), (.745, .82), (.90, .82), (.90, .640)], .01), 'amber', 0); self.add('clear', m)
        self.recess(polygon([(-1, .215), (-1, .490), (.385, .490), (.455, .410), (.415, .215)], .014), front, .07, 'grille'); self.slats((.425,), 0, .425, sink=.030, r=.020, mat='paint')
        self.recess(polygon([(.500, .250), (.490, .420), (.560, .485), (.735, .490), (.790, .430), (.770, .250)], .030), front, .035, 'black')
        z = self.z_face(.630, .365, 1); self.add('chrome', lathe_z([(-.05, .092), (-.012, .096), (-.006, .088)], (.630, .365, z), 30)); self.add('lens', lathe_z([(-.012, .088), (.004, .05), (.008, 0)], (.630, .365, z), 30))
        # Coda alta: fanali grandi con due cerchi chiari, targa sul baule.
        m = self.lens(polygon([(.440, .765), (.430, .905), (.500, .945), (.700, .955), (.90, .955), (.90, .770), (.780, .745), (.550, .745)], .020), rear)
        for x, r in ((.545, .050), (.700, .062)): m = self.ring(m, x, .852, r, (1, 1), .24, 'redglow', 'clear' if x < .6 else 'red', .0)
        self.add('red', m)
        self.recess(polygon([(-1, .770), (-1, .905), (.285, .905), (.300, .880), (.280, .770)], .012), rear, .020, 'black'); self.plate(.838, gap=-.016)
        self.inset(polygon([(-1, 0), (-1, .270), (.36, .270), (.40, .330), (.64, .330), (.68, .230), (.70, 0)], .012), rear, XY, 'black')
        self.inset(polygon([(.60, .455), (.60, .490), (.80, .500), (.80, .465)], .004), rear, XY, 'red')
        self.sills(.215, 'lower')
        self.seam(polygon([(.690, .255), (.745, .52), (.735, .84), (.56, 1.6), (-.325, 1.6), (-.325, .255)], .03), side, ZY)
        self.seam(polygon([(-.330, .255), (-.330, 1.6), (-1.16, 1.6), (-1.16, 1.02), (-1.08, .84), (-.92, .62), (-.82, .255)], .03), side, ZY)
        self.seam(polygon([(-1, .84), (.645, .84), (.665, 1.4), (.605, 1.88), (.42, 2.04), (-1, 2.07)], .03), lambda p: (p[:, 1] > .755) & (p[:, 2] > .7), XZ)
        self.seam(polygon([(-1, .660), (.360, .660), (.410, .74), (.415, .92), (.58, .98), (.60, 1.3), (-1, 1.3)], .02), lambda p: (p[:, 2] < -1.70) & (p[:, 1] < 1.01), XY)
        self.seam(polygon([(-1, -1.60), (.60, -1.60), (.60, -2.7), (-1, -2.7)], .02), lambda p: (p[:, 1] > .985) & (p[:, 2] < -1.5), XZ)
        self.seam(polygon([(1.70, .1), (1.70, .60), (3, .60), (3, .1)], .02), lambda p: (p[:, 0] > .60) & (p[:, 2] > 1.5), ZY)
        self.seam(polygon([(-1.70, .1), (-1.70, .735), (-3, .735), (-3, .1)], .02), lambda p: (p[:, 0] > .55) & (p[:, 2] < -1.5), ZY)
        self.window(polygon([(.560, .975), (.320, 1.110), (.080, 1.232), (-.130, 1.315), (-.400, 1.362), (-.760, 1.358), (-.960, 1.318), (-1.120, 1.215), (-1.240, 1.085), (-1.200, 1.025), (-1.050, 1.000), (0, .975)], .014), lambda p: (p[:, 0] > .42) & (p[:, 1] > .92), ZY, .014, [(-.330, -.04, .030), (-1.030, -.10, .014)])
        self.window(polygon([(-1, .85), (-1, 1.378), (.22, 1.375), (.46, 1.355), (.520, 1.325), (.645, .96), (.645, .85)], .02), lambda p: (p[:, 2] > -.15) & (p[:, 2] < 1.2), XY)
        self.window(polygon([(-1, 1.050), (-1, 1.362), (.26, 1.355), (.430, 1.330), (.570, 1.090), (.555, 1.050)], .02), lambda p: (p[:, 2] < -.98) & (p[:, 2] > -1.8), XY)
        self.scoop(1.345, .46, .27, .085, 'base')
        self.mirror((.895, 1.065, .52), (.094, .066, .058)); self.handle(.835, -.17); self.handle(.850, -.98)
        self.floor(.50, -2.0, 1.95)
        self.cockpit()

    def options(self):
        # Ala di serie con i montanti alle estremità.
        self.gt_wing(.665, 1.300, -2.045, chord=.25, feet=(.610, -2.00), group='wing_stock', mat='paint', plate=0, foot=.055, angle=.08)
        self.lip('wing_duck', .62, -2.185, .095, .28)
        self.gt_wing(.80, 1.440, -2.09, chord=.30, feet=(.42, -1.98))
        self.vents([(.44, 1.18, .085, .11)]); self.scoop(1.40, .54, .31, .115, 'engine2'); self.scoop(1.46, .62, .36, .145, 'engine3')
        for level, r in enumerate((.044, .054, .062, .052)): self.pipes(level, (.46, .575) if level == 3 else (.52,), .275, r)
        self.cooler(.36, .235, .395, .055, hook=(.34, .300))
        self.spalaneve()

    def spalaneve(self):
        """Kit dello Spalaneve: codolini, barra di fari sul tetto, presa a periscopio, fasce ad alta visibilità."""
        g = 'kit'; self.arch_flares(g, 'dark', (.050, .052), (.068, .070), bolts=True)
        flank = lambda p: (p[:, 0] > .4) & (np.abs(p[:, 2]) < 1.0)
        for i in range(6):
            z = -.80 + i * .250; band = polygon([(z, .400), (z + .115, .400), (z + .235, .600), (z + .120, .600)])
            self.decal(lambda u, v, b=band: np.maximum(b(u, v), np.maximum(-.80 - u, u - .80)), flank, ZY, 'white' if i % 2 else 'amber', .0025, g)
        roof = lambda x, zz: self.y_top(x, zz)
        for x in (.095, .285, .475):
            y, z = roof(min(x, .42), -.14) + .125 - (.012 if x > .4 else 0), -.10
            self.add('dark', lathe_z([(-.085, .03), (-.07, .065), (0, .086), (.018, .086)], (x, y, z), 24), g); self.add('chrome', lathe_z([(.018, .086), (.024, .083), (.018, .076)], (x, y, z), 24), g); self.add('spot', lathe_z([(.016, .076), (.026, .04), (.029, 0)], (x, y, z), 24), g)
        self.add('dark', tube([(x, roof(min(x, .42), -.16) + .040, -.16) for x in (0, .2, .42)] + [(.56, roof(.42, -.16) + .02, -.16), (.60, roof(.42, -.16) - .07, -.16)], .016), g)
        self.add('dark', tilt(box((.17, .070, .34), (.085, roof(0, -.62) + .038, -.62)), .03, (0, 1.45, -.62)), g); self.add('black', box((.15, .045, .01), (.075, roof(0, -.45) + .035, -.446)), g)
        x = self.x_side(.86, .95) - .035; self.add('snorkel', tube([(x, .84, 1.02), (x + .02, .93, .92), (.665, 1.10, .62), (.590, 1.30, .28), (.570, 1.47, .06)], .034, 12), g); self.add('snorkel', blob((.570, 1.50, .06), (.050, .060, .055), 5, (10, 16)), g)
        self.splitter(g, 'metal', .150, .055, .80); self.skirt(g, 'dark', .045, (.145, .180))
        for zc in self.axles: self.add('amber', box((.21, .20, .012), (.745, .205, zc - .385)), g)
        for x in (.14, .30): self.add('metal', tube([(x, .20, self.z_face(x, .25, 1) + .035), (x, .42, self.z_face(x, .42, 1) + .045), (x, .57, self.z_face(x, .57, 1) + .010)], .014, 8), g)
        z = self.z_face(.2, .42, 1) + .05; self.add('metal', tube([(0, .425, z), (.44, .425, z), (.56, .42, z - .07)], .017, 10), g)

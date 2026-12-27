"""Gufo: supercar a motore centrale, cabina avanzata e lama a contrasto dietro le porte."""
from interior import *

class Gufo(Cabin):
    id = 'gufo'; scale = .985; nose_z, tail_z = 1.55, 1.76
    axles = (1.325, -1.325); radius = (.323, .328); arch = (.360, .368); wheel_out = (.932, .940); tyre = (.235, .285)
    half = .905; shoulder = .74; slope = -.045; tumble = (.24, 1.5); bottom = .130; k_top = .070; k_nose = .055; k_tail = .040
    crown = (.030, .80, 2.4); crest_f = (.085, .715, .165, 1.28, .62); crest_r = (.050, .740, .200, -1.25, .60)
    flare_f = (.044, .44, .60, .88); flare_r = (.046, .54, .68, .98)
    nose_plan = (.080, .36, .56, 2.1); tail_plan = (.040, .24, .64, 2.1)
    cabin = dict(lean=.205, base=.91, span=.34, front=.18, back=.10, crown=.036, k=.060, fade=(.5, -1.6)); blend = .028
    seat_at = (.370, .39, .13); floor_y = .37; belt_y = .870; dash = (.98, .795, .60); dash_w = .88; wheel_at = (.370, .715, .485); hoop_z = -.46
    screen = ((.62, .870, .84), (.45, 1.165, .06)); stay = bench = None; bulkhead = -.60; cards = (-.60, 1.00)
    grip = (.48, -1.45, 1.55); eye_z = 1.16; beam = (.68, .62, 2.26)
    hood = staticmethod(spline([(2.33, .515), (2.25, .585), (2.10, .632), (1.80, .690), (1.325, .757), (1.1, .800), (.90, .832), (0, .835), (-.6, .875), (-1.2, .915), (-1.7, .928), (-2.12, .935)]))
    nose = staticmethod(spline([(.12, 2.19), (.19, 2.270), (.31, 2.318), (.46, 2.324), (.55, 2.300), (.63, 2.215), (.72, 2.03), (.85, 1.72)]))
    tail = staticmethod(spline([(.14, 1.93), (.26, 2.015), (.42, 2.060), (.60, 2.075), (.72, 2.082), (.85, 2.095), (.95, 2.107), (1.0, 2.10)]))
    roof = staticmethod(spline([(1.42, .59), (1.18, .752), (.90, .932), (.60, 1.075), (.35, 1.175), (.10, 1.234), (-.12, 1.252), (-.40, 1.243), (-.75, 1.195), (-1.1, 1.115), (-1.5, 1.005), (-1.8, .920), (-2.0, .86)]))
    belt = staticmethod(spline([(1.3, .62), (.8, .715), (.2, .765), (-.3, .770), (-.8, .735), (-1.3, .650), (-1.8, .53)]))
    _side = staticmethod(spline([(.12, -.070), (.18, -.018), (.25, 0), (.40, -.026), (.56, -.026), (.68, -.004), (.74, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.020 * smooth(1.2, 2.2, np.abs(z)) - .010 * bump(z, .3, .6)
    def extra_w(self, y, z): return -.026 * bump(y, .585, .10) * smooth(.75, .25, z) * smooth(-.80, -.45, z)
    lids = {'hood': (polygon([(-1, 1.19), (.56, 1.17), (.55, 1.6), (.44, 2.00), (-1, 2.08)], .04), .58),
            'roof': (polygon([(-1, -.60), (.36, -.60), (.44, -.3), (.42, .06), (.30, .14), (-1, .18)], .03), 1.10),
            'trunk': (polygon([(-1, -1.66), (.62, -1.66), (.62, -2.3), (-1, -2.3)], .02), .87)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.45), (lambda p: p[:, 2] < -1.55), (lambda p: (p[:, 0] > .45) & (np.abs(p[:, 2]) < 1.6))
        # Bocca unica a trapezio con listelli, prese laterali, fari sottili con la fila di led.
        self.recess(polygon([(-1, .215), (-1, .555), (.330, .555), (.385, .510), (.345, .300), (.290, .215)], .014), front, .055, 'grille', .013, 'chrome')
        self.slats(np.linspace(.265, .505, 6), 0, lambda y: np.interp(y, [.215, .30, .51], [.27, .325, .365]), mat='chrome')
        self.recess(polygon([(.455, .205), (.440, .345), (.490, .445), (.800, .490), (.870, .430), (.845, .235), (.790, .205)], .020), front, .06, 'grille', .010)
        self.slats((.285, .365), .465, .815, r=.006)
        m = self.lens(polygon([(.440, .525), (.455, .575), (.600, .630), (.780, .690), (.905, .720), (.905, .640), (.800, .570), (.620, .520)], .012), front)
        for i in range(12):
            x = .478 + i * .032; m = self.bar(m, oval(x, np.interp(x, [.44, .62, .80, .9], [.542, .537, .587, .655]), .010, .009, n=10), 'glow')
        m = self.ring(m, .615, .583, .030, (.8, 1), .14, 'chrome', eye=.62); m = self.ring(m, .735, .622, .032, (.8, 1), .14, 'chrome', eye=.62); self.add('dark', m)
        # Coda larga: fanali rettangolari, griglie sotto, targa, quattro scarichi.
        m = self.lens(polygon([(.405, .715), (.395, .815), (.440, .845), (.960, .865), (.960, .745), (.860, .700), (.440, .695)], .014), rear)
        frame = polygon([(.430, .715), (.422, .810), (.455, .826), (.900, .845), (.900, .765), (.850, .722), (.450, .712)], .010)
        inner = lambda u, v: np.maximum(frame(u, v), -frame(u, v) - .016)
        m = self.bar(m, inner, 'redglow'); self.add('red', m)
        self.recess(polygon([(.425, .455), (.410, .640), (.830, .640), (.850, .600), (.815, .455)], .016), rear, .045, 'grille', .010)
        self.slats((.505, .550, .595), .440, .800, -1, r=.007)
        self.recess(polygon([(-1, .500), (-1, .640), (.300, .640), (.320, .610), (.290, .500)], .012), rear, .020, 'black'); self.plate(.570, gap=-.016)
        self.inset(polygon([(-1, 0), (-1, .355), (.70, .355), (.78, .300), (.82, 0)], .012), rear, XY, 'black')
        for x in (.10, .28): self.add('dark', box((.012, .13, .18), (x, .230, -1.97)))
        self.sills(.185, 'lower')
        # La lama: dal sottoporta al tetto, con la presa del motore dietro.
        blade = polygon([(-.500, .170), (-.545, .700), (-.590, 1.045), (-.905, 1.020), (-.850, .700), (-.830, .420), (-.905, .170)], .015)
        self.seam(blade, side, ZY, .004)
        hole = self.inset(polygon([(-.760, .420), (-.800, .800), (-.880, .830), (-.850, .640), (-.835, .420)], .010), side, ZY, 'dark', .040)
        self.inset(blade, side, ZY, 'silver')
        self.seam(polygon([(.900, .225), (.960, .46), (.930, .70), (.78, 1.4), (-.470, 1.4), (-.500, .85), (-.455, .225)], .04), side, ZY)
        self.seam(polygon([(-1, 1.17), (.585, 1.15), (.575, 1.6), (.46, 2.02), (-1, 2.10)], .04), lambda p: (p[:, 1] > .57) & (p[:, 2] > .9), XZ)
        self.seam(polygon([(-1, -1.63), (.65, -1.63), (.65, -2.4), (-1, -2.4)], .02), lambda p: (p[:, 1] > .87) & (p[:, 2] < -1.5), XZ)
        self.window(polygon([(.740, .900), (.500, 1.000), (.250, 1.092), (.020, 1.152), (-.200, 1.175), (-.380, 1.165), (-.500, 1.110), (-.535, .960), (-.480, .900), (0, .885)], .016), lambda p: (p[:, 0] > .40) & (p[:, 1] > .84), ZY, .013)
        self.inset(polygon([(-1, 1.00), (.30, .97), (.56, .87), (.59, .98), (.46, 1.165), (-1, 1.185)], .02), lambda p: (p[:, 1] > .74) & (p[:, 2] > .8), XZ, 'black')   # vaschetta dei tergicristalli
        self.window(polygon([(-1, .866), (-1, 1.200), (.18, 1.196), (.40, 1.176), (.465, 1.145), (.690, .82), (.690, .78), (.560, .815), (.300, .856)], .02), lambda p: (p[:, 2] > -.10) & (p[:, 2] < 1.6), XY)
        # Lunotto sul motore.
        self.window(polygon([(-1, -.690), (.360, -.690), (.400, -.760), (.330, -1.560), (-1, -1.560)], .03), lambda p: p[:, 1] > .92, XZ, mat='glass')   # vetro sul motore
        self.mirror((.975, .960, .74), (.092, .056, .062), low='paint'); self.handle(.705, -.33, .08)
        self.floor(.50, -1.90, 2.05)
        self.cockpit()

    def options(self):
        self.lip('wing_stock', .70, -2.095, .014, .10)
        self.lip('wing_duck', .72, -2.105, .100, .28)
        self.gt_wing(.86, 1.200, -1.99, chord=.29, feet=(.46, -1.86))
        self.vents([(.42, -1.78, .15, .07)]); self.scoop(-.28, .62, .22, .070, 'engine2'); self.scoop(-.18, .78, .28, .105, 'engine3')
        for level, r in enumerate((.042, .049, .056, .064)): self.pipes(level, (.50, .635), .265, r, squash=.86)
        self.cooler(.27, .235, .400, .050, hook=(.41, .200))
        self.astronoma()

    def astronoma(self):
        """Kit dell'Astronoma: telescopio sul tetto, stelle sulla fiancata e carrozzeria bassa."""
        g = 'kit'; self.arch_flares(g, 'carbon', (.040, .042), (.066, .070), bolts=True)
        self.splitter(g, 'carbon', .135, .070, .84); self.skirt(g, 'carbon', .060, (.110, .150)); self.diffuser(g, 'carbon', .60, .15, 5, .08)
        flank = lambda p: (p[:, 0] > .4) & (np.abs(p[:, 2]) < 2.0)
        # Il Grande Carro, in scala con la portiera.
        for z, y, r in ((.66, .60, .052), (.44, .66, .046), (.22, .62, .046), (-.02, .59, .052), (-.08, .44, .046), (-.38, .42, .052), (-.44, .60, .058)):
            star = [(z + (r if k % 2 == 0 else r * .40) * np.sin(k * np.pi / 5), y + (r if k % 2 == 0 else r * .40) * np.cos(k * np.pi / 5)) for k in range(10)]
            x = lambda y, z: self.x_side(y, z) + .006; mid = (x(y, z), y, z); rim = [(x(v, u), v, u) for u, v in star]
            self.add('white', grid(np.array([[mid] * 11, rim + rim[:1]])), g)
        # Telescopio puntato all'indietro: chi insegue si sente osservato.
        roof = self.y_top(0, -.30); a, b = np.array([0, roof + .125, .16]), np.array([0, roof + .235, -.86])
        at = lambda t: tuple(a + (b - a) * t)
        self.add('white', tube([at(0), at(.70)], .062, 24), g); self.add('white', tube([at(.68), at(1)], .080, 24), g)
        self.add('dark', tube([at(.66), at(.70)], .086, 24), g); self.add('chrome', tube([at(.985), at(1.012)], .084, 24), g); self.add('lens', blob(at(1.012), (.070, .070, .016), 2.2, (10, 20)), g)
        self.add('dark', tube([at(-.02), at(-.14)], .030, 16), g); self.add('dark', tube([(at(-.12)[0], at(-.12)[1], at(-.12)[2]), (0, at(-.12)[1] + .075, .19)], .022, 12), g)
        for z, t in ((-.02, .18), (-.52, .67)): self.add('metal', tube([(0, at(t)[1] - .04, z), (.20, self.y_top(.20, z) - .005, z)], .016, 10), g); self.add('metal', tube([(0, at(t)[1] - .02, z), (0, roof - .04, z)], .016, 10), g)

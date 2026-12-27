"""Cervo Volante: gran turismo a motore posteriore, fari ovali sui parafanghi e tetto che scende fino alla coda."""
from interior import *

class Cervo(Cabin):
    id = 'cervo'; scale = .985; nose_z, tail_z = 0.0, 1.72
    axles = (1.225, -1.225); radius = (.343, .361); arch = (.374, .392); wheel_out = (.915, .950); tyre = (.255, .315)
    half = .872; shoulder = .76; slope = -.012; tumble = (.24, 1.35); bottom = .135; k_top = .080; k_nose = .080; k_tail = .070
    crown = (.030, .80, 2.4); crest_f = (.135, .655, .165, 1.36, .66); crest_r = (.045, .690, .210, -1.20, .60)
    flare_f = (.046, .46, .62, .88); flare_r = (.092, .62, .68, 1.00)
    nose_plan = (.100, .42, .48, 2.1); tail_plan = (.085, .34, .54, 2.1)
    cabin = dict(lean=.190, base=.94, span=.36, front=.17, back=.10, crown=.036, k=.060, fade=(.3, -1.7)); blend = .040
    seat_at = (.355, .44, .01); floor_y = .42; belt_y = .900; dash = (.86, .845, .47); wheel_at = (.355, .765, .355); hoop_z = -.60
    screen = ((.59, .905, .74), (.45, 1.215, .03)); stay = (.40, .925, -1.30); bench = (-.80, -.97, .50); shelf = (-1.01, -1.52, .885); cards = (-1.05, .90)
    grip = (.50, -1.60, 1.42); eye_z = 1.02; beam = (.64, .70, 2.10)
    hood = staticmethod(spline([(2.24, .490), (2.16, .570), (2.00, .632), (1.70, .706), (1.40, .765), (1.10, .822), (.90, .862), (.6, .880), (-.6, .900), (-1.2, .905), (-1.6, .890), (-1.9, .855), (-2.1, .810), (-2.31, .735)]))
    nose = staticmethod(spline([(.12, 2.09), (.19, 2.175), (.31, 2.225), (.45, 2.235), (.54, 2.205), (.63, 2.110), (.73, 1.92), (.85, 1.62)]))
    tail = staticmethod(spline([(.13, 2.07), (.24, 2.180), (.40, 2.265), (.56, 2.298), (.68, 2.290), (.76, 2.250), (.84, 2.17), (.95, 2.02)]))
    roof = staticmethod(spline([(1.25, .75), (1.05, .842), (.80, .965), (.50, 1.112), (.25, 1.218), (.0, 1.282), (-.2, 1.302), (-.4, 1.300), (-.7, 1.262), (-1.0, 1.190), (-1.3, 1.095), (-1.6, .985), (-1.9, .870), (-2.15, .775)]))
    belt = staticmethod(spline([(1.0, .620), (.5, .692), (0, .722), (-.6, .715), (-1.1, .670), (-1.6, .580), (-2.0, .48)]))
    _side = staticmethod(spline([(.13, -.060), (.19, -.014), (.26, 0), (.42, -.030), (.58, -.022), (.70, -.004), (.76, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.022 * smooth(1.0, 2.1, np.abs(z)) - .010 * bump(z, .1, .7)
    lids = {'hood': (polygon([(-1, 1.00), (.47, 1.00), (.44, 1.40), (.37, 1.80), (.26, 1.98), (-1, 2.02)], .04), .58),
            'roof': (polygon([(-1, -.70), (.36, -.70), (.44, -.4), (.42, -.02), (.32, .05), (-1, .09)], .03), 1.16),
            'trunk': (polygon([(-1, -1.62), (.50, -1.62), (.60, -1.95), (.58, -2.16), (-1, -2.16)], .03), .78)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.25), (lambda p: p[:, 2] < -1.45), (lambda p: (p[:, 0] > .45) & (np.abs(p[:, 2]) < 1.6))
        # Fari ovali dritti sul parafango con quattro punti di luce.
        m = self.lens(oval(.655, .700, .128, .106, .35, 36), front)
        for dx in (-.040, .040):
            for dy in (-.034, .034): m = self.ring(m, .655 + dx * .94 - dy * .34, .700 + dx * .34 + dy * .94, .026, (1, 1), .30, 'chrome', 'glow', .0)
        edge = oval(.655, .700, .108, .088, .35, 36); m = self.bar(m, lambda u, v: np.maximum(edge(u, v), -edge(u, v) - .010), 'glow'); self.add('black', m)
        # Paraurti: barra di led, prese enormi agli angoli, bocca centrale sottile.
        self.recess(polygon([(-1, .215), (-1, .325), (.330, .325), (.375, .280), (.340, .215)], .012), front, .05, 'grille')
        self.recess(polygon([(.415, .215), (.395, .335), (.440, .445), (.620, .485), (.830, .480), (.870, .400), (.830, .230)], .020), front, .07, 'grille', .008)
        self.slats((.305,), .430, .815, r=.007)
        for y in (.418, .440): self.add('glow', tube([(x, y + (x - .47) * .06, self.z_face(x, y, 1) + .001) for x in np.linspace(.475, .770, 9)], .0055, 6))
        self.inset(lambda u, v: v - .180, lambda p: np.abs(p[:, 2]) < 9, XY, 'lower')
        # Coda: fascia luminosa da parte a parte, targa bassa, sfoghi laterali, quattro terminali.
        m = self.lens(polygon([(-1, .690), (-1, .742), (.480, .745), (.720, .760), (.96, .790), (.96, .690), (.800, .680), (.480, .690)], .010), rear, sink=.004)
        m = self.bar(m, polygon([(-1, .708), (-1, .722), (.500, .724), (.760, .740), (.885, .752), (.885, .722), (.800, .706), (.500, .708)], .003), 'redglow'); self.add('red', m)
        self.recess(polygon([(-1, .470), (-1, .605), (.300, .605), (.325, .580), (.290, .470)], .014), rear, .022, 'black'); self.plate(.540, gap=-.018)
        self.recess(polygon([(.690, .360), (.700, .560), (.780, .590), (.850, .560), (.820, .360)], .020), rear, .045, 'grille', .008)
        self.inset(polygon([(-1, 0), (-1, .345), (.62, .345), (.72, .300), (.78, 0)], .012), rear, XY, 'black')
        for x in (.09, .24): self.add('dark', box((.012, .12, .18), (x, .230, -2.17)))
        # Presa del turbo sul fianco, davanti alla ruota.
        self.inset(polygon([(-.555, .480), (-.620, .770), (-.700, .800), (-.735, .720), (-.660, .490)], .020), side, ZY, 'grille', .045)
        self.seam(polygon([(.745, .240), (.800, .48), (.780, .74), (.62, 1.4), (-.500, 1.4), (-.480, .85), (-.50, .55), (-.36, .240)], .05), side, ZY)
        self.seam(polygon([(-1, .96), (.495, .96), (.465, 1.40), (.385, 1.82), (.27, 2.00), (-1, 2.04)], .04), lambda p: (p[:, 1] > .575) & (p[:, 2] > .8), XZ)
        self.seam(polygon([(-1, -1.59), (.53, -1.59), (.63, -1.95), (.61, -2.6), (-1, -2.6)], .03), lambda p: (p[:, 1] > .78) & (p[:, 2] < -1.4), XZ)
        self.window(polygon([(.585, .925), (.350, 1.035), (.110, 1.135), (-.120, 1.200), (-.350, 1.228), (-.600, 1.212), (-.850, 1.155), (-1.050, 1.078), (-1.170, 1.005), (-1.080, .965), (-.700, .940), (0, .915)], .016), lambda p: (p[:, 0] > .40) & (p[:, 1] > .87), ZY, .013, [(-.505, -.12, .020)])
        self.window(polygon([(-1, .75), (-1, 1.245), (.18, 1.242), (.40, 1.222), (.460, 1.195), (.640, .88), (.640, .75)], .02), lambda p: (p[:, 2] > -.15) & (p[:, 2] < 1.4), XY)
        self.window(polygon([(-1, -.790), (.320, -.790), (.420, -.850), (.470, -1.380), (.420, -1.500), (-1, -1.530)], .03), lambda p: p[:, 1] > .92, XZ)
        # Griglia sul cofano motore.
        self.inset(polygon([(-1, -1.68), (.400, -1.68), (.455, -1.86), (-1, -1.86)], .015), lambda p: (p[:, 1] > .76) & (p[:, 2] < -1.4), XZ, 'grille', .008)
        for x in np.linspace(.03, .39, 7): self.add('black', tube([(x, self.y_top(x, z) + .001, z) for z in (-1.69, -1.77, -1.85)], .006, 6))
        self.mirror((.945, 1.005, .50), (.092, .060, .060)); self.handle(.735, -.34, .085)
        self.floor(.50, -2.0, 1.95)
        self.cockpit()

    def options(self):
        # Alettone di serie: piano largo, appena sollevato dalla coda.
        self.gt_wing(.660, .915, -2.10, chord=.32, feet=(.34, -2.03), group='wing_stock', mat='paint', plate=0, foot=.10, angle=.02)
        self.lip('wing_duck', .64, -2.215, .125, .34)
        self.gt_wing(.86, 1.225, -2.09, chord=.31, feet=(.44, -1.96))
        self.vents([(.62, -1.76, .055, .12)]); self.scoop(-.98, .62, .21, .070, 'engine2'); self.scoop(-.92, .74, .28, .105, 'engine3')
        for level, r in enumerate((.040, .046, .052, .058)): self.pipes(level, (.395, .515), .255, r, squash=.80)
        self.cooler(.30, .225, .315, .040, hook=(.385, .190))
        self.cantoniere()

    def cantoniere(self):
        """Kit del Cantoniere: carrozzeria da pista con i segni del mestiere, lampeggianti e bande da cantiere."""
        g = 'kit'; self.arch_flares(g, 'carbon', (.045, .046), (.070, .074), bolts=True)
        flank = lambda p: (p[:, 0] > .4) & (np.abs(p[:, 2]) < .9)
        for i in range(8):
            z = -.52 + i * .165; band = polygon([(z, .250), (z + .082, .250), (z + .172, .390), (z + .090, .390)])
            self.decal(lambda u, v, b=band: np.maximum(b(u, v), np.maximum(-.44 - u, u - .76)), flank, ZY, 'amber', .0025, g)
        up = lambda p: p[:, 1] > .55
        strip = lambda z0, z1, w=.055: (lambda u, v: np.maximum(u - w, np.maximum(z0 - v, v - z1)))
        self.decal(strip(1.03, 2.03), up, XZ, 'amber', .0025, g); self.decal(strip(-.76, .04), lambda p: p[:, 1] > 1.18, XZ, 'amber', .0025, g)
        roof = self.y_top(0, -.36); self.add('dark', blob((0, roof + .022, -.36), (.44, .022, .085), 6, (10, 24)), g); self.add('beacon', blob((.255, roof + .072, -.36), (.165, .040, .062), 5, (12, 20)), g)
        self.add('white', blob((0, roof + .066, -.36), (.080, .032, .058), 6, (8, 16)), g)
        # Pinna centrale dal tetto alla coda.
        ridge = [(z, self.y_top(0, z)) for z in np.linspace(-.82, -2.02, 14)]
        fin = [(z, y - .01) for z, y in ridge] + [(z, y + .125 * smooth(-.80, -1.75, z) + .008) for z, y in ridge[::-1]]
        self.add('carbon', self.slab(polygon(fin), 0, .012), g)
        self.splitter(g, 'carbon', .110, .110, .84, rods=2); self.skirt(g, 'carbon', .070, (.110, .150)); self.diffuser(g, 'carbon', .60, .14, 5, .09)
        for y, z in ((.330, 1.88), (.430, 1.83)):
            x = self.x_side(y, z); rows = [[(x - .04 + d * .13, y + .045 * k + d * .012, z + .13 - .26 * k) for d in (0, .5, 1)] for k in np.linspace(0, 1, 6)]; self.add('carbon', grid(np.array(rows)), g)

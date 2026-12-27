"""Grillo: compatta sportiva a cinque porte, parafanghi larghi e lama nel paraurti."""
from interior import *

class Grillo(Cabin):
    id = 'grillo'; tail_z = 1.72; scale = .92
    axles = (1.335, -1.335); radius = (.327, .327); arch = (.362, .362); wheel_out = (.922, .912); tyre = (.245, .245)
    half = .876; shoulder = .86; slope = -.024; tumble = (.22, 1.6); k_top = .075; k_tail = .045
    crown = (.050, .78, 2.4)
    flare_f = (.062, .43, .64, .90); flare_r = (.052, .50, .66, .96)
    nose_plan = (.070, .36, .56, 2.1); tail_plan = (.045, .28, .60, 2.1)
    cabin = dict(lean=.175, base=1.04, span=.36, front=.16, back=.08, crown=.030, k=.065, fade=(.4, -1.75)); blend = .025
    seat_at = (.370, .57, .10); floor_y = .54; belt_y = .990; dash = (.92, .970, .50); dash_w = .88; wheel_at = (.370, .890, .385); hoop_z = -.47
    screen = ((.64, 1.015, .82), (.50, 1.345, .12)); stay = (.50, .995, -1.56); bench = (-.86, -1.13, .66); shelf = (-1.18, -1.84, 1.010); cards = (-1.70, .98)
    grip = (.58, -1.50, 1.60); eye_z = 1.12; beam = (.64, .72, 2.22)
    hood = staticmethod(spline([(2.27, .690), (2.20, .775), (2.05, .832), (1.80, .885), (1.335, .945), (1.1, .975), (.9, .990), (0, .985), (-.8, 1.012), (-1.4, 1.030), (-2.1, 1.030)]))
    nose = staticmethod(spline([(.15, 2.13), (.24, 2.205), (.38, 2.248), (.54, 2.258), (.68, 2.240), (.78, 2.185), (.88, 2.06), (1.0, 1.85)]))
    tail = staticmethod(spline([(.15, 1.98), (.28, 2.060), (.44, 2.100), (.62, 2.104), (.78, 2.070), (.90, 2.050), (1.02, 2.010), (1.1, 1.95)]))
    roof = staticmethod(spline([(1.30, .87), (1.08, .965), (.80, 1.100), (.50, 1.250), (.25, 1.350), (.0, 1.408), (-.3, 1.434), (-.7, 1.430), (-1.1, 1.396), (-1.45, 1.335), (-1.66, 1.275), (-1.80, 1.150), (-1.93, 1.010), (-2.0, .92)]))
    belt = staticmethod(spline([(1.1, .67), (.6, .735), (0, .775), (-.6, .778), (-1.2, .745), (-1.7, .665), (-2.0, .60)]))
    _side = staticmethod(spline([(.15, -.055), (.21, -.014), (.28, 0), (.42, -.032), (.58, -.026), (.74, -.006), (.86, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.022 * smooth(.9, 2.1, np.abs(z))
    def extra_top(self, x, z): return .012 * (1 - smooth(.40, .48, x)) * smooth(1.0, 1.3, z)
    lids = {'hood': (polygon([(-1, 1.04), (.60, 1.04), (.66, 1.40), (.60, 1.85), (.44, 2.07), (-1, 2.10)], .03), .78),
            'roof': (polygon([(-1, -1.42), (.44, -1.42), (.52, -1.0), (.52, .02), (.38, .10), (-1, .15)], .03), 1.28)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.5), (lambda p: p[:, 2] < -1.45), (lambda p: (p[:, 0] > .5) & (np.abs(p[:, 2]) < 1.9))
        # Fari larghi uniti alla mascherina, firma luminosa a C che scende nel paraurti.
        self.recess(polygon([(-1, .612), (-1, .760), (.405, .760), (.418, .720), (.385, .640), (.310, .612)], .014), front, .045, 'grille', .010)
        self.slats((.660, .695, .730), 0, .375)
        m = self.lens(polygon([(.408, .655), (.428, .745), (.520, .775), (.700, .805), (.875, .825), (.885, .765), (.835, .690), (.620, .645)], .014), front)
        m = self.bar(m, polygon([(.425, .664), (.430, .683), (.620, .673), (.790, .706), (.850, .770), (.868, .760), (.815, .690), (.625, .653)], .003))
        m = self.ring(m, .560, .725, .040, (.9, 1), .14, 'chrome', eye=.6); m = self.ring(m, .700, .755, .038, (.9, 1), .14, 'chrome', eye=.6); self.add('dark', m)
        hook = polygon([(.812, .676), (.838, .684), (.838, .580), (.770, .500), (.590, .480), (.590, .508), (.755, .528), (.812, .592)], .006)
        self.inset(lambda u, v: hook(u, v) - .010, front, XY, 'black', .004); self.decal(hook, front, XY, 'glow', .003, fine=2)
        self.recess(polygon([(-1, .245), (-1, .440), (.46, .440), (.545, .375), (.500, .245)], .014), front, .07, 'grille')
        self.recess(polygon([(.620, .245), (.610, .400), (.680, .455), (.830, .460), (.850, .390), (.800, .245)], .016), front, .045, 'black')
        for i in range(3):
            for j in range(3):
                if (i + j) % 2 == 0: x, y = .665 + i * .042, .300 + j * .042; self.add('lens', box((.036, .036, .02), (x, y, self.z_face(x, y, 1) - .034)))
        self.inset(polygon([(-1, .195), (-1, .240), (.86, .240), (.90, .310), (.96, .310), (.96, .195)], .006), front, XY, 'silver')
        # Coda: fanali sottili che corrono verso il centro, estrattore grande con scarico centrale.
        m = self.lens(polygon([(.150, .915), (.150, .955), (.480, .985), (.700, 1.010), (.93, 1.020), (.93, .900), (.800, .860), (.560, .885)], .010), rear)
        m = self.bar(m, polygon([(.170, .927), (.170, .940), (.560, .968), (.800, .985), (.850, .975), (.840, .905), (.790, .885), (.600, .905), (.600, .920), (.785, .905), (.815, .920), (.820, .960), (.560, .950)], .003), 'redglow'); self.add('red', m)
        self.recess(polygon([(-1, .690), (-1, .840), (.310, .840), (.290, .690)], .014), rear, .020, 'black'); self.plate(.765, gap=-.016)
        self.inset(polygon([(-1, 0), (-1, .415), (.50, .415), (.60, .340), (.640, .250), (.70, 0)], .012), rear, XY, 'black')
        self.inset(polygon([(.66, .43), (.66, .465), (.86, .485), (.86, .450)], .004), rear, XY, 'red')
        for x in (.20, .36, .50): self.add('dark', box((.012, .14, .16), (x, .275, -2.02)))
        self.sills(.225, 'lower')
        # Sfogo dietro la ruota anteriore, cinque porte.
        self.inset(polygon([(.945, .430), (.965, .700), (.915, .735), (.880, .720), (.850, .440)], .012), side, ZY, 'black', .020)
        self.seam(polygon([(.780, .260), (.840, .52), (.800, .86), (.62, 1.5), (-.375, 1.5), (-.375, .260)], .03), side, ZY)
        self.seam(polygon([(-.380, .260), (-.380, 1.5), (-1.35, 1.5), (-1.30, 1.02), (-1.17, .82), (-.98, .60), (-.86, .260)], .03), side, ZY)
        self.seam(polygon([(-1, 1.02), (.62, 1.02), (.685, 1.40), (.625, 1.87), (.46, 2.085), (-1, 2.115)], .03), lambda p: (p[:, 1] > .775) & (p[:, 2] > .8), XZ)
        self.seam(polygon([(-1, .580), (.50, .580), (.560, .80), (.600, 1.02), (.62, 1.28), (.50, 1.36), (-1, 1.37)], .03), rear, XY)
        self.window(polygon([(.640, 1.010), (.350, 1.145), (.100, 1.250), (-.120, 1.322), (-.380, 1.360), (-.750, 1.360), (-1.050, 1.330), (-1.280, 1.270), (-1.420, 1.190), (-1.300, 1.110), (-1.050, 1.055), (-.4, 1.025)], .012), lambda p: (p[:, 0] > .42) & (p[:, 1] > .95), ZY, .013, [(-.385, -.05, .030), (-1.10, -.45, .016)])
        self.window(polygon([(-1, .85), (-1, 1.362), (.20, 1.360), (.48, 1.342), (.545, 1.315), (.700, 1.0), (.700, .85)], .02), lambda p: (p[:, 2] > -.05) & (p[:, 2] < 1.4), XY)
        self.window(polygon([(-1, 1.050), (-1, 1.268), (.30, 1.262), (.500, 1.235), (.605, 1.085), (.585, 1.050)], .02), lambda p: (p[:, 2] < -1.50), XY)
        self.mirror((.945, 1.075, .56), (.098, .064, .062)); self.handle(.875, -.22); self.handle(.900, -1.06)
        self.floor(.50, -1.92, 2.0)
        self.cockpit()

    def options(self):
        self.lip('wing_stock', .54, -1.810, .012, .26, y=1.300, curve=-.02, tip=.75, drop=.045, slope=.24)
        self.lip('wing_duck', .57, -1.920, .050, .38, y=1.302, curve=-.02, tip=.75, drop=.055, slope=.14, mat='lower')
        self.gt_wing(.74, 1.530, -1.68, feet=(.42, -1.44))
        self.vents([(.36, 1.45, .11, .10)]); self.scoop(1.62, .50, .22, .070, 'engine2'); self.scoop(1.68, .62, .29, .100, 'engine3')
        for level, r in enumerate((.044, .052, .058, .048)): self.pipes(level, (.055, .165) if level == 3 else (.066,), .290, r, squash=.85)
        self.cooler(.45, .262, .425, .055, hook=(.40, .300))
        self.postina()

    def postina(self):
        """Kit della Postina: rally d'altri tempi, fari supplementari, strisce e portapacchi con la posta."""
        g = 'kit'; self.arch_flares(g, 'dark', (.045, .050), (.062, .066), bolts=True)
        flank = lambda p: (p[:, 0] > .4) & (np.abs(p[:, 2]) < 1.9)
        clear = lambda u, v: np.minimum(np.hypot(u - 1.335, v - .327), np.hypot(u + 1.335, v - .327)) - .432
        self.decal(lambda u, v: np.maximum(np.maximum(.560 - v, v - .640), -clear(u, v)), flank, ZY, 'dark', .0025, g)
        self.pinstripe(.670, lambda p: flank(p) & (clear(p[:, 2], p[:, 1]) > 0), .008, 'dark', g)
        for x, r in ((.17, .098), (.40, .098)):
            y = .600; z = self.z_face(x, y, 1) + .075
            self.add('dark', lathe_z([(-.08, .03), (-.07, .075), (0, r), (.02, r)], (x, y, z), 26), g); self.add('chrome', lathe_z([(.02, r), (.026, r * .97), (.020, r * .88)], (x, y, z), 26), g); self.add('spot', lathe_z([(.018, r * .88), (.028, r * .5), (.031, 0)], (x, y, z), 26), g)
        z = self.z_face(.4, .48, 1) + .05; self.add('metal', tube([(0, .485, z + .02), (.52, .485, z), (.60, .47, z - .09)], .014), g)
        # Portapacchi.
        roof = lambda x, zz: self.y_top(x, zz) + .065
        for x in (.0, .16, .32, .48): self.add('metal', tube([(x, roof(min(x, .40), zz) + (.0 if x < .4 else .03), zz) for zz in (.02, -.3, -.7, -1.1)], .010, 8), g)
        for zz in (.02, -.54, -1.1): self.add('metal', tube([(x, roof(min(x, .40), zz), zz) for x in (0, .2, .40)] + [(.50, roof(.40, zz) + .0, zz), (.56, roof(.40, zz) - .10, zz)], .011, 8), g)
        r = self.y_top(0, -.6) + .078; self.add('seat', blob((.10, r + .080, -.62), (.24, .085, .20), 5), g); self.add('accent', blob((.30, r + .055, -.28), (.10, .055, .12), 6), g)
        for zz in (-.70, -.54): self.add('dark', tube([(.10 + .245 * np.cos(a), r + .082 + .090 * np.sin(a), zz) for a in np.linspace(0, np.pi, 11)], .007, 6), g)
        self.add('dark', self.mudflap(-1.335 - .375, .20), g)

    def mudflap(self, z, y): return box((.21, .22, .012), (.80, y, z))

"""Falena: coupé 2+2 leggera, cofano basso e fari a freccia."""
from interior import *

class Falena(Cabin):
    id = 'falena'; tail_z = 1.78; scale = .98
    axles = (1.285, -1.285); radius = (.313, .313); arch = (.349, .349); wheel_out = (.868, .878); tyre = (.215, .215)
    half = .848; shoulder = .76; slope = -.020; tumble = (.25, 1.5); k_top = .065
    crown = (.030, .75, 2.6); crest_f = (.062, .665, .150, 1.27, .62); crest_r = (.030, .70, .17, -1.30, .55)
    flare_f = (.044, .42, .56, .82); flare_r = (.052, .50, .62, .92)
    nose_plan = (.095, .40, .50, 2.1); tail_plan = (.060, .32, .56, 2.1)
    cabin = dict(lean=.185, base=.92, span=.36, front=.17, back=.13, crown=.032, k=.055, fade=(.2, -1.35))
    seat_at = (.345, .44, -.06); floor_y = .42; belt_y = .905; dash = (.76, .885, .38); wheel_at = (.345, .800, .265); hoop_z = -.72
    screen = ((.60, .930, .66), (.49, 1.215, -.06)); stay = (.44, .905, -1.45); bench = (-.95, -1.17, .52); shelf = (-1.20, -1.72, .945); cards = (-1.25, .84)
    grip = (.50, -1.50, 1.40); eye_z = .92; beam = (.62, .64, 2.12)
    hood = staticmethod(spline([(2.13, .600), (2.05, .665), (1.90, .722), (1.60, .782), (1.285, .822), (.95, .862), (.75, .890), (0, .895), (-.8, .925), (-1.3, .953), (-1.7, .970), (-2.0, .980), (-2.12, .992)]))
    nose = staticmethod(spline([(.15, 2.02), (.23, 2.085), (.36, 2.125), (.48, 2.130), (.57, 2.110), (.65, 2.055), (.73, 1.95), (.85, 1.75)]))
    tail = staticmethod(spline([(.15, 1.96), (.28, 2.045), (.45, 2.095), (.60, 2.105), (.72, 2.085), (.80, 2.055), (.90, 2.060), (1.0, 2.095)]))
    roof = staticmethod(spline([(.98, .84), (.80, .912), (.55, 1.018), (.25, 1.138), (.0, 1.226), (-.2, 1.268), (-.4, 1.284), (-.6, 1.278), (-.85, 1.245), (-1.1, 1.188), (-1.4, 1.100), (-1.65, 1.020), (-1.85, .955)]))
    belt = staticmethod(spline([(.9, .67), (.4, .715), (0, .742), (-.5, .750), (-1.0, .730), (-1.4, .680), (-1.9, .58)]))
    _side = staticmethod(spline([(.15, -.060), (.21, -.018), (.28, -.004), (.42, -.030), (.56, -.024), (.68, -.004), (.76, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.030 * smooth(.6, 1.9, np.abs(z)) - .010 * smooth(-.2, .5, z)
    def extra_top(self, x, z): return -.014 * (1 - smooth(.12, .34, x)) * smooth(.9, 1.5, z)
    lids = {'hood': (polygon([(-1, .84), (.53, .84), (.56, 1.3), (.50, 1.75), (.30, 1.97), (-1, 1.99)], .02), .64),
            'roof': (polygon([(-1, -.98), (.40, -.98), (.50, -.75), (.50, -.10), (.36, -.02), (-1, .04)], .02), 1.12),
            'trunk': (polygon([(-1, -1.72), (.60, -1.72), (.60, -2.3), (-1, -2.3)], .02), .925)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.45), (lambda p: p[:, 2] < -1.65), (lambda p: (p[:, 0] > .5) & (np.abs(p[:, 2]) < 1.9))
        # Bocca larga a trapezio, angoli neri con il fendinebbia, fari a freccia.
        self.recess(polygon([(-.5, .218), (-.5, .440), (.370, .440), (.440, .395), (.545, .275), (.525, .218)], .014), front, .07, 'grille', .012)
        self.slats((.285, .345), 0, .475)
        self.recess(polygon([(.585, .245), (.565, .340), (.610, .435), (.735, .470), (.785, .440), (.775, .330), (.735, .245)], .016), front, .045, 'black')
        self.add('lens', lathe_z([(0, .036), (.006, .030), (.008, 0)], (.685, .335, self.z_face(.685, .335, 1) - .035), 20)); self.add('chrome', lathe_z([(-.01, .043), (.006, .043), (.008, .036)], (.685, .335, self.z_face(.685, .335, 1) - .035), 20))
        lamp = polygon([(.385, .560), (.430, .628), (.560, .690), (.720, .738), (.835, .752), (.838, .690), (.775, .615), (.640, .560)], .012)
        m = self.lens(lamp, front)
        m = self.bar(m, polygon([(.415, .572), (.630, .576), (.748, .620), (.806, .690), (.793, .694), (.735, .634), (.625, .592), (.425, .588)], .003))
        m = self.ring(m, .600, .640, .042, (.86, 1.1), .16, 'chrome', eye=.62); m = self.ring(m, .715, .678, .034, (.86, 1.1), .16, 'chrome', eye=.55)
        self.add('dark', m)
        # Coda: fanali avvolgenti con il cerchio luminoso, targa bassa, estrattore.
        m = self.lens(polygon([(.405, .775), (.385, .845), (.440, .900), (.600, .925), (.90, .925), (.90, .772), (.700, .752), (.500, .752)], .018), rear)
        m = self.ring(m, .660, .842, .062, (1, 1), .26, 'redglow', 'red', .42)
        self.add('red', m)
        self.recess(polygon([(-.4, .555), (-.4, .710), (.255, .710), (.285, .690), (.245, .555)], .012), rear, .022, 'black'); self.plate(.632, gap=-.018)
        self.inset(polygon([(-1, 0), (-1, .335), (.48, .335), (.62, .285), (.70, .20), (.70, 0)], .01), rear, XY, 'black')
        self.inset(polygon([(.665, .39), (.665, .425), (.80, .455), (.80, .42)], .004), rear, XY, 'red')
        self.sills(.232, 'lower')
        # Sfogo sul parafango e fughe.
        self.inset(polygon([(.965, .660), (.945, .735), (.775, .715), (.745, .690)], .006), side, ZY, 'black', .012)
        self.seam(polygon([(.690, .255), (.735, .48), (.715, .72), (.60, 1.1), (-.62, 1.1), (-.615, .90), (-.68, .74), (-.62, .50), (-.50, .255)], .03), side, ZY)
        self.seam(polygon([(-1, .80), (.56, .80), (.60, 1.3), (.555, 1.72), (.34, 1.955), (-1, 1.985)], .03), lambda p: (p[:, 1] > .62) & (p[:, 2] > .5), XZ)
        self.seam(polygon([(-1, -1.66), (.62, -1.66), (.64, -2.6), (-1, -2.6)], .02), lambda p: (p[:, 1] > .925) & (p[:, 2] < -1.5), XZ)
        self.seam(polygon([(-1, .520), (.36, .520), (.40, .76), (.40, 1.3), (-1, 1.3)], .02), lambda p: (p[:, 2] < -1.7) & (p[:, 1] < .93), XY)
        self.seam(polygon([(1.69, .1), (1.69, .46), (1.62, .64), (3, .64), (3, .1)], .02), lambda p: (p[:, 0] > .60) & (p[:, 2] > 1.4), ZY)
        self.seam(polygon([(-1.69, .1), (-1.69, .55), (-1.78, .765), (-3, .765), (-3, .1)], .02), lambda p: (p[:, 0] > .55) & (p[:, 2] < -1.5), ZY)
        # Vetri.
        self.window(polygon([(.545, .925), (.300, 1.030), (.060, 1.122), (-.150, 1.178), (-.350, 1.204), (-.560, 1.204), (-.780, 1.176), (-.980, 1.124), (-1.170, 1.050), (-1.275, .995), (-1.200, .968), (-.900, .945), (0, .925)], .010), lambda p: (p[:, 0] > .42) & (p[:, 1] > .88), ZY, .013, [(-.655, -.10, .017)])
        self.window(polygon([(-1, .84), (-1, 1.236), (.12, 1.234), (.38, 1.222), (.495, 1.200), (.655, .905), (.655, .84)], .02), lambda p: (p[:, 2] > -.25) & (p[:, 2] < 1.1), XY)
        self.window(polygon([(-1, 1.012), (-1, 1.210), (.26, 1.205), (.400, 1.182), (.545, 1.040), (.520, 1.012)], .02), lambda p: (p[:, 2] < -.80) & (p[:, 2] > -1.8), XY)
        self.mirror((.905, .975, .50), (.092, .058, .058)); self.handle(.785, -.47)
        self.floor(.50, -1.95, 1.90)
        self.cockpit()

    def options(self):
        self.lip('wing_stock', .62, -2.085, .034, .12, 'lower')
        self.lip('wing_duck', .60, -2.075, .100, .26)
        self.gt_wing(.76, 1.235, -1.99, feet=(.44, -1.88))
        self.vents([(.30, 1.22, .10, .10)]); self.scoop(1.45, .48, .20, .070, 'engine2'); self.scoop(1.50, .60, .27, .100, 'engine3')
        for level, r in enumerate((.036, .043, .050, .050)): self.pipes(level, (.50, .61) if level == 3 else (.56,), .265, r)
        self.cooler(.44, .240, .415, .055, hook=(.40, .285))
        self.zio()

    def zio(self):
        """Kit dello Zio: com'era quella notte. Strisce, fanaleria da rally e specchietti grandi sui parafanghi."""
        g = 'kit'; self.arch_flares(g, 'dark', (.050, .056), (.070, .076), bolts=True)
        up = lambda p: p[:, 1] > .55
        twin = lambda z0, z1: (lambda u, v: np.maximum(np.maximum(.045 - u, u - .165), np.maximum(z0 - v, v - z1)))
        self.decal(twin(.84, 2.02), up, XZ, 'accent', .0025, g); self.decal(twin(-.92, -.02), lambda p: p[:, 1] > 1.10, XZ, 'accent', .0025, g)
        # Quattro fari su una barra, il più grande al centro.
        for x, r in ((.15, .100), (.39, .088)):
            y = .560; z = self.z_face(x, y, 1) + .085
            self.add('chrome', lathe_z([(-.09, .03), (-.075, .075), (0, r), (.022, r), (.028, r * .96), (.020, r * .88)], (x, y, z), 26), g); self.add('spot', lathe_z([(.018, r * .88), (.030, r * .5), (.034, 0)], (x, y, z), 26), g)
        z = self.z_face(.4, .44, 1) + .055; self.add('metal', tube([(0, .440, z + .02), (.50, .440, z), (.60, .425, z - .10)], .015), g)
        # Specchietti da parafango: chi li ha montati aveva capito dove guardare.
        x, z = .690, 1.02; y = self.y_top(x, z); self.add('chrome', tube([(x, y - .01, z), (x + .02, y + .085, z + .02)], .010, 8), g); self.add('chrome', blob((x + .025, y + .130, z + .02), (.082, .054, .040), 3), g)
        self.skirt(g, 'dark', .055, (.120, .160)); self.splitter(g, 'dark', .120, .070, .78)
        self.add('dark', box((.21, .23, .012), (.80, .20, -1.285 - .375)), g)

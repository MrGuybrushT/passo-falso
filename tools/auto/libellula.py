"""Libellula: spider minuscola a motore centrale, parafanghi alti e porte basse."""
from interior import *

class Libellula(Cabin):
    id = 'libellula'; tail_z = 1.4
    axles = (1.150, -1.150); radius = (.299, .317); arch = (.336, .354); wheel_out = (.825, .866); tyre = (.180, .225)
    half = .792; shoulder = .66; slope = -.030; tumble = (.22, 1.5); bottom = .135; k_top = .085; k_nose = .085; k_tail = .040
    crown = (.030, .75, 2.4); crest_f = (.140, .645, .175, 1.10, .58); crest_r = (.045, .680, .190, -.98, .50)
    flare_f = (.040, .42, .56, .82); flare_r = (.074, .52, .66, .92)
    nose_plan = (.110, .46, .42, 2.1); tail_plan = (.055, .34, .54, 2.1)
    grip = (.45, -1.25, 1.10); fine = (.024, 124, 56); eye_z = .72; beam = (.60, .66, 1.72)
    screen_top = (1.085, .02)
    seat_at = (.300, .37, -.02); seat_size = .86; hoop_z = -.47; floor_y = .30; bulkhead = -.46; dash = (.42, .74, .25)
    hood = staticmethod(spline([(1.90, .445), (1.83, .515), (1.70, .572), (1.45, .628), (1.15, .672), (.90, .712), (.70, .752), (.52, .772), (.30, .752), (-.30, .768), (-.55, .820), (-.85, .862), (-1.3, .870), (-1.65, .872), (-1.90, .885)]))
    nose = staticmethod(spline([(.12, 1.72), (.19, 1.810), (.29, 1.872), (.40, 1.890), (.49, 1.868), (.58, 1.790), (.68, 1.640), (.80, 1.43), (.95, 1.12)]))
    tail = staticmethod(spline([(.13, 1.66), (.24, 1.745), (.38, 1.800), (.55, 1.840), (.72, 1.858), (.84, 1.872), (.95, 1.900)]))
    _side = staticmethod(spline([(.12, -.070), (.18, -.022), (.25, 0), (.38, -.010), (.52, -.006), (.66, 0)]))
    def side(self, y): return self._side(y)
    def plan(self, z): return -.022 * smooth(.9, 1.8, np.abs(z)) - .012 * bump(z, .15, .6)
    def extra_w(self, y, z): return -.075 * bump(y, .600, .125) * smooth(.55, -.10, z) * smooth(-.78, -.40, z)
    def extra_top(self, x, z):
        # Pinne dietro ai sedili che scendono verso la coda.
        return .205 * bump(x, .40, .205, 4) * smooth(-.40, -.50, z) * (1 - smooth(-.52, -1.42, z)) - .012 * (1 - smooth(.18, .42, x)) * smooth(.8, 1.3, z)
    lids = {'hood': (polygon([(-1, .80), (.40, .80), (.46, 1.05), (.36, 1.52), (-1, 1.62)], .04), .50),
            'roof': (polygon([(-1, -.62), (-1, -.46), (.58, -.46), (.58, -.62)], .01), .80),
            'trunk': (polygon([(-1, -1.42), (.62, -1.42), (.60, -2.2), (-1, -2.2)], .03), .84)}

    def details(self):
        front, rear, side = (lambda p: p[:, 2] > 1.05), (lambda p: p[:, 2] < -1.45), (lambda p: (p[:, 0] > .5) & (np.abs(p[:, 2]) < 1.6))
        # Bocca ovale, due prese laterali, sfoghi del radiatore sul cofano.
        self.recess(oval(0, .325, .335, .078, square=2.6), front, .07, 'grille', .010)
        self.recess(polygon([(.440, .225), (.425, .320), (.530, .385), (.655, .385), (.670, .330), (.645, .225)], .030), front, .06, 'grille')
        self.inset(polygon([(.100, 1.050), (.115, 1.250), (.340, 1.190), (.395, .990)], .025), lambda p: (p[:, 1] > .5) & (p[:, 2] > .8), XZ, 'black', .022)
        for t in (.25, .5, .75): self.add('dark', tube([(x, self.y_top(x, 1.06 + .18 * t - (x - .1) * .22) - .010, 1.06 + .18 * t - (x - .1) * .22) for x in np.linspace(.115, .345, 5)], .006, 6))
        # Fari a goccia sul parafango, con i due cerchi dentro.
        m = self.lens(polygon([(.455, .590), (.480, .668), (.560, .738), (.665, .785), (.755, .795), (.790, .755), (.765, .670), (.690, .605), (.560, .565)], .030), front)
        m = self.ring(m, .670, .700, .060, (1, .95), .16, 'chrome', 'clear', .62); m = self.ring(m, .545, .638, .040, (1, .95), .16, 'chrome', 'clear', .60); self.add('dark', m)
        self.add('amber', blob((self.x_side(.52, 1.42), .52, 1.42), (.010, .014, .030), 3, (6, 12)))
        # Coda: quattro fanali tondi, griglia nera in mezzo, scarico centrale.
        self.recess(polygon([(-1, .560), (-1, .775), (.335, .775), (.350, .740), (.335, .560)], .02), rear, .030, 'grille'); self.plate(.660, gap=-.012)
        for x in (.440, .625):
            m = self.lens(oval(x, .700, .076, .076), rear); m = self.ring(m, x, .700, .067, (1, 1), .22, 'redglow' if x > .5 else 'clear', 'red' if x > .5 else 'amber', .42); self.add('chrome', m)
        self.inset(polygon([(-1, 0), (-1, .340), (.42, .340), (.55, .270), (.62, 0)], .012), rear, XY, 'black')
        for x in (.18, .34, .48): self.add('dark', box((.010, .13, .20), (x, .235, -1.72)))
        self.sills(.185, 'lower')
        # Presa del motore dove finisce l'incavo della porta, tagli delle porte.
        self.inset(polygon([(-.440, .490), (-.480, .690), (-.620, .725), (-.640, .520), (-.560, .470)], .03), side, ZY, 'grille', .045)
        self.seam(polygon([(.560, .230), (.600, .45), (.580, .68), (.50, 1.0), (-.360, 1.0), (-.390, .70), (-.340, .42), (-.24, .230)], .04), side, ZY)
        self.seam(polygon([(-1, .76), (.43, .76), (.49, 1.05), (.385, 1.54), (-1, 1.65)], .04), lambda p: (p[:, 1] > .50) & (p[:, 2] > .6), XZ)
        self.seam(polygon([(-1, -.63), (.66, -.63), (.72, -1.0), (.66, -1.72), (-1, -1.76)], .04), lambda p: (p[:, 1] > .76) & (p[:, 2] < -.4), XZ)
        # Coperchio del motore a lamelle.
        self.inset(polygon([(-1, -.66), (.205, -.66), (.205, -1.36), (-1, -1.36)], .015), lambda p: (p[:, 1] > .76) & (p[:, 2] < -.4), XZ, 'black', .012)
        for z in np.linspace(-.76, -1.28, 6): self.add('dark', tilt(box((.19, .008, .075), (.095, self.hood(z) + .004, z)), .35, (0, self.hood(z) + .004, z)))
        self.cockpit(); self.mirror((.830, .900, .46), (.080, .052, .055), foot=False); self.add('black', tube([(.700, .770, .44), (.755, .830, .45), (.800, .870, .455)], .016, 8)); self.floor(.52, -1.6, 1.5, (.20, .42))

    def cockpit(self):
        hole = polygon([(-1, .36), (.40, .36), (.545, .28), (.600, .05), (.600, -.33), (.560, -.44), (-1, -.44)], .05)
        _, self.skin, seg = self.cut(self.skin, hole, lambda p: (p[:, 1] > .55) & (np.abs(p[:, 2]) < .7), XZ)
        self.add('black', wall(seg, [0, -.030, 0])); self.add('dark', wall(seg + [0, -.030, 0], [0, -.42, 0]))
        self.add('dark', box((.56, .02, .95), (.28, .30, -.05))); self.add('dark', blob((.0, .40, -.02), (.09, .12, .45), 6))
        # Plancia, sedili di serie, volante a sinistra.
        self.add('black', blob((0, .665, .36), (.585, .075, .11), 5, (12, 40)))
        for m, c, r, e in (('seat', (.300, .400, -.10), (.205, .075, .24), 4), ('seat', (.300, .620, -.345), (.205, .270, .070), 4.5), ('seat', (.300, .905, -.385), (.115, .085, .050), 4)):
            b = blob(c, r, e, (14, 24)); self.add(m, tilt(b, .16, (0, .40, -.30)) if c[1] > .5 else b, 'trim')
        for s in (-1, 1): self.add('dark', blob((.300 + s * .185, .560, -.300), (.030, .20, .075), 3, (10, 14)), 'trim')
        t = np.linspace(0, 2 * np.pi, 29); self.wheel_at = (.300, .735, .16)
        ring = np.c_[.300 + .155 * np.cos(t), .735 + .150 * np.sin(t), .165 - .150 * np.sin(t) * .38]; self.add('steer', tube(ring, .013, 8), 'base', True)
        self.add('steer', box((.28, .024, .016), (.300, .735, .165)), 'base', True); self.add('steer', tube([(.300, .735, .165), (.300, .69, .32)], .020, 8), 'base', True)
        # Parabrezza curvo: da base a cornice.
        u = np.linspace(0, 1, 18); yt, zt = self.screen_top
        base = np.c_[.640 * u, [self.y_top(.640 * k, .640 - .30 * k ** 2) - .008 for k in u], .640 - .30 * u ** 2]
        top = np.c_[.520 * u, yt - .035 * u ** 2.5, zt + .06 - .13 * u ** 2]
        v = np.linspace(0, 1, 7)[:, None, None]; g = base * (1 - v) + top * v; g[..., 1] += .014 * np.sin(np.pi * v[..., 0]); self.add('screen', grid(g))
        self.add('black', tube(top, .016, 8)); self.add('paint', tube([base[-1] * (1 - k) + top[-1] * k + [0, .014 * np.sin(np.pi * k), 0] for k in np.linspace(0, 1, 8)], .019, 8)); self.add('black', tube(base + [0, .004, 0], .010, 6))
        # Roll-bar.
        self.add('black', tube([(0, .985, -.475), (.44, .985, -.475), (.52, .955, -.475), (.560, .88, -.475), (.570, .74, -.475)], .026, 10), 'trim')
        self.add('screen', self.slab_z(polygon([(-1, .80), (-1, .972), (.20, .972), (.20, .80)], .01), -.480), 'trim')
        self.race_seats(); self.cage()

    def cage(self):
        """Cellula esterna: non c'è un tetto a cui adattarsi, quindi i tubi si danno a misura."""
        z = self.hoop_z; bar = lambda points, r=.019, once=False, radius=.11: self.pipe(points, r, once, radius, None)
        deck = lambda x, z: (x, self.y_top(x, z) + .004, z)
        # Arco alto sopra i caschi, diagonale, barra delle cinture.
        bar([(0, 1.215, z), (.47, 1.215, z), (.565, .92, z), (.570, .66, z)], .022)
        bar([(.44, 1.195, z), (-.560, .74, z)], .018, True); bar([(0, .795, z), (.565, .795, z)], .018)
        # Puntoni sul cofano motore, dentro le pinne, con le piastre d'appoggio.
        foot = deck(.235, -1.16); bar([(.40, 1.205, z - .01), foot], .018); self.add('cage', blob(foot, (.040, .008, .045), 5, (6, 14)), 'cage')
        # Laterali: dall'arco alla base del parabrezza, e barra bassa sulla porta.
        bar([(.560, .930, z), (.560, .850, -.10), (.575, .700, .26)], .018); bar([(.567, .70, z), (.572, .60, -.08), (.578, .58, .28)], .018)

    def slab_z(self, poly, z):
        xs, ys = np.arange(0, .7, .02), np.arange(.7, 1.1, .02); p = np.stack(np.broadcast_arrays(xs[None, :], ys[:, None], z), -1)
        face, _, _ = split(grid(p), poly(*np.stack(np.broadcast_arrays(xs[None, :], ys[:, None]), -1).reshape(-1, 2).T)); return face

    def options(self):
        self.lip('wing_stock', .66, -1.885, .012, .10)
        self.lip('wing_duck', .66, -1.895, .085, .26)
        self.gt_wing(.74, 1.080, -1.75, chord=.25, feet=(.42, -1.62))
        self.vents([(.33, -1.52, .10, .07)]); self.scoop(-.66, .60, .19, .060, 'engine2'); self.scoop(-.62, .72, .20, .095, 'engine3')
        for level, r in enumerate((.040, .046, .040, .046)): self.pipes(level, (.055,) if level > 1 else (.0,), .270, r)
        self.cooler(.27, .275, .375, .055, hook=(.36, .240))
        self.frontaliere()

    def frontaliere(self):
        """Kit del Frontaliere: barchetta da corsa, doppia striscia, alette e fondo in carbonio."""
        g = 'kit'; self.arch_flares(g, 'paint', (.034, .040), (.055, .060))
        up = lambda p: p[:, 1] > .42
        stripe = lambda a, b, z0, z1: (lambda u, v: np.maximum(np.maximum(a - u, u - b), np.maximum(z0 - v, v - z1)))
        self.decal(stripe(.050, .185, .66, 1.80), up, XZ, 'white', .0022, g, 1); self.decal(stripe(.050, .185, -1.86, -1.39), lambda p: p[:, 1] > .80, XZ, 'white', .0022, g, 1)
        self.decal(oval(-.02, .47, .165, .165), lambda p: (p[:, 0] > .4), ZY, 'white', .003, g)
        self.splitter(g, 'carbon', .115, .085, .80, rods=1); self.skirt(g, 'carbon', .055, (.105, .140)); self.diffuser(g, 'carbon', .50, .13, 4)
        for y, z in ((.360, 1.62), (.450, 1.56)):
            x = self.x_side(y, z); rows = [[(x - .03 + d * .12, y + .035 * k + d * .01, z + .11 - .22 * k) for d in (0, .5, 1)] for k in np.linspace(0, 1, 6)]; self.add('carbon', grid(np.array(rows)), g)

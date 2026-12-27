"""Abitacolo: plancia, sedili, pannelli e gabbia, adattati alla cabina di ogni auto.

Tre gruppi: `cabin` si vede sempre, `trim` è l'allestimento di serie, `cage` quello alleggerito al massimo.
"""
from carkit import *

def loft(rows, axis='y', n=26, e=2.6):
    """Imbottitura per sezioni: (x, y, z, semilarghezza, spessore, rilievo dei fianchi). `axis` è la direzione in cui si sale."""
    a = np.linspace(0, 2 * np.pi, n + 1); s = lambda v: np.sign(v) * np.abs(v) ** (2 / e); c, q = s(np.cos(a)), s(np.sin(a)); out = []
    for x, y, z, w, d, b in rows:
        lift = d * q + b * np.abs(c) ** 3 * (q > -.35)
        out.append(np.c_[x + w * c, np.full(n + 1, y), z + lift] if axis == 'y' else np.c_[x + w * c, y + lift, np.full(n + 1, z)])
    p = np.array(out); m = grid(p, True); mid = np.repeat(p[:, :-1].mean(1), n + 1, 0)
    if np.einsum('ij,ij->', m.n, m.p - mid) < 0: m.n = -m.n; m.f = m.f[:, ::-1]
    return m

def capped(rows, n=3, by=.5):
    """Arrotonda le due estremità di un'imbottitura."""
    rows = np.array(rows, float); ends = []
    for tip, near in ((rows[0], rows[1]), (rows[-1], rows[-2])):
        step = (tip - near)[:3]; step = step / np.linalg.norm(step); r = tip[4] * by; ring = []
        for t in np.linspace(0, np.pi / 2, n + 1)[1:]:
            k = np.cos(t); q = tip.copy(); q[:3] += step * r * np.sin(t); q[3] = tip[3] - r * (1 - k) if k > .01 else .001; q[4] = tip[4] * max(k, .02); q[5] *= k; ring.append(q)
        ends.append(ring)
    return [*ends[0][::-1], *rows, *ends[1]]

def curve(points, n=6, radius=.09):
    """Spezzata con le curve raccordate, come un tubo piegato a freddo."""
    q = np.asarray(points, float); out = [q[0]]
    for a, b, c in zip(q, q[1:], q[2:]):
        u, v = a - b, c - b; r = min(radius, np.linalg.norm(u) * .45, np.linalg.norm(v) * .45)
        s, t = b + u / np.linalg.norm(u) * r, b + v / np.linalg.norm(v) * r
        out += [(1 - k) ** 2 * s + 2 * k * (1 - k) * b + k * k * t for k in np.linspace(0, 1, n)]
    return np.array([*out, q[-1]])

class Cabin(Car):
    """Da mettere al posto di `Car` per le auto coi vetri trasparenti."""
    glazing = 'window'
    seat_at = (.355, .53, -.08)          # centro della seduta: x, quota, z
    seat_size = 1.0                      # grandezza dei gusci da corsa
    floor_y = .50                        # quota del pianale
    dash = (.74, .945, .36)              # attacco al parabrezza (z), quota del piano, z del bordo verso i sedili
    dash_w = .82                         # semilarghezza massima della plancia
    wheel_at = (.355, .865, .245)
    hoop_z = -.70                        # arco principale, subito dietro ai sedili
    screen = ((.60, .985, .62), (.50, 1.335, -.12))   # montante del parabrezza: base e cima
    stay = (.46, .96, -1.52)             # appoggio dei puntoni posteriori. None se dietro c'è la paratia
    bench = (-.98, -1.24, .60)           # divanetto: z della seduta, z dello schienale, quota. None se non c'è
    shelf = (-1.27, -1.78, .985)         # ripiano sotto il lunotto: da z a z, quota
    bulkhead = None                      # due posti secchi: z della paratia che chiude la cabina fino al tetto, al posto del ripiano
    cards = (-1.30, .84)                 # pannelli delle porte e dei fianchi, da z a z
    belt_y = .955

    # ------------------------------------------------------------ misure prese dalla cabina
    @property
    def back_z(self): return self.bulkhead or self.shelf[0]
    @property
    def rise(self): return self.belt_y - .955       # quanto la cintura è più alta di quella su cui è disegnata la gabbia
    @property
    def sill(self): return self.floor_y - .50

    def floor(self, w, z0, z1, y=(.24, .50)):
        super().floor(w, z0, z1, y, (self.back_z, self.dash[0] - .03, min(self.floor_y, y[1])))

    def tuck(self, points, gap):
        """Riporta dentro la cabina i punti che starebbero a meno di `gap` dalla pelle."""
        p = np.array(points, float)
        for _ in range(30):
            d = self.f(*p.T) + gap; out = d > 1e-4
            if not out.any(): break
            g = gradient(self.f, p[out]); mid = p[out, 0] < 1e-6; g[mid, 0] = 0; p[out] -= g * np.minimum(d[out], .02)[:, None]
        return p

    def inner(self, y, z, gap=.05): return self.x_side(y, z) - gap

    def pipe(self, points, r=.019, once=False, radius=.09, gap=.026, mat='cage'):
        """Tubo della gabbia. `gap` è la distanza dalla pelle; None per le auto scoperte, dove sporge."""
        q = curve(points, radius=radius)
        steps = np.maximum(1, np.ceil(np.linalg.norm(np.diff(q, axis=0), axis=1) / .11).astype(int))
        q = np.vstack([q[:1]] + [a + (b - a) * np.linspace(0, 1, k + 1)[1:, None] for a, b, k in zip(q, q[1:], steps)])
        self.add(mat, tube(q if gap is None else self.tuck(q, r + gap), r, 8), 'cage', once)

    # ------------------------------------------------------------ montaggio
    def cockpit(self):
        self.shell(); self.dashboard(); self.seats(); self.cage()

    def shell(self):
        g = 'cabin'; z0, z1 = self.cards
        # Cielo e montanti: la pelle della cabina, più in dentro, bucata dove ci sono i vetri.
        q = self.raw.p; roof, _, _ = split(self.raw, np.maximum.reduce([self.green(*q.T) - .12, self.belt_y - .015 - q[:, 1], q[:, 2] - self.dash[0] - .06, (self.bulkhead or self.shelf[1]) - .06 - q[:, 2]]))
        for edge, where in self.openings:
            ok = where(roof.p); d = edge(roof.p) + .006; _, roof, seg = split(roof, np.where(ok, d, np.maximum(np.abs(d), .02)))
            # Spalletta: chiude lo spazio fra rivestimento e lamiera attorno al vetro.
            if len(seg): n = gradient(self.f, seg.reshape(-1, 3)).reshape(-1, 2, 3); self.add('lining', wall(seg - n * .017, n[:, 0] * .018), g)
        self.add('lining', reduce(displaced(roof, -.016), 900), g)
        # Pannelli delle porte e dei fianchi, senza invadere i passaruota.
        # A maglia regolare: con triangoli grandi il pannello bucherebbe la portiera ammaccata.
        zs, ys = np.linspace(z0, z1, 32), np.linspace(.42 + self.sill, self.belt_y, 9); z, y = np.meshgrid(zs, ys)
        x = raycast(self.f, np.c_[0 * y.ravel(), y.ravel(), z.ravel()], np.tile([1., 0, 0], (y.size, 1)), 1.4)[:, 0].reshape(y.shape); card = grid(np.stack([x - .066, y, z], -1))
        gap = np.minimum(*(np.hypot(card.p[:, 2] - zc, card.p[:, 1] - r) - a for zc, r, a in zip(self.axles, self.radius, self.arch)))
        card, _, _ = split(card, .035 - gap); self.add('trim', card, g)
        # Passaruota posteriore visto da dentro.
        if not self.bulkhead:
            zc, rr, a = self.axles[1], self.radius[1], self.arch[1] + .045; t = np.linspace(0, np.pi, 15); x1 = self.wheel_out[1] - .34
            side = lambda y, z: self.inner(max(y, .45), z, .03)
            arc = np.array([[(side(rr + a * np.sin(k), zc + a * np.cos(k)) if x is None else x, min(rr + a * np.sin(k), self.shelf[2] - .02), zc + a * np.cos(k)) for k in t] for x in (x1, None)]); self.add('lining', grid(arc), g)
            self.add('lining', grid(np.stack([arc[0], arc[0] * [1, 0, 1] + [0, .45, 0]])), g)
        top = [(self.inner(self.belt_y - .012, z, .062), self.belt_y - .012, z) for z in np.linspace(z0, z1, 14)]
        self.add('trim', tube(top, .020, 6), g)
        dz = self.seat_at[2] + .08; arm = [(self.inner(.735 + self.rise, z, .075), .735 + self.rise + .02 * k, z) for k, z in enumerate(np.linspace(-.42 + dz, .26 + dz, 6))]
        self.add('trim', tube(arm, .030, 8), 'trim'); self.add('chrome', tube([(x - .031, y + .055, z) for x, y, z in arm[3:]], .008, 6), 'trim')
        # Fondo, paratia davanti ai piedi e ripiano posteriore.
        # Tutto a maglia fitta: un piano di due triangoli buca la portiera ammaccata.
        sheet = lambda at, ts, us=np.linspace(0, 1, 6): self.add('lining', grid(np.array([[at(u, t) for u in us] for t in ts])), g)
        sheet(lambda u, z: (u * self.inner(.52 + self.sill, z, .06), .515 + self.sill, z), np.linspace(self.dash[0] - .03, self.back_z, 14))
        across = lambda z, y0, y1: sheet(lambda u, y: (u * max(0, self.inner(y, z, .05)), y, z), np.linspace(y0, y1, 6))
        across(self.dash[0] - .03, self.floor_y, self.dash[1] - .015)
        if self.bulkhead: across(self.bulkhead, self.floor_y, self.y_top(0, self.bulkhead) - .03); return
        across(self.shelf[0], self.floor_y, self.shelf[2])
        a, b, y = self.shelf; rows = [[(u * min(self.inner(y, z, .04), .80), y + .004 * np.sin(np.pi * u), z) for u in np.linspace(0, 1, 7)] for z in np.linspace(b, a, 5)]
        self.add('trim', grid(np.array(rows)), g)

    def dashboard(self):
        g = 'cabin'; z0, y0, z1 = self.dash; xs = np.linspace(0, 1, 12)
        prof = [(z0, y0 - .010), (z0 - .10, y0 + .004), (z1 + .10, y0 + .008), (z1 + .03, y0 + .002), (z1, y0 - .022), (z1 + .012, y0 - .060), (z1 + .055, y0 - .085), (z1 + .060, y0 - .185), (z1 + .11, y0 - .235), (z1 + .24, y0 - .30)]
        rows = [[(u * min(self.inner(y, z, .055), self.dash_w), y - .018 * u ** 4, z + .07 * u ** 3) for u in xs] for z, y in prof]; m = grid(np.array(rows)); self.add('trim', m, g)
        # Fascia chiara, bocchette, schermo al centro, cuffia del cruscotto davanti al volante.
        band = [[(u * .66, yy, z + .07 * (u * .66 / .75) ** 3) for u in xs] for yy, z in ((y0 - .118, z1 + .052), (y0 - .150, z1 + .054))]; self.add('silver', grid(np.array(band)), g)
        self.add('black', box((.115, .080, .016), (.0575, y0 + .010, z1 + .010)), g)
        for x in (.055, .60): self.add('black', box((.085, .042, .014), (x, y0 - .078, z1 + .042 + .07 * (x / .75) ** 3)), g)
        x, y, z = self.wheel_at; hood = [[(x + .155 * np.sin(t), y0 - .012 + (.062 if k < 3 else .040) * np.cos(t) ** .6, zz) for t in np.linspace(-1.45, 1.45, 13)] for k, zz in enumerate((z1 + .20, z1 + .06, z1 - .020, z1 - .012, z1 + .05))]
        self.add('trim', grid(np.array(hood)), g, True); self.add('black', box((.27, .075, .012), (x, y0 + .002, z1 + .040)), g, True)
        # Volante: solo a sinistra, inclinato.
        t = np.linspace(0, 2 * np.pi, 31); lean = .40; up = lambda a, b, c=0: (x + a, y + b * np.cos(lean) + c * np.sin(lean), z - b * np.sin(lean) + c * np.cos(lean))
        self.add('steer', tube([up(.178 * np.cos(k), .174 * np.sin(k)) for k in t], .0155, 8), g, True)
        self.add('steer', tilt(blob((x, y, z), (.062, .050, .022), 3, (8, 14)), -lean, (x, y, z)), g, True)
        for a, b in ((-.17, .012), (.17, .012), (-.045, -.165), (.045, -.165)): self.add('silver', tube([up(a * .25, b * .25), up(a * .65, b * .65, -.004), up(a, b)], .011, 6), g, True)
        self.add('steer', tube([(x, y, z), (x, y - .035, z1 + .10)], .032, 8), g, True)
        # Tunnel, leva e specchietto interno.
        up, dz, foot = self.seat_at[1] - .53, self.seat_at[2] + .08, self.floor_y
        tunnel = [(z1 + .10, .72 + up), (z1 - .06, .69 + up), (.05 + dz, .655 + up), (-.25 + dz, .665 + up), (-.42 + dz, .665 + up), (-.47 + dz, .62 + up), (-.48 + dz, foot)]
        self.add('trim', grid(np.array([[(k * .098, yy - (.0 if k < 1 else .012), zz) for k in (0, .5, .92, 1)] + [(.105, foot, zz)] for zz, yy in tunnel])), g)
        self.add('silver', tube([(0, .67 + up, .10 + dz), (0, .755 + up, .085 + dz)], .010, 6), g); self.add('black', blob((0, .775 + up, .080 + dz), (.023, .026, .023), 2.2, (8, 12)), g)
        top = self.screen[1]; at = self.tuck([(0, top[1] - .02, top[2] + .13)], .055)[0]; self.add('black', blob(at, (.115, .032, .016), 3.4, (8, 18)), g); self.add('black', tube([at, self.tuck([at + [0, .06, .03]], .012)[0]], .008, 6), g)

    def seats(self): self.stock_seats(); self.race_seats()

    def stock_seats(self):
        x, y, z = self.seat_at
        # Di serie: seduta, schienale con i fianchi, poggiatesta.
        cushion = capped([(x, y + .035, z - .20, .205, .062, .030), (x, y + .035, z, .222, .070, .042), (x, y + .050, z + .20, .215, .066, .038)])
        back = capped([(x, y + .10, z - .235, .195, .070, .055), (x, y + .24, z - .285, .232, .072, .072), (x, y + .42, z - .345, .228, .062, .060), (x, y + .56, z - .395, .180, .050, .030)])
        self.add('seat', loft(cushion, 'z'), 'trim'); self.add('seat', loft(back), 'trim')
        # Fascia centrale a costine, più scura.
        for rows, up, k0, k1 in ((back, 1, y + .13, y + .53), (cushion, 0, z - .15, z + .22)):
            q = np.array(rows); axis = 1 if up else 2; q = q[np.argsort(q[:, axis])]; at = np.linspace(k0, k1, 41); u = np.linspace(-.62, .62, 7)
            w, o, d, b = (np.interp(at, q[:, axis], q[:, i])[:, None] for i in (3, 2 if up else 1, 4, 5)); lift = o + d * (1 - np.abs(u) ** 2.6) ** (1 / 2.6) + b * np.abs(u) ** 3 + .001 + .006 * np.abs(np.sin(np.linspace(0, 8 * np.pi, 41)))[:, None]
            xx, aa = np.broadcast_to(x + w * u, lift.shape), np.broadcast_to(at[:, None], lift.shape); m = grid(np.stack([xx, aa, lift] if up else [xx, lift, aa], -1)[:, ::1 if up else -1]); self.add('bolster', m, 'trim')
        self.add('seat', loft(capped([(x, y + .655, z - .420, .120, .045, .012), (x, y + .725, z - .432, .112, .042, .012)]), n=20), 'trim')
        for s in (-1, 1): self.add('chrome', tube([(x + s * .05, y + .57, z - .400), (x + s * .05, y + .67, z - .425)], .007, 6), 'trim')
        if self.bench:
            a, b, h = self.bench; w = .30
            for m in (loft(capped([(w, h, a - .16, .27, .075, .02), (w, h + .015, a + .16, .27, .070, .02)]), 'z', 20), loft(capped([(w, h + .10, b + .07, .27, .070, .03), (w, h + .34, b, .255, .060, .02)]), n=20)): self.add('seat', m, 'trim')

    def race_seats(self):
        """Guscio alto in carbonio coi poggiatesta laterali, imbottitura e cinture."""
        x, y, z = self.seat_at; k = self.seat_size
        shape = [(.02, -.205, .200, .10), (.16, -.255, .235, .125), (.34, -.315, .238, .120), (.47, -.360, .240, .115), (.56, -.390, .190, .085), (.64, -.415, .150, .110), (.74, -.440, .142, .115), (.79, -.452, .120, .070)]; shape = [tuple(v * k for v in row) for row in shape]
        s = np.r_[-1, -.97, np.linspace(-.88, .88, 11), .97, 1]
        face = lambda lift: np.array([[(x + w * u, y + dy, z + dz + b * np.abs(u) ** 3.2 + lift) for u in s] for dy, dz, w, b in shape])
        self.add('carbon', grid(face(-.030)), 'cage'); self.add('carbon', grid(np.stack([face(-.030)[-1], face(.0)[-1]])), 'cage')
        for col in (0, -1): self.add('carbon', grid(np.stack([face(-.030)[:, col], face(.0)[:, col]])), 'cage')
        self.add('bolster', grid(face(.0)[:, ::-1]), 'cage')
        self.add('bolster', loft(capped([(x, y + .030, z - .19 * k, .20 * k, .050, .06 * k), (x, y + .045, z + .20 * k, .205 * k, .050, .07 * k)]), 'z', 20), 'cage')
        front = lambda u, h: np.array([np.interp(h, [r[0] for r in shape], [z + r[1] + r[3] * np.abs(u / r[2]) ** 3.2 for r in shape])])[0]
        for side in (-1, 1):
            path = [(x + side * (.045 + .05 * q) * k, y + q0, front(.09 * k, q0) + .018) for q, q0 in zip(np.linspace(0, 1, 7), np.linspace(.10, .555, 7) * k)] + [(x + side * .085 * k, y + .50 * k, self.hoop_z + .03)]
            q = np.array(path); self.add('belt', grid(np.stack([q - [.024, 0, 0], q + [.024, 0, 0]])), 'cage')
        self.add('belt', grid(np.array([[(x + u, y + .10 + v, z - .10 + .02 * np.abs(u / .2)) for u in np.linspace(-.19, .19, 7) * k] for v in (-.022, .022)])), 'cage')

    def cage(self):
        z = self.hoop_z; (ax, ay, az), (bx, by, bz) = self.screen; up, foot, bar = self.rise, self.sill, self.seat_at[1] + .475
        top = self.tuck([(0, 1.6 if self.y_top(0, z) < 1.5 else 1.75, z)], .034)[0][1]; corner = self.tuck([(.62, top - .035, z)], .036)[0]; low = self.inner(.62 + foot, z, .075)
        # Arco principale, laterali fino ai piedi, traversa sopra il parabrezza.
        self.pipe([(0, top, z), (corner[0] - .05, top - .012, z), (self.inner(.95 + up, z, .075), .95 + up, z), (low, .52 + foot, z)], .021)
        self.pipe([(*corner[:2], z), (bx, by, bz), (ax, ay, az), (self.inner(.75 + up, az - .04, .09), .75 + up, az - .04)], radius=.14)
        self.pipe([(0, by + .02, bz), (bx, by, bz)])
        # Puntoni verso la coda, croce posteriore, diagonale dell'arco, barra delle cinture.
        if self.stay:
            sx, sy, sz = self.stay; self.pipe([(corner[0] - .03, corner[1] - .01, z - .01), (sx, sy, sz)])
            for s in (-1, 1): self.pipe([(s * (corner[0] - .06), corner[1] - .02, z - .03), (-s * sx * .92, sy + .02, sz + .05)], .017, True)
        self.pipe([(corner[0] - .02, corner[1] - .02, z), (-low, .56 + foot, z)], .019, True)
        self.pipe([(0, bar, z + .004), (self.inner(bar, z, .078), bar, z + .004)], .018)
        post = lambda y: np.interp(y, [.62 + foot, .95 + up], [low, self.inner(.95 + up, z, .075)])
        # Barre sulle porte e piastrine ai nodi.
        self.pipe([(post(.90 + up), .90 + up, z), (self.inner(.72 + up, 0, .10), .72 + up, .0), (self.inner(.60 + foot, az - .05, .10), .60 + foot, az - .05)], .018)
        self.pipe([(post(.60 + foot), .60 + foot, z), (self.inner(.72 + up, 0, .10), .735 + up, .0), (self.inner(.86 + up, az - .05, .09), .86 + up, az - .05)], .018)

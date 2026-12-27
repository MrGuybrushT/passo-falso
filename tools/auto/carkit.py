"""Banco di lavoro comune alle otto auto: scocca parametrica, tagli, luci, upgrade e alleggerimento.

Misure in metri; z in avanti con lo zero a metà passo, y dal suolo, x verso il fianco. Si scolpisce mezza auto.
"""
import json
from pathlib import Path
import numpy as np
import pyfqmr
from scipy.spatial import cKDTree
from meshkit import *

XY, ZY, XZ = (0, 1), (2, 1), (0, 2)
OUT = Path(__file__).resolve().parents[2] / 'src/assets/cars'

def bump(x, centre, width, power=2):
    return np.exp(-np.abs((x - centre) / width) ** power)

def oval(cx, cy, rx, ry, angle=0.0, n=28, square=2.0):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); s = lambda v: np.sign(v) * np.abs(v) ** (2 / square)
    u, v = rx * s(np.cos(a)), ry * s(np.sin(a)); return polygon(np.c_[cx + u * np.cos(angle) - v * np.sin(angle), cy + u * np.sin(angle) + v * np.cos(angle)])

def displaced(m, lift):
    """Sposta lungo la normale; `lift` è un numero o una funzione dei punti."""
    d = lift(m.p) if callable(lift) else lift
    return Mesh(m.p + m.n * np.reshape(d, (-1, 1)) if np.ndim(d) else m.p + m.n * d, m.n, m.f)

def blob(c, r, e=2.6, n=(16, 28)):
    """Superellissoide: specchi, maniglie, poggiatesta."""
    u, v = np.linspace(-np.pi / 2, np.pi / 2, n[0]), np.linspace(0, 2 * np.pi, n[1] + 1)
    s = lambda a: np.sign(a) * np.abs(a) ** (2 / e)
    p = np.stack([np.outer(s(np.cos(u)), s(np.cos(v))), np.outer(s(np.sin(u)), np.ones_like(v)), np.outer(s(np.cos(u)), s(np.sin(v)))], 2)
    m = grid(p * np.array(r) + np.array(c), True)
    if np.einsum('ij,ij->', m.n, m.p - np.array(c)) < 0: m.n = -m.n; m.f = m.f[:, ::-1]
    return m

def along_z(m):
    """Un solido di rotazione attorno a x girato con l'asse lungo z."""
    turn = lambda q: np.c_[q[:, 1], q[:, 2], q[:, 0]]
    return Mesh(turn(m.p), turn(m.n), m.f)

def tilt(m, angle, at=(0, 0, 0)):
    """Rotazione attorno all'asse x."""
    c, s = np.cos(angle), np.sin(angle); r = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); at = np.array(at)
    return Mesh((m.p - at) @ r.T + at, m.n @ r.T, m.f)

def tube(points, radius, n=10):
    """Tubo lungo una spezzata."""
    q = np.asarray(points, float); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    ref = np.eye(3)[np.abs(t).max(0).argmin()]
    a = np.cross(t, ref); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a)
    th = np.linspace(0, 2 * np.pi, n + 1)
    m = grid(q[:, None] + radius * (a[:, None] * np.cos(th)[None, :, None] + b[:, None] * np.sin(th)[None, :, None]), True)
    if np.einsum('ij,ij->', m.n, m.p - np.repeat(q, n + 1, 0)) < 0: m.n = -m.n; m.f = m.f[:, ::-1]
    return m

def lathe_z(profile, at, n=28, sharp=()):
    return along_z(revolve(profile, n, sharp)).moved(at)

class Car:
    """Una carrozzeria. Le sottoclassi danno le curve e, in `details`, tagli e accessori."""
    id = ''
    # Schede tecniche: passo, raggi delle ruote, larghezza, sbalzi.
    axles = (1.3, -1.3); radius = (.32, .32); arch = (.36, .36)
    half = .87; bottom = .165
    tyre = (.225, .245); wheel_out = (.86, .87)  # larghezza e fianco esterno delle gomme
    scale = 1.0
    # Forma: ogni curva è una funzione di z oppure di y.
    shoulder = .80; tumble = (.2, 1.7); slope = 0.0
    crown = (.05, .75, 2.4); k_top = .075; k_nose = .05; k_tail = .035
    nose_plan = (.055, .34, .52, 2.1); tail_plan = (.040, .26, .58, 2.2)
    flare_f = (.05, .40, .62, .86); flare_r = (.06, .50, .74, 1.0)
    crest_f = crest_r = None
    # Cabina: caduta dei fianchi, inizio e altezza del vetro, bombatura di parabrezza e lunotto.
    cabin = dict(lean=.165, base=.97, span=.40, front=.15, back=.11, crown=.03, k=.06); blend = .022
    grip = (.55, -1.6, 1.45); fine = (.028, 112, 46)
    # Pannelli in carbonio: contorno in pianta (x, z) e quota minima.
    lids = {}
    nose_z, tail_z = 0.0, 1.75      # quanto un fanale può girare sul fianco, davanti e dietro

    def side(self, y): return 0 * y
    def plan(self, z): return 0 * z
    def extra_w(self, y, z): return 0
    def extra_top(self, x, z): return 0
    def carve(self, f, x, y, z): return f
    roof = belt = None
    glazing = 'glass'               # materiale dei vetri: 'window' si vede attraverso, e dietro serve un abitacolo

    def __init__(self):
        self.parts = {}; self.single = {}; self.seams = []; self.openings = []

    # ------------------------------------------------------------ superfici
    def top_at(self, x, z):
        c, w, p = self.crown
        t = self.hood(z) - c * (x / w) ** p + self.extra_top(x, z)
        for crest in (self.crest_f, self.crest_r):
            if crest:
                amount, cx, cw, cz, zw = crest
                t = t + amount * bump(x, cx, cw) * bump(z, cz, zw, 4)
        return t

    def width_at(self, y, z):
        yc = y - self.slope * z; over = np.maximum(0, yc - self.shoulder)
        w = self.half + self.side(np.minimum(yc, self.shoulder)) + self.plan(z) - self.tumble[0] * over - self.tumble[1] * over ** 2
        for (a, r, y0, y1), zc in ((self.flare_f, self.axles[0]), (self.flare_r, self.axles[1])):
            w = w + a * bump(z, zc, r, 3.4) * (1 - smooth(y0, y1, y))
        return w + self.extra_w(y, z)

    def body(self, x, y, z):
        x = np.abs(x)
        f = smax((x - self.width_at(y, z)) * .98, (y - self.top_at(x, z)) * .95, self.k_top)
        a, b, x0, p = self.nose_plan
        f = smax(f, z - (self.nose(y) - a * (x / .6) ** 2 - b * np.maximum(0, (x - x0) / .36) ** p), self.k_nose)
        a, b, x0, p = self.tail_plan
        f = smax(f, -z - (self.tail(y) - a * (x / .6) ** 2 - b * np.maximum(0, (x - x0) / .32) ** p), self.k_tail)
        return self.carve(smax(f, self.bottom - y, .02), x, y, z)

    def green(self, x, y, z):
        c = self.cabin; x = np.abs(x); shift = (x / .6) ** 2
        mid, end = c.get('fade', (.1, -1.3))
        zs = z + c['front'] * shift * smooth(mid - .6, mid, z) - c['back'] * shift * (1 - smooth(end, end + .5, z))
        t = np.clip((y - c['base']) / c['span'], -.3, 1.3)
        wall = self.belt(z) - c['lean'] * np.sign(t) * np.abs(t) ** 1.25
        steep = np.sqrt(1 + ((self.roof(zs + .01) - self.roof(zs - .01)) / .02) ** 2)
        f = smax((x - wall) * .93, (y - (self.roof(zs) - c['crown'] * (x / .5) ** 2)) / steep, c['k'])
        f = smax(f, (self.hood(z) - .012 - self.roof(z)) * .8, .03)   # fuori dalla cabina il tetto scende sotto la lamiera
        return smax(f, c['base'] - .10 - y, .02)

    def f(self, x, y, z):
        b = self.body(x, y, z)
        return smin(b, self.green(x, y, z), self.blend) if self.roof else b

    # ------------------------------------------------------------ pezzi e tagli
    def add(self, mat, m, group='base', once=False):
        """I pezzi si specchiano sull'altro lato, tranne quelli con `once`: il volante è uno solo."""
        if len(m.f): (self.single if once else self.parts).setdefault((group, mat), []).append(m)

    def cut(self, m, sdf, where, axes):
        d = sdf(m.p[:, axes[0]], m.p[:, axes[1]])
        return split(m, np.where(where(m.p), d, np.maximum(np.abs(d), .02)))

    def inset(self, poly, where, axes, mat, sink=0.0, wall_mat='black', group='base'):
        """Ritaglia una zona della pelle e la dà a un altro materiale, eventualmente incassata."""
        ins, self.skin, seg = self.cut(self.skin, poly, where, axes)
        if sink and len(seg):
            n = np.zeros(3); n[[a for a in range(3) if a not in axes][0]] = 1
            s = np.sign(ins.p @ n).mean() if axes != XZ else 1
            self.add(wall_mat, wall(seg, -n * np.sign(s) * sink), group); ins = ins.moved(-n * np.sign(s) * sink)
        if mat: self.add(mat, ins, group)
        return ins

    def recess(self, poly, where, depth, floor='grille', rim=0.0, rim_mat='black', lift=.004):
        """Bocca nel paraurti, con cornice facoltativa e fondo arretrato."""
        ins, self.skin, seg = self.cut(self.skin, poly, where, XY)
        if not len(ins.f): return ins
        if rim:
            d = lambda m, e=0.0: poly(m.p[:, 0], m.p[:, 1]) + rim + e
            ins, frame, _ = split(ins, d(ins)); self.add(rim_mat, displaced(frame, lift)); _, _, seg = split(ins, d(ins, .0005))
        delta = np.array([0, 0, -np.sign(ins.p[:, 2].mean()) * depth])
        self.add('black', wall(seg, delta)); self.add(floor, ins.moved(delta))
        return ins

    def seam(self, poly, where, axes, w=.0032):
        """Fuga fra due pannelli: si traccia alla fine, solo sulla lamiera rimasta."""
        self.seams.append((poly, where, axes, w))

    def draw_seams(self):
        for poly, where, axes, w in self.seams:
            _, _, seg = split(self.skin, poly(self.skin.p[:, axes[0]], self.skin.p[:, axes[1]])); seg = seg[where(seg.mean(1))] if len(seg) else seg
            if not len(seg): continue
            self.ribbon(seg, w, 'black')

    def ribbon(self, seg, w, mat, group='base', lift=.0009):
        """Nastro sottile lungo un taglio, appoggiato alla lamiera."""
        q = seg.reshape(-1, 3); n = gradient(self.f, q)
        for line in chain(seg, 6e-4):
            p, m = q[line], n[line]; t = np.gradient(p, axis=0); side = np.cross(m, t); side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
            r = grid(np.stack([p - side * w, p + side * w]) + m * lift); r.n = np.vstack([m, m]); self.add(mat, r, group)

    def pinstripe(self, y, where, w, mat, group):
        """Filetto orizzontale sul fianco."""
        _, _, seg = split(self.raw, self.raw.p[:, 1] - y); self.ribbon(seg[where(seg.mean(1))], w, mat, group, .0022)

    def decal(self, poly, where, axes, mat, lift=.002, group='base', fine=0, skirt=True):
        """Pezzo applicato che segue la lamiera: strisce, sfoghi, codolini. Non tocca la pelle sotto."""
        ins, _, seg = self.cut(self.raw, poly, where, axes)
        if not len(ins.f): return
        if fine: ins = refine(ins, fine)
        top = displaced(ins, lift)
        if skirt and not callable(lift) and lift > .003:
            _, _, seg = split(displaced(self.raw, lift), np.where(where(self.raw.p), poly(self.raw.p[:, axes[0]], self.raw.p[:, axes[1]]), .02))
            n = gradient(self.f, seg.reshape(-1, 3)).reshape(-1, 2, 3); self.add(mat, wall(seg, -n[:, 0] * (lift + .004)), group)
        self.add(mat, top, group)

    def hit(self, origins, direction, reach=3.0):
        """Primo punto della carrozzeria visto da fuori."""
        o = np.atleast_2d(np.asarray(origins, float))
        return raycast(lambda x, y, z: -self.f(x, y, z), o, np.broadcast_to(np.asarray(direction, float), o.shape), reach)

    def y_top(self, x, z): return float(self.hit([x, 1.8, z], [0, -1, 0], 1.7)[0, 1])
    def x_side(self, y, z): return float(raycast(self.f, np.array([[0, y, z]], float), np.array([[1., 0, 0]]), 1.4)[0, 0])
    def z_face(self, x, y, end): return float(self.hit([x, y, end * 2.9], [0, 0, -end], 2.8)[0, 2])

    # ------------------------------------------------------------ passaggi comuni
    def start(self):
        y0, z0, z1 = self.grip
        self.raw = self.skin = adapt(capsule(self.f, y0, z0, z1, *self.fine), self.f, 8)

    def arches(self, lip='paint'):
        for zc, r, a in zip(self.axles, self.radius, self.arch):
            d = np.hypot(self.skin.p[:, 2] - zc, self.skin.p[:, 1] - r) - a
            _, self.skin, seg = split(self.skin, np.where(self.skin.p[:, 0] > .35, d, np.abs(d) + .02))
            self.add(lip, wall(seg, [-.022, 0, 0])); self.add('dark', wall(seg + [-.022, 0, 0], [-.30, 0, 0]))

    def sills(self, y, mat='lower', where=lambda p: np.abs(p[:, 2]) < 9):
        self.inset(lambda u, v: v - y, where, XY, mat)

    def window(self, poly, where, axes, frame=.014, pillars=(), lift=.003, mat=None):
        """Vetro con guarnizione; `pillars` sono (z in basso, inclinazione, semilarghezza)."""
        # Il vetro finisce dove la cabina incontra la lamiera, qualunque sia il contorno.
        edge = lambda p: np.maximum(poly(p[:, axes[0]], p[:, axes[1]]), self.green(*p.T) - self.body(*p.T) + .020)
        if not mat: self.openings.append((edge, where))
        d, ok = edge(self.skin.p), where(self.skin.p)
        ins, self.skin, _ = split(self.skin, np.where(ok, d, np.maximum(np.abs(d), .02)))
        ins, trim, _ = split(ins, edge(ins.p) + frame); self.add('black', displaced(trim, lift))
        for z0, lean, w in pillars:
            off = lambda p: p[:, 2] - z0 - (p[:, 1] - 1.0) * lean
            # Due tagli diritti: un taglio solo su |distanza| si sfrangia fra un vertice e l'altro.
            post, back, _ = split(ins, -w - off(ins.p)); post, front, _ = split(post, off(post.p) - w); ins = join(back, front)
            self.add('black', post)
        self.add(mat or self.glazing, ins)

    def lens(self, poly, where, axes=XY, sink=.006, fine=2, border=.012, keep=False):
        """Ritaglia un fanale, ne chiude il bordo e restituisce la superficie da dividere."""
        back = self.nose_z if where(np.array([[.6, .7, 9.]]))[0] else self.tail_z
        d, ok = np.maximum(poly(self.skin.p[:, axes[0]], self.skin.p[:, axes[1]]), back - np.abs(self.skin.p[:, 2])), where(self.skin.p)
        ins, self.skin, seg = split(self.skin, np.where(ok, d, np.maximum(np.abs(d), .02)))
        n = gradient(self.f, seg.reshape(-1, 3)).reshape(-1, 2, 3) if len(seg) else seg
        if len(seg): self.add('black', wall(seg, -n[:, 0] * .02))
        return refine(displaced(ins, -sink), fine)

    def ring(self, m, cx, cy, r, squash=(.9, 1), width=.2, glow='glow', core='dark', eye=.46, axes=XY):
        """Anello luminoso con lente al centro. Ritorna il resto del fanale."""
        d = lambda q: np.hypot((q.p[:, axes[0]] - cx) * squash[0], (q.p[:, axes[1]] - cy) * squash[1])
        disc, m, _ = split(m, d(m) - r); inner, halo, _ = split(disc, d(disc) - r * (1 - width)); self.add(glow, displaced(halo, .003))
        if eye: lens, inner, _ = split(inner, d(inner) - r * eye); self.add('lens', displaced(lens, .002))
        self.add(core, inner); return m

    def bar(self, m, poly, mat='glow', lift=.003, axes=XY):
        """Guida luminosa dentro un fanale. Ritorna il resto."""
        i, o, _ = split(m, poly(m.p[:, axes[0]], m.p[:, axes[1]])); self.add(mat, displaced(i, lift)); return o

    def mirror(self, at, size=(.098, .060, .060), foot=True, top='paint', low='black'):
        x, y, z = at; m = blob(at, size)
        back, m, _ = split(m, m.p[:, 2] - (z - size[2] * .78)); self.add('glass', back)
        a, b, _ = split(m, (y - size[1] * .45) - m.p[:, 1]); self.add(top, a); self.add(low, b)
        if foot:
            inner = self.x_side(y - size[1], z) - .02
            self.add('black', tube([(inner, y - size[1] * 1.15, z + .02), ((inner + x) / 2, y - size[1] * .95, z + .012), (x - .01, y - size[1] * .7, z)], .016, 8))

    def handle(self, y, z, length=.10):
        self.add('paint', blob((self.x_side(y, z) + .004, y, z), (.012, .013, length), 3, (8, 16)))

    def floor(self, w, z0, z1, y=(.24, .50), well=None):
        """Fondo scuro: chiude la vista attraverso prese e passaruota."""
        inner = min(self.wheel_out) - max(self.tyre) - .05; a, b = self.axles[1] + self.arch[1] + .02, self.axles[0] - self.arch[0] - .02
        block = lambda w, z0, z1, top: self.add('dark', box((w, top - y[0], z1 - z0), (w / 2, (top + y[0]) / 2, (z0 + z1) / 2)))
        # `well` è il pozzetto dell'abitacolo, da z a z, dove il fondo è largo solo `w`: più in fuori bucherebbe la portiera ammaccata.
        if well: rear, front, low = well; block(inner, z0, rear, y[1]); block(inner, front, z1, y[1]); block(w, rear, front, low)
        else: block(inner, z0, z1, y[1]); block(w, a, b, y[1])

    def slats(self, ys, x0, x1, end=1, sink=.020, r=.005, mat='black'):
        """Listelli che seguono la curva del paraurti, appena dentro la bocca."""
        for y in ys:
            xs = np.linspace(x0, x1(y) if callable(x1) else x1, 9)
            self.add(mat, tube([(x, y, self.z_face(x, y, end) - end * sink) for x in xs], r, 6))

    def plate(self, y, end=-1, w=.26, h=.055, gap=.006):
        z = max(self.z_face(0, y, end) * end, self.z_face(w * .9, y, end) * end) * end
        lean = np.arctan2(self.z_face(0, y + .04, end) - self.z_face(0, y - .04, end), .08)
        self.add('plate', tilt(box((w, h * 2, .004), (w / 2, y, z + end * gap)), lean, (0, y, z + end * gap)))

    def pipes(self, level, xs, y, r, reach=.06, squash=1.0, mat='chrome'):
        """Terminali di scarico per livello di motore: `level` da 0 a 3."""
        for x in xs:
            z = self.z_face(x, max(y, self.bottom + .05), -1) - reach
            for m, prof in ((mat, [(0, r * .88), (.004, r), (.012, r * 1.02), (reach + .08, r)]), ('dark', [(0, r * .88), (.09, r * .8)]), ('dark', [(.09, r * .82), (.09, 0)])):
                p = lathe_z(prof, (0, 0, 0), 24); p.p[:, 0] /= squash; self.add(m, p.moved((x, y, z)), f'pipes{level}')

    def vents(self, spots, group='engine1', slats=4):
        """Sfoghi a persiana: (x, z, semilarghezza, semilunghezza)."""
        for x, z, a, b in spots:
            where = lambda p: p[:, 1] > .6
            self.decal(polygon([(x - a, z - b), (x - a, z + b), (x + a, z + b), (x + a, z - b)], .012), where, XZ, 'black', .0025, group)
            for i in range(slats):
                zz = z - b + (i + .5) * 2 * b / slats; xs = np.linspace(x - a + .012, x + a - .012, 7)
                rows = [[(q, self.y_top(q, zz + dz) + up, zz + dz) for q in xs] for dz, up in ((-b / slats * .8, .003), (b / slats * .5, .014), (b / slats * .7, .010))]
                self.add('dark', grid(np.array(rows)), group)

    def scoop(self, z, length, w, h, group, mat='paint', facing=1, lids='hood'):
        """Presa d'aria: bocca aperta verso il muso, che si spegne nella lamiera."""
        ts, us = np.linspace(0, 1, 14), np.linspace(0, 1, 16); rows, mouth = [], []
        for t in ts:
            zz = z - facing * length * t; ww = w * (1 - .22 * t)
            hh = h * (1 - smooth(.15, 1.0, t) * 1.12)
            rows.append([(u * ww, self.y_top(u * ww, zz) + hh * (1 - u ** 5) - .004, zz + facing * .035 * (1 - u ** 3) * (1 - t) - .03 * u ** 2 * (1 - t)) for u in us])
        rows = np.array(rows); self.add(mat, grid(rows), group)
        lip = rows[0]; base = np.array([[x, self.y_top(x, zz) - .004, zz] for x, _, zz in lip])
        inner = lip + (base - lip) * .16; back = np.array([0, 0, -facing * .06])
        self.add(mat, grid(np.stack([lip, lip * .5 + inner * .5 + [0, 0, facing * .006], inner])), group)
        self.add('black', grid(np.stack([inner, inner + back * .5])), group); self.add('black', grid(np.stack([inner + back * .3, base + back * .3])), group)

    def cooler(self, half, y0, y1, depth=.035, pipes=None, hook=None):
        """Turbo: scambiatore dietro la presa, più largo a ogni livello."""
        for level, k in ((1, .5), (2, .8), (3, 1.0)):
            w = half * k; z = min(self.z_face(0, (y0 + y1) / 2, 1), self.z_face(w, (y0 + y1) / 2, 1) + .02) - depth; g = f'turbo{level}'
            self.add('metal', box((w, y1 - y0, .02), (w / 2, (y0 + y1) / 2, z)), g)
            for i in range(1, 8): self.add('black', box((w, .003, .008), (w / 2, y0 + (y1 - y0) * i / 8, z + .009)), g)
            for i in range(1, 6): self.add('black', box((.004, y1 - y0, .006), (w * i / 6, (y0 + y1) / 2, z + .008)), g)
            if level > 1: self.add('metal', tube([(w, (y0 + y1) / 2, z), (w + .05, (y0 + y1) / 2 + .01, z), (w + .09, (y0 + y1) / 2 + .04, z - .05)], .028), g)
            if level > 2 and hook:
                x, y = hook; t = np.linspace(0, 2 * np.pi, 17); zz = self.z_face(x, y, 1)
                self.add('hook', tube(np.c_[0 * t + x, y + .034 * np.sin(t), zz + .03 + .034 * np.cos(t)], .009, 8), g)

    def lip(self, group, half, z, rise, chord, mat='paint', drop=.02, curve=.05, power=4, y=None, thick=.012, tip=.35, slope=0.0):
        """Labbro o coda d'anatra che nasce dalla lamiera: `z` è il bordo posteriore al centro."""
        xs = np.linspace(0, half, 26); rows = []
        ze = z + curve * (xs / half) ** 2 + curve * .8 * (xs / half) ** 6; fade = 1 - (1 - tip) * (xs / half) ** power
        # Con `y` il labbro prolunga il tetto: quota del bordo anteriore e pendenza verso la coda.
        def ground(x, zz):
            top = float(self.hood(zz))
            while (h := self.y_top(x, zz)) < top - .15 and x > 0: x -= .02
            return max(h, top - .15)
        base = lambda x, zz: ground(x, zz) if y is None else y - self.cabin['crown'] * (x / .5) ** 2 + slope * min(0, zz - z - chord)
        for c, up in ((chord, -.004), (chord * .66, rise * .22), (chord * .33, rise * .58), (.012, rise * .97), (0, rise), (-.004, rise - thick * .7), (.014, rise - thick * 1.3), (chord * .30, -drop)):
            rows.append([(x, base(x, max(e + c, e + .02)) + up * (k if up > 0 else 1), e + c) for x, e, k in zip(xs, ze, fade)])
        self.add(mat, grid(np.array(rows)[::-1]), group)

    def gt_wing(self, half, y, z, chord=.27, feet=None, group='wing_gt', angle=.12, mat='carbon', plate=.09, foot=.012):
        """Ala a profilo vero su due piedi; `feet` è (x, z) degli attacchi."""
        t = np.linspace(0, 1, 13); thick = .14 * (.2969 * np.sqrt(t) - .126 * t - .3516 * t ** 2 + .2843 * t ** 3 - .1015 * t ** 4) * 5 * chord; camber = -.07 * chord * 4 * t * (1 - t)
        sec = np.r_[np.c_[t, camber + thick][::-1], np.c_[t, camber - thick][1:]]; xs = np.linspace(0, half, 9); rows = []
        for x in xs:
            a = angle * (1 - .5 * (x / half) ** 2); u = (.5 - sec[:, 0]) * chord
            rows.append(np.c_[np.full(len(u), x), y + sec[:, 1] * np.cos(a) - u * np.sin(a) - .025 * (x / half) ** 4, z + u * np.cos(a) + sec[:, 1] * np.sin(a)])
        self.add(mat, grid(np.array(rows)), group)
        pl = polygon([(z - chord * .66, y - plate), (z - chord * .70, y + plate * .55), (z + chord * .45, y + plate * .35), (z + chord * .62, y - plate * .3), (z + chord * .4, y - plate)], .02)
        if plate: self.add(mat, self.slab(pl, half + .003, .010), group)
        fx, fz = feet; fy = self.y_top(fx, fz)
        stand = polygon([(fz + .06, fy - .01), (fz - .07, fy - .01), (z - .05, y - .004), (z + .055, y - .010)], .006)
        self.add(mat, self.slab(stand, fx, foot), group)

    def slab(self, poly, x, thick):
        """Piastra verticale parallela al fianco, dal contorno (z, y)."""
        u = np.linspace(-3, 3, 2); step = .012
        lo, hi = np.array([9., 9.]), np.array([-9., -9.])
        g = np.stack(np.meshgrid(np.arange(-3, 3, .05), np.arange(0, 2.2, .05), indexing='ij'), -1).reshape(-1, 2); near = g[poly(g[:, 0], g[:, 1]) < .06]
        lo, hi = near.min(0) - .02, near.max(0) + .02
        zz, yy = np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step)
        p = np.stack(np.broadcast_arrays(x + thick / 2, yy[None, :], zz[:, None]), -1); m = grid(p); m.n = np.tile([1., 0, 0], (len(m.p), 1))
        t = m.p[m.f[0]]
        if np.cross(t[1] - t[0], t[2] - t[0])[0] < 0: m.f = m.f[:, ::-1]
        face, _, seg = split(m, poly(m.p[:, 2], m.p[:, 1])); s = np.array([-1, 1, 1])
        rear = Mesh(np.c_[2 * x - face.p[:, 0], face.p[:, 1:]], face.n * s, face.f[:, ::-1])
        return join(face, rear, wall(seg, [-thick, 0, 0]))

    def arch_flares(self, group, mat, lift=(.05, .06), width=(.075, .09), bolts=False):
        """Codolini attorno ai passaruota."""
        for zc, r, a, h, w in zip(self.axles, self.radius, self.arch, lift, width):
            th = np.linspace(-.30, np.pi + .30, 46); k = np.linspace(0, 1, 6); y, z = r + (a - .005 + w * k[:, None]) * np.sin(th), zc + (a - .005 + w * k[:, None]) * np.cos(th)
            ok = (y > self.bottom + .012).all(0); y, z = y[:, ok], z[:, ok]
            x = raycast(self.f, np.c_[0 * y.ravel(), y.ravel(), z.ravel()], np.tile([1., 0, 0], (y.size, 1)), 1.4)[:, 0].reshape(y.shape)
            x = x + h * (1 - k[:, None]) ** .6 - .002; p = np.stack([x, y, z], -1); self.add(mat, grid(p[::-1]), group)
            self.add(mat, grid(np.stack([p[0], p[0] - [h + .03, 0, 0]])), group)
            if bolts:
                for q in np.linspace(.25, np.pi - .25, 7):
                    yy, zz = r + (a + w * .72) * np.sin(q), zc + (a + w * .72) * np.cos(q)
                    self.add('metal', blob((self.x_side(yy, zz) + h * .62, yy, zz), (.008, .010, .010), 2, (6, 10)), group)

    def splitter(self, group, mat, y, reach, half, thick=.014, rods=0):
        xs = np.linspace(0, half, 24); edge = np.array([self.z_face(min(x, self.half * .93), max(y + .06, self.bottom + .05), 1) for x in xs])
        out = edge + reach * np.sqrt(np.clip(1 - (xs / half) ** 6, 0, 1)); rows = [np.c_[xs, np.full(24, yy), zz] for yy, zz in ((y, edge - .25), (y, out - .01), (y + thick / 2, out), (y + thick, out - .01), (y + thick, edge - .25))]
        self.add(mat, grid(np.array(rows)), group)
        for i in range(rods):
            x = .34 + .12 * i; self.add('metal', tube([(x, y + .01, self.z_face(x, .3, 1) + reach * .7), (x, .36, self.z_face(x, .36, 1) - .01)], .005, 6), group)

    def diffuser(self, group, mat, half=.55, y=.17, fins=4, reach=.07, length=.42):
        z = self.z_face(0, .30, -1) - reach
        self.add(mat, tilt(box((half, .012, length), (half / 2, y + .05, z + length / 2)), .22, (0, y + .05, z + length / 2)), group)
        for i in range(fins):
            x = half * (i + .5) / fins; self.add(mat, box((.010, .075, length * .85), (x, y + .060, z + length * .46)), group)

    def skirt(self, group, mat, out=.05, y=(.13, .17), inset=.02):
        z0, z1 = self.axles[1] + self.arch[1] + inset, self.axles[0] - self.arch[0] - inset
        zs = np.linspace(z0, z1, 12); x = np.array([self.x_side(self.bottom + .06, z) for z in zs])
        prof = [(-.10, y[0]), (out - .01, y[0]), (out, (y[0] + y[1]) / 2), (out - .012, y[1]), (-.03, y[1] + .03)]
        self.add(mat, grid(np.array([[(a + dx, yy, z) for dx, yy in prof] for a, z in zip(x, zs)])[::-1]), group)

    # ------------------------------------------------------------ uscita
    def finish(self):
        """Assegna i pannelli in carbonio e consegna la pelle rimasta."""
        self.draw_seams()
        for name, (poly, low) in self.lids.items():
            x, y, z = self.skin.p.T; ins, self.skin, _ = split(self.skin, np.maximum(poly(x, z), low - y)); self.add('paint', ins, name)
        self.add('paint', self.skin)

    def build(self):
        self.start(); self.arches(); self.details(); self.finish(); self.options()
        out = {}
        for key, ms in self.parts.items(): out[key] = join(*ms)
        out = self.lighten(out)
        for key, ms in self.single.items(): out[key] = join(*([out[key]] if key in out else []), *ms)
        return out

    def options(self): pass

    def lighten(self, parts):
        """Decima i pezzi fitti tenendo fermi i bordi, poi riprende le normali dall'originale."""
        out = {}
        for (group, mat), m in parts.items():
            keep = 1 if group in ('cabin', 'trim', 'cage') else dict(paint=.50, glass=.40, window=.40, silver=.50).get(mat, .16) if group in ('base', 'hood', 'trunk', 'roof') else .12 if group == 'kit' else .30
            if len(m.f) > 500 and keep < 1:
                m = reduce(m, max(400, int(len(m.f) * keep)))
                # Sulla lamiera la normale si legge dalla forma esatta: niente riflessi ondulati.
                g = gradient(self.f, m.p); on = (np.abs(self.f(*m.p.T)) < .004) & (np.einsum('ij,ij->i', g, m.n) > .75); m.n[on] = g[on]
            out[group, mat] = both(m)
        return out

    def export(self):
        out = self.build(); s = self.scale
        for m in out.values(): m.p = m.p * s
        base = np.vstack([m.p for (g, _), m in out.items() if g in ('base', 'hood', 'trunk', 'roof')])
        size = base.max(0) - base.min(0); tris = sum(len(m.f) for m in out.values())
        middle = (base.max(0)[2] + base.min(0)[2]) / 2
        OUT.mkdir(parents=True, exist_ok=True); write_glb(OUT / f'{self.id}.glb', {'__'.join(k): m for k, m in out.items()})
        z = self.eye_z; eye = [round((self.y_top(0, z) + .30) * s, 3), round((z - middle / s) * s, 3)]
        info = dict(axles=[round(a * s - middle, 4) for a in self.axles], radius=[round(r * s, 4) for r in self.radius], tyre=[round(w * s, 4) for w in self.tyre],
                    out=[round(w * s, 4) for w in self.wheel_out], centre=round(middle, 4), eye=eye, beam=[round(v, 3) for v in (self.beam[0] * s, self.beam[1] * s, self.beam[2] * s - middle)])
        seen = sum(len(m.f) for (g, _), m in out.items() if g in ('base', 'hood', 'trunk', 'roof', 'wing_stock', 'pipes0'))
        print(self.id, 'lungh/largh/alt', size[[2, 0, 1]].round(3), '| triangoli', tris, 'di serie', seen, '| kB', (OUT / f'{self.id}.glb').stat().st_size // 1024, flush=True)
        return info

def save_models(infos):
    path = OUT / 'models.json'; data = json.loads(path.read_text()) if path.exists() else {}
    path.write_text(json.dumps(dict(sorted({**data, **infos}.items())), indent=1) + '\n')

def weld(m, digits=5):
    """Unisce i vertici coincidenti con la stessa normale: serve alla decimazione."""
    key = np.round(np.c_[m.p * 10 ** digits, m.n * 20]).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[m.f]
    ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])
    return Mesh(m.p[first], m.n[first], f[ok])

def reduce(m, target):
    m = weld(m)
    if len(m.f) <= target or not len(m.f): return m
    s = pyfqmr.Simplify(); s.setMesh(m.p, m.f); s.simplify_mesh(target_count=max(target, 12), aggressiveness=3, preserve_border=True, verbose=False, max_iterations=120)
    p, f, _ = s.getMesh(); f = np.asarray(f, int)
    if not len(f): return m
    # Normale dal vertice originale più vicino che guarda dalla stessa parte.
    e = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); n = np.zeros_like(p)
    for j in range(3): np.add.at(n, f[:, j], e)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    k = min(6, len(m.p)); dist, near = cKDTree(m.p).query(p, k=k); score = np.einsum('ijk,ik->ij', m.n[near], n) - (dist - dist[:, :1]) * 60
    return Mesh(p, m.n[near[np.arange(len(p)), score.argmax(1)]], f)

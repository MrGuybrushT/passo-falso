"""Ricava il tracciato del gioco dai dati scaricati: python3 costruisci.py [passo...]

I vertici distano una decina di metri e i tornanti veri hanno 5-6 metri di raggio, con rampe a volte sovrapposte
a una carreggiata larga come quella del gioco. Si cerca quindi la linea più dolce che resta vicina all'asse vero
rispettando un raggio minimo e una distanza minima fra le rampe.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

HERE = Path(__file__).parent
OUT = HERE.parents[1] / 'src' / 'data' / 'passi'
STEP = 2.0
ROUNDS = 260
# Pesi: vicinanza all'asse, dolcezza, passo costante, raggio minimo, distanza fra le rampe; poi quanto trattenere ogni giro.
NEAR, SMOOTH, EVEN, TIGHT, APART = 0.06, 100.0, 30.0, 90.0, 1.5
DAMP = 0.5


def arc(p):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]


def resample(p, step=None, count=None):
    s = arc(p)
    at = np.arange(0, s[-1], step) if step else np.linspace(0, s[-1], count)
    return np.c_[np.interp(at, s, p[:, 0]), np.interp(at, s, p[:, 1])]


class Rows:
    """Righe del sistema ai minimi quadrati, linearizzato attorno alla linea attuale."""

    def __init__(self):
        self.i, self.j, self.v, self.b, self.n = [], [], [], [], 0

    def add(self, points, coeffs, rhs):
        """coeffs[k] è il gradiente (m, 2) rispetto al punto points[k]."""
        m = len(rhs)
        rows = self.n + np.arange(m)
        for p, c in zip(points, coeffs):
            for axis in (0, 1):
                self.i.append(rows), self.j.append(2 * p + axis), self.v.append(c[:, axis])
        self.b.append(rhs)
        self.n += m

    def solve(self, size):
        a = coo_matrix((np.concatenate(self.v), (np.concatenate(self.i), np.concatenate(self.j))), (self.n, size)).tocsr()
        return spsolve((a.T @ a).tocsc(), a.T @ np.concatenate(self.b))


def relax(axis, radius, gap):
    p = resample(axis, STEP)
    n = len(p)
    ref = resample(axis, 0.5)
    tangent = np.gradient(ref, axis=0)
    tangent /= np.hypot(*tangent.T)[:, None]
    normal = np.c_[-tangent[:, 1], tangent[:, 0]]
    base = np.linspace(0, len(ref) - 1, n)
    t = base
    where = np.rint(t).astype(int)
    idx = np.arange(n)
    ones = lambda m, k: np.full((m, 2), k)
    for step in range(ROUNDS):
        # I vincoli si stringono per gradi: chiesti subito, un tornante vero si accartoccia invece di aprirsi.
        eased = min(1, step / (0.6 * ROUNDS))
        min_radius = radius * (0.4 + 0.6 * eased)
        min_gap = gap * (0.5 + 0.5 * eased)
        # Ogni punto scorre lungo l'asse a piccoli passi, insieme ai vicini: così non salta mai da una rampa all'altra.
        slide = np.clip(np.sum(tangent[where] * (p - ref[where]), axis=1) / 0.5, -2, 2)
        t = np.clip(smooth(t + slide - base, 4) + base, 0, len(ref) - 1)
        where = np.rint(t).astype(int)
        ds = min(arc(p)[-1] / (n - 1), 1.05 * STEP)
        r = Rows()
        r.add([idx], [NEAR * normal[where]], NEAR * np.sum(normal[where] * ref[where], axis=1))
        r.add([idx], [0.02 * tangent[where]], 0.02 * np.sum(tangent[where] * p, axis=1))
        # Freno: a ogni giro la linea si sposta poco.
        for axis_vec in np.eye(2):
            r.add([idx], [np.tile(DAMP * axis_vec, (n, 1))], DAMP * p @ axis_vec)
        for e in (0, n - 1):
            for axis_vec in np.eye(2):
                r.add([np.array([e])], [10 * axis_vec[None]], 10 * axis[0 if e == 0 else -1] @ axis_vec[:, None])
        i = idx[:-3]
        for axis_vec in np.eye(2):
            k = SMOOTH / ds ** 3
            r.add([i, i + 1, i + 2, i + 3], [ones(n - 3, k * c) * axis_vec for c in (-1, 3, -3, 1)], np.zeros(n - 3))
        i = idx[:-1]
        u = p[1:] - p[:-1]
        u /= np.hypot(*u.T)[:, None]
        r.add([i, i + 1], [-EVEN * u, EVEN * u], np.full(n - 1, EVEN * ds))
        bend = p[2:] - 2 * p[1:-1] + p[:-2]
        size = np.hypot(*bend.T)
        limit = ds ** 2 / min_radius
        i = np.flatnonzero(size > limit * 0.98)
        if len(i):
            u = TIGHT * bend[i] / size[i, None]
            r.add([i, i + 1, i + 2], [u, -2 * u, u], np.full(len(i), TIGHT * limit * 0.98))
        pairs = cKDTree(p).query_pairs(min_gap + 0.4, output_type='ndarray')
        pairs = pairs[np.abs(pairs[:, 0] - pairs[:, 1]) * ds > 2.6 * min_gap]
        if len(pairs):
            a, b = pairs.T
            u = p[a] - p[b]
            u *= APART / np.hypot(*u.T)[:, None]
            r.add([a, b], [u, -u], np.full(len(pairs), APART * (min_gap + 0.4)))
        move = r.solve(2 * n).reshape(n, 2) - p
        p = p + move * np.minimum(1, 1 / np.maximum(np.hypot(*move.T), 1e-9))[:, None]
    return p, t * 0.5


def smooth(v, sigma):
    r = int(4 * sigma)
    w = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    return np.convolve(np.pad(v, r, mode='reflect', reflect_type='odd'), w / w.sum(), 'valid')


def without_bridges(dist, height):
    """Il modello del terreno passa sotto i ponti: si scartano le quote che cadono nel torrente e si va dritti."""
    trend = np.interp(dist, [dist[0], dist[-1]], [height[0], height[-1]])
    usual = np.interp(dist, *zip(*[(d, np.median((height - trend)[np.abs(dist - d) < 60])) for d in np.arange(0, dist[-1], 10)]))
    holes = dist[height - trend - usual < -1.8]
    keep = np.min(np.abs(dist[:, None] - holes[None]), axis=1, initial=np.inf) > 8
    return dist[keep], height[keep]


def bends(k, widest=70, least=45, longest=360):
    """Curve da segnalare, più strette di `widest` metri e di almeno `least` gradi: da dove la strada comincia a girare a dove smette."""
    out = []
    i = 0
    while i < len(k):
        j = i + 1
        while j < len(k) and np.sign(k[j]) == np.sign(k[i]):
            j += 1
        peak = np.abs(k[i:j]).max()
        inside = i + np.flatnonzero(np.abs(k[i:j]) > max(0.5 * peak, 0.42 / widest))
        a, b = (inside[0], inside[-1] + 1) if len(inside) else (i, i)
        angle = np.degrees(np.abs(k[a:b].sum()) * STEP)
        if angle >= least and peak > 1 / widest:
            # Oltre `longest` gradi sono due curve attaccate: si dividono dove la strada si apre.
            cuts = [a, a + int(np.argmin(np.abs(k[a + (b - a) // 4:b - (b - a) // 4]))) + (b - a) // 4, b] if angle > longest else [a, b]
            for a, b in zip(cuts, cuts[1:]):
                out.append({
                    'da': int(a), 'a': int(b), 'verso': int(np.sign(k[i])),
                    'raggio': round(float(1 / np.mean(np.sort(np.abs(k[a:b]))[-(b - a) * 2 // 3:])), 1),
                    'angolo': round(float(np.degrees(np.abs(k[a:b].sum()) * STEP))),
                })
        i = j
    # Le controcurve che aprono e chiudono un tornante ne fanno parte: segnalarle a parte confonde e basta.
    turns = [c for c in out if c['angolo'] >= 100]
    alone = lambda c: all(c['da'] - t['a'] > 7 or t['da'] - c['a'] > 7 or c['verso'] == t['verso'] for t in turns)
    return [c for c in out if c['angolo'] >= 100 or alone(c)]


def build(name, cfg):
    raw = json.loads((HERE / 'dati' / f'{name}.json').read_text())
    axis = np.array(raw['asse'])
    axis = resample(axis, 0.5)
    first, last = (int(s / 0.5) for s in cfg['tratto'])
    piece = axis[first:last]
    line, along = relax(piece, cfg['raggio_minimo'], cfg['distanza_minima'])
    s = arc(line)
    line = resample(line, STEP)
    dist, height = without_bridges(*np.array(raw['quote']).T)
    y = np.interp(np.interp(np.arange(len(line)) * STEP, s, along) + cfg['tratto'][0], dist, height)
    y = smooth(y, 7)
    # Assi del gioco: x verso est, z verso sud, direzione zero verso sud, curvatura positiva a sinistra.
    d = np.diff(line, axis=0)
    h = np.unwrap(np.arctan2(d[:, 0], -d[:, 1]))
    k = np.r_[0, np.diff(h) / STEP, 0]
    k = smooth(k, 1)
    slope = np.gradient(y, STEP)
    corners = bends(k, *cfg.get('curve', []))
    out = {
        'fonte': raw['fonte'], 'scaricato': raw['scaricato'],
        'direzione': round(float(h[0]), 5), 'quota': round(float(y[0]), 1), 'curve': corners,
        'arrivo': [round(float(line[-1, 0] - line[0, 0]), 1), round(float(line[0, 1] - line[-1, 1]), 1)],
        'curvatura': [round(float(v), 5) for v in k], 'pendenza': [round(float(v), 4) for v in slope],
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f'{name}.json').write_text(json.dumps(out, separators=(',', ':')) + '\n')
    off = cKDTree(piece).query(line)[0]
    turns = [c for c in corners if c['angolo'] >= 100]
    print(f'{name}: {len(line) * STEP:.0f} m, da {y[0]:.0f} a {y[-1]:.0f} m, {len(turns)} tornanti su {len(corners)} curve, '
          f'raggio minimo {1 / np.abs(k).max():.1f} m, pendenza massima {slope.max():.1%}, '
          f'scarto dall\'asse {np.median(off):.1f} m mediano e {off.max():.1f} m massimo')
    return line, piece, corners, k, slope


def main():
    passes = json.loads((HERE / 'passi.json').read_text())
    for name in sys.argv[1:] or passes:
        build(name, passes[name])


if __name__ == '__main__':
    main()

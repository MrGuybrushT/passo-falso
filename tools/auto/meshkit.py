"""Attrezzi per scolpire carrozzerie: superfici implicite, tagli esatti lungo contorni, export glTF."""
import json, struct
import numpy as np

def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0)
    return np.maximum(a, b) + h * h / (4 * k)

def smin(a, b, k):
    return -smax(-a, -b, k)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

class Mesh:
    def __init__(self, p, n, f):
        self.p, self.n, self.f = np.asarray(p, float), np.asarray(n, float), np.asarray(f, int).reshape(-1, 3)

    def compact(self):
        used, inv = np.unique(self.f, return_inverse=True)
        return Mesh(self.p[used], self.n[used], inv.reshape(-1, 3))

    def mirrored(self):
        s = np.array([-1, 1, 1])
        return Mesh(self.p * s, self.n * s, self.f[:, ::-1])

    def moved(self, d):
        return Mesh(self.p + np.asarray(d), self.n, self.f)

def join(*ms):
    ms = [m for m in ms if len(m.f)]
    if not ms:
        return Mesh(np.zeros((0, 3)), np.zeros((0, 3)), [])
    off = np.cumsum([0] + [len(m.p) for m in ms[:-1]])
    return Mesh(np.vstack([m.p for m in ms]), np.vstack([m.n for m in ms]), np.vstack([m.f + o for m, o in zip(ms, off)]))

def both(m):
    return join(m, m.mirrored())

def raycast(f, origins, dirs, reach):
    """Primo zero di f lungo ogni raggio, partendo dall'interno."""
    lo = np.zeros(len(origins)); hi = np.full(len(origins), reach); done = np.zeros(len(origins), bool)
    for t in np.linspace(0, reach, 90)[1:]:
        out = f(*(origins + dirs * t).T) > 0
        hi[out & ~done] = t; done |= out
        lo[~done] = t
    for _ in range(26):
        mid = (lo + hi) / 2
        out = f(*(origins + dirs * mid[:, None]).T) > 0
        hi = np.where(out, mid, hi); lo = np.where(out, lo, mid)
    return origins + dirs * lo[:, None]

def gradient(f, p, e=1.5e-3):
    g = np.stack([f(*(p + d).T) - f(*(p - d).T) for d in np.eye(3) * e], 1)
    return g / np.linalg.norm(g, axis=1, keepdims=True)

def capsule(f, y0, z0, z1, step, ntheta, ncap, reach=1.6):
    """Mezza superficie (x >= 0) vista da un asse interno: tratto centrale a fette, estremità a ventaglio."""
    rows = [(z0, -a) for a in np.linspace(np.pi / 2, 0, ncap)[:-1]] + [(z, 0) for z in np.arange(z0, z1, step)] + [(z1, a) for a in np.linspace(0, np.pi / 2, ncap)]
    th = np.linspace(-np.pi / 2, np.pi / 2, ntheta)
    o = np.array([[0, y0, z] for z, _ in rows for _ in th])
    d = np.array([[np.cos(t) * np.cos(a), np.sin(t) * np.cos(a), np.sin(a)] for _, a in rows for t in th])
    p = raycast(f, o, d, reach); p[:, 0] = np.maximum(p[:, 0], 0)
    n = gradient(f, p)
    i = np.arange((len(rows) - 1) * ntheta).reshape(-1, ntheta)[:, :-1].ravel()
    a, b, c, e = i, i + 1, i + ntheta + 1, i + ntheta
    m = Mesh(p, n, np.vstack([np.c_[a, c, b], np.c_[a, e, c]]))
    t = m.p[m.f]; nn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    flip = np.einsum('ij,ij->i', nn, m.n[m.f[:, 0]]) < 0
    m.f[flip] = m.f[flip][:, ::-1]
    return m

def polygon(points, radius=0.0):
    """Distanza con segno (negativa dentro) da un poligono, con angoli arrotondati."""
    q = np.asarray(points, float); q = q[np.linalg.norm(q - np.roll(q, 1, 0), axis=1) > 1e-6]
    def raw(u, v, q):
        a, b = q, np.roll(q, -1, 0)
        best = np.full(u.shape, 1e9); inside = np.zeros(u.shape, bool)
        for (ax, ay), (bx, by) in zip(a, b):
            ex, ey = bx - ax, by - ay
            t = np.clip(((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey), 0, 1)
            best = np.minimum(best, np.hypot(u - ax - t * ex, v - ay - t * ey))
            if by != ay:
                inside ^= ((ay > v) != (by > v)) & (u < ex * (v - ay) / ey + ax)
        return np.where(inside, -best, best)
    if radius == 0:
        return lambda u, v: raw(u, v, q)
    area = np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])
    if area < 0: q = q[::-1]
    shrunk = []
    for i in range(len(q)):
        e1, e2 = q[i] - q[i - 1], q[(i + 1) % len(q)] - q[i]
        n1 = np.array([-e1[1], e1[0]]) / np.linalg.norm(e1); n2 = np.array([-e2[1], e2[0]]) / np.linalg.norm(e2)
        shrunk.append(q[i] + (n1 + n2) * radius / (1 + n1 @ n2))
    shrunk = np.array(shrunk)
    return lambda u, v: raw(u, v, shrunk) - radius

def spline(points, r=0.0):
    """Curva dolce per punti (monotona a tratti, senza sorpassi)."""
    from scipy.interpolate import PchipInterpolator
    q = np.array(sorted(points), float); g = PchipInterpolator(q[:, 0], q[:, 1])
    lo, hi = q[0, 0], q[-1, 0]
    s0, s1 = g.derivative()(lo), g.derivative()(hi)
    return lambda x: g(np.clip(x, lo, hi)) + np.minimum(x - lo, 0) * s0 + np.maximum(x - hi, 0) * s1

def refine(m, times=1):
    """Ogni triangolo in quattro: serve prima di ritagliare dettagli più fini della griglia."""
    for _ in range(times):
        a, b, c = m.f.T; k = len(m.p); n = len(a); i = np.arange(n)
        mid = lambda u, v: ((m.p[u] + m.p[v]) / 2, m.n[u] + m.n[v])
        q = [mid(a, b), mid(b, c), mid(c, a)]
        nn = np.vstack([x[1] for x in q]); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        ab, bc, ca = k + i, k + n + i, k + 2 * n + i
        m = Mesh(np.vstack([m.p] + [x[0] for x in q]), np.vstack([m.n, nn]), np.vstack([np.c_[a, ab, ca], np.c_[ab, b, bc], np.c_[ca, bc, c], np.c_[ab, bc, ca]]))
    return m

def adapt(m, f, angle=7.0, finest=.006, passes=4):
    """Infittisce solo dove la superficie curva: divide gli spigoli e riporta i punti nuovi sulla forma."""
    for _ in range(passes):
        t = m.f; e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
        ed, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(3, -1).T
        a, b = ed.T
        bend = np.degrees(np.arccos(np.clip(np.einsum('ij,ij->i', m.n[a], m.n[b]), -1, 1)))
        mark = (bend > angle) & (np.linalg.norm(m.p[a] - m.p[b], axis=1) > finest * 2)
        if not mark.any(): break
        q = (m.p[a[mark]] + m.p[b[mark]]) / 2
        for _ in range(4):
            g = np.stack([f(*(q + d).T) - f(*(q - d).T) for d in np.eye(3) * 1e-3], 1) / 2e-3
            q = q - g * np.clip(f(*q.T) / np.maximum(np.einsum('ij,ij->i', g, g), .05), -.02, .02)[:, None]
        q[:, 0] = np.where((m.p[a[mark], 0] < 1e-6) & (m.p[b[mark], 0] < 1e-6), 0, np.maximum(q[:, 0], 0))
        idx = np.full(len(ed), -1); idx[mark] = len(m.p) + np.arange(mark.sum())
        n = gradient(f, q); mid = idx[inv]; c = (mid >= 0).sum(1); out = [t[c == 0]]
        s = c == 3; (u, v, w), (x, y, z) = t[s].T, mid[s].T
        out += [np.c_[u, x, z], np.c_[x, v, y], np.c_[z, y, w], np.c_[x, y, z]]
        for k in range(3):
            r = np.roll(np.arange(3), -k)
            s = (c == 1) & (mid[:, r[0]] >= 0); (u, v, w), x = t[s][:, r].T, mid[s][:, r[0]]
            out += [np.c_[u, x, w], np.c_[x, v, w]]
            s = (c == 2) & (mid[:, r[2]] < 0); (u, v, w), x, y = t[s][:, r].T, mid[s][:, r[0]], mid[s][:, r[1]]
            out += [np.c_[x, v, y], np.c_[u, x, y], np.c_[u, y, w]]
        m = Mesh(np.vstack([m.p, q]), np.vstack([m.n, n]), np.vstack(out))
    return m

def split(m, d):
    """Divide la mesh dove d cambia segno. Ritorna (dentro, fuori, segmenti del taglio)."""
    d = np.where(np.abs(d) < 1e-7, 1e-7, d)
    f = m.f; s = d[f] < 0; k = s.sum(1)
    ins, outs = [f[k == 3]], [f[k == 0]]
    P, N, segs, base = [m.p], [m.n], [], len(m.p)
    for count, lone_in in ((1, True), (2, False)):
        g = f[k == count]
        if not len(g): continue
        col = np.argmax(s[k == count] == lone_in, 1); r = np.arange(len(g))
        a, b, c = g[r, col], g[r, (col + 1) % 3], g[r, (col + 2) % 3]
        def cut(i, j):
            nonlocal base
            t = (d[i] / (d[i] - d[j]))[:, None]
            P.append(m.p[i] + (m.p[j] - m.p[i]) * t)
            nn = m.n[i] + (m.n[j] - m.n[i]) * t; N.append(nn / np.linalg.norm(nn, axis=1, keepdims=True))
            base += len(i); return np.arange(base - len(i), base)
        ab, ac = cut(a, b), cut(a, c)
        tip, rest = np.c_[a, ab, ac], np.vstack([np.c_[ab, b, c], np.c_[ab, c, ac]])
        (ins if lone_in else outs).append(tip); (outs if lone_in else ins).append(rest)
        segs.append(np.c_[ab, ac] if lone_in else np.c_[ac, ab])
    p, n = np.vstack(P), np.vstack(N)
    seg = np.vstack(segs) if segs else np.zeros((0, 2), int)
    return Mesh(p, n, np.vstack(ins)).compact(), Mesh(p, n, np.vstack(outs)).compact(), p[seg]

def chain(segs, tol=4e-4):
    """Unisce i segmenti di un taglio in spezzate e toglie i punti superflui. Ritorna gli indici in segs.reshape(-1, 3)."""
    if not len(segs): return []
    q = segs.reshape(-1, 3); _, node = np.unique(np.round(q * 2e4).astype(np.int64), axis=0, return_inverse=True); node = node.reshape(-1)
    links = {}
    for k in range(len(segs)):
        a, b = node[2 * k], node[2 * k + 1]
        if a != b: links.setdefault(a, []).append((b, 2 * k, 2 * k + 1)); links.setdefault(b, []).append((a, 2 * k + 1, 2 * k))
    used, lines = set(), []
    for first in sorted(links, key=lambda n: len(links[n]) == 2):
        for start in links[first]:
            if start[1] // 2 in used: continue
            line, step = [start[1]], start
            while step:
                used.add(step[1] // 2); line.append(step[2])
                step = next((t for t in links[step[0]] if t[1] // 2 not in used), None) if len(links[step[0]]) == 2 else None
            lines.append(line)
    out = []
    for line in lines:
        p = q[line]; keep = {0, len(p) - 1}; todo = [(0, len(p) - 1)]
        if np.linalg.norm(p[0] - p[-1]) < 1e-4 and len(p) > 3: m = len(p) // 2; keep.add(m); todo = [(0, m), (m, len(p) - 1)]
        while todo:
            a, b = todo.pop()
            if b - a < 2: continue
            d = p[b] - p[a]; r = p[a + 1:b] - p[a]; t = np.clip(r @ d / max(d @ d, 1e-12), 0, 1); e = np.linalg.norm(r - t[:, None] * d, axis=1); k = e.argmax()
            if e[k] > tol: keep.add(a + 1 + k); todo += [(a, a + 1 + k), (a + 1 + k, b)]
        out.append([line[k] for k in sorted(keep)])
    return out

def wall(segs, delta, tol=4e-4):
    """Parete che scende dal bordo di un taglio lungo delta: un vettore, uno per segmento o uno per estremo."""
    if not len(segs): return join()
    delta = np.asarray(delta, float)
    if delta.ndim == 2: delta = delta[:, None]
    q, d = segs.reshape(-1, 3), np.broadcast_to(delta, segs.shape).reshape(-1, 3)
    return join(*(grid(np.stack([q[line], q[line] + d[line]])) for line in chain(segs, tol)))

def grid(p, closed=False):
    """Superficie da una griglia di punti (righe x colonne x 3), con normali mediate."""
    r, c = p.shape[:2]; i = np.arange(r * c).reshape(r, c)
    a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    f = np.vstack([np.c_[a, b, d], np.c_[a, d, e]]); q = p.reshape(-1, 3)
    fn = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]]); n = np.zeros_like(q)
    for j in range(3): np.add.at(n, f[:, j], fn)
    n = n.reshape(r, c, 3)
    if closed: n[:, 0] = n[:, -1] = n[:, 0] + n[:, -1]
    n = n.reshape(-1, 3); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return Mesh(q, n, f)

def flat(m):
    """Normali per faccia, per i pezzi a spigolo vivo."""
    t = m.p[m.f]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return Mesh(t.reshape(-1, 3), np.repeat(n, 3, 0), np.arange(len(t) * 3).reshape(-1, 3))

def revolve(profile, n=48, sharp=()):
    """Solido di rotazione attorno a x: profilo [(x, raggio)]. Gli indici in `sharp` restano spigoli."""
    parts, start = [], 0
    for end in [*sharp, len(profile) - 1]:
        q = np.array(profile[start:end + 1], float); a = np.linspace(0, 2 * np.pi, n + 1)
        parts.append(grid(np.stack([np.repeat(q[:, :1], n + 1, 1), q[:, 1:] * np.cos(a), q[:, 1:] * np.sin(a)], 2), True)); start = end
    return join(*parts)

def box(size, at=(0, 0, 0)):
    s = np.array(size) / 2; q = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s + np.array(at)
    f = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]
    return flat(Mesh(q, q, f))

def write_glb(path, parts, reach=2.6):
    """Un nodo per pezzo, posizioni a 16 bit e normali a 8 (KHR_mesh_quantization). parts = {nome: Mesh}."""
    blob, views, acc, nodes, meshes = bytearray(), [], [], [], []
    def push(a, target, stride=None):
        blob.extend(b'\0' * (-len(blob) % 4)); v = dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)
        if stride: v['byteStride'] = stride
        views.append(v); blob.extend(a.tobytes()); return len(views) - 1
    for name, m in parts.items():
        m = m.compact(); q = np.zeros((len(m.p), 4), '<i2'); q[:, :3] = np.round(m.p / reach * 32767)
        n = np.zeros((len(m.p), 4), 'i1'); n[:, :3] = np.round(m.n * 127)
        both = np.unique(np.c_[q[:, :3], n[:, :3]], axis=0, return_index=True, return_inverse=True); q, n, f = q[both[1]], n[both[1]], both[2].reshape(-1)[m.f]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
        if not len(f): continue
        small = len(q) < 65535; at = len(acc)
        acc += [dict(bufferView=push(q, 34962, 8), componentType=5122, normalized=True, count=len(q), type='VEC3', min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist()),
                dict(bufferView=push(n, 34962, 4), componentType=5120, normalized=True, count=len(n), type='VEC3'),
                dict(bufferView=push(f.astype('<u2' if small else '<u4').ravel(), 34963), componentType=5123 if small else 5125, count=f.size, type='SCALAR')]
        meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=at, NORMAL=at + 1), indices=at + 2)])); nodes.append(dict(name=name, mesh=len(meshes) - 1, scale=[reach] * 3))
    blob.extend(b'\0' * (-len(blob) % 4)); ext = ['KHR_mesh_quantization']
    js = json.dumps(dict(asset=dict(version='2.0'), extensionsUsed=ext, extensionsRequired=ext, scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]), separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as out: out.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)

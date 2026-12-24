"""Cerchi: raggio e larghezza unitari, asse lungo x, faccia esterna verso +x. Il gioco li scala su ogni ruota."""
from carkit import *

def turned(m, a):
    c, s = np.cos(a), np.sin(a); r = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); return Mesh(m.p @ r.T, m.n @ r.T, m.f)

def spoke(angle, half, face, r0=.16, r1=.95, rows=8, depth=.16):
    """Razza: angolo, semilarghezza e quota della faccia sono funzioni di t (0 mozzo, 1 canale)."""
    out = []
    for t in np.linspace(0, 1, rows):
        rad = r0 + (r1 - r0) * t; a, h, x = angle(t), half(t), face(t); mid = np.array([0, rad * np.cos(a), rad * np.sin(a)]); tan = np.array([0, -np.sin(a), np.cos(a)])
        out.append([mid + tan * b + [q, 0, 0] for q, b in ((x - depth, -h * 1.2), (x - .02, -h), (x, -h * .6), (x, h * .6), (x - .02, h), (x - depth, h * 1.2))])
    return flat(grid(np.array(out)))

def wheel(name, spokes, lip=.05, hub=.17, face=.40, holes=0):
    parts = [revolve([(.47, 1.0), (.50, .985), (.495, 1 - lip * .5), (.44, 1 - lip), (.30, .90), (-.45, .86)], 40, (2, 3))]
    parts += spokes
    parts += [revolve([(face - .12, hub * 1.25), (face - .01, hub * 1.15), (face, hub), (face, .0)], 24, (1, 2))]
    return {f'{name}__rim': join(*parts), f'{name}__dark': join(revolve([(face + .004, .075), (face + .012, .06), (face + .012, 0)], 16), revolve([(-.40, .88), (-.40, 0)], 32))}

def star(n, pair, make): return [turned(make(s), 2 * np.pi * i / n) for i in range(n) for s in ((-1, 1) if pair else (1,))]

const = lambda v: (lambda t: v)
curve = lambda *p: (lambda t, q=np.array(p): float(np.interp(t, np.linspace(0, 1, len(q)), q)))
S = np.pi

DESIGNS = {
    # Di serie, uno per auto.
    'falena': wheel('falena', star(5, True, lambda s: spoke(lambda t: s * (.10 + .16 * t), curve(.040, .034, .036), curve(.40, .42, .46)))),
    'zanzara': wheel('zanzara', star(4, True, lambda s: spoke(lambda t: s * (.16 + .20 * t), curve(.070, .055, .060), curve(.41, .44, .46)))),
    'grillo': wheel('grillo', star(5, True, lambda s: spoke(lambda t: s * (.05 + .30 * t), curve(.060, .040, .034), curve(.40, .44, .465)))),
    'libellula': wheel('libellula', star(6, True, lambda s: spoke(lambda t: s * (.10 + .10 * t ** 2), curve(.045, .030, .034), curve(.40, .43, .46)))),
    'vedova': wheel('vedova', star(5, True, lambda s: spoke(lambda t: s * (.36 * (1 - t) ** 1.1 + .115 + .075 * t), curve(.050, .040, .046), curve(.36, .34, .45), .20)), hub=.22, face=.37),
    'tarantola': wheel('tarantola', star(10, False, lambda s: spoke(const(0), curve(.060, .046, .050), curve(.36, .43, .47))), lip=.04),
    'gufo': wheel('gufo', star(5, True, lambda s: spoke(lambda t: s * (.13 + .22 * t), curve(.050, .042, .048), curve(.38, .42, .46)))),
    'cervo': wheel('cervo', star(10, False, lambda s: spoke(lambda t: .10 * t, curve(.070, .050, .040), curve(.30, .39, .46))) + star(10, False, lambda s: spoke(lambda t: .10 * t + .12 * t, curve(.02, .02, .022), curve(.30, .39, .455), .50)), lip=.035, face=.32, hub=.15),
    # A catalogo.
    'spokes': wheel('spokes', star(5, False, lambda s: spoke(const(0), curve(.150, .125, .165), curve(.40, .44, .47)))),
    'mesh': wheel('mesh', [m for s in (-1, 1) for m in star(14, False, lambda _, s=s: spoke(lambda t: s * .45 * t, curve(.030, .024, .024), curve(.37, .40, .43)))], lip=.07),
    'deep': wheel('deep', star(6, False, lambda s: spoke(const(0), curve(.115, .085, .100), curve(.24, .22, .24), .16, .88)), lip=.13, face=.25),
}

def export():
    parts = {k: m for d in DESIGNS.values() for k, m in d.items()}
    write_glb(OUT / 'wheels.glb', parts); print('cerchi', {k: len(d[f'{k}__rim'].f) for k, d in DESIGNS.items()}, (OUT / 'wheels.glb').stat().st_size // 1024, 'kB')

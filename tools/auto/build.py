"""Rigenera tutti i modelli del gioco: python3 build.py [auto...]"""
import sys
from concurrent.futures import ProcessPoolExecutor
from importlib import import_module

CARS = ['falena', 'zanzara', 'grillo', 'libellula', 'vedova', 'tarantola', 'gufo', 'cervo']

def make(name): return getattr(import_module(name), name.capitalize())().export()

if __name__ == '__main__':
    import wheels
    names = sys.argv[1:] or CARS
    with ProcessPoolExecutor() as pool: infos = dict(zip(names, pool.map(make, names)))
    from carkit import save_models
    save_models(infos)
    if not sys.argv[1:]: wheels.export()

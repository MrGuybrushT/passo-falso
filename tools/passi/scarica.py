"""Scarica asse e quote di una strada dai servizi di swisstopo: python3 scarica.py [passo...]

Asse: swissTLM3D, strade e sentieri. Quote: servizio dei profili, dal modello del terreno.
Fonte da citare: Ufficio federale di topografia swisstopo. Coordinate LV95, quote LN02, in metri.
"""
import datetime
import heapq
import json
import math
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
API = 'https://api3.geo.admin.ch/rest/services'
LAYER = 'ch.swisstopo.swisstlm3d-strassen'
LIMIT = 200
# Tipi di oggetto da escludere: sentieri, che tagliano i tornanti.
FOOTPATHS = {15, 16}


def call(url, data=None):
    body = urllib.parse.urlencode(data).encode() if data else None
    with urllib.request.urlopen(url, data=body, timeout=60) as r:
        return json.load(r)


def roads(area):
    # Le pagine del servizio si sovrappongono un po': si scorre fino all'ultima e si tolgono i doppioni.
    found, offset, page = {}, 0, None
    while page is None or len(page) >= LIMIT:
        query = urllib.parse.urlencode({
            'geometry': ','.join(map(str, area)), 'geometryType': 'esriGeometryEnvelope', 'tolerance': 0,
            'layers': f'all:{LAYER}', 'geometryFormat': 'geojson', 'returnGeometry': 'true', 'sr': 2056,
            'limit': LIMIT, 'offset': offset,
        })
        page = call(f'{API}/ech/MapServer/identify?{query}')['results']
        found |= {f['id']: f for f in page}
        offset += LIMIT
    return [[tuple(p) for p in line] for f in found.values() if f['properties']['objektart'] not in FOOTPATHS
            for line in f['geometry']['coordinates']]


def shortest(lines, start, end):
    """La strada più corta fra due punti della rete: segue l'asse da un incrocio all'altro."""
    graph = defaultdict(list)
    for line in lines:
        length = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
        graph[line[0]].append((line[-1], length, line))
        graph[line[-1]].append((line[0], length, line[::-1]))
    start, end = (min(graph, key=lambda q: math.dist(p, q)) for p in (start, end))
    best, back, queue = {start: 0}, {}, [(0, start)]
    while queue:
        d, u = heapq.heappop(queue)
        if u == end:
            break
        for v, length, line in graph[u]:
            if d + length < best.get(v, math.inf):
                best[v] = d + length
                back[v] = (u, line)
                heapq.heappush(queue, (d + length, v))
    path = [end]
    while path[0] != start:
        _, line = back[path[0]]
        path = line[:-1] + path
    return path


def profile(path):
    geom = json.dumps({'type': 'LineString', 'coordinates': path})
    points = call(f'{API}/profile.json', {'geom': geom, 'sr': 2056, 'nb_points': 3000, 'distinct_points': 'true'})
    return [[p['dist'], p['alts']['COMB']] for p in points]


def main():
    passes = json.loads((HERE / 'passi.json').read_text())
    for name in sys.argv[1:] or passes:
        p = passes[name]
        axis = shortest(roads(p['area']), p['da'], p['a'])
        out = {
            'fonte': 'Ufficio federale di topografia swisstopo (swissTLM3D, swissALTI3D)',
            'scaricato': datetime.date.today().isoformat(), 'asse': axis, 'quote': profile(axis),
        }
        (HERE / 'dati' / f'{name}.json').write_text(json.dumps(out, separators=(',', ':')) + '\n')
        print(f'{name}: {len(axis)} vertici, {len(out["quote"])} quote')


if __name__ == '__main__':
    main()

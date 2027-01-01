"""Agrega os tempos reais de apresentacao. Um CSV ou log de execucoes completas."""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path

FIELDS = ('mode birds batch frames wall_us draw_us sim_us geo_us min max extra '
          'hits agents dual sram slow state').split()


def read(path):
    with path.open() as f:
        if path.suffix == '.csv':
            data = csv.reader(f)
            if next(data) != FIELDS:
                raise ValueError('Cabecalho inesperado')
            yield from (list(map(int, row)) for row in data)
        else:
            for line in f:
                if match := re.search(r'VL20 (\d+(?: \d+){16})\s*$', line):
                    yield list(map(int, match[1].split()))


def report(rows):
    cases = defaultdict(list)
    signatures = {}
    print('modo aves lote frames   fps   desenho_ms sim_ms geo_ms  cena_min/max  extra  acertos agentes/quadro >26ms')
    for r in rows:
        mode, birds, batch, frames, wall, draw, sim, geo, low, high, extra, hits, agents, dual, sram, slow, state = r
        if (not (0 < frames == dual and wall > 0 and draw > 0 and 0 < low <= high)
                or (mode and low < 20000) or extra != 2*birds*frames or
                not (0 <= hits <= frames and hits <= agents <= batch*hits) or
                (batch and not hits)):
            raise ValueError(f'Amostra invalida: {r}')
        key = birds, frames
        if signatures.setdefault(key, state) != state:
            raise ValueError(f'Simulacao divergente: {key}')
        cases[mode, birds, batch].append(r)
    if not cases:
        raise ValueError('Sem dados VL20')
    for key, group in sorted(cases.items()):
        cols = list(zip(*group))
        m, n, b = key
        _, _, _, f, wall, draw, sim, geo, _, _, extra, hits, used, _, _, slow, _ = map(sum, cols)
        print(f'{m:4} {n:4} {b:4} {f:6} {1e6*f/wall:6.2f} {draw/f/1000:10.3f} {sim/f/1000:6.3f} '
              f'{geo/f/1000:6.3f} {min(cols[8]):5}/{max(cols[9]):5} {extra/f:6.1f} {hits:6} {used/f:10.1f} {slow:7}')


if __name__ == '__main__':
    report([row for arg in sys.argv[1:] for row in read(Path(arg))])

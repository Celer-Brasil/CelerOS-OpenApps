"""Comparacao opcional com o PlaneGCS do FreeCAD. pip install planegcs==0.9.6"""
import json
import math
from pathlib import Path
import subprocess

from planegcs import Sketch, SolveStatus

APP = Path(__file__).resolve().parents[1] / "apps" / "Croqui"
RUN = """
const G = require('./geometry');
const C = require('./constraints')(G,require('./dogleg'));
const cases = JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(({items,rules,tip})=>{
    const fit = C.solve(items,rules,{numeric:true});
    if (!fit.items) return {error:fit.error};
    if (C.issue(fit.items,rules) || !G.valid({version:1,items:fit.items})) throw Error('invalid');
    return {p:G.anchor(fit.items,tip),dof:C.diagnose(fit.items,rules).dof,steps:fit.iterations};
})));
"""


def fixture(points, edges, fixed, locks=(), relations=()):
    # Pontos compartilhados do PlaneGCS viram coincidencias no Croqui.
    s = Sketch()
    pts = [s.add_point(*p) for p in points]
    lines = [s.add_line(pts[a], pts[b]) for a, b in edges]
    items = [dict(kind="line", p=[points[a], points[b]]) for a, b in edges]
    rules, refs = [], {}
    for line, pair in enumerate(edges):
        for j, v in enumerate(pair):
            if v in refs:
                rules.append(dict(kind="co", a=refs[v], b=[line, j]))
            else:
                refs[v] = [line, j]
    for i in fixed:
        s.fix_point(pts[i], *points[i])
        rules.append(dict(kind="fix", a=refs[i], p=points[i]))
    for a, b, cm in locks:
        s.p2p_distance(pts[a], pts[b], s.add_fixed_param(cm))
        items.append(dict(kind="dim", p=[points[a], points[b]], off=10,
                          refs=[refs[a], refs[b]], lock=cm))
    for kind, a, b in relations:
        method = {"parallel": s.parallel, "perp": s.perpendicular, "equal": s.equal_length}[kind]
        method(lines[a], lines[b])
        rules.append(dict(kind=kind, a=[a, 0], b=[b, 0]))
    dof = s.diagnose().dof
    status = s.solve()
    if status != SolveStatus.Success:
        raise RuntimeError((status, points))
    return dict(items=items, rules=rules, tip=refs[len(pts)-1],
                expected=s.get_point(pts[-1]), dof=dof)


def main():
    cases = []
    for scale in [1, 2, 5, 10]:
        for sign in [-1, 1]:
            for width in [280, 374, 600, 710, 800, 960]:
                cases.append(fixture([(0, 0), (width*scale, 0), ((width//2-40)*scale, sign*320*scale)],
                                     [(0, 2), (1, 2)], [0, 1],
                                     [(0, 2, 500*scale), (1, 2, 500*scale)]))
    for a, b in [(600, 0), (0, 600), (360, 480), (-480, 360)]:
        for kind in ["parallel", "perp"]:
            u, v = (a, b) if kind == "parallel" else (-b, a)
            cases.append(fixture([(0, 0), (a, b), (100, 200), (100+u-60, 200+v+30)],
                                 [(0, 1), (2, 3)], [0, 1, 2], [(2, 3, 500)], [(kind, 0, 1)]))
    # Partes livres nao podem alterar o ponto ja definido nem sumir do posto.
    for n in range(1, 5):
        points = [(0, 0), (300, 400)] + [(p, p+100) for p in range(0, n*200, 100)]
        points.append((310, 380))
        edges = [(0, len(points)-1), (1, len(points)-1)] + [(i, i+1) for i in range(2, 2+n*2, 2)]
        cases.append(fixture(points, edges, [0, 1], [(0, len(points)-1, 400), (1, len(points)-1, 300)]))
    result = json.loads(subprocess.run(["node", "-e", RUN], cwd=APP, text=True,
                                       input=json.dumps(cases), capture_output=True, check=True).stdout)
    errors = []
    for i, (case, fit) in enumerate(zip(cases, result, strict=True)):
        if "error" in fit or fit["dof"] != case["dof"] or math.dist(fit["p"], case["expected"]) > 0.71:
            errors.append((i, case["expected"], case["dof"], fit))
    if errors:
        raise AssertionError(errors)
    print(f"OK: {len(cases)} casos, graus de liberdade e posicao ate 0,71 cm. "
          f"Maximo de {max(f['steps'] for f in result)} iteracoes.")


if __name__ == "__main__":
    main()

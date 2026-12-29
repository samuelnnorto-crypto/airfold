"""A small inverse-projection model. Works with Python 3.10+ standard library.
Run 'python make_solids.py' in a writable folder. Coordinates are millimetres.
Set outlines in PLANS to simple disjoint polygons without holes. xy is the
receiving plane, +z points from the receiver towards a point emitter.
"""

import csv
import json
import math
import random
import sys
from itertools import combinations
from pathlib import Path

PLANS = {
    "nectar": [
        [
            [246, 56],
            [121, 38],
            [115, 24],
            [96, 6],
            [86, -12],
            [66, -31],
            [34, -46],
            [4, -50],
            [-34, -61],
            [-104, -137],
            [-162, -167],
            [-121, -124],
            [-184, -144],
            [-87, -73],
            [-64, -51],
            [-30, -28],
            [-41, -7],
            [-114, 8],
            [-164, 33],
            [-112, 25],
            [-175, 58],
            [-204, 90],
            [-128, 58],
            [-189, 106],
            [-212, 149],
            [-121, 90],
            [-146, 124],
            [-158, 163],
            [-79, 118],
            [-27, 82],
            [10, 36],
            [28, 24],
            [57, 36],
            [79, 58],
            [97, 61],
            [117, 50],
        ],
    ],
    "cutter": [
        [[-215, -81], [212, -81], [164, -113], [109, -122], [-151, -122], [-195, -104]],
        [[-20, 173], [-20, -69], [-184, -69], [-130, -22], [-90, 29], [-53, 95]],
        [[-6, 143], [157, -66], [-3, -67], [14, -15], [19, 41], [12, 100]],
        [[-7, 176], [82, 161], [-7, 146]],
        [
            [-175, -139],
            [-113, -132],
            [-26, -142],
            [61, -135],
            [117, -142],
            [222, -128],
            [129, -154],
            [58, -147],
            [-28, -158],
            [-105, -147],
        ],
        [[-228, -125], [-174, -126], [-184, -136]],
    ],
}
LIGHT = 860


def det(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])


def triangulate(poly):
    """Greedy ear clipping with largest interior angle quality first."""
    p = list(poly)
    if sum(det([0, 0], a, b) for a, b in zip(p, p[1:] + p[:1])) < 0:
        p.reverse()
    while len(p) > 3:
        choices = []
        for i, b in enumerate(p):
            a, c = p[i - 1], p[(i + 1) % len(p)]
            if det(a, b, c) <= 1e-8:
                continue
            if any(
                min(det(a, b, q), det(b, c, q), det(c, a, q)) >= -1e-9
                for q in p
                if q not in (a, b, c)
            ):
                continue
            quality = det(a, b, c) / sum(
                math.dist(m, n) ** 2 for m, n in combinations((a, b, c), 2)
            )
            choices.append((quality, i, [a, b, c]))
        if not choices:
            raise ValueError("Simple nondegenerate polygons required")
        _, i, t = max(choices)
        p.pop(i)
        yield t
    if det(*p) <= 1e-9:
        raise ValueError("Collinear or repeated points")
    yield p


def refine(tri):
    if det(*tri) / 2 < 9100:
        yield tri
        return
    i = max(range(3), key=lambda i: math.dist(tri[i], tri[(i + 1) % 3]))
    a, b, c = tri[i:] + tri[:i]
    m = [(j + k) / 2 for j, k in zip(a, b)]
    yield from refine([a, m, c])
    yield from refine([m, b, c])


FACES = [[2, 1, 0], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]]


def build(plan, seed=712):
    """A pair of similar triangular caps occupies a short section of each cone.
    A shared vertex implies the two pieces must use different depth intervals.
    """
    rng = random.Random(seed)
    pieces = []
    triangles = [t for path in plan for tri in triangulate(path) for t in refine(tri)]

    def touch(s, t):
        def on(a, b, p):
            return abs(det(a, b, p)) < 1e-7 and all(
                min(x, y) <= z <= max(x, y) for x, y, z in zip(a, b, p)
            )

        return any(
            on(t[i], t[(i + 1) % 3], p) or on(s[i], s[(i + 1) % 3], q)
            for i in range(3)
            for p, q in zip(s, t)
        )

    near = [
        [j for j, t in enumerate(triangles) if i != j and touch(s, t)]
        for i, s in enumerate(triangles)
    ]
    levels = {}
    while len(levels) < len(triangles):
        i = max(
            (j for j in range(len(near)) if j not in levels),
            key=lambda j: (
                len({levels[k] for k in near[j] if k in levels}),
                len(near[j]),
            ),
        )
        possible = sorted(set(range(13)) - {levels[k] for k in near[i] if k in levels})
        if not possible:
            raise ValueError("Need more depth intervals")
        levels[i] = rng.choice(possible)
    for i, t in enumerate(triangles):
        z = 300 + levels[i] * 26
        # The face heights vary across each triangle. Side edges stay collinear
        # with the design rays, so projecting either cap yields the same outline.
        z0 = [z + rng.randint(0, 10) for _ in t]
        z1 = [z + rng.randint(16, 23) for _ in t]
        vertices = [
            [round(a * (1 - h / LIGHT), 7), round(b * (1 - h / LIGHT), 7), h]
            for layer in (z0, z1)
            for (a, b), h in zip(t, layer)
        ]
        pieces.append(dict(id=f"P{i + 1:02d}", vertices=vertices))
    return pieces


def obj(ps):
    lines = ["# Airfold. Millimetres. Receiver z=0. Point source (0,0,860)."]
    for n, p in enumerate(ps):
        lines += ["o " + p["id"]] + [
            "v " + " ".join(str(k) for k in v) for v in p["vertices"]
        ]
        lines += ["f " + " ".join(str(1 + 6 * n + k) for k in f) for f in FACES]
    return "\n".join(lines) + "\n"


def bake(dest):
    dest.mkdir(exist_ok=True, parents=True)
    body = {"light": LIGHT, "faces": FACES, "plans": {}}
    for name, polys in PLANS.items():
        parts = build(polys)
        print(name, len(parts), "solids")
        body["plans"][name] = {"target": polys, "parts": parts}
        (dest / (name + ".obj")).write_text(obj(parts), encoding="ascii")
        with (dest / (name + ".csv")).open("w", encoding="utf8", newline="") as f:
            w = csv.writer(f)
            w.writerow(["solid", "vertex", "x_mm", "y_mm", "z_mm"])
            for p in parts:
                for k, v in enumerate(p["vertices"]):
                    w.writerow([p["id"], k + 1, *v])
    (dest / "geometry.json").write_text(
        json.dumps(body, separators=(",", ":")), encoding="ascii"
    )


if __name__ == "__main__":
    bake(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("models"))

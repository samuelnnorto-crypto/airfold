"""Independently check exported OBJ solids and point-light shadows.
Requires NumPy and Shapely 2.x. Usage: python verify_solids.py models
"""

import csv
import json
import sys
from collections import Counter
from itertools import combinations
from pathlib import Path

import numpy as np
from shapely import MultiPoint, Polygon, contains_xy, union_all


def read_obj(path):
    verts = []
    parts = []
    fs = []
    for line in path.read_text().splitlines():
        t = line.split()
        if not t:
            continue
        if t[0] == "v":
            verts.append([float(i) for i in t[1:]])
        if t[0] == "o":
            if fs:
                parts.append(fs)
            fs = []
        if t[0] == "f":
            fs.append([int(i) - 1 for i in t[1:]])
    parts.append(fs)
    return np.array(verts), parts


def check(V, fs):
    pairs = Counter((i, j) for f in fs for i, j in zip(f, f[1:] + f[:1]))
    assert len(pairs) == 18 and all(
        c == pairs[j, i] == 1 for (i, j), c in pairs.items()
    )
    faces = []
    normals = []
    edges = []
    w = V[sorted({i for f in fs for i in f})]
    for f in fs:
        p = V[f]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        assert np.linalg.norm(n) > 0.00001
        n = n / np.linalg.norm(n)
        assert np.max((w - p[0]) @ n) < 1e-5
        assert np.max(np.abs((p - p[0]) @ n)) < 1e-5
        normals.append(n)
        for i in range(1, len(p) - 1):
            faces.append(p[[0, i, i + 1]])
    return (
        w,
        np.array(normals),
        np.array([V[j] - V[i] for i, j in pairs if i < j]),
        faces,
    )


def separation(A, B):
    # Separating-axis test for each pair of convex solids.
    a, b = A[0], B[0]
    d = np.vstack(
        [A[1], B[1], np.cross(A[2][:, None, :], B[2][None, :, :]).reshape(-1, 3)]
    )
    d = d[np.linalg.norm(d, axis=1) > 1e-8]
    d = d / np.linalg.norm(d, axis=1)[:, None]
    x, y = a @ d.T, b @ d.T
    return max((x.min(0) - y.max(0)).max(), (y.min(0) - x.max(0)).max())


def hit_array(origin, ray, faces):
    # Moller-Trumbore test. Rays start at the source and end on z=0.
    mask = np.zeros(len(ray), dtype=bool)
    for tri in faces:
        a, b, c = tri
        e = b - a
        f = c - a
        s = origin - a
        cross = np.cross(s, e)
        # Barycentric coordinates of intersection for all remaining rays
        determinant = ray @ np.cross(f, e)
        inv = np.divide(
            1.0,
            determinant,
            out=np.zeros_like(determinant),
            where=np.abs(determinant) > 1e-12,
        )
        u = (ray @ np.cross(f, s)) * inv
        v = (ray @ cross) * inv
        t = np.dot(f, cross) * inv
        mask |= (u >= -1e-10) & (v >= -1e-10) & (u + v <= 1 + 1e-10) & (t > 0) & (t < 1)
    return mask


def main(root):
    data = json.loads((root / "geometry.json").read_text())
    rows = [
        [
            "model",
            "solids",
            "lamp_x_mm",
            "lamp_y_mm",
            "lamp_z_mm",
            "projection_iou_pct",
            "ray_samples",
            "ray_disagreements",
            "min_separating_gap_lower_bound_mm",
        ]
    ]
    rng = np.random.default_rng(809)
    for name, m in data["plans"].items():
        outlines = [Polygon(p) for p in m["target"]]
        assert all(p.is_valid for p in outlines)
        target = union_all(outlines)
        V, F = read_obj(root / (name + ".obj"))
        assert len(F) == len(m["parts"])
        np.testing.assert_allclose(
            V, np.vstack([p["vertices"] for p in m["parts"]]), atol=1e-8
        )
        objects = [check(V, f) for f in F]
        gap = min(separation(a, b) for a, b in combinations(objects, 2))
        assert gap > 0.000001, (name, gap)
        faces = np.array([f for o in objects for f in o[-1]])
        pts = np.c_[rng.uniform([-380, -240], [380, 240], (20000, 2)), np.zeros(20000)]
        for x, y in [(0, 0), (-75, 0), (100, 45)]:
            light = np.array([x, y, data["light"]])
            casts = []
            for obj in objects:
                xyz = obj[0]
                w = light + (xyz - light) * light[2] / (light[2] - xyz[:, 2:3])
                casts.append(MultiPoint(w[:, :2]).convex_hull)
            union = union_all(casts)
            score = 100 * union.intersection(target).area / union.union(target).area
            if not x and not y:
                assert score > 99.99999
            else:
                assert score < 99.9
            hits = hit_array(light, pts - light, faces)
            expected = contains_xy(union, pts[:, 0], pts[:, 1])
            errors = (hits != expected).sum()
            assert errors == 0, (name, errors)
            row = [
                name,
                len(F),
                x,
                y,
                light[2],
                round(score, 7),
                len(pts),
                int(errors),
                round(float(gap), 6),
            ]
            rows.append(row)
            print(", ".join(map(str, row)), flush=True)
    with (root / "verification.csv").open("w", encoding="utf8", newline="") as out:
        csv.writer(out).writerows(rows)


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("models"))

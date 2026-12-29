/* All distances in mm. Angles in degrees. World coordinates, +z toward source. */
const minus = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a.reduce((r, v, i) => r + v * b[i], 0),
  cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x],
  unit = (v) => v.map((k) => k / Math.max(1e-9, Math.hypot(...v))),
  avg = (p) => p[0].map((_, i) => p.reduce((s, v) => s + v[i], 0) / p.length),
  clamp = (a, l, h) => Math.min(h, Math.max(l, a));
const area2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function one(v) {
    const out = [];
    for (const q of v) {
      while (out.length > 1 && area2(out[out.length - 2], out[out.length - 1], q) < 1e-8) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  }
  return one(p).concat(one(p.reverse()));
}
function cast(plan, lx, ly) {
  const D = MODEL.light;
  return plan.parts.map((p) =>
    hull(p.vertices.map(([x, y, z]) => [(D * x - z * lx) / (D - z), (D * y - z * ly) / (D - z)])),
  );
}
function scan(paths, scale = 2) {
  const rows = new Map();
  for (const poly of paths) {
    let hits = new Map();
    for (let i = 0; i < poly.length; i++) {
      let [x, y] = poly[i],
        [u, v] = poly[(i + 1) % poly.length];
      if (v === y) continue;
      if (v < y) {
        [u, x] = [x, u];
        [v, y] = [y, v];
      }
      let end = Math.ceil(scale * v - 0.5);
      for (let j = Math.ceil(scale * y - 0.5); j < end; j++) {
        if (!hits.has(j)) hits.set(j, []);
        hits.get(j).push(x + (((j + 0.5) / scale - y) * (u - x)) / (v - y));
      }
    }
    for (let [j, x] of hits) {
      x.sort((a, b) => a - b);
      if (!rows.has(j)) rows.set(j, []);
      for (let i = 0; i + 1 < x.length; i += 2) rows.get(j).push([x[i], x[i + 1]]);
    }
  }
  let size = 0;
  for (const [y, row] of rows) {
    row.sort((a, b) => a[0] - b[0]);
    const union = [];
    for (const i of row) {
      const last = union[union.length - 1];
      if (last && i[0] <= last[1] + 1e-7) last[1] = Math.max(i[1], last[1]);
      else union.push(i);
    }
    rows.set(y, union);
    for (const [x, e] of union) size += e - x;
  }
  return { rows, size };
}
function compare(target, shadows) {
  const shot = scan(shadows);
  let shared = 0;
  for (const [y, s] of shot.rows) {
    const t = target.rows.get(y);
    if (!t) continue;
    for (const a of t)
      for (const b of s) shared += Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
  }
  return clamp((100 * shared) / (target.size + shot.size - shared), 0, 100);
}
function outline(c, list, close = true) {
  list.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}
function paint(c, W, H, opts) {
  const {
    key = "nectar",
    lx = 0,
    ly = 0,
    angle = 44,
    tilt = 10,
    lamp = true,
    guide = false,
    rays = false,
    front = false,
  } = opts;
  const p = MODEL.plans[key],
    D = MODEL.light,
    L = [lx, ly, D],
    a = (angle * Math.PI) / 180,
    b = (tilt * Math.PI) / 180;
  const right = front ? [1, 0, 0] : [Math.cos(a), 0, -Math.sin(a)],
    up = front ? [0, 1, 0] : [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)],
    cam = cross(right, up);
  const projected = cast(p, lx, ly);
  const bounds = projected
    .flat()
    .map(([x, y]) => [x, y, 0])
    .concat(front ? [] : p.parts.flatMap((t) => t.vertices));
  if (rays && !front && lamp && opts.fitLight !== false) bounds.push(L);
  const shift = front ? 0 : Math.sin(a) * (rays && lamp && opts.fitLight !== false ? 319 : 234);
  const span = Math.max(front ? 340 : 407, ...bounds.map((v) => Math.abs(dot(v, right) + shift) + 31));
  const upper = Math.max(front ? 226 : 234, ...bounds.map((v) => Math.abs(dot(v, up)) + 23));
  const zoom = Math.min(W / (2 * span), H / (2 * upper)),
    origin = [W * 0.5 + zoom * shift, H * 0.5];
  const map = (v) => [origin[0] + zoom * dot(v, right), origin[1] - zoom * dot(v, up)],
    wall = ([x, y]) => map([x, y, 0]);
  const pen = (paths, col, width = 1) => {
    c.beginPath();
    paths.forEach((poly) => outline(c, poly, false));
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  };
  const poly = (coord, color, stroke = "", weight = 1) => {
    c.beginPath();
    outline(c, coord);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = weight;
      c.stroke();
    }
  };
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  const [cx, cy] = wall([lx * 0.87, ly * 0.87]);
  let back = c.createLinearGradient(0, 0, W, H);
  back.addColorStop(0, lamp ? "#d6ccbb" : "#6c6961");
  back.addColorStop(0.58, lamp ? "#e8e1d3" : "#858179");
  back.addColorStop(1, lamp ? "#d6cdba" : "#716f68");
  c.fillStyle = back;
  c.fillRect(0, 0, W, H);
  if (lamp) {
    c.save();
    c.translate(cx, cy);
    c.rotate(Math.atan2(-up[0], right[0]));
    c.scale(front ? 1 : Math.max(0.54, Math.cos(a)), 1);
    const wash = c.createRadialGradient(0, 0, 0, 0, 0, 558 * zoom);
    wash.addColorStop(0, "#fffdf1");
    wash.addColorStop(0.33, "#fff9e9");
    wash.addColorStop(0.77, "#fff7df55");
    wash.addColorStop(1, "#fff7df00");
    c.fillStyle = wash;
    c.fillRect(-600 * zoom, -600 * zoom, 1200 * zoom, 1200 * zoom);
    c.restore();
  }
  if (!front) {
    const floor = c.createLinearGradient(0, H * 0.68, 0, H);
    floor.addColorStop(0, "#594d3e35");
    floor.addColorStop(1, "#fbf1db24");
    poly(
      [map([-2600, -232, 0]), map([2600, -232, 0]), map([2600, -232, 1900]), map([-2600, -232, 1900])],
      floor,
    );
    pen([[map([-2600, -232, 0]), map([2600, -232, 0])]], "#342e241f", 1.1);
    const mid = map([0, -232, 453]);
    c.save();
    c.translate(...mid);
    c.rotate(-0.09);
    c.scale(1, 0.11);
    let sh = c.createRadialGradient(0, 0, 0, 0, 0, 213 * zoom);
    sh.addColorStop(0, "#2c201438");
    sh.addColorStop(1, "#3a241600");
    c.fillStyle = sh;
    c.fillRect(-250 * zoom, -250 * zoom, 500 * zoom, 500 * zoom);
    c.restore();
  }
  const corners = [
    [-251, -180],
    [-251, 180],
    [251, -180],
    [251, 180],
  ];
  for (const [x, y] of corners) {
    pen(
      [
        [
          [x, y - Math.sign(y) * 11],
          [x, y],
          [x - Math.sign(x) * 11, y],
        ].map(wall),
      ],
      lamp ? "#5a4c365b" : "#f0e7c073",
      Math.max(0.75, zoom * 0.7),
    );
  }
  if (lamp) {
    c.beginPath();
    for (const s of projected) outline(c, s.map(wall));
    let ink = c.createLinearGradient(cx - 168 * zoom, cy - 172 * zoom, cx + 50 * zoom, cy + 163 * zoom);
    ink.addColorStop(0, "#393d38");
    ink.addColorStop(1, "#1f2423");
    c.fillStyle = ink;
    c.fill();
  }
  if (guide) {
    c.save();
    c.setLineDash([zoom * 4, zoom * 3]);
    c.beginPath();
    for (const poly of p.target) outline(c, poly.map(wall));
    c.strokeStyle = lamp ? "#e44d2d" : "#fff3d2";
    c.lineWidth = Math.max(1.25, 1.25 * zoom);
    c.stroke();
    c.restore();
  }
  if (!front) {
    if (rays && lamp) {
      const ids = [0, Math.floor(p.parts.length / 3), Math.floor(p.parts.length * 0.77)];
      for (const i of ids) {
        let o = p.parts[i].vertices;
        pen(
          o
            .slice(0, 3)
            .map(([x, y, z]) => [
              map(L),
              map([x, y, z]),
              wall([(D * x - z * lx) / (D - z), (D * y - z * ly) / (D - z)]),
            ]),
          "#b74525a5",
          Math.max(0.8, zoom * 0.8),
        );
      }
      c.beginPath();
      c.arc(...map(L), 6 * zoom, 0, 2 * Math.PI);
      c.fillStyle = "#fffbda";
      c.fill();
    }
    const parts = p.parts.map((q, i) => ({ vs: q.vertices, i, mid: avg(q.vertices) }));
    parts.sort(
      (v, w) =>
        Math.floor((v.mid[2] - 300) / 26) - Math.floor((w.mid[2] - 300) / 26) ||
        dot(v.mid, cam) - dot(w.mid, cam),
    );
    for (const { vs, i, mid } of parts) {
      for (let j = 0; j < MODEL.faces.length; j++) {
        const vertices = MODEL.faces[j].map((k) => vs[k]);
        const n = unit(cross(minus(vertices[1], vertices[0]), minus(vertices[2], vertices[0])));
        if (dot(n, cam) < 1e-8) continue;
        const local = unit(minus(L, mid)),
          sky = unit([-0.1, 0.75, 0.65]);
        const glint = Math.max(0, dot(n, unit(local.map((k, l) => k + cam[l])))) ** 15;
        let lum =
          13 +
          10 * Math.max(0, dot(sky, n)) +
          Math.max(0, dot(local, n)) * (lamp ? 31 : 7) +
          (((i * 13) % 8) - 4) +
          glint * (lamp ? 20 : 4);
        let orange = j < 2,
          hue = orange ? 15 + (i % 4) * 2 : 14,
          sat = orange ? 72 : 33;
        if (!orange) lum *= 0.68;
        const v = vertices.map(map),
          q = avg(v);
        const span = Math.max(4, ...v.map((a) => Math.hypot(a[0] - q[0], a[1] - q[1])));
        let mat = c.createLinearGradient(
          q[0] - span * 0.45,
          q[1] - span,
          q[0] + span * 0.35,
          q[1] + span,
        );
        const tone = (k) => "hsl(" + hue + ", " + sat + "%, " + clamp(lum + k, 7, 92) + "%)";
        mat.addColorStop(0, tone(9));
        mat.addColorStop(0.45, tone(1));
        mat.addColorStop(1, tone(-9));
        poly(
          v,
          mat,
          orange ? "rgba(255,214,155,.62)" : "rgba(56,29,13,.85)",
          Math.max(0.55, zoom * 0.48),
        );
      }
    }
  }
  c.restore();
  return projected;
}

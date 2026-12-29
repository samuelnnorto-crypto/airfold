const tr = {
  tag: ["Computational design", "计算几何设计"],
  heading: ["A sculpture in shadow", "光影雕塑"],
  lead: [
    "Slide the light to break the silhouette apart. Return to 0 mm to reassemble it.",
    "左右移动光源，影子会散开。回到 0 毫米，图案重新拼合。",
  ],
  nectar: ["Hummingbird", "蜂鸟"],
  cutter: ["Sailboat", "帆船"],
  overlap: ["Silhouette overlap", "轮廓重合度"],
  on: ["Light on", "灯已开"],
  off: ["Light off", "灯已关"],
  offset: ["Light position", "光源位移"],
  angle: ["View angle", "观察角度"],
  guide: ["Target outline", "目标轮廓"],
  rays: ["Sample rays", "示例光线"],
  play: ["Move the light", "演示移灯"],
  stop: ["Pause", "暂停"],
  reset: ["Reset", "复位"],
  view2d: ["Shadow only", "单看影子"],
  view3d: ["3D view", "三维视图"],
  lightOn: ["Turn light on", "开灯"],
  lightOff: ["Turn light off", "关灯"],
  parts: ["solids", "个实体"],
  obj: ["Download 3D model · OBJ", "三维模型 · OBJ"],
  csv: ["Vertices · CSV", "顶点坐标 · CSV"],
  how: ["Geometry and verification", "建模原理与验证"],
  structure: ["From shape to sculpture", "从剪影到几何体"],
  description: [
    "A polygon is divided into triangles. Each triangle defines a cone of rays from the design light. Cutting out a short section at a different depth creates a closed solid with six vertices. The light moves independently of all solids.",
    "将轮廓拆成三角形，每个三角形和设计灯位构成一个锥体。沿不同深度截取一段，得到六个顶点组成的封闭实体。移动光源时，零件保持不动。",
  ],
  proof: ["What the percentage measures", "重合度如何计算"],
  precision: [
    "The scene projects the 3D vertices onto the plane z = 0. The overlap is the area of intersection divided by the area of union, estimated every 0.5 mm. An independent ray–triangle check agreed with the geometric shadow on 120,000 sampled rays across both models and three light positions.",
    "将三维顶点沿实际光线投到 z = 0 平面，以 0.5 毫米间距估算交集与并集的面积比。独立的射线与三角形求交程序，在两组模型、三个灯位上共抽查 12 万条射线，判断结果均与几何投影一致。",
  ],
  bounds: ["Simulation limits", "模拟边界"],
  caveat: [
    "This study uses an ideal point source and an unlimited receiving plane. Materials and room lighting are illustrative. The two exports contain the fixed parts only. A real installation would need mounts, finite-source testing, tolerances and a physical prototype.",
    "采用理想点光源和无限接收平面。材质及室内光照用于示意。两种导出只包含固定的实体零件。实物还要设计支架，验证灯具尺寸、加工公差并制作样机。",
  ],
  credit: ["Original geometry study · AI-assisted development", "原创几何实验 · AI 辅助开发"],
  point: ["Design light (0, 0, 860) mm", "设计灯位 (0, 0, 860) mm"],
  export: ["Fixed geometry in millimetres", "固定几何体，单位为毫米"],
  aria: [
    "3D solids on the left and their projected shadow on the right. The sliders control light and view.",
    "左侧是三维实体，右侧是投影。可用滑块改变光源与视角。",
  ],
  frontAria: ["The calculated shadow viewed from the front.", "正面查看计算得到的影子。"],
};
const $ = (id) => document.getElementById(id),
  txt = (k) => tr[k][zh ? 1 : 0],
  canvas = $("stage"),
  ctx = canvas.getContext("2d");
let zh = location.hash === "#zh",
  state = { key: "nectar", lx: 0, angle: 45, lamp: true, guide: false, rays: false, front: false },
  frame = 0,
  playing = false,
  drag = null;
const targets = Object.fromEntries(Object.entries(MODEL.plans).map(([k, m]) => [k, scan(m.target)]));
function refresh() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = Math.max(1, Math.min(2.2, window.devicePixelRatio || 1)),
    w = Math.round(width * ratio),
    h = Math.round(height * ratio);
  if (w !== canvas.width || h !== canvas.height) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const pic = paint(ctx, width, height, state);
  const q = state.lamp ? compare(targets[state.key], pic) : 0;
  $("bar").style.width = q + "%";
  $("score").textContent = state.lamp ? q.toFixed(1) + "%" : "—";
  $("indicator").classList.toggle("off", !state.lamp);
  $("indicator").textContent = txt(state.lamp ? "on" : "off");
  $("offset").value = state.lx;
  $("dx").textContent = (state.lx > 0 ? "+" : "") + state.lx + " mm";
  $("angle").value = state.angle;
  $("deg").textContent = state.angle + "°";
  $("angle").disabled = state.front;
  $("guide").checked = state.guide;
  $("rays").checked = state.rays;
  $("rays").disabled = state.front || !state.lamp;
  $("sweep").textContent = txt(playing ? "stop" : "play");
  $("view").querySelector("span").textContent = txt(state.front ? "view3d" : "view2d");
  $("light").querySelector("span").textContent = txt(state.lamp ? "lightOff" : "lightOn");
  $("view").setAttribute("aria-pressed", state.front);
  $("count").textContent = MODEL.plans[state.key].parts.length + " " + txt("parts") + " · z = 0 mm";
  $("caption").textContent =
    txt(state.key) +
    "  /  " +
    MODEL.plans[state.key].parts.length +
    " " +
    txt("parts") +
    "  ·  " +
    txt("export");
  canvas.setAttribute("aria-label", txt(state.front ? "frontAria" : "aria"));
  document
    .querySelectorAll("[data-key]")
    .forEach((el) => el.setAttribute("aria-pressed", el.dataset.key === state.key));
}
function localize() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = "Airfold · " + txt("heading");
  $("language").textContent = zh ? "English" : "中文";
  document.querySelectorAll("[data-w]").forEach((el) => (el.textContent = txt(el.dataset.w)));
  refresh();
}
function stop() {
  playing = false;
  cancelAnimationFrame(frame);
}
function setLight(delta) {
  state.lamp = true;
  state.lx = clamp(Math.round(delta), -100, 100);
  refresh();
}
$("offset").oninput = (e) => {
  stop();
  setLight(+e.target.value);
};
$("angle").oninput = (e) => {
  state.angle = +e.target.value;
  refresh();
};
for (const id of ["guide", "rays"])
  $(id).onchange = (e) => {
    state[id] = e.target.checked;
    refresh();
  };
$("language").onclick = () => {
  zh = !zh;
  localize();
};
$("light").onclick = () => {
  stop();
  state.lamp = !state.lamp;
  refresh();
};
$("view").onclick = () => {
  state.front = !state.front;
  refresh();
};
$("reset").onclick = () => {
  stop();
  Object.assign(state, { lx: 0, lamp: true, guide: false, rays: false, angle: 45, front: false });
  refresh();
};
document.querySelectorAll("[data-key]").forEach(
  (el) =>
    (el.onclick = () => {
      stop();
      state.key = el.dataset.key;
      setLight(0);
    }),
);
$("sweep").onclick = () => {
  if (playing) {
    stop();
    refresh();
    return;
  }
  playing = true;
  const start = performance.now(),
    base = state.lx;
  function tick(now) {
    let t = clamp((now - start) / 5400, 0, 1);
    if (t >= 1) {
      stop();
      setLight(0);
      return;
    }
    let x = t * 3,
      idx = Math.floor(x),
      pos = [base, 85, -85, 0];
    setLight(pos[idx] + (pos[idx + 1] - pos[idx]) * (0.5 - 0.5 * Math.cos(Math.PI * (x - idx))));
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
};
canvas.onpointerdown = (e) => {
  stop();
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, state.lx];
  refresh();
};
canvas.onpointermove = (e) => {
  if (drag) setLight(drag[1] + (220 * (e.clientX - drag[0])) / canvas.clientWidth);
};
canvas.onlostpointercapture =
  canvas.onpointerup =
  canvas.onpointercancel =
    () => {
      drag = null;
    };
function save(type) {
  let obj = type === "obj",
    s = obj ? "# Airfold. Units mm. Point light at (0,0,860).\n" : "solid,vertex,x_mm,y_mm,z_mm\r\n";
  MODEL.plans[state.key].parts.forEach((q, i) => {
    if (obj) s += "o " + q.id + "\n";
    q.vertices.forEach((v, j) => {
      s += obj ? "v " + v.join(" ") + "\n" : [q.id, j + 1, ...v].join(",") + "\r\n";
    });
    if (obj)
      MODEL.faces.forEach((f) => {
        s += "f " + f.map((k) => k + 6 * i + 1).join(" ") + "\n";
      });
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s], { type: obj ? "text/plain" : "text/csv" }));
  a.download = "Airfold-" + state.key + "." + type;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
for (const t of ["obj", "csv"]) $(t).onclick = () => save(t);
localize();
new ResizeObserver(refresh).observe($("box"));

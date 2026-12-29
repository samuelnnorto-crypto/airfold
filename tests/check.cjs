const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const load = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const geo = JSON.parse(load("models/geometry.json")),
  optics = Function("MODEL", load("src/projection.js") + "\nreturn {scan,cast,compare}")(geo);
const samples = load("models/verification.csv").trim().split(/\r?\n/).slice(1);
for (const line of samples) {
  let [id, n, x, y, h, iou] = line.split(","),
    plan = geo.plans[id];
  assert.equal(plan.parts.length, +n);
  assert.equal(geo.light, +h);
  let actual = optics.compare(optics.scan(plan.target), optics.cast(plan, +x, +y));
  assert.ok(Math.abs(actual - Number(iou)) < 0.004);
}
console.log("Shadow overlap checked against independent geometry for " + samples.length + " scenarios");

for (const plan of Object.values(geo.plans)) {
  const target = optics.scan(plan.target);
  assert.ok(optics.compare(target, optics.cast(plan, 0, 0)) > 99.999);
  for (const dx of [-100, -90, -10, 10, 90, 100]) {
    const v = optics.compare(target, optics.cast(plan, dx, 0));
    assert.ok(Number.isFinite(v) && v >= 0 && v < 100);
  }
}

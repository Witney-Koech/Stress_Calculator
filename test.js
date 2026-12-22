// Run with:  node test.js     (no dependencies)
const Core = require('./core.js');
const Cases = require('./cases.js');

let fails = 0;
for (const c of Cases.runAll(Core)) {
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id}  ${c.title}`);
  for (const r of c.rows) {
    if (!r.pass) { fails++; console.log(`      ${r.label}: expected ${r.expected}, got ${r.computed.toFixed(4)} (diff ${r.diff.toExponential(2)})`); }
  }
}

// Extra property checks (invariants that must hold for ANY input)
const rnd = (a, b) => a + Math.random() * (b - a);
let inv = 0;
for (let n = 0; n < 2000; n++) {
  const sx = rnd(-300, 300), sy = rnd(-300, 300), txy = rnd(-200, 200), th = rnd(-180, 180);
  const r = Core.stress2D(sx, sy, txy, th);
  const ok =
    Math.abs((r.sn + r.st) - (sx + sy)) < 1e-9 &&                       // first invariant
    Math.abs(r.sn * r.st - r.tn ** 2 - (sx * sy - txy ** 2)) < 1e-6 &&  // second invariant
    Math.abs(Core.transform(sx, sy, txy, r.thp1).tn) < 1e-8 &&          // no shear on principal planes
    Math.abs(Core.transform(sx, sy, txy, r.thp1).sn - r.s1) < 1e-8 &&   // sigma_x' on that plane = sigma_1
    Math.abs(Core.transform(sx, sy, txy, r.ths1).sn - r.avg) < 1e-8;    // max-shear planes carry the mean stress
  if (!ok) { inv++; }
}
console.log(inv === 0 ? 'PASS  2000 random stress states satisfy all invariants' : `FAIL  ${inv} invariant violations`);
fails += inv;

let rt = 0;
for (let n = 0; n < 2000; n++) {
  const ex = rnd(-2e-3, 2e-3), ey = rnd(-2e-3, 2e-3), g = rnd(-2e-3, 2e-3);
  for (const type of ['rect', 'delta']) {
    const ang = Core.ANGLES[type];
    const [a, b, c] = ang.map(t => Core.strainAt(ex, ey, g, t));
    const s = Core.rosetteStrains(type, a, b, c);
    if (Math.abs(s.ex - ex) > 1e-12 || Math.abs(s.ey - ey) > 1e-12 || Math.abs(s.gxy - g) > 1e-12) rt++;
  }
}
console.log(rt === 0 ? 'PASS  4000 rosette round-trips (rect + delta) recover the strain state' : `FAIL  ${rt} round-trip errors`);
fails += rt;

console.log(fails === 0 ? '\nALL TESTS PASSED' : `\n${fails} FAILURES`);
process.exit(fails ? 1 : 0);

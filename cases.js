/* cases.js - validation scenarios with independently obtained expected values.
 * Expected values come from (a) the worked hand calculations in VALIDATION.md and
 * (b) an independent numerical check (tensor eigen-decomposition and direct linear solve
 *     of the gauge equations in NumPy), NOT from the closed-form code in core.js.
 * Stresses in MPa, strains in microstrain (ue), angles in degrees.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cases = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  const stressCases = [
    { id: 'S1', title: 'General plane stress',
      note: 'Textbook-style mixed state; theta = 30 deg.',
      input: { sx: 80, sy: 20, txy: 30, theta: 30 },
      expected: { s1: 92.4264, s2: 7.5736, thp: 22.5, tmax: 42.4264, sn: 90.9808, st: 9.0192, tn: 10.9808 } },
    { id: 'S2', title: 'Compression with negative shear',
      note: 'Checks sign handling: sigma_x < 0 and tau_xy < 0; theta = 20 deg.',
      input: { sx: -60, sy: 40, txy: -25, theta: 20 },
      expected: { s1: 45.9017, s2: -65.9017, thp: -76.7175, tmax: 55.9017, sn: -64.3719, st: 44.3719, tn: -12.9883 } },
    { id: 'S3', title: 'Pure shear',
      note: 'Closed-form benchmark: principal stresses are +/- tau at 45 deg; on the 45 deg plane tau vanishes.',
      input: { sx: 0, sy: 0, txy: 50, theta: 45 },
      expected: { s1: 50, s2: -50, thp: 45, tmax: 50, sn: 50, st: -50, tn: 0 } },
    { id: 'S4', title: 'Uniaxial tension',
      note: 'Closed-form benchmark: sigma_n = sigma cos^2(theta), tau_theta = +sigma sin(theta) cos(theta) (clockwise-positive convention).',
      input: { sx: 100, sy: 0, txy: 0, theta: 30 },
      expected: { s1: 100, s2: 0, thp: 0, tmax: 50, sn: 75, st: 25, tn: 43.3013 } }
  ];

  const rosetteCases = [
    { id: 'R1', title: 'Rectangular rosette (0/45/90), general state', type: 'rect',
      note: 'Steel: E = 200 GPa, nu = 0.30.',
      input: { type: 'rect', a: 800, b: 400, c: -200, E: 200000, nu: 0.30 },   // E in MPa
      expected: { ex: 800, ey: -200, gxy: 200, e1: 809.902, e2: -209.902, thp: 5.655,
                  sx: 162.6374, sy: 8.7912, txy: 15.3846, s1: 164.1607, s2: 7.2678 } },
    { id: 'R2', title: 'Delta rosette (0/60/120), general state', type: 'delta',
      note: 'Aluminium: E = 70 GPa, nu = 0.33.',
      input: { type: 'delta', a: 600, b: 300, c: 100, E: 70000, nu: 0.33 },
      expected: { ex: 600, ey: 66.6667, gxy: 230.9401, e1: 623.9266, e2: 42.7401, thp: 11.7066,
                  sx: 48.861, sy: 20.7908, txy: 6.0774, s1: 50.1203, s2: 19.5315 } },
    { id: 'R3', title: 'Rectangular rosette, known uniaxial stress (forward check)',
      type: 'rect',
      note: 'Readings generated FROM sigma_x = 100 MPa (E = 200 GPa, nu = 0.3): the app must recover 100 MPa.',
      input: { type: 'rect', a: 500, b: 175, c: -150, E: 200000, nu: 0.30 },
      expected: { ex: 500, ey: -150, gxy: 0, e1: 500, e2: -150, thp: 0,
                  sx: 100, sy: 0, txy: 0, s1: 100, s2: 0 } },
    { id: 'R4', title: 'Delta rosette, known uniaxial stress (forward check)',
      type: 'delta',
      note: 'Readings generated FROM sigma_x = 100 MPa: eps(60) = eps(120) = 12.5 ue.',
      input: { type: 'delta', a: 500, b: 12.5, c: 12.5, E: 200000, nu: 0.30 },
      expected: { ex: 500, ey: -150, gxy: 0, e1: 500, e2: -150, thp: 0,
                  sx: 100, sy: 0, txy: 0, s1: 100, s2: 0 } }
  ];

  const LABELS = {
    s1: ['sigma_1', 'MPa'], s2: ['sigma_2', 'MPa'], thp: ['theta_p (sigma_1 dir.)', 'deg'],
    tmax: ['tau_max (in-plane)', 'MPa'], sn: ['sigma_theta', 'MPa'], st: ['sigma_theta+90', 'MPa'], tn: ['tau_theta (cw +)', 'MPa'],
    ex: ['eps_x', 'ue'], ey: ['eps_y', 'ue'], gxy: ['gamma_xy', 'ue'], e1: ['eps_1', 'ue'], e2: ['eps_2', 'ue'],
    sx: ['sigma_x', 'MPa'], sy: ['sigma_y', 'MPa'], txy: ['tau_xy', 'MPa']
  };

  /** Run every case against Core. Returns [{id,title,note,input,rows:[{key,label,unit,expected,computed,diff,pass}],pass}] */
  function runAll(Core, tolerance) {
    const tol = tolerance || 1e-3;
    const res = [];
    const finish = (c, computed) => {
      const rows = Object.keys(c.expected).map(k => {
        const e = c.expected[k], v = computed[k];
        const diff = v - e;
        return { key: k, label: LABELS[k][0], unit: LABELS[k][1], expected: e, computed: v, diff, pass: Math.abs(diff) <= tol };
      });
      res.push({ id: c.id, title: c.title, note: c.note, input: c.input, rows, pass: rows.every(r => r.pass) });
    };
    stressCases.forEach(c => {
      const i = c.input, r = Core.stress2D(i.sx, i.sy, i.txy, i.theta);
      finish(c, { s1: r.s1, s2: r.s2, thp: r.thp1, tmax: r.tmax, sn: r.sn, st: r.st, tn: r.tn });
    });
    rosetteCases.forEach(c => {
      const i = c.input, r = Core.rosette(i.type, i.a * 1e-6, i.b * 1e-6, i.c * 1e-6, i.E, i.nu);
      finish(c, { ex: r.ex * 1e6, ey: r.ey * 1e6, gxy: r.gxy * 1e6, e1: r.strain.e1 * 1e6, e2: r.strain.e2 * 1e6,
                  thp: r.strain.thp1, sx: r.sx, sy: r.sy, txy: r.txy, s1: r.stress.s1, s2: r.stress.s2 });
    });
    return res;
  }

  return { stressCases, rosetteCases, runAll, LABELS };
});

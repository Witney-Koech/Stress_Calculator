/* core.js - pure calculation functions (no DOM). Works in browser (window.Core) and Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;

  /** Wrap an angle in degrees to the interval (-90, 90]. */
  function wrap90(a) {
    a = ((a % 180) + 180) % 180;
    return a > 90 ? a - 180 : a;
  }

  /** Stresses on a plane whose x' axis is rotated theta (deg, CCW positive) from x. */
  function transform(sx, sy, txy, thetaDeg) {
    const t = thetaDeg * D2R, c2 = Math.cos(2 * t), s2 = Math.sin(2 * t);
    const avg = (sx + sy) / 2, d = (sx - sy) / 2;
    const sn = avg + d * c2 + txy * s2;       // sigma_x'
    const tn = d * s2 - txy * c2;             // tau_theta (clockwise positive, as in the lecture notes)
    return { sn, st: sx + sy - sn, tn };      // st = sigma_y'
  }

  /** Full 2D stress analysis. Tension +, tau_xy + on +x face pointing +y, theta CCW + from x. */
  function stress2D(sx, sy, txy, thetaDeg) {
    const avg = (sx + sy) / 2, d = (sx - sy) / 2;
    const R = Math.hypot(d, txy);
    const s1 = avg + R, s2 = avg - R;
    const thp = 0.5 * Math.atan2(2 * txy, sx - sy) * R2D;   // direction of sigma_1, (-90, 90]
    const plane = transform(sx, sy, txy, thetaDeg);
    return {
      avg, R, s1, s2,
      thp1: wrap90(thp), thp2: wrap90(thp + 90),
      tmax: R, ths1: wrap90(thp - 45), ths2: wrap90(thp + 45),
      tabs: Math.max(R, Math.abs(s1) / 2, Math.abs(s2) / 2),   // absolute max shear (plane stress, sigma_z = 0)
      sn: plane.sn, st: plane.st, tn: plane.tn,
      res: Math.hypot(plane.sn, plane.tn),                         // resultant stress on the plane
      obl: Math.atan2(plane.tn, plane.sn) * R2D,                   // angle of obliquity (tau upward positive)
      mohr: { C: avg, R, X: [sx, -txy], Y: [sy, txy], P: [plane.sn, plane.tn] }   // tau plotted UPWARD positive
    };
  }

  /** Principal strains from ex, ey, engineering shear gxy (tensor shear = gxy/2). */
  function strain2D(ex, ey, gxy, thetaDeg) {
    const avg = (ex + ey) / 2, d = (ex - ey) / 2, h = gxy / 2;
    const R = Math.hypot(d, h);
    const thp = 0.5 * Math.atan2(gxy, ex - ey) * R2D;
    const out = { avg, R, e1: avg + R, e2: avg - R, thp1: wrap90(thp), thp2: wrap90(thp + 90), gmax: 2 * R };
    out.mohr = { C: avg, R, X: [ex, -h], Y: [ey, h] };   // gamma/2 plotted UPWARD positive
    if (thetaDeg !== undefined) {
      const t = thetaDeg * D2R;
      out.en = avg + d * Math.cos(2 * t) + h * Math.sin(2 * t);
      out.gn = 2 * (d * Math.sin(2 * t) - h * Math.cos(2 * t));   // same sign rule as tau_theta
    }
    return out;
  }

  const ANGLES = { rect: [0, 45, 90], delta: [0, 60, 120] };

  /** Strain rosette -> ex, ey, gxy. type 'rect' (0,45,90) or 'delta' (0,60,120). Readings a,b,c in the same unit (e.g. microstrain). */
  function rosetteStrains(type, a, b, c) {
    if (type === 'rect') return { ex: a, ey: c, gxy: 2 * b - a - c };
    if (type === 'delta') return { ex: a, ey: (2 * (b + c) - a) / 3, gxy: 2 * (b - c) / Math.sqrt(3) };
    throw new Error('Unknown rosette type: ' + type);
  }

  /** Full rosette analysis. Strains in absolute units (m/m, NOT microstrain). E in any stress unit, result in the same unit. */
  function rosette(type, a, b, c, E, nu) {
    const s = rosetteStrains(type, a, b, c);
    const k = E / (1 - nu * nu), G = E / (2 * (1 + nu));
    const sx = k * (s.ex + nu * s.ey), sy = k * (s.ey + nu * s.ex), txy = G * s.gxy;
    const ez = -nu / (1 - nu) * (s.ex + s.ey);   // out-of-plane strain, plane stress
    return { ...s, ez, G, sx, sy, txy, strain: strain2D(s.ex, s.ey, s.gxy), stress: stress2D(sx, sy, txy, 0) };
  }

  /** Strain along a direction theta (deg) - used to cross-check rosette readings. */
  function strainAt(ex, ey, gxy, thetaDeg) {
    const t = thetaDeg * D2R;
    return ex * Math.cos(t) ** 2 + ey * Math.sin(t) ** 2 + gxy * Math.sin(t) * Math.cos(t);
  }

  return { stress2D, transform, strain2D, rosette, rosetteStrains, strainAt, ANGLES, wrap90 };
});

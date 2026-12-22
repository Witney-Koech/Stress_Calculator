/* draw.js - pure SVG string builders (no DOM access) for Mohr's circle, stress element and rosette layout.
 * Conventions used everywhere:
 *   - Angles are measured counter-clockwise (CCW) from the +x axis; theta > 0 is CCW.
 *   - Mohr's circle: horizontal axis = normal stress/strain, vertical axis = shear (stress tau, or half engineering
 *     shear strain gamma/2) with POSITIVE shear plotted DOWNWARD. With this choice a physical CCW rotation theta of the
 *     element is a CCW rotation 2*theta on the circle, so the picture and the element rotate the same way.
 *   - Point X = (sigma_x, +tau_xy), point Y = (sigma_y, -tau_xy).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Draw = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const clean = v => (Math.abs(v) < 5e-10 ? 0 : v);

  /** Trimmed fixed-point formatting: fmt(90.98081, 3) -> "90.981", fmt(-0.00000001) -> "0". */
  function fmt(v, d) {
    if (!isFinite(v)) return '—';
    d = d === undefined ? 3 : d;
    let s = clean(v).toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }
  /** Text with a subscript for SVG: sb('σ','x′') -> σ<sub>x′</sub> (dy-based for cross-browser support). */
  const sb = (base, sub, rest) =>
    `${base}<tspan class="sb" dy="3">${sub}</tspan><tspan dy="-3">${rest || ''}</tspan>`;

  function niceStep(span, target) {
    const raw = span / target, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }
  function tickValues(lo, hi, target) {
    const st = niceStep(hi - lo, target), out = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) out.push(Number(v.toPrecision(10)));
    return out;
  }
  const T = (x, y, html, cls, anchor) =>
    `<text class="${cls || 'lbl'}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor || 'middle'}">${html}</text>`;
  /** Place a label at (x,y) pushed away along screen direction (dx,dy). */
  function away(x, y, dx, dy, html, cls) {
    const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
    const anchor = dx > 0.4 ? 'start' : dx < -0.4 ? 'end' : 'middle';
    const yy = dy < -0.4 ? y - 5 : dy > 0.4 ? y + 13 : y + 4;
    return T(x, yy, html, cls, anchor);
  }
  const wrap180 = a => { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; };

  const DEFS = `<defs>
    <marker id="mkN" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,4.5 L0,9 z" class="mk-n"/></marker>
    <marker id="mkT" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,4.5 L0,9 z" class="mk-t"/></marker>
    <marker id="mkG" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,4.5 L0,9 z" class="mk-g"/></marker>
    <marker id="mkP" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,4.5 L0,9 z" class="mk-p"/></marker>
    <marker id="mkQ" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,4.5 L0,9 z" class="mk-q"/></marker>
  </defs>`;

  /* ------------------------------------------------------------------ Mohr's circle */
  /**
   * o: { C, R, X:[h,v], Y:[h,v], P:[h,v]|null, theta (deg, plane angle), thp (deg, principal angle),
   *      unit, names:{h,v,p1,p2,vm,pt}, hAxis, vAxis, valueDigits }
   * returns { svg, map } where map lets the UI convert pointer positions back to circle angle.
   */
  function mohr(o) {
    const W = 660, H = 470, mL = 70, mR = 50, mT = 34, mB = 62;
    const plotW = W - mL - mR, plotH = H - mT - mB;
    const nm = Object.assign({ p1: 'σ₁', p2: 'σ₂', vm: 'τmax', pt: 'Plane θ' }, o.names || {});
    const dg = o.valueDigits === undefined ? 2 : o.valueDigits;
    const C = o.C, R = o.R;
    let lo = Math.min(0, C - R), hi = Math.max(0, C + R);
    if (hi - lo < 1e-12) { lo = -1; hi = 1; }
    const pad = 0.16 * (hi - lo); lo -= pad; hi += pad;
    const spanS = hi - lo, spanT = Math.max(2 * R * 1.34, spanS * 0.3);
    const s = Math.min(plotW / spanS, plotH / spanT);
    const x0 = mL + (plotW - spanS * s) / 2, cy = mT + plotH / 2;
    const px = v => x0 + (v - lo) * s, py = t => cy - t * s;      // tau / (gamma/2) is plotted UPWARD positive
    const cxp = px(C), Rp = R * s;
    const out = [];
    out.push(`<svg class="gfx" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mohr's circle">${DEFS}`);

    // axes
    const xAxisL = mL - 18, xAxisR = W - mR + 22, yAxisT = mT - 16, yAxisB = H - mB + 24;
    out.push(`<line class="axis" x1="${xAxisL}" y1="${cy}" x2="${xAxisR}" y2="${cy}" marker-end="url(#mkG)"/>`);
    out.push(`<line class="axis" x1="${px(0)}" y1="${yAxisT}" x2="${px(0)}" y2="${yAxisB}" marker-end="url(#mkG)"/>`);
    out.push(T(xAxisR, cy - 10, o.hAxis, 'axl', 'end'));
    out.push(T(px(0) + 10, yAxisB - 2, o.vAxis, 'axl', 'start'));

    // ticks
    tickValues(lo, hi, 7).forEach(v => {
      if (Math.abs(v) < 1e-12) return;
      out.push(`<line class="tick" x1="${px(v)}" y1="${cy - 3}" x2="${px(v)}" y2="${cy + 3}"/>`);
      out.push(T(px(v), cy + 16, fmt(v, 4), 'tk'));
    });
    const tlim = R * 1.3 || spanS * 0.15;
    tickValues(-tlim, tlim, 6).forEach(v => {
      if (Math.abs(v) < 1e-12) return;
      out.push(`<line class="tick" x1="${px(0) - 3}" y1="${py(v)}" x2="${px(0) + 3}" y2="${py(v)}"/>`);
      out.push(T(px(0) - 7, py(v) + 4, fmt(v, 4), 'tk', 'end'));
    });
    out.push(T(px(0) - 6, cy + 16, '0', 'tk', 'end'));

    // circle (or a dot when the state is hydrostatic)
    if (Rp > 0.8) out.push(`<circle class="circ" cx="${cxp}" cy="${cy}" r="${Rp}"/>`);
    else out.push(`<circle class="ptdot" cx="${cxp}" cy="${cy}" r="4"/>`);

    const X = [px(o.X[0]), py(o.X[1])], Y = [px(o.Y[0]), py(o.Y[1])];
    out.push(`<line class="dia" x1="${X[0]}" y1="${X[1]}" x2="${Y[0]}" y2="${Y[1]}"/>`);

    // angle arcs
    const a0 = Math.atan2(-o.X[1], o.X[0] - C);         // screen angle of X from the centre (screen y points down)
    const arcs = [];
    if (Rp > 30) {
      // 2*theta_p : X -> sigma_1  (dashed)
      const r2 = Math.min(Math.max(0.2 * Rp, 22), 70);
      const e2 = [cxp + r2, cy], s2 = [cxp + r2 * Math.cos(a0), cy + r2 * Math.sin(a0)];
      if (Math.abs(a0) > 0.01) {
        const sw = a0 > 0 ? 0 : 1;
        arcs.push(`<path class="arc2" d="M${s2[0]},${s2[1]} A${r2},${r2} 0 0 ${sw} ${e2[0]},${e2[1]}"/>`);
      }
      // 2*theta : X -> P  (solid)
      if (o.P) {
        const t2 = wrap180(2 * o.theta) * D2R;
        if (Math.abs(t2) > 0.01) {
          const r1 = r2 * 1.55 + 6;
          const s1 = [cxp + r1 * Math.cos(a0), cy + r1 * Math.sin(a0)];
          const e1 = [cxp + r1 * Math.cos(a0 - t2), cy + r1 * Math.sin(a0 - t2)];
          arcs.push(`<path class="arc1" d="M${s1[0]},${s1[1]} A${r1},${r1} 0 ${Math.abs(t2) > Math.PI ? 1 : 0} ${t2 > 0 ? 0 : 1} ${e1[0]},${e1[1]}"/>`);
        }
      }
    }
    out.push(arcs.join(''));
    // angle read-out (bottom-right corner, never collides with the plot)
    out.push(T(W - 8, H - 44, `${nm.p1} = ${fmt(C + R, dg)},  ${nm.p2} = ${fmt(C - R, dg)}  ${o.unit}`, 'lblp', 'end'));
    out.push(T(W - 8, H - 26, '2θp = ' + fmt(a0 * R2D, 2) + '°  (dashed arc, X → σ₁)', 'arcl2', 'end'));
    if (o.P) out.push(T(W - 8, H - 9, '2θ = ' + fmt(2 * o.theta, 2) + '°  (solid arc, X → plane θ)', 'arcl1', 'end'));
    if (o.P) {
      const P = [px(o.P[0]), py(o.P[1])];
      out.push(`<line class="cp" x1="${cxp}" y1="${cy}" x2="${P[0]}" y2="${P[1]}"/>`);
    }

    // principal points on the horizontal axis
    const p1 = px(C + R), p2 = px(C - R);
    out.push(`<rect class="pp" x="${p1 - 4.5}" y="${cy - 4.5}" width="9" height="9"/>`);
    if (R > 1e-12) out.push(`<rect class="pp" x="${p2 - 4.5}" y="${cy - 4.5}" width="9" height="9"/>`);
    out.push(T(p1, cy + 34, nm.p1, 'lblp', 'middle'));
    if (R > 1e-12) out.push(T(p2, cy + 34, nm.p2, 'lblp', 'middle'));

    // maximum shear points
    if (R > 1e-12) {
      out.push(`<path class="ms" d="M${cxp},${py(-R) - 5.5} l5.5,5.5 l-5.5,5.5 l-5.5,-5.5 z"/>`);
      out.push(`<path class="ms" d="M${cxp},${py(R) - 5.5} l5.5,5.5 l-5.5,5.5 l-5.5,-5.5 z"/>`);
      out.push(T(cxp + 9, py(R) - 7, `(${fmt(C, dg)}, ${fmt(R, dg)})  ${nm.vm}`, 'lblm', 'start'));
      out.push(T(cxp + 9, py(-R) + 17, `(${fmt(C, dg)}, ${fmt(-R, dg)})`, 'lblm', 'start'));
    }
    // centre
    out.push(`<circle class="ctr" cx="${cxp}" cy="${cy}" r="3"/>`);

    // X and Y
    const dirX = [X[0] - cxp, X[1] - cy], dirY = [Y[0] - cxp, Y[1] - cy];
    out.push(`<circle class="ptx" cx="${X[0]}" cy="${X[1]}" r="6"/>`);
    out.push(away(X[0] + dirX[0] * 0.0, X[1], dirX[0] || 0.01, dirX[1] || -1, `X (${fmt(o.X[0], dg)}, ${fmt(o.X[1], dg)})`, 'lblx'));
    if (Math.hypot(dirX[0] - dirY[0], dirX[1] - dirY[1]) > 4) {
      out.push(`<circle class="pty" cx="${Y[0]}" cy="${Y[1]}" r="6"/>`);
      out.push(away(Y[0], Y[1], dirY[0] || 0.01, dirY[1] || 1, `Y (${fmt(o.Y[0], dg)}, ${fmt(o.Y[1], dg)})`, 'lbly'));
    }
    // Pole point (stress tab only): the vertical line through X meets the circle again at the pole.
    // A line from the pole to any plane's point has the same orientation as that plane in the element.
    if (o.P && R > 1e-12) {
      const PO = [px(o.X[0]), py(-o.X[1])], Pp = [px(o.P[0]), py(o.P[1])], Xp = [px(o.X[0]), py(o.X[1])];
      const dxp = Pp[0] - PO[0], dyp = Pp[1] - PO[1];
      if (Math.hypot(Xp[0] - PO[0], Xp[1] - PO[1]) > 3) out.push(`<line class="polev" x1="${PO[0]}" y1="${PO[1]}" x2="${Xp[0]}" y2="${Xp[1]}"/>`);
      if (Math.hypot(dxp, dyp) > 6) {
        out.push(`<line class="polel" x1="${PO[0]}" y1="${PO[1]}" x2="${Pp[0]}" y2="${Pp[1]}"/>`);
        const ref = (Xp[1] - PO[1]) >= 0 ? Math.PI / 2 : -Math.PI / 2;      // ray from the pole toward X (the x-plane)
        let d = Math.atan2(dyp, dxp) - ref; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (d > Math.PI / 2) d -= Math.PI; if (d < -Math.PI / 2) d += Math.PI;
        const ra = Math.min(0.3 * Rp, 42), a1 = ref + d;
        if (Rp > 60 && Math.abs(d) > 0.02) {
          out.push(`<path class="arc1" d="M${PO[0] + ra * Math.cos(ref)},${PO[1] + ra * Math.sin(ref)} A${ra},${ra} 0 0 ${d > 0 ? 1 : 0} ${PO[0] + ra * Math.cos(a1)},${PO[1] + ra * Math.sin(a1)}"/>`);
          out.push(T(PO[0] + (ra + 12) * Math.cos(ref + d / 2), PO[1] + (ra + 12) * Math.sin(ref + d / 2) + 4, 'θ', 'arcl1', 'middle'));
        }
      }
      out.push(`<circle class="pole" cx="${PO[0]}" cy="${PO[1]}" r="5.5"/>`);
      out.push(T(PO[0] - 9, PO[1] + (PO[1] <= py(0) ? -9 : 17), 'Pole', 'lbl', 'end'));
    }
    // plane-θ point (draggable)
    if (o.P) {
      const P = [px(o.P[0]), py(o.P[1])];
      const dirP = [P[0] - cxp, P[1] - cy];
      out.push(`<circle class="ptp" cx="${P[0]}" cy="${P[1]}" r="7"/>`);
      out.push(away(P[0], P[1], dirP[0] || 0.01, dirP[1] || -1, `${nm.pt} (${fmt(o.P[0], dg)}, ${fmt(o.P[1], dg)})`, 'lblpt'));
      if (R > 1e-12) out.push(`<circle class="drag" cx="${P[0]}" cy="${P[1]}" r="20"/>`);
    }
    out.push('</svg>');
    return { svg: out.join(''), map: { x0, lo, s, cy, C, R, a0 } };
  }

  /* --------------------------------------------------------------- Stress element */
  function elementPanel(p) {
    const h = 58, th = (p.th || 0) * D2R, cs = Math.cos(th), sn = Math.sin(th);
    const S = (u, v) => [p.cx + u * cs - v * sn, p.cy - (u * sn + v * cs)];   // physical (u,v) -> screen
    const pt = a => a[0].toFixed(1) + ',' + a[1].toFixed(1);
    const Ln = v => (Math.abs(v) < 1e-12 ? 0 : 20 + 36 * Math.abs(v) / p.ref);
    const Lt = v => (Math.abs(v) < 1e-12 ? 0 : 34 + 56 * Math.abs(v) / p.ref);
    const g = [];
    if (p.ghost) {
      g.push(`<polygon class="ghost" points="${[[-h, -h], [h, -h], [h, h], [-h, h]].map(q => pt([p.cx + q[0], p.cy - q[1]])).join(' ')}"/>`);
      g.push(`<line class="ghostax" x1="${p.cx}" y1="${p.cy}" x2="${p.cx + h * 1.5}" y2="${p.cy}"/>`);
    }
    g.push(`<polygon class="elem" points="${[[-h, -h], [h, -h], [h, h], [-h, h]].map(q => pt(S(q[0], q[1]))).join(' ')}"/>`);
    // local axes
    const ax = S(h * 0.78, 0), ay = S(0, h * 0.78);
    g.push(`<line class="axis" x1="${p.cx}" y1="${p.cy}" x2="${ax[0]}" y2="${ax[1]}" marker-end="url(#mkG)"/>`);
    g.push(`<line class="axis" x1="${p.cx}" y1="${p.cy}" x2="${ay[0]}" y2="${ay[1]}" marker-end="url(#mkG)"/>`);
    const axl = S(h * 0.78 + 4, -11), ayl = S(10, h * 0.78 + 4);
    g.push(T(axl[0], axl[1] + 4, p.axes[0], 'axl'));
    g.push(T(ayl[0], ayl[1] + 4, p.axes[1], 'axl'));
    // normal stress arrows (outward when tension)
    const normal = (sgnU, sgnV, val, label) => {
      const L = Ln(val); if (!L) return;
      const base = [sgnU * h, sgnV * h], tip = [sgnU * (h + L), sgnV * (h + L)];
      const a = val >= 0 ? base : tip, b = val >= 0 ? tip : base;
      const A = S(a[0], a[1]), B = S(b[0], b[1]);
      g.push(`<line class="arn" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" marker-end="url(#mkN)"/>`);
    };
    normal(1, 0, p.a); normal(-1, 0, p.a);
    // y faces: arrows along +/- v
    const normalY = (sgn, val) => {
      const L = Ln(val); if (!L) return;
      const base = [0, sgn * h], tip = [0, sgn * (h + L)];
      const a = val >= 0 ? base : tip, b = val >= 0 ? tip : base;
      const A = S(a[0], a[1]), B = S(b[0], b[1]);
      g.push(`<line class="arn" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" marker-end="url(#mkN)"/>`);
    };
    normalY(1, p.b); normalY(-1, p.b);
    // shear arrows: positive = +v on +u face, +u on +v face (and opposite on the opposite faces)
    const shear = (u1, v1, u2, v2) => {
      const A = S(u1, v1), B = S(u2, v2);
      g.push(`<line class="art" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" marker-end="url(#mkT)"/>`);
    };
    const Ls = Lt(p.t);
    if (Ls) {
      const d = p.t >= 0 ? 1 : -1, o = 9;
      shear(h + o, -d * Ls / 2, h + o, d * Ls / 2);          // +x' face
      shear(-h - o, d * Ls / 2, -h - o, -d * Ls / 2);        // -x' face
      shear(-d * Ls / 2, h + o, d * Ls / 2, h + o);          // +y' face
      shear(d * Ls / 2, -h - o, -d * Ls / 2, -h - o);        // -y' face
    }
    // labels
    const lx = S(h + Ln(p.a) + 8, 0), ly = S(0, h + Ln(p.b) + 8);
    const dirx = [cs, -sn], diry = [-sn, -cs];
    g.push(away(lx[0], lx[1], dirx[0], dirx[1], `${p.names[0]} = ${fmt(p.a, 2)}`, 'lbln'));
    g.push(away(ly[0], ly[1], diry[0], diry[1], `${p.names[1]} = ${fmt(p.b, 2)}`, 'lbln'));
    // shear label sits beside the +x' face arrow, at its arrowhead end
    const dsg = p.t >= 0 ? 1 : -1, lt = S(h + 9 + 12, dsg * ((Ls || 30) / 2 + 12));
    g.push(away(lt[0], lt[1], dirx[0], dirx[1] - dsg * diry[1] * 0.6, `${p.names[2]} = ${fmt((p.tSign || 1) * p.t, 2)}`, 'lblt'));
    // angle arc
    if (p.ghost && Math.abs(p.th) > 0.05) {
      const r = h * 0.55, t = wrap180(p.th) * D2R;
      const A = [p.cx + r, p.cy], B = [p.cx + r * Math.cos(t), p.cy - r * Math.sin(t)];
      g.push(`<path class="arc1" d="M${A[0]},${A[1]} A${r},${r} 0 0 ${t > 0 ? 0 : 1} ${B[0]},${B[1]}"/>`);
    }
    g.push(T(p.cx, 22, p.title, 'ttl'));
    return g.join('');
  }

  /** o: { sx, sy, txy, theta, sn, st, tn, unit } */
  function element(o) {
    const W = 880, H = 440, cy = 232;
    const ref = Math.max(Math.abs(o.sx), Math.abs(o.sy), Math.abs(o.txy), Math.abs(o.sn), Math.abs(o.st), Math.abs(o.tn), 1e-12);
    const L = elementPanel({ cx: 215, cy, th: 0, a: o.sx, b: o.sy, t: o.txy, ref, ghost: false, axes: ['x', 'y'],
      names: [sb('σ', 'x'), sb('σ', 'y'), sb('τ', 'xy')], title: 'Given element (x–y)' });
    const R = elementPanel({ cx: 655, cy, th: o.theta, a: o.sn, b: o.st, t: o.tn, ref, ghost: true, axes: ["x′", "y′"],
      tSign: -1, names: [sb('σ', 'θ'), sb('σ', 'θ+90°'), sb('τ', 'θ')], title: 'Rotated element (x′–y′) at θ = ' + fmt(o.theta, 1) + '°' });
    return `<svg class="gfx" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Stress element and rotated stress element">${DEFS}${L}${R}` +
      T(W / 2, H - 8, `Stresses in ${o.unit}. Blue = normal (outward = tension). Orange = shear, drawn in its true direction; the label τθ is clockwise-positive.`, 'cap') + '</svg>';
  }

  /* --------------------------------------------------------------- Rosette layout */
  /** o: { type:'rect'|'delta', readings:[a,b,c] (display values), unit, strain:{e1,e2,thp1} in display units } */
  function gauge(o) {
    const W = 560, H = 400, cx = 280, cy = 205, half = 105;
    const angs = o.type === 'rect' ? [0, 45, 90] : [0, 60, 120], names = ['a', 'b', 'c'];
    const g = [`<svg class="gfx" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Strain rosette layout">${DEFS}`];
    // reference axes
    g.push(`<line class="axis" x1="${cx - 190}" y1="${cy}" x2="${cx + 200}" y2="${cy}" marker-end="url(#mkG)"/>`);
    g.push(`<line class="axis" x1="${cx}" y1="${cy + 160}" x2="${cx}" y2="${cy - 175}" marker-end="url(#mkG)"/>`);
    g.push(T(cx + 205, cy + 16, 'x', 'axl', 'end'));
    g.push(T(cx + 10, cy - 172, 'y', 'axl', 'start'));
    // grids
    const cols = ['gA', 'gB', 'gC'];
    angs.forEach((a, i) => {
      const t = a * D2R, dx = Math.cos(t), dy = -Math.sin(t);
      const x1 = cx - dx * half, y1 = cy - dy * half, x2 = cx + dx * half, y2 = cy + dy * half;
      g.push(`<line class="grid ${cols[i]}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
      const lx = cx + dx * (half + 14), ly = cy + dy * (half + 14);
      g.push(T(lx, ly + (dy < -0.4 ? -2 : dy > 0.4 ? 14 : 4), `ε${names[i]} (${a}°) = ${fmt(o.readings[i], 2)}`, 'lblg ' + cols[i], dx > 0.4 ? 'start' : dx < -0.4 ? 'end' : 'middle'));
    });
    // principal axes
    if (o.strain) {
      const t1 = o.strain.thp1 * D2R, d1 = [Math.cos(t1), -Math.sin(t1)], d2 = [-Math.sin(t1), -Math.cos(t1)];   // direction of theta_p + 90 deg (screen y is down)
      const L1 = 168, L2 = 140;
      g.push(`<line class="pr1" x1="${cx - d1[0] * 40}" y1="${cy - d1[1] * 40}" x2="${cx + d1[0] * L1}" y2="${cy + d1[1] * L1}" marker-end="url(#mkP)"/>`);
      g.push(`<line class="pr2" x1="${cx - d2[0] * 40}" y1="${cy - d2[1] * 40}" x2="${cx + d2[0] * L2}" y2="${cy + d2[1] * L2}" marker-end="url(#mkQ)"/>`);
      g.push(away(cx + d1[0] * (L1 + 6), cy + d1[1] * (L1 + 6), d1[0] + 0.0001, d1[1] - 0.45, `ε₁ = ${fmt(o.strain.e1, 1)} @ ${fmt(o.strain.thp1, 2)}°`, 'lblp1'));
      g.push(away(cx + d2[0] * (L2 + 6), cy + d2[1] * (L2 + 6), d2[0] + 0.0001, d2[1], `ε₂ = ${fmt(o.strain.e2, 1)}`, 'lblp2'));
      if (Math.abs(o.strain.thp1) > 0.3) {
        const r = 52, t = o.strain.thp1 * D2R;
        g.push(`<path class="arc1" d="M${cx + r},${cy} A${r},${r} 0 0 ${t > 0 ? 0 : 1} ${cx + r * Math.cos(t)},${cy - r * Math.sin(t)}"/>`);
      }
    }
    g.push(`<circle class="ctr" cx="${cx}" cy="${cy}" r="4"/>`);
    g.push(T(W / 2, H - 8, `${o.type === 'rect' ? 'Rectangular' : 'Delta'} rosette — readings and principal strains in ${o.unit}; angles CCW from x.`, 'cap'));
    g.push('</svg>');
    return g.join('');
  }

  return { fmt, mohr, element, gauge, sb };
});

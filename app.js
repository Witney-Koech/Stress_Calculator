/* app.js - UI wiring. All maths lives in core.js; all drawing in draw.js. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const fmt = Draw.fmt;
  const num = id => { const el = $(id); return el.value.trim() === '' ? NaN : Number(el.value); };

  /* ---------- units ---------- */
  const STRESS_TO_MPA = { Pa: 1e-6, kPa: 1e-3, MPa: 1, GPa: 1e3, psi: 0.006894757293168, ksi: 6.894757293168 };
  const E_TO_MPA = { Pa: 1e-6, MPa: 1, GPa: 1e3, psi: 0.006894757293168, ksi: 6.894757293168, Msi: 6894.757293168 };

  /* ---------- tabs ---------- */
  const tabs = ['stress', 'rosette', 'valid', 'conv'];
  function showTab(name) {
    tabs.forEach(t => {
      $('panel-' + t).hidden = t !== name;
      $('tab-' + t).setAttribute('aria-selected', String(t === name));
    });
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ }
    render();
  }
  tabs.forEach(t => $('tab-' + t).addEventListener('click', () => showTab(t)));
  document.querySelector('.tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const cur = tabs.findIndex(t => $('tab-' + t).getAttribute('aria-selected') === 'true');
    const nxt = (cur + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    showTab(tabs[nxt]); $('tab-' + tabs[nxt]).focus();
  });

  /* ---------- theme ---------- */
  $('themeBtn').addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) { /* ignore */ }
  });
  try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* ignore */ }

  /* ---------- stress presets ---------- */
  const presetsS = [
    ['Case S1 – general (80, 20, 30, θ=30)', [80, 20, 30, 30]],
    ['Case S2 – compression, −τ (−60, 40, −25, θ=20)', [-60, 40, -25, 20]],
    ['Case S3 – pure shear (0, 0, 50, θ=45)', [0, 0, 50, 45]],
    ['Case S4 – uniaxial tension (100, 0, 0, θ=30)', [100, 0, 0, 30]],
    ['Biaxial equal (50, 50, 0, θ=25)', [50, 50, 0, 25]]
  ];
  presetsS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p[0]; $('presetS').appendChild(o); });
  $('presetS').addEventListener('change', e => {
    if (e.target.value === '') return;
    const v = presetsS[e.target.value][1];
    ['sx', 'sy', 'txy', 'theta'].forEach((id, k) => { $(id).value = v[k]; });
    $('thetaRange').value = Math.max(-180, Math.min(180, v[3]));
    e.target.value = ''; render();
  });

  const presetsR = [
    ['Case R1 – rectangular, steel', ['rect', 800, 400, -200, 200, 'GPa', 0.3]],
    ['Case R2 – delta, aluminium', ['delta', 600, 300, 100, 70, 'GPa', 0.33]],
    ['Case R3 – rect, uniaxial 100 MPa', ['rect', 500, 175, -150, 200, 'GPa', 0.3]],
    ['Case R4 – delta, uniaxial 100 MPa', ['delta', 500, 12.5, 12.5, 200, 'GPa', 0.3]]
  ];
  presetsR.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p[0]; $('presetR').appendChild(o); });
  $('presetR').addEventListener('change', e => {
    if (e.target.value === '') return;
    const v = presetsR[e.target.value][1];
    $('rtype').value = v[0]; $('sunit').value = '1e-6';
    $('ea').value = v[1]; $('eb').value = v[2]; $('ec').value = v[3];
    $('E').value = v[4]; $('Eunit').value = v[5]; $('nu').value = v[6];
    e.target.value = ''; render();
  });

  /* ---------- helpers ---------- */
  const row = (label, val, unit, d) => `<tr><th scope="row">${label}</th><td class="v">${fmt(val, d === undefined ? 4 : d)}</td><td class="un">${unit}</td></tr>`;
  const sec = t => `<tr class="sec"><td colspan="3">${t}</td></tr>`;
  const su = () => $('stressUnit').value;

  function setUnitLabels() { document.querySelectorAll('.u-s').forEach(e => { e.textContent = '(' + su() + ')'; }); }

  /* ---------- stress panel ---------- */
  let lastMohr = null;
  function renderStress() {
    const sx = num('sx'), sy = num('sy'), txy = num('txy'), th = num('theta');
    const msg = $('stressMsg');
    if ([sx, sy, txy, th].some(v => !isFinite(v))) {
      const none = ['sx', 'sy', 'txy', 'theta'].every(id => $(id).value.trim() === '');
      msg.textContent = none ? '' : 'Enter numeric values for σx, σy, τxy and θ (or load an example).';
      ['stressRes', 'mohrS', 'elem'].forEach(id => { $(id).innerHTML = ''; });
      if (none) $('stressRes').innerHTML = '<tr><td class="empty">Enter σx, σy, τxy and θ on the left to see the results and graphs, or choose “Load example…”.</td></tr>';
      return;
    }
    msg.textContent = '';
    const u = su(), r = Core.stress2D(sx, sy, txy, th);
    $('stressRes').innerHTML =
      sec('Principal stresses') +
      row('σ₁ (maximum principal)', r.s1, u) + row('σ₂ (minimum principal)', r.s2, u) +
      row('θp1 (direction of σ₁, CCW from x)', r.thp1, '°') + row('θp2 (direction of σ₂)', r.thp2, '°') +
      sec('Shear') +
      row('τmax,in-plane = (σ₁−σ₂)/2', r.tmax, u) +
      row('Max-shear planes θs', r.ths1, '°') + row('', r.ths2, '°') +
      row('Mean normal stress σavg (on max-shear planes)', r.avg, u) +
      row('Absolute max shear (incl. σz = 0)', r.tabs, u) +
      sec(`On the selected plane, θ = ${fmt(th, 2)}°`) +
      row('σθ (normal stress on the plane)', r.sn, u) +
      row('τθ (shear stress on the plane, clockwise +)', r.tn, u) +
      row('σθ+90° (normal stress on the perpendicular plane)', r.st, u) +
      row('Resultant stress √(σθ² + τθ²)', r.res, u) +
      row('Angle of obliquity of the resultant', r.obl, '°') +
      sec('Check') + row('σθ + σθ+90° − (σx + σy)', r.sn + r.st - sx - sy, u, 6);
    const m = Draw.mohr({ C: r.mohr.C, R: r.mohr.R, X: r.mohr.X, Y: r.mohr.Y, P: r.mohr.P, theta: th, thp: r.thp1,
      unit: u, hAxis: `σ (${u})`, vAxis: `τ (${u}) ↑ positive`, names: { p1: 'σ₁', p2: 'σ₂', vm: 'τmax', pt: 'Plane θ' } });
    $('mohrS').innerHTML = m.svg; lastMohr = m.map;
    $('elem').innerHTML = Draw.element({ sx, sy, txy, theta: th, sn: r.sn, st: r.st, tn: -r.tn, unit: u });
    attachDrag();
  }

  /* drag P on the Mohr circle to change theta */
  function attachDrag() {
    const svg = $('mohrS').querySelector('svg'); if (!svg || !lastMohr) return;
    const handle = svg.querySelector('.drag'); if (!handle) return;
    const map = lastMohr;
    const toSvg = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
    const move = e => {
      const p = toSvg(e), cxp = map.x0 + (map.C - map.lo) * map.s;
      let ang = Math.atan2(p.y - map.cy, p.x - cxp);                 // screen angle of P from centre
      // P angle on screen = a0 - 2θ  ->  2θ = a0 - ang
      let th = (map.a0 - ang) * 180 / Math.PI / 2;
      th = ((th + 180) % 360 + 360) % 360 - 180;
      th = Math.round(th * 2) / 2;
      $('theta').value = th; $('thetaRange').value = th;
      renderStress();
      attachDrag();
    };
    handle.addEventListener('pointerdown', e => {
      e.preventDefault(); handle.setPointerCapture && handle.setPointerCapture(e.pointerId);
      const onMove = ev => move(ev);
      const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
      window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
    });
  }

  $('thetaRange').addEventListener('input', e => { $('theta').value = e.target.value; renderStress(); });
  $('theta').addEventListener('input', e => { const v = Number(e.target.value); if (isFinite(v)) $('thetaRange').value = Math.max(-180, Math.min(180, v)); });
  $('toPrincipal').addEventListener('click', () => {
    const r = Core.stress2D(num('sx'), num('sy'), num('txy'), 0);
    $('theta').value = Number(r.thp1.toFixed(4)); $('thetaRange').value = r.thp1; renderStress();
  });
  $('toShear').addEventListener('click', () => {
    const r = Core.stress2D(num('sx'), num('sy'), num('txy'), 0);
    $('theta').value = Number(r.ths1.toFixed(4)); $('thetaRange').value = r.ths1; renderStress();
  });

  $('clearS').addEventListener('click', () => {
    ['sx', 'sy', 'txy', 'theta'].forEach(id => { $(id).value = ''; });
    $('thetaRange').value = 0; renderStress(); $('sx').focus();
  });

  /* ---------- rosette panel ---------- */
  function renderRosette() {
    const type = $('rtype').value, k = Number($('sunit').value);
    const ang = Core.ANGLES[type];
    ['a', 'b', 'c'].forEach((n, i) => { $('l' + n).innerHTML = `ε<sub>${n}</sub> (${ang[i]}°)`; });
    const a = num('ea'), b = num('eb'), c = num('ec'), Eraw = num('E'), nu = num('nu');
    const msg = $('rosMsg');
    const wipe = () => ['rosRes', 'gaugeFig', 'mohrE', 'mohrR', 'elemR'].forEach(id => { $(id).innerHTML = ''; });
    if ([a, b, c, Eraw, nu].some(v => !isFinite(v))) {
      const none = ['ea', 'eb', 'ec', 'E', 'nu'].every(id => $(id).value.trim() === '');
      msg.textContent = none ? '' : 'Enter numeric values for the three strains, E and ν (or load an example).';
      wipe();
      if (none) $('rosRes').innerHTML = '<tr><td class="empty">Enter the three gauge readings, E and ν on the left to see the results and graphs, or choose “Load example…”.</td></tr>';
      return;
    }
    if (Eraw <= 0) { msg.textContent = 'Young’s modulus must be positive.'; wipe(); return; }
    if (nu <= -1 || nu >= 0.5) { msg.textContent = 'Poisson’s ratio must satisfy −1 < ν < 0.5 for an isotropic solid.'; wipe(); return; }
    msg.textContent = '';
    const sUnit = su();
    const E_MPa = Eraw * E_TO_MPA[$('Eunit').value];
    const E = E_MPa / STRESS_TO_MPA[sUnit];                            // E expressed in the chosen stress unit
    const r = Core.rosette(type, a * k, b * k, c * k, E, nu);
    const ku = 1 / k, un = k === 1e-6 ? 'µε' : k === 1e-3 ? 'mε' : 'm/m', d = k === 1 ? 8 : 4;
    const e = r.strain, s = r.stress;
    $('rosRes').innerHTML =
      sec('Strain components (x–y axes, gauge a along x)') +
      row('εx', r.ex * ku, un, d) + row('εy', r.ey * ku, un, d) + row('γxy (engineering shear)', r.gxy * ku, un, d) +
      row('εxy = γxy/2 (tensor shear)', r.gxy / 2 * ku, un, d) + row('εz (out-of-plane, plane stress)', r.ez * ku, un, d) +
      sec('Principal strains') +
      row('ε₁', e.e1 * ku, un, d) + row('ε₂', e.e2 * ku, un, d) +
      row('θp (direction of ε₁, CCW from x)', e.thp1, '°') + row('direction of ε₂', e.thp2, '°') +
      row('γmax,in-plane = ε₁ − ε₂', e.gmax * ku, un, d) +
      sec('Stress components (plane stress, Hooke’s law)') +
      row('σx', r.sx, sUnit) + row('σy', r.sy, sUnit) + row('τxy = Gγxy', r.txy, sUnit) + row('G = E/2(1+ν)', r.G, sUnit) +
      sec('Principal stresses') +
      row('σ₁', s.s1, sUnit) + row('σ₂', s.s2, sUnit) +
      row('θp (direction of σ₁)', s.thp1, '°') + row('τmax,in-plane', s.tmax, sUnit) +
      sec('Check') +
      row('εa recomputed from εx, εy, γxy', Core.strainAt(r.ex, r.ey, r.gxy, ang[0]) * ku, un, d) +
      row('εb recomputed', Core.strainAt(r.ex, r.ey, r.gxy, ang[1]) * ku, un, d) +
      row('εc recomputed', Core.strainAt(r.ex, r.ey, r.gxy, ang[2]) * ku, un, d);
    $('gaugeFig').innerHTML = Draw.gauge({ type, readings: [a, b, c], unit: un,
      strain: { e1: e.e1 * ku, e2: e.e2 * ku, thp1: e.thp1 } });
    const me = Draw.mohr({ C: e.mohr.C * ku, R: e.mohr.R * ku, X: [e.mohr.X[0] * ku, e.mohr.X[1] * ku], Y: [e.mohr.Y[0] * ku, e.mohr.Y[1] * ku],
      P: null, theta: 0, thp: e.thp1, unit: un, hAxis: `ε (${un})`, vAxis: `γ/2 (${un}) ↑ positive`, names: { p1: 'ε₁', p2: 'ε₂', vm: 'γmax/2' } });
    $('mohrE').innerHTML = me.svg;
    const ms = Draw.mohr({ C: s.mohr.C, R: s.mohr.R, X: s.mohr.X, Y: s.mohr.Y, P: null, theta: 0, thp: s.thp1, unit: sUnit,
      hAxis: `σ (${sUnit})`, vAxis: `τ (${sUnit}) ↑ positive`, names: { p1: 'σ₁', p2: 'σ₂', vm: 'τmax' } });
    $('mohrR').innerHTML = ms.svg;
    // principal-stress element: rotate by θp so the faces carry σ1, σ2 and no shear
    $('elemR').innerHTML = Draw.element({ sx: r.sx, sy: r.sy, txy: r.txy, theta: s.thp1, sn: s.s1, st: s.s2, tn: 0, unit: sUnit });
  }
  $('clearR').addEventListener('click', () => {
    ['ea', 'eb', 'ec', 'E', 'nu'].forEach(id => { $(id).value = ''; });
    renderRosette(); $('ea').focus();
  });
  ['rtype', 'sunit', 'ea', 'eb', 'ec', 'E', 'Eunit', 'nu'].forEach(id => $(id).addEventListener('input', renderRosette));

  /* ---------- validation panel ---------- */
  function renderValid() {
    const res = Cases.runAll(Core, 1e-3);
    const allPass = res.every(c => c.pass);
    const n = res.reduce((s, c) => s + c.rows.length, 0);
    $('validSummary').className = 'summary ' + (allPass ? 'ok' : 'bad');
    $('validSummary').textContent = allPass
      ? `All ${res.length} scenarios pass (${n} quantities within ±0.001 of the independent expected values).`
      : 'Some scenarios FAIL – see below.';
    const inStr = c => c.input.type
      ? `${c.input.type === 'rect' ? 'Rectangular' : 'Delta'} rosette · εa = ${c.input.a}, εb = ${c.input.b}, εc = ${c.input.c} µε · E = ${c.input.E / 1000} GPa · ν = ${c.input.nu}`
      : `σx = ${c.input.sx}, σy = ${c.input.sy}, τxy = ${c.input.txy} MPa · θ = ${c.input.theta}°`;
    $('validList').innerHTML = res.map(c => `<div class="case"><header><h3>${c.id} — ${c.title}</h3><span class="badge ${c.pass ? 'ok' : 'bad'}">${c.pass ? 'PASS' : 'FAIL'}</span></header>
      <div class="meta"><b>Inputs:</b> ${inStr(c)}<br>${c.note}</div>
      <table><thead><tr><th>Quantity</th><th>Expected</th><th>Computed</th><th>Difference</th><th>Unit</th></tr></thead><tbody>
      ${c.rows.map(r => `<tr><td>${r.label}</td><td>${fmt(r.expected, 4)}</td><td>${fmt(r.computed, 4)}</td><td>${r.diff.toExponential(1)}</td><td>${r.unit}</td></tr>`).join('')}
      </tbody></table>
      <div class="btnrow"><button class="ghost" type="button" data-load="${c.id}">Load this case into the calculator</button></div></div>`).join('');
    $('validList').querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.load;
      if (id[0] === 'S') { $('presetS').value = Cases.stressCases.findIndex(c => c.id === id); $('presetS').dispatchEvent(new Event('change')); showTab('stress'); }
      else { $('presetR').value = Cases.rosetteCases.findIndex(c => c.id === id); $('presetR').dispatchEvent(new Event('change')); showTab('rosette'); }
    }));
  }

  /* ---------- global ---------- */
  function render() { setUnitLabels(); renderStress(); renderRosette(); renderValid(); }
  ['sx', 'sy', 'txy', 'theta'].forEach(id => $(id).addEventListener('input', renderStress));
  $('stressUnit').addEventListener('change', render);

  const h = (location.hash || '').slice(1);
  render();
  if (tabs.includes(h)) showTab(h);
})();

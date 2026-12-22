# Validation

Eight scenarios: four 2D stress cases (S1–S4) and four rosette cases (R1–R4, two per rosette type).
For each, the expected values below come from **hand calculation** (shown here) and were cross-checked with an
**independent numerical method** (NumPy: `eigh` eigen-decomposition of the stress/strain tensor, and a direct
`linalg.solve` of the three gauge equations / the plane-stress compliance matrix) — *not* the closed-form
expressions used in `core.js`.

The same expected values are stored in `cases.js`. They are re-checked three ways:
`node test.js` (command line), the **Validation** tab of the app (live in the browser), and 6 000 randomised
invariant / round-trip checks in `test.js`.

Units: stress MPa, strain µε (10⁻⁶), angles degrees (CCW from x). Tolerance ±0.001.

---

## 2D stress cases

### S1 — General plane stress  (σx = 80, σy = 20, τxy = 30 MPa, θ = 30°)
- σavg = (80+20)/2 = 50; (σx−σy)/2 = 30; R = √(30² + 30²) = **42.426**
- σ₁ = 50 + 42.426 = **92.426**, σ₂ = 50 − 42.426 = **7.574**
- tan 2θp = 2·30/(80−20) = 1 → 2θp = 45° → **θp = 22.5°** (σ₁ direction)
- τmax,in-plane = R = **42.426**
- 2θ = 60°, cos = 0.5, sin = 0.8660
  - σθ = 50 + 30(0.5) + 30(0.8660) = **90.981**
  - τθ = 30(0.8660) − 30(0.5) = **+10.981**   (τθ = ½(σx−σy) sin2θ − τxy cos2θ)
  - σθ+90° = 100 − 90.981 = **9.019**

| Quantity | Expected | App | Diff |
|---|---|---|---|
| σ₁ | 92.4264 | 92.4264 | <1e-4 |
| σ₂ | 7.5736 | 7.5736 | <1e-4 |
| θp | 22.5 | 22.5 | <1e-4 |
| τmax | 42.4264 | 42.4264 | <1e-4 |
| σx′ | 90.9808 | 90.9808 | <1e-4 |
| τθ | 10.9808 | 10.9808 | <1e-4 |
| σy′ | 9.0192 | 9.0192 | <1e-4 |

### S2 — Compression with negative shear  (σx = −60, σy = 40, τxy = −25 MPa, θ = 20°)
- σavg = −10; (σx−σy)/2 = −50; R = √(50² + 25²) = **55.902**
- σ₁ = **45.902**, σ₂ = **−65.902**
- 2θp = atan2(2τxy, σx−σy) = atan2(−50, −100) = −153.435° → **θp = −76.717°**
  (check: σx′(θp) = −10 + (−50)(−0.8944) + (−25)(−0.4472) = 45.90 ✓)
- 2θ = 40°, cos = 0.7660, sin = 0.6428
  - σθ = −10 − 50(0.7660) − 25(0.6428) = **−64.372**
  - τθ = (−50)(0.6428) − (−25)(0.7660) = −32.140 + 19.150 = **−12.988**
  - σθ+90° = −20 + 64.372 = **44.372**

### S3 — Pure shear  (σx = σy = 0, τxy = 50 MPa, θ = 45°)
- σ₁ = +50, σ₂ = −50 at θp = 45°; τmax = 50.
- On the 45° plane: σθ = τ sin 90° = **50**, τθ = −τ cos 90° = **0**, σθ+90° = **−50**.

### S4 — Uniaxial tension  (σx = 100, σy = τxy = 0, θ = 30°)
- σ₁ = 100, σ₂ = 0, θp = 0°, τmax = 50.
- σθ = 100 cos²30° = **75**; σθ+90° = 100 sin²30° = **25**; τθ = (100/2) sin 60° = **+43.301**.

---

## Strain rosette cases

### R1 — Rectangular (0/45/90): εa = 800, εb = 400, εc = −200 µε; E = 200 GPa, ν = 0.30
- εx = εa = **800**; εy = εc = **−200**; γxy = 2εb − εa − εc = 800 − 800 + 200 = **200 µε**
- εavg = 300, (εx−εy)/2 = 500, γ/2 = 100 → R = √(500² + 100²) = 509.902
- ε₁ = **809.902**, ε₂ = **−209.902**; tan 2θp = 200/1000 = 0.2 → **θp = 5.655°**
- E/(1−ν²) = 200 000/0.91 = 219 780 MPa; G = 200 000/2.6 = 76 923 MPa
  - σx = 219 780(800 + 0.3·(−200))·10⁻⁶ = **162.637**
  - σy = 219 780(−200 + 0.3·800)·10⁻⁶ = **8.791**
  - τxy = 76 923 · 200·10⁻⁶ = **15.385**
- σavg = 85.714; R = √(76.923² + 15.385²) = 78.446 → σ₁ = **164.161**, σ₂ = **7.268**

### R2 — Delta (0/60/120): εa = 600, εb = 300, εc = 100 µε; E = 70 GPa, ν = 0.33
- εx = εa = **600**; εy = [2(300+100) − 600]/3 = **66.667**; γxy = 2(300−100)/√3 = **230.940 µε**
- εavg = 333.333, (εx−εy)/2 = 266.667, γ/2 = 115.470 → R = 290.593
- ε₁ = **623.927**, ε₂ = **42.740**; tan 2θp = 230.94/533.333 = 0.4330 → **θp = 11.707°**
- E/(1−ν²) = 70 000/0.8911 = 78 555 MPa; G = 70 000/2.66 = 26 316 MPa
  - σx = 78 555(600 + 0.33·66.667)·10⁻⁶ = **48.861**
  - σy = 78 555(66.667 + 0.33·600)·10⁻⁶ = **20.791**
  - τxy = 26 316 · 230.94·10⁻⁶ = **6.077**
- σavg = 34.826; R = √(14.035² + 6.077²) = 15.294 → σ₁ = **50.120**, σ₂ = **19.531**

### R3 / R4 — Forward (reverse-engineering) checks
Start from a **known** stress, generate the gauge readings, and confirm the app recovers the stress.
Known: σx = 100 MPa uniaxial, E = 200 GPa, ν = 0.3 → εx = 500 µε, εy = −150 µε, γxy = 0.
- Rectangular: ε(45°) = (500 − 150)/2 = **175** → readings (500, 175, −150) → app must return σx = 100, σy = 0, τxy = 0.
- Delta: ε(60°) = ε(120°) = 500(0.25) − 150(0.75) = **12.5** → readings (500, 12.5, 12.5) → same stress state.

---

## Automatic checks in `test.js`
- 2 000 random stress states: σx′+σy′ = σx+σy (first invariant), σx′σy′ − τx′y′² = σxσy − τxy² (second invariant), τ = 0 and σ = σ₁ on the principal plane, σ = σavg on the max-shear planes.
- 2 000 random strain states × 2 rosette types: gauge readings generated from (εx, εy, γxy) are inverted back to the same (εx, εy, γxy).

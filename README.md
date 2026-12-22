# 2D Stress & Strain Rosette Analyser

An interactive, dependency-free web app (plain HTML/CSS/JavaScript) for:

1. **2D stress analysis** — principal stresses and directions, maximum in-plane shear, normal and shear stress on any plane, interactive Mohr's circle (drag the blue plane-θ point; pole point and resultant stress shown) and rotated stress element.
2. **Strain rosette analysis** — rectangular (0°/45°/90°) and delta (0°/60°/120°) rosettes → εx, εy, γxy, principal strains and directions, and principal stresses (isotropic, linear elastic, plane stress), with Mohr's circles and a layout diagram.
3. **Validation** — 8 documented scenarios recomputed live in the browser.

**Live app:** `<ADD YOUR GITHUB PAGES LINK HERE>`  ·  **Repository:** `<ADD YOUR REPO LINK HERE>`

## Run locally
Open `index.html` in a browser. No build step or server is needed.
Tests: `node test.js` (Node ≥ 14, no packages).

## Deploy on GitHub Pages
1. Create a public repository and push these files to the root of the `main` branch.
2. Repository **Settings → Pages → Build and deployment → Deploy from a branch → main / (root)**.
3. After a minute the site is at `https://<username>.github.io/<repo>/`. Paste that link and the repo link above, and update the "Source on GitHub" link in `index.html`.

## Files
| File | Purpose |
|---|---|
| `core.js` | All engineering calculations (no DOM). Works in the browser and in Node. |
| `draw.js` | SVG generators for Mohr's circle, stress elements and rosette layout. |
| `app.js` | User-interface wiring: inputs, results tables, dragging, tabs, units. |
| `cases.js` | The 8 validation scenarios with independent expected values. |
| `test.js` | Command-line test runner (cases + 6 000 randomised invariant checks). |
| `VALIDATION.md` | Hand calculations for every scenario. |

## Sign conventions
- Normal stress: **tension +**, compression −.
- Shear stress τxy: positive when on the face with outward normal **+x** it acts in **+y** (and on the +y face, in +x).
- Angle θ: **counter-clockwise** from +x to the x′ axis (the normal of the selected plane). Principal angles θp are the direction of σ₁ (or ε₁), reported in (−90°, 90°].
- Shear on an inclined plane τθ = ½(σx−σy) sin2θ − τxy cos2θ is **clockwise-positive** (the sign used in the lecture summary). Normal stress σθ is unaffected.
- Mohr's circle: horizontal axis σ (or ε), tension to the right; vertical axis τ (or γ/2) with **positive plotted upward**. X = (σx, −τxy), Y = (σy, +τxy). A physical CCW rotation θ is a CCW rotation 2θ on the circle.
- Pole point: the vertical line through X meets the circle again at the pole; the line from the pole to any plane's point is parallel to that plane in the element.
- Strain: γxy is **engineering** shear strain (γxy = 2εxy). The strain Mohr's circle uses γ/2 on the vertical axis.
- Rosette: gauge *a* lies along +x; gauges *b* and *c* are at +45°/+90° (rectangular) or +60°/+120° (delta), CCW from *a*.

## Equations
**Stress**
```
σavg = (σx+σy)/2          R = √[((σx−σy)/2)² + τxy²]
σ1,2 = σavg ± R           2θp = atan2(2τxy, σx−σy)   (θp = direction of σ1)
τmax,in-plane = R         at θs = θp ± 45°, where σ = σavg
σθ = σavg + ((σx−σy)/2)cos2θ + τxy sin2θ
σθ+90° = σx + σy − σθ
τθ = ((σx−σy)/2) sin2θ − τxy cos2θ     (clockwise positive)
resultant = √(σθ² + τθ²),  obliquity = atan2(τθ, σθ)
```
**Rosettes** — general gauge equation ε(θ) = εx cos²θ + εy sin²θ + γxy sinθ cosθ solved for the three angles:
```
Rectangular: εx = εa,  εy = εc,  γxy = 2εb − εa − εc
Delta:       εx = εa,  εy = [2(εb+εc) − εa]/3,  γxy = 2(εb − εc)/√3
ε1,2 = (εx+εy)/2 ± √[((εx−εy)/2)² + (γxy/2)²],   2θp = atan2(γxy, εx−εy)
```
**Plane-stress Hooke's law**
```
σx = E/(1−ν²)·(εx + ν εy)    σy = E/(1−ν²)·(εy + ν εx)    τxy = G γxy,  G = E/[2(1+ν)]
εz = −ν/(1−ν)·(εx + εy)
```
Principal stresses are then obtained from (σx, σy, τxy) with the stress equations above.

## Assumptions and limitations
- Plane stress (σz = τxz = τyz = 0), homogeneous isotropic linear-elastic material, small strains.
- The rosette measures strain at a single point; gauges are perfectly aligned, with no transverse-sensitivity, temperature or lead-wire correction.
- "Maximum in-plane shear" is R = (σ₁−σ₂)/2. The *absolute* maximum shear, max(R, |σ₁|/2, |σ₂|/2), is also displayed because σz = 0 is a principal stress.
- Input validation: all fields must be numeric, E > 0, −1 < ν < 0.5.
- Unit options: stress in Pa/kPa/MPa/GPa/psi/ksi, strain in µε/mε/m·m⁻¹. E has its own unit selector. The validation scenarios are fixed in MPa/µε.
- Directions for hydrostatic states (σ₁ = σ₂, τ = 0) are arbitrary; the app reports 0°.

## Validation summary
All eight scenarios (S1–S4 stress; R1–R2 general rosette states; R3–R4 forward-generated readings from a known uniaxial stress) agree with independent hand/NumPy values to better than 10⁻³. Full working is in [`VALIDATION.md`](VALIDATION.md); results are re-computed on the **Validation** tab of the app.

| Case | Type | Key result (expected = app) |
|---|---|---|
| S1 | stress 80/20/30, θ=30° | σ₁ = 92.426, σ₂ = 7.574, θp = 22.5°, σθ = 90.981, τθ = +10.981 |
| S2 | stress −60/40/−25, θ=20° | σ₁ = 45.902, σ₂ = −65.902, θp = −76.717°, σθ = −64.372, τθ = −12.988 |
| S3 | pure shear 50, θ=45° | σ₁ = 50, σ₂ = −50, θp = 45°, τθ = 0 |
| S4 | uniaxial 100, θ=30° | σθ = 75, σθ+90° = 25, τθ = +43.301 |
| R1 | rectangular 800/400/−200 µε, steel | ε₁ = 809.902 µε, θp = 5.655°, σ₁ = 164.161 MPa |
| R2 | delta 600/300/100 µε, aluminium | ε₁ = 623.927 µε, θp = 11.707°, σ₁ = 50.120 MPa |
| R3 | rectangular, from σx = 100 MPa | recovers σx = 100, σy = τxy = 0 |
| R4 | delta, from σx = 100 MPa | recovers σx = 100, σy = τxy = 0 |

## Privacy
Everything runs in the browser; nothing is stored or transmitted except an optional light/dark theme preference in `localStorage`. No personal data or credentials are in this repository.

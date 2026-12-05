# ASENSE — Visual & 3D Motion Design System (`design.md`)

## 1. Brand Identity & Preserved Visual Tokens
ASENSE (*Hệ thống Giám sát & Quản lý Môi trường Nước* — HCMUT / OISP 2026) combines clinical scientific precision with accessible rural-community warmth. Every existing brand color, typographic scale, bilingual i18n string, and light/dark theme token is preserved verbatim:

| Token | Dark Mode (Default) | Light Mode (`[data-theme="light"]`) | Usage |
| :--- | :--- | :--- | :--- |
| `--bg` | `#06090c` | `#e8f0f3` | Deep abyssal slate / clean lab porcelain |
| `--bg-2` | `#0c1217` | `#f7fafb` | Elevated card & glass surface base |
| `--ink` | `#eef3f5` | `#10202a` | Primary high-contrast foreground |
| `--muted` | `#8a9aa3` | `#566872` | Secondary copy & telemetry labels |
| `--line` | `#1d2a32` | `#cbdae1` | Precision 1px hairline borders |
| `--primary-color` | `#2fd0e0` | `#0a8a9b` | Aqua-cyan reactive indicator & rim light |
| `--secondary-color` | `#7be3ee` | `#0a8a9b` | Specular highlight & meniscus glow |
| Status Accents | `#35d07f` (Safe) / `#ffb020` (Caution) / `#ff5a4f` (Risk) | Same | Arsenic/Iron telemetry states |

### Typography
- **Display & Headings:** `"Helvetica Neue", Helvetica, Arial, "Segoe UI", sans-serif` — ultra-light (`100`–`200`) for hero & section titles, uppercase `700` with `+0.035em` tracking for subheadings.
- **Data & Telemetry:** `"Inter", "Helvetica Neue", sans-serif` — tabular figures for `68%`, `250:1`, `01 / 03` indices, and 3D stage HUD readouts.

---

## 2. Surface Depth & Tactile Material Language (PBR + Glassmorphism)
To elevate the flat 2D dark/light surfaces into a high-texture physical showcase without harming legibility:

1. **Procedural Studio HDRI (`RoomEnvironment` + `PMREMGenerator`):**
   - Synthesizes clean architectural softboxes and overhead specular strips for realistic glass refraction and brushed-metal highlights—zero external `.hdr` download latency.
2. **PBR Materials:**
   - **Borosilicate Lab Glass:** `MeshPhysicalMaterial` (`transmission: 0.92`, `ior: 1.48`, `thickness: 0.65`, `roughness: 0.06`, `clearcoat: 1.0`, `envMapIntensity: 1.4`) with procedural micro-condensation normal/roughness variation.
   - **Reactive Water Volume:** Translucent tinted aqua/cyan (`#2fd0e0` -> `#087eaa`) with animated surface meniscus wave and subtle internal suspended Fe/As micro-particles.
   - **Machined Anodized Titanium Cap & Scanner Frame:** `metalness: 0.88`, `roughness: 0.24`, procedural brushed-metal bump map + cyan status LED ring.
   - **Matte Ceramic Calibration Card:** `roughness: 0.78`, `metalness: 0.04`, crisp canvas-generated colorimetric swatch texture (Aqua / Mint / Gold / Deep Teal).
   - **Filtration Media Cutaway:** Layered granular PBR bands (quartz sand, iron-oxide catalytic bed, activated carbon, clean-water chamber).
3. **UI Depth & Film Grain:**
   - Subtle SVG fractal-noise micro-grain (`opacity: 0.035`, `pointer-events: none`) over the viewport to eliminate gradient banding.
   - Translucent glassmorphic panels (`backdrop-filter: blur(14px) saturate(135%)`) with soft specular top-edge borders so foreground text maintains WCAG AA+ contrast over the 3D canvas in both Dark and Light modes.

---

## 3. Motion, 60fps Scroll Performance & Koenigsegg Expandables
- **Zero-Lag Native Scrolling:** Native browser scroll with hardware-accelerated GSAP `ScrollTrigger` (`scrub: 0.45`)—no wheel-hijacking or heavy damping latency.
- **Zero Transmission Pass Overhead:** Physical clearcoat lab glass (`transparent: true`, `clearcoat: 1.0`, `envMapIntensity: 1.65`) avoids Three.js multi-pass transmission targets for locked 60fps performance.
- **Offscreen Pausing & DPR Cap:** `devicePixelRatio` capped at `Math.min(window.devicePixelRatio, 2)` (`1.5` on mobile); every WebGL canvas pauses automatically via `IntersectionObserver` when offscreen or when `document.hidden === true`.
- **Interactive 3D Data Charts (`about.html#problem`):** WebGL 3D radial telemetry ring (`68%`), 3D extruded Fe/As column chart (`250:1`), and 3D hexagonal barrier node graph (`03`) with raycast hover tooltips and scroll-triggered growth.
- **Koenigsegg-Style Expandable Transitions (Site-Wide):** All expandable panels (`.map-panel` drawers, `#collect` on `check.html`, `.goal-detail-insights`, `#tech` detail panels, and the global AISENSE drawer) animate with `cubic-bezier(0.16, 1, 0.3, 1)` `grid-template-rows` + `clip-path` + staggered inner text reveals.

---

## 4. Modular `.glb` Asset Drop-In Architecture
All 3D assemblies are constructed through a modular `AsenseModelLoader` helper (`asense-3d.js`):
- Checks `/models/hero-vial.glb`, `/models/stage-01.glb`, `/models/stage-02.glb`, `/models/stage-03.glb` (opt-in via `window.ASENSE_GLB_MODELS` config so zero 404 console errors occur when no `.glb` files are present).
- When custom `.glb` paths are configured and available, `GLTFLoader` auto-normalizes scale/centering via `THREE.Box3` and applies studio environment reflections.
- By default, renders the bespoke high-detail procedural Three.js assemblies tailored to ASENSE's water-testing hardware.

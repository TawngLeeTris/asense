/**
 * ASENSE ASENSOR — Precision Hardware Showcase (Exploded 3D View + 4 Hotspots)
 * - Scroll-driven + toggleable 4-layer Exploded View of the ASENSOR Optical Kit
 * - 4 clickable hotspots with smooth GSAP camera zoom & live spec cards
 * - 60fps clearcoat glass PBR, DPR <= 2, IntersectionObserver pause, pagehide disposal
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  loadStudioHDRI,
  createWaterSurface,
  createFernMaterials,
  RoundedBoxGeometry,
  addInstancedBolts,
  addContactShadow,
  createDustMotes,
} from '/script/asense-pbr.js';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_MOBILE = window.matchMedia('(max-width: 860px)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2);

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

function makeCardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e1b22';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#7be3ee';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);
  const colors = ['#b9f3e6', '#7be3ee', '#2fd0e0', '#ffb020', '#ff5a4f'];
  colors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(26 + i * 42, 82, 34, 92);
  });
  ctx.fillStyle = '#eef3f5';
  ctx.font = '600 13px "Inter", Arial, sans-serif';
  ctx.fillText('ASENSOR · WHITE REF ΔE<1.2', 26, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function bootSensorShowcase3D() {
  const host = document.getElementById('sensor-3d-canvas');
  if (!host || !supportsWebGL()) return;

  const width = host.clientWidth || 540;
  const height = host.clientHeight || 480;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 40);
  camera.position.set(2.6, 1.5, 5.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  host.appendChild(renderer.domElement);

  const disposeHDRI = loadStudioHDRI(renderer, scene);
  const fern = createFernMaterials();

  const key = new THREE.DirectionalLight(0xfff2e2, 2.3);
  key.position.set(4, 6, 4);
  scene.add(key);
  const rim = new THREE.PointLight(0x2fd0e0, 10, 16);
  rim.position.set(-3.2, 2.2, -2.5);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(0x6c9aa6, 0.52));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.autoRotate = !REDUCED_MOTION;
  controls.autoRotateSpeed = 0.65;

  const assembly = new THREE.Group();
  scene.add(assembly);
  addContactShadow(assembly, -2.05, 2.2, 0.65);
  const dust = createDustMotes(IS_MOBILE ? 18 : 36, 5.2, 4.0, 4.0);
  scene.add(dust.points);

  // ---- LAYER 0 (Bottom): Borosilicate 3.3 Sample Chamber ----
  const layer0 = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.06,
    clearcoat: 1.0,
    envMapIntensity: 1.65,
    depthWrite: false,
  });
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.86, 1.05, 44), glassMat);
  layer0.add(chamber);
  // Real EPDM black rubber O-ring gasket + threaded brass neck collar
  const oring = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.036, 12, 48),
    new THREE.MeshStandardMaterial({ color: 0x101316, roughness: 0.92, metalness: 0.04 })
  );
  oring.rotation.x = Math.PI / 2;
  oring.position.y = 0.52;
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 44, 1, true), fern.brass);
  neckCollar.position.y = 0.44;
  layer0.add(oring, neckCollar);
  const sampleWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.8, 0.64, 36, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1ac4d6,
      emissive: 0x074857,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  sampleWater.position.y = -0.16;
  layer0.add(sampleWater);
  const sampleMeniscus = createWaterSurface({
    shape: 'circle',
    radius: 0.84,
    segments: IS_MOBILE ? 16 : 24,
    deepColor: 0x0a6c7d,
    shallowColor: 0x4ae4f5,
    foamColor: 0xe6ffff,
    opacity: 0.9,
    waveAmp: 0.016,
    waveFreq: 6.4,
    waveSpeed: 2.2,
    mode: 'concentric',
  });
  sampleMeniscus.mesh.position.y = 0.17;
  layer0.add(sampleMeniscus.mesh);
  assembly.add(layer0);

  // ---- LAYER 1: Beveled Dual Colorimetric Reagent Strip (As & Fe) ----
  const layer1 = new THREE.Group();
  layer1.add(new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.07, 1.68, 3, 0.02), fern.powderMetal));
  const padColors = [0xb9f3e6, 0x2fd0e0, 0xffb020, 0x35d07f];
  padColors.forEach((col, i) => {
    const pad = new THREE.Mesh(
      new RoundedBoxGeometry(0.28, 0.08, 0.24, 2, 0.015),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.38, roughness: 0.38 })
    );
    pad.position.set(0, 0.018, -0.52 + i * 0.35);
    layer1.add(pad);
  });
  assembly.add(layer1);

  // ---- LAYER 2: Beveled Matte Ceramic Color Calibration Card ----
  const layer2 = new THREE.Group();
  const cardTex = makeCardTexture();
  layer2.add(new THREE.Mesh(
    new RoundedBoxGeometry(1.78, 0.06, 1.78, 3, 0.02),
    new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.55, metalness: 0.12 })
  ));
  assembly.add(layer2);

  // ---- LAYER 3 (Top): Real Optical Light-Baffle Shroud + 12 CRI>95 SMD LEDs + Macro Lens Mount ----
  const layer3 = new THREE.Group();
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.04, 0.34, 48, 1, true), fern.powderMetal);
  layer3.add(shroud);
  const shroudCap = new THREE.Mesh(new THREE.RingGeometry(0.46, 1.0, 48), fern.powderMetal);
  shroudCap.rotation.x = -Math.PI / 2;
  shroudCap.position.y = 0.17;
  layer3.add(shroudCap);

  // Machined brass macro lens collar + refractive optical glass
  const macroMount = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.16, 40), fern.brass);
  macroMount.position.y = 0.22;
  const macroGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.43, 0.05, 36),
    new THREE.MeshPhysicalMaterial({ color: 0xd8f8ff, roughness: 0.04, clearcoat: 1.0, iridescence: 1.0, transparent: true, opacity: 0.72 })
  );
  macroGlass.position.y = 0.28;
  layer3.add(macroMount, macroGlass);

  // 12 Instanced White CRI>95 SMD LEDs mounted on underside ring for uniform color calibration
  const ledGeo = new RoundedBoxGeometry(0.09, 0.04, 0.09, 2, 0.01);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6fbff, emissiveIntensity: 1.85, roughness: 0.15 });
  const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, 12);
  const lDummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    lDummy.position.set(Math.cos(a) * 0.74, -0.14, Math.sin(a) * 0.74);
    lDummy.rotation.set(0, -a, 0);
    lDummy.updateMatrix();
    ledInst.setMatrixAt(i, lDummy.matrix);
  }
  ledInst.instanceMatrix.needsUpdate = true;
  layer3.add(ledInst);

  addInstancedBolts(
    layer3,
    [[0.82, 0.18, 0], [-0.82, 0.18, 0], [0, 0.18, 0.82], [0, 0.18, -0.82]],
    fern.brass,
    0.034
  );
  const lensGlow = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.018, 12, 48), fern.cyanLED);
  lensGlow.rotation.x = Math.PI / 2;
  lensGlow.position.y = 0.29;
  layer3.add(lensGlow);
  assembly.add(layer3);

  // Vertical laser guide axis (visible when exploded)
  const guideMat = new THREE.LineBasicMaterial({ color: 0x2fd0e0, transparent: true, opacity: 0.35 });
  const guideGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -1.7, 0),
    new THREE.Vector3(0, 1.9, 0),
  ]);
  const guideLine = new THREE.Line(guideGeo, guideMat);
  assembly.add(guideLine);

  const layers = [layer0, layer1, layer2, layer3];
  const assembledY = [-0.62, -0.05, 0.06, 0.58];
  const explodedY = [-1.45, -0.45, 0.48, 1.42];

  const explodeState = { factor: 0.45 };
  const applyExplode = () => {
    const f = explodeState.factor;
    layers.forEach((l, i) => {
      l.position.y = assembledY[i] + (explodedY[i] - assembledY[i]) * f;
    });
    guideMat.opacity = f * 0.45;
  };
  applyExplode();

  // Scroll-driven exploded separation
  if (window.gsap && window.ScrollTrigger && !REDUCED_MOTION) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    window.gsap.to(explodeState, {
      factor: 1,
      onUpdate: applyExplode,
      scrollTrigger: {
        trigger: '.sensor-showcase',
        start: 'top 70%',
        end: 'bottom 45%',
        scrub: 0.45,
      },
    });
  }

  // Toggle Explode button
  const explodeBtn = document.getElementById('sensor-explode-toggle');
  if (explodeBtn) {
    explodeBtn.addEventListener('click', () => {
      const target = explodeState.factor > 0.5 ? 0.08 : 1.0;
      explodeBtn.setAttribute('aria-pressed', String(target > 0.5));
      if (window.gsap) {
        window.gsap.to(explodeState, { factor: target, duration: 0.85, ease: 'power3.out', onUpdate: applyExplode });
      } else {
        explodeState.factor = target;
        applyExplode();
      }
    });
  }

  // 4 Interactive Hotspots -> zoom camera & update spec card
  const hotspotSpecs = [
    {
      cam: [2.4, -0.8, 3.8],
      targetY: -1.1,
      code: 'LAYER 01 · SAMPLE CHAMBER',
      title: 'Ống mẫu Borosilicate 3.3',
      desc: 'Thủy tinh chịu nhiệt trong suốt quang học, vạch chia mL chuẩn hóa thể tích mẫu nước giếng để đảm bảo nồng độ phản ứng đồng nhất.',
      metric: '50 mL · Độ truyền sáng 92%',
    },
    {
      cam: [-2.2, 0.2, 3.6],
      targetY: -0.2,
      code: 'LAYER 02 · DUAL REAGENT STRIP',
      title: 'Que thử so màu kép As / Fe',
      desc: 'Tích hợp đồng thời vùng phản ứng Asen (0–100+ µg/L) và Sắt hòa tan (Fe) giúp xác định trực tiếp tỷ lệ Fe/As 250:1 trong một lần đo.',
      metric: 'Đo kép As + Fe · 3 phút',
    },
    {
      cam: [2.5, 1.0, 3.7],
      targetY: 0.35,
      code: 'LAYER 03 · COLOR CALIBRATION',
      title: 'Thẻ chuẩn màu quang học ΔE < 1.2',
      desc: 'Bề mặt gốm mờ chống lóa kèm 4 điểm neo fiducial giúp thuật toán AI cân bằng trắng và khử sai số đèn vàng, bóng râm hay nắng gắt.',
      metric: 'Sai số màu ΔE < 1.2 · 5 chuẩn màu',
    },
    {
      cam: [-2.1, 1.8, 3.6],
      targetY: 1.05,
      code: 'LAYER 04 · COMPUTER VISION',
      title: 'Khung quang học & AI ASENSOR',
      desc: 'Tự động phát hiện vùng ROI que thử và thẻ chuẩn màu qua camera điện thoại phổ thông, giảm tỷ lệ âm tính giả từ 68% xuống dưới 6%.',
      metric: 'Độ chính xác ~94% · Bayes AI',
    },
  ];

  const hotspotBtns = [...document.querySelectorAll('[data-sensor-hotspot]')];
  const specCode = document.querySelector('[data-spec-code]');
  const specTitle = document.querySelector('[data-spec-title]');
  const specDesc = document.querySelector('[data-spec-desc]');
  const specMetric = document.querySelector('[data-spec-metric]');

  const focusHotspot = (idx) => {
    const spec = hotspotSpecs[idx];
    if (!spec) return;
    hotspotBtns.forEach((b, i) => {
      b.classList.toggle('is-active', i === idx);
      b.setAttribute('aria-pressed', String(i === idx));
    });
    if (specCode) specCode.textContent = spec.code;
    if (specTitle) specTitle.textContent = spec.title;
    if (specDesc) specDesc.textContent = spec.desc;
    if (specMetric) specMetric.textContent = spec.metric;

    if (window.gsap && !REDUCED_MOTION) {
      window.gsap.to(explodeState, { factor: 0.95, duration: 0.7, ease: 'power3.out', onUpdate: applyExplode });
      window.gsap.to(camera.position, { x: spec.cam[0], y: spec.cam[1], z: spec.cam[2], duration: 0.9, ease: 'power3.out' });
      window.gsap.to(controls.target, { y: spec.targetY, duration: 0.9, ease: 'power3.out' });
    }
  };

  hotspotBtns.forEach((btn) => {
    btn.addEventListener('click', () => focusHotspot(Number(btn.dataset.sensorHotspot)));
  });

  let isVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => { isVisible = entries.some((e) => e.isIntersecting); },
      { threshold: 0.05 }
    ).observe(host);
  }

  const ro = new ResizeObserver(() => {
    const w = host.clientWidth || 540;
    const h = host.clientHeight || 480;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(host);

  const clock = new THREE.Clock();
  let rafId = 0;
  const render = () => {
    rafId = requestAnimationFrame(render);
    if (document.hidden || !isVisible) return;
    const t = clock.getElapsedTime();
    controls.update();
    if (!REDUCED_MOTION) {
      lensGlow.material.emissiveIntensity = 1.4 + Math.sin(t * 2.8) * 0.4;
      sampleMeniscus.update(t);
      dust.update(t);
    }
    renderer.render(scene, camera);
  };
  render();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    controls.dispose();
    cardTex.dispose();
    dust.dispose();
    disposeHDRI();
    renderer.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootSensorShowcase3D);
} else {
  bootSensorShowcase3D();
}

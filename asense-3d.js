/**
 * ASENSE High-Performance 60fps 3D Engine & Interactive 3D Data Charts
 * - Zero scroll-hijacking: crisp native browser scroll + lightweight GSAP ScrollTrigger (scrub: 0.45)
 * - Zero transmission double-pass overhead: physical clearcoat PBR glass for locked 60fps
 * - Strict IntersectionObserver pausing on offscreen canvases + DPR cap <= 2
 * - Interactive 3D Data Visualization Charts on About Us (#problem) with hover tooltips
 * - Interactive 3-Stage 3D Product Carousel in #solution with damped OrbitControls
 * - Modular GLTFLoader drop-in support via window.ASENSE_GLB_MODELS
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  loadStudioHDRI,
  createFernMaterials,
  RoundedBoxGeometry,
  addInstancedBolts,
  addCoolingFins,
  addContactShadow,
  createDustMotes,
  createFernComposer,
  loadOptionalGLB,
  getOptimalDPR,
} from '/script/asense-pbr.js';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_MOBILE = window.matchMedia('(max-width: 860px)').matches;
const DPR = getOptimalDPR(IS_MOBILE);

function isLightTheme() {
  return document.documentElement.dataset.theme === 'light';
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/* ============================================================================
 * 1. SHARED PROCEDURAL PBR TEXTURES
 * ========================================================================== */

function createGraduatedGlassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(220, 252, 255, 0.78)';
  ctx.fillStyle = 'rgba(220, 252, 255, 0.88)';
  ctx.lineWidth = 2;

  for (let i = 0; i <= 14; i++) {
    const y = 105 + i * 21;
    const isMajor = i % 2 === 0;
    const len = isMajor ? 44 : 22;
    ctx.beginPath();
    ctx.moveTo(230, y);
    ctx.lineTo(230 + len, y);
    ctx.stroke();

    if (isMajor) {
      ctx.font = '600 12px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(`${70 - i * 5} mL`, 281, y + 4);
    }
  }

  ctx.font = '300 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(123, 227, 238, 0.94)';
  ctx.fillText('A S E N S E', 68, 210);
  ctx.font = '500 10px "Inter", Arial, sans-serif';
  ctx.fillStyle = 'rgba(238, 243, 245, 0.68)';
  ctx.fillText('DUAL As / Fe · BOROSILICATE 3.3', 68, 228);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCalibrationCardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d1920';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = 'rgba(123, 227, 238, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, 238, 366);

  ctx.fillStyle = '#7be3ee';
  ctx.font = '600 11px "Inter", Arial, sans-serif';
  ctx.fillText('ASENSE CALIBRATION', 60, 38);

  const swatches = [
    { label: '0 µg/L  SAFE', color: '#b9f3e6' },
    { label: '10 µg/L WHO', color: '#7be3ee' },
    { label: '25 µg/L MOD', color: '#2fd0e0' },
    { label: '50 µg/L HIGH', color: '#ffb020' },
    { label: '100+ µg/L RISK', color: '#ff5a4f' },
  ];

  swatches.forEach((s, idx) => {
    const y = 64 + idx * 53;
    ctx.fillStyle = s.color;
    ctx.fillRect(28, y, 108, 36);
    ctx.fillStyle = 'rgba(238, 243, 245, 0.85)';
    ctx.font = '500 10px "Inter", Arial, sans-serif';
    ctx.fillText(s.label, 146, y + 22);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedMetalBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    const v = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 128, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ============================================================================
 * 2. MODULAR GLB LOADER + ZERO-OVERHEAD PBR ASSEMBLIES
 * ========================================================================== */

const gltfLoader = new GLTFLoader();

async function tryLoadCustomGLB(slotKey) {
  const customMap = window.ASENSE_GLB_MODELS;
  if (!customMap || typeof customMap[slotKey] !== 'string' || !customMap[slotKey]) {
    return null;
  }
  try {
    const gltf = await gltfLoader.loadAsync(customMap[slotKey]);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 2.6 / (Math.max(size.x, size.y, size.z) || 1);
    root.scale.setScalar(scale);
    root.position.sub(center.multiplyScalar(scale));
    return root;
  } catch (err) {
    console.warn(`[ASENSE 3D] Falling back to procedural model for "${slotKey}":`, err);
    return null;
  }
}

/**
 * Fast, crisp clearcoat lab glass material (zero transmission render-pass cost)
 */
function makeFastGlassMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.65,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function buildAsenseVialAssembly(sharedTex) {
  const group = new THREE.Group();
  group.name = 'AsenseVialAssembly';

  // 1. Lathe-turned borosilicate glass vessel
  const glassPoints = [
    new THREE.Vector2(0.001, -1.48),
    new THREE.Vector2(0.42, -1.46),
    new THREE.Vector2(0.58, -1.32),
    new THREE.Vector2(0.62, -1.1),
    new THREE.Vector2(0.62, 1.02),
    new THREE.Vector2(0.58, 1.12),
    new THREE.Vector2(0.66, 1.18),
    new THREE.Vector2(0.66, 1.24),
    new THREE.Vector2(0.56, 1.24),
  ];
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(glassPoints, 40), makeFastGlassMaterial());
  glassMesh.renderOrder = 3;
  group.add(glassMesh);

  // Subtle rim edge highlight ring at base
  const glassBaseRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.012, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xb8f8fc, transparent: true, opacity: 0.4 })
  );
  glassBaseRim.rotation.x = Math.PI / 2;
  glassBaseRim.position.y = -1.32;
  group.add(glassBaseRim);

  // 2. Curved graduated label
  const labelGeo = new THREE.CylinderGeometry(0.632, 0.632, 1.75, 36, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
  const labelMat = new THREE.MeshBasicMaterial({
    map: sharedTex.graduated,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = -0.1;
  labelMesh.renderOrder = 4;
  group.add(labelMesh);

  // 3. Reactive liquid core (fast transparent specular)
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#19b7ca'),
    emissive: new THREE.Color('#074452'),
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.6,
    transparent: true,
    opacity: 0.82,
  });
  const liquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.54, 1.48, 36), liquidMat);
  liquidMesh.position.y = -0.64;
  liquidMesh.renderOrder = 1;
  group.add(liquidMesh);

  const meniscusGeo = new THREE.CircleGeometry(0.555, 36);
  meniscusGeo.rotateX(-Math.PI / 2);
  const meniscus = new THREE.Mesh(
    meniscusGeo,
    new THREE.MeshStandardMaterial({
      color: 0x7be3ee,
      emissive: 0x2fd0e0,
      emissiveIntensity: 0.5,
      roughness: 0.1,
      transparent: true,
      opacity: 0.9,
    })
  );
  meniscus.position.y = 0.105;
  meniscus.renderOrder = 2;
  group.add(meniscus);

  // 4. Precision machined anodized titanium cap
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x16242c,
    metalness: 0.88,
    roughness: 0.24,
    bumpMap: sharedTex.brushed,
    bumpScale: 0.015,
  });
  const capBody = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.67, 0.34, 36), capMat);
  capBody.position.y = 1.36;
  group.add(capBody);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, 0.09, 36), capMat);
  capTop.position.y = 1.56;
  group.add(capTop);

  const capRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.655, 0.018, 12, 48),
    new THREE.MeshStandardMaterial({
      color: 0x2fd0e0,
      emissive: 0x2fd0e0,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = 1.23;
  group.add(capRing);

  // 5. Internal suspended Fe/As particles
  const particleCount = 34;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(particleCount * 3);
  const pSeeds = [];
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * 0.44;
    const y = -1.28 + Math.random() * 1.25;
    pPos[i * 3] = Math.cos(angle) * rad;
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = Math.sin(angle) * rad;
    pSeeds.push({ angle, rad, y, speed: 0.35 + Math.random() * 0.7 });
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: 0xb8f8fc,
      size: 0.045,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(particles);

  // 6. Floating Colorimetric Calibration Card
  const cardGroup = new THREE.Group();
  const cardEdgeMat = new THREE.MeshStandardMaterial({ color: 0x1a2c35, metalness: 0.5, roughness: 0.4 });
  const cardFaceMat = new THREE.MeshStandardMaterial({
    map: sharedTex.calibration,
    roughness: 0.62,
    metalness: 0.08,
  });
  const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.18, 0.045), [
    cardEdgeMat, cardEdgeMat, cardEdgeMat, cardEdgeMat, cardFaceMat, cardEdgeMat,
  ]);
  cardGroup.add(cardMesh);
  cardGroup.position.set(1.12, -0.08, -0.18);
  cardGroup.rotation.set(0.06, -0.38, -0.05);
  group.add(cardGroup);

  return { group, liquidMat, meniscus, particles, pSeeds, cardGroup };
}

function buildOpticalScannerAssembly(sharedTex) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x121e25,
    metalness: 0.86,
    roughness: 0.22,
    bumpMap: sharedTex.brushed,
    bumpScale: 0.01,
  });
  const phone = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.32, 0.11), bodyMat);
  phone.position.y = 0.12;
  group.add(phone);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 448;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 448);
  grad.addColorStop(0, '#0d2630');
  grad.addColorStop(1, '#061015');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 448);

  ctx.strokeStyle = '#2fd0e0';
  ctx.lineWidth = 3;
  const corner = (x, y, dx, dy) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx, y);
    ctx.stroke();
  };
  corner(38, 90, 24, 24);
  corner(218, 90, -24, 24);
  corner(38, 280, 24, -24);
  corner(218, 280, -24, -24);

  ctx.fillStyle = 'rgba(47, 208, 224, 0.16)';
  ctx.fillRect(60, 120, 136, 125);
  ctx.fillStyle = '#7be3ee';
  ctx.font = '600 11px "Inter", Arial, sans-serif';
  ctx.fillText('ASENSOR · CV LOCK', 70, 65);
  ctx.fillStyle = '#35d07f';
  ctx.font = '600 12px "Inter", Arial, sans-serif';
  ctx.fillText('As: 8 µg/L  |  Fe: 2.4 mg/L', 50, 326);

  const screenTex = new THREE.CanvasTexture(c);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.13, 2.16),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissive: new THREE.Color('#0c3b46'),
      emissiveMap: screenTex,
      emissiveIntensity: 0.78,
      roughness: 0.12,
    })
  );
  screen.position.set(0, 0.12, 0.058);
  group.add(screen);

  const scanBeam = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.03),
    new THREE.MeshBasicMaterial({ color: 0x2fd0e0, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  scanBeam.position.set(0, 0.2, 0.09);
  group.add(scanBeam);

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.0, 0.04),
    new THREE.MeshStandardMaterial({ map: sharedTex.calibration, roughness: 0.65, metalness: 0.06 })
  );
  card.position.set(0.95, -0.35, 0.42);
  card.rotation.set(-0.18, -0.45, 0.08);
  group.add(card);

  return { group, scanBeam };
}

function buildFilterColumnAssembly(sharedTex) {
  const group = new THREE.Group();

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 2.25, 36, 1, true), makeFastGlassMaterial());
  shell.renderOrder = 3;
  group.add(shell);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x162832,
    metalness: 0.85,
    roughness: 0.25,
    bumpMap: sharedTex.brushed,
    bumpScale: 0.015,
  });
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.2, 36), metalMat);
  topCap.position.y = 1.18;
  group.add(topCap);

  const inlet = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 24), metalMat);
  inlet.position.y = 1.42;
  group.add(inlet);

  const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.94, 0.22, 36), metalMat);
  baseCap.position.y = -1.18;
  group.add(baseCap);

  const layers = [
    { y: 0.62, h: 0.42, color: '#2fd0e0', emissive: '#0c5260', opacity: 0.78, rough: 0.15 },
    { y: 0.14, h: 0.48, color: '#9c7856', emissive: '#221509', opacity: 0.96, rough: 0.92 },
    { y: -0.34, h: 0.42, color: '#2b343b', emissive: '#070a0d', opacity: 0.98, rough: 0.95 },
    { y: -0.82, h: 0.46, color: '#35d07f', emissive: '#0d5e35', opacity: 0.82, rough: 0.12 },
  ];
  layers.forEach((l) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.74, l.h, 32),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(l.color),
        emissive: new THREE.Color(l.emissive),
        emissiveIntensity: 0.45,
        roughness: l.rough,
        transparent: l.opacity < 0.95,
        opacity: l.opacity,
      })
    );
    mesh.position.y = l.y;
    group.add(mesh);
  });

  const safeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.89, 0.022, 12, 48),
    new THREE.MeshStandardMaterial({
      color: 0x35d07f,
      emissive: 0x35d07f,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  safeRing.rotation.x = Math.PI / 2;
  safeRing.position.y = -1.04;
  group.add(safeRing);

  return { group, safeRing };
}

/* ============================================================================
 * 3. INTERACTIVE 3D DATA VISUALIZATION CHARTS ON ABOUT US (#problem)
 * ========================================================================== */

function initAboutCharts3D() {
  const statsChart = document.querySelector('.stats-chart');
  const visualsHost = statsChart?.querySelector('.stats-chart-visuals');
  if (!statsChart || !visualsHost) return;

  statsChart.classList.add('has-3d-charts');

  const stage = document.createElement('div');
  stage.className = 'stats-3d-stage';
  stage.innerHTML = `
    <div class="stats-3d-canvas"></div>
    <div class="stats-3d-tooltip" hidden></div>
    <div class="stats-3d-readout" data-3d-readout>68%</div>
    <div class="stats-3d-caption" data-3d-caption>Hover 3D elements to inspect telemetry</div>
  `;
  visualsHost.prepend(stage);

  const canvasWrap = stage.querySelector('.stats-3d-canvas');
  const tooltip = stage.querySelector('.stats-3d-tooltip');
  const readout = stage.querySelector('[data-3d-readout]');
  const caption = stage.querySelector('[data-3d-caption]');

  const width = stage.clientWidth || 360;
  const height = 270;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
  camera.position.set(0, 1.35, 5.2);
  camera.lookAt(0, 0.1, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  canvasWrap.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const keyLight = new THREE.DirectionalLight(0xdffaff, 2.2);
  keyLight.position.set(3, 5, 4);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x2fd0e0, 8, 14);
  rimLight.position.set(-3, 2, -2);
  scene.add(rimLight);
  scene.add(new THREE.AmbientLight(0x9bd7e2, 0.8));

  // Clean minimal architectural plinth (no orbit rings)
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.0, 0.07, 48),
    new THREE.MeshStandardMaterial({
      color: 0x0f1d24,
      metalness: 0.78,
      roughness: 0.28,
      transparent: true,
      opacity: 0.78,
    })
  );
  plinth.position.y = -1.06;
  scene.add(plinth);

  const interactiveMeshes = [];

  // ---- MODE 0: 3D Transparent Borosilicate Water Vessel filled to exact 68% ----
  const mode0 = new THREE.Group();
  const vesselHeight = 2.08;
  const fillRatio = 0.68;
  const liquidHeight = vesselHeight * fillRatio;

  const vesselGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, vesselHeight, 44, 1, true),
    makeFastGlassMaterial()
  );
  vesselGlass.position.y = 0.02;
  vesselGlass.renderOrder = 3;
  vesselGlass.userData = { title: 'Ngưỡng chuẩn 100%', detail: 'Tổng số mẫu thử nghiệm so màu bằng mắt thường' };
  mode0.add(vesselGlass);
  interactiveMeshes.push(vesselGlass);

  // Top & bottom brushed titanium caps
  const capMat = new THREE.MeshStandardMaterial({ color: 0x16262f, metalness: 0.85, roughness: 0.24 });
  const vesselBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.92, 0.09, 44), capMat);
  vesselBase.position.y = -1.0;
  mode0.add(vesselBase);
  const vesselTopRim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.024, 12, 48), capMat);
  vesselTopRim.rotation.x = Math.PI / 2;
  vesselTopRim.position.y = 1.06;
  mode0.add(vesselTopRim);

  // Glowing liquid column rising to exact 68% height
  const liquid68Mat = new THREE.MeshPhysicalMaterial({
    color: 0x2fd0e0,
    emissive: 0x0b6c7a,
    emissiveIntensity: 0.78,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88,
  });
  const liquid68 = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, liquidHeight, 40), liquid68Mat);
  liquid68.position.y = -0.96 + liquidHeight / 2;
  liquid68.renderOrder = 1;
  liquid68.userData = { title: 'Âm tính giả · 68%', detail: 'Mực sai số nghiêm trọng khi đọc kit bằng mắt thường' };
  mode0.add(liquid68);
  interactiveMeshes.push(liquid68);

  // Rippling luminous top meniscus at exact 68% mark
  const meniscus68Geo = new THREE.CircleGeometry(0.8, 40);
  meniscus68Geo.rotateX(-Math.PI / 2);
  const meniscus68 = new THREE.Mesh(
    meniscus68Geo,
    new THREE.MeshStandardMaterial({
      color: 0xb8f8fc,
      emissive: 0x2fd0e0,
      emissiveIntensity: 0.95,
      roughness: 0.08,
      transparent: true,
      opacity: 0.92,
    })
  );
  meniscus68.position.y = -0.96 + liquidHeight + 0.005;
  meniscus68.renderOrder = 2;
  mode0.add(meniscus68);
  scene.add(mode0);

  // ---- MODE 1: 3D Extruded Bar / Column Chart (250:1 Fe/As Ratio) ----
  const mode1 = new THREE.Group();
  const feMat = new THREE.MeshStandardMaterial({
    color: 0x2fd0e0,
    emissive: 0x0b5866,
    emissiveIntensity: 0.75,
    metalness: 0.45,
    roughness: 0.18,
  });
  const feBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.05, 0.68), feMat);
  feBar.position.set(-0.68, 0, 0);
  feBar.userData = { title: 'Sắt (Fe) · 250 phần', detail: 'Lượng Sắt tự nhiên tối thiểu để đồng kết tủa Asen' };
  mode1.add(feBar);
  interactiveMeshes.push(feBar);

  const feCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.06, 0.72),
    new THREE.MeshBasicMaterial({ color: 0xb8f8fc })
  );
  feCap.position.set(-0.68, 1.05, 0);
  mode1.add(feCap);

  const asMat = new THREE.MeshStandardMaterial({
    color: 0xff5a4f,
    emissive: 0x7a1710,
    emissiveIntensity: 0.85,
    metalness: 0.35,
    roughness: 0.22,
  });
  const asBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.68), asMat);
  asBar.position.set(0.68, -0.88, 0);
  asBar.userData = { title: 'Asen (As) · 1 phần', detail: 'Tỷ lệ khối lượng Fe/As >= 250:1 để lọc an toàn' };
  mode1.add(asBar);
  interactiveMeshes.push(asBar);

  const asCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.05, 0.72),
    new THREE.MeshBasicMaterial({ color: 0xffb020 })
  );
  asCap.position.set(0.68, -0.72, 0);
  mode1.add(asCap);

  mode1.visible = false;
  scene.add(mode1);

  // ---- MODE 2: 3 Physical Barrier Shields / Filter Membranes Blocking a Water/Light Stream ----
  const mode2 = new THREE.Group();

  // Luminous horizontal water/light beam flowing through the 3 barriers
  const flowBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 3.2, 24),
    new THREE.MeshStandardMaterial({
      color: 0x7be3ee,
      emissive: 0x2fd0e0,
      emissiveIntensity: 1.15,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
    })
  );
  flowBeam.rotation.z = Math.PI / 2;
  flowBeam.position.y = -0.05;
  mode2.add(flowBeam);

  const barrierSpecs = [
    { x: -0.95, color: 0x2fd0e0, title: 'Rào cản 01 · Chi phí Lab cao', detail: 'Xét nghiệm UV-Vis/AAS tốn kém cho hộ nông thôn' },
    { x: 0.0, color: 0x7be3ee, title: 'Rào cản 02 · Sai số đọc màu', detail: 'Kit thử bằng mắt dễ gây âm tính giả dưới ánh sáng yếu' },
    { x: 0.95, color: 0xffb020, title: 'Rào cản 03 · Thiếu Sắt tự nhiên', detail: 'Bể lọc cát mất tác dụng nếu tỷ lệ Fe/As dưới 250:1' },
  ];
  const barrierShields = [];
  barrierSpecs.forEach((b, idx) => {
    const shieldMat = new THREE.MeshPhysicalMaterial({
      color: b.color,
      emissive: b.color,
      emissiveIntensity: 0.34,
      metalness: 0.45,
      roughness: 0.18,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.82,
    });
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 1.28), shieldMat);
    shield.position.set(b.x, -0.05, 0);
    shield.rotation.y = 0.18;
    shield.userData = { title: b.title, detail: b.detail, baseX: b.x, idx };
    mode2.add(shield);
    barrierShields.push(shield);
    interactiveMeshes.push(shield);
  });
  mode2.visible = false;
  scene.add(mode2);

  const modes = [
    { group: mode0, readout: '68%', caption: '3D Liquid Core · Mực sai số âm tính giả 68%' },
    { group: mode1, readout: '250:1', caption: '3D Column Ratio · Tỷ lệ Fe/As lọc Asen an toàn' },
    { group: mode2, readout: '03', caption: '3D Barrier Shields · 3 vách ngăn cản trở xử lý nước' },
  ];

  let activeMode = 0;
  const switchChartMode = (idx) => {
    if (idx < 0 || idx >= modes.length) return;
    activeMode = idx;
    readout.textContent = modes[idx].readout;
    caption.textContent = modes[idx].caption;
    tooltip.hidden = true;

    modes.forEach((m, i) => {
      const show = i === idx;
      m.group.visible = show;
      if (show && window.gsap && !REDUCED_MOTION) {
        window.gsap.fromTo(
          m.group.scale,
          { x: 0.65, y: 0.05, z: 0.65 },
          { x: 1, y: 1, z: 1, duration: 0.75, ease: 'power3.out' }
        );
        window.gsap.fromTo(
          m.group.rotation,
          { y: -0.6 },
          { y: 0, duration: 0.85, ease: 'power3.out' }
        );
      }
    });
  };

  // Sync with existing .stat-card buttons
  const statCards = [...document.querySelectorAll('.stat-card')];
  statCards.forEach((card, idx) => {
    const sync = () => switchChartMode(idx);
    card.addEventListener('click', sync);
    card.addEventListener('pointerenter', sync);
    card.addEventListener('focus', sync);
  });

  // Hover raycasting + floating telemetry tooltip
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-9, -9);
  let hoveredMesh = null;

  canvasWrap.addEventListener(
    'pointermove',
    (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const currentTargets = interactiveMeshes.filter((m) => m.parent === modes[activeMode].group);
      const hits = raycaster.intersectObjects(currentTargets, false);

      if (hits.length > 0) {
        const hit = hits[0].object;
        hoveredMesh = hit;
        tooltip.innerHTML = `<strong>${hit.userData.title}</strong><span>${hit.userData.detail}</span>`;
        tooltip.hidden = false;
        const x = Math.min(Math.max(e.clientX - rect.left, 90), rect.width - 90);
        const y = Math.max(e.clientY - rect.top - 16, 18);
        tooltip.style.left = `${x}px`;
        tooltip.style.top = `${y}px`;
      } else {
        hoveredMesh = null;
        tooltip.hidden = true;
      }
    },
    { passive: true }
  );

  canvasWrap.addEventListener('pointerleave', () => {
    hoveredMesh = null;
    tooltip.hidden = true;
  });

  // Strict IntersectionObserver pause when offscreen
  let isVisible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        const nowVis = entries.some((e) => e.isIntersecting);
        if (nowVis && !isVisible) switchChartMode(activeMode);
        isVisible = nowVis;
      },
      { threshold: 0.05 }
    ).observe(stage);
  } else {
    isVisible = true;
  }

  new ResizeObserver(() => {
    const w = stage.clientWidth || 360;
    camera.aspect = w / height;
    camera.updateProjectionMatrix();
    renderer.setSize(w, height);
  }).observe(stage);

  const clock = new THREE.Clock();
  const renderCharts = () => {
    requestAnimationFrame(renderCharts);
    if (document.hidden || !isVisible) return;

    const t = clock.getElapsedTime();
    if (!REDUCED_MOTION) {
      const grp = modes[activeMode].group;
      grp.rotation.y = Math.sin(t * 0.65) * 0.24 + (pointer.x > -2 ? pointer.x * 0.18 : 0);
      if (activeMode === 0) {
        meniscus68.position.y = -0.96 + liquidHeight + Math.sin(t * 2.5) * 0.016;
      }
      if (activeMode === 2) {
        barrierShields.forEach((s, i) => {
          const isHov = hoveredMesh === s;
          const targetZ = isHov ? 0.32 : Math.sin(t * 1.4 + i * 1.1) * 0.06;
          s.position.z += (targetZ - s.position.z) * 0.12;
        });
      }
      if (hoveredMesh && hoveredMesh.material && 'emissiveIntensity' in hoveredMesh.material) {
        hoveredMesh.material.emissiveIntensity = 1.15;
      }
      interactiveMeshes.forEach((m) => {
        if (m !== hoveredMesh && m.material && 'emissiveIntensity' in m.material) {
          m.material.emissiveIntensity += (0.55 - m.material.emissiveIntensity) * 0.1;
        }
      });
    }
    renderer.render(scene, camera);
  };
  renderCharts();
}

/* ============================================================================
 * 4. PERSISTENT AMBIENT HERO 3D CANVAS (about.html & index.html)
 *    Native scroll + GSAP ScrollTrigger (scrub: 0.45) — ZERO scroll lag
 * ========================================================================== */

async function initAmbientHero3D(sharedTex) {
  const isAbout = document.body.classList.contains('about-page');
  const isDashboard = document.body.classList.contains('app-dashboard');
  if (!isAbout && !isDashboard) return;

  const container = document.createElement('div');
  container.id = 'asense-3d-backdrop';
  container.setAttribute('aria-hidden', 'true');
  document.body.prepend(container);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
  camera.position.set(0, 0.15, isDashboard ? 6.6 : 5.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const keyLight = new THREE.DirectionalLight(0xdffaff, 2.2);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x2fd0e0, 8, 18);
  rimLight.position.set(-3.5, 2.2, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0x0a8a9b, 4.5, 16);
  fillLight.position.set(3.2, -2.5, 2.8);
  scene.add(fillLight);

  const ambient = new THREE.AmbientLight(0x9bd7e2, 0.7);
  scene.add(ambient);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const customHero = await tryLoadCustomGLB('hero');
  const procedural = buildAsenseVialAssembly(sharedTex);
  pivot.add(customHero || procedural.group);

  if (isDashboard) {
    pivot.position.set(IS_MOBILE ? 0.6 : 2.1, 0.35, -0.6);
    pivot.scale.setScalar(IS_MOBILE ? 0.68 : 0.85);
    container.style.opacity = '0.56';
  } else {
    pivot.position.set(IS_MOBILE ? 0 : 1.35, IS_MOBILE ? 0.55 : 0.05, 0);
    pivot.scale.setScalar(IS_MOBILE ? 0.72 : 1.0);
  }

  const syncTheme = () => {
    const light = isLightTheme();
    renderer.toneMappingExposure = light ? 1.05 : 1.18;
    ambient.intensity = light ? 1.1 : 0.7;
    rimLight.intensity = light ? 5.0 : 8.5;
  };
  syncTheme();
  new MutationObserver(syncTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // Single continuous scroll-linked target state + damped current state (zero jump/conflict)
  const rigTarget = {
    posX: pivot.position.x,
    posY: pivot.position.y,
    posZ: pivot.position.z,
    rotX: 0.14,
    rotY: -0.45,
    rotZ: -0.08,
    scale: pivot.scale.x,
    riskTint: 0,
    backdropOpacity: isDashboard ? 0.56 : 1.0,
  };
  const rig = { ...rigTarget };

  if (isAbout && window.gsap && window.ScrollTrigger && !REDUCED_MOTION) {
    const gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);
    const baseScale = IS_MOBILE ? 0.68 : 1.0;

    // ONE continuous timeline across main.home — eliminates all section-boundary stutters
    const tl = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: {
        trigger: 'main.home',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.5,
        invalidateOnRefresh: true,
      },
    });

    tl.to(rigTarget, {
      posX: IS_MOBILE ? 0 : -1.55,
      posY: -0.08,
      posZ: 0,
      rotX: 0.3,
      rotY: 1.35,
      rotZ: 0.14,
      riskTint: 0.82,
      backdropOpacity: 0.65,
    })
      .to(rigTarget, {
        posX: IS_MOBILE ? 0 : -2.15,
        posY: 0,
        posZ: -1.35,
        rotX: 0.22,
        rotY: 2.9,
        rotZ: 0.04,
        riskTint: 0.1,
        backdropOpacity: 0.15,
      })
      .to(rigTarget, {
        posX: IS_MOBILE ? 0 : 1.45,
        posY: 0.12,
        posZ: -0.45,
        rotX: 0.16,
        rotY: 4.5,
        rotZ: -0.08,
        scale: baseScale * 0.92,
        riskTint: 0.0,
        backdropOpacity: 0.54,
      })
      .to(rigTarget, {
        posX: 0,
        posY: -0.15,
        posZ: -0.7,
        rotX: 0.22,
        rotY: 6.0,
        rotZ: 0.12,
        backdropOpacity: 0.42,
      })
      .to(rigTarget, {
        posX: IS_MOBILE ? 0 : -1.25,
        posY: 0.05,
        posZ: -0.35,
        rotX: 0.34,
        rotY: 7.4,
        rotZ: -0.1,
        scale: baseScale * 0.9,
        backdropOpacity: 0.35,
      })
      .to(rigTarget, {
        posX: 0,
        posY: 0.04,
        posZ: -0.55,
        rotX: 0.12,
        rotY: 9.0,
        rotZ: 0,
        scale: baseScale * 0.88,
        backdropOpacity: 0.64,
      });

    document.querySelectorAll('.tech-tile').forEach((tile, idx) => {
      const accents = [0x2fd0e0, 0x7be3ee, 0xffb020, 0x35d07f];
      const pulse = () => rimLight.color.setHex(accents[idx % accents.length]);
      tile.addEventListener('pointerenter', pulse);
      tile.addEventListener('click', pulse);
    });
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!IS_MOBILE && !REDUCED_MOTION) {
    window.addEventListener(
      'pointermove',
      (e) => {
        pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );
  }

  const cyanColor = new THREE.Color('#19b7ca');
  const amberColor = new THREE.Color('#d9861c');
  const clock = new THREE.Clock();

  window.addEventListener(
    'resize',
    () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    },
    { passive: true }
  );

  const render = () => {
    requestAnimationFrame(render);
    if (document.hidden) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const damp = 1 - Math.exp(-dt * 8.0);

    // Smooth exponential interpolation toward continuous timeline targets
    rig.posX = THREE.MathUtils.lerp(rig.posX, rigTarget.posX, damp);
    rig.posY = THREE.MathUtils.lerp(rig.posY, rigTarget.posY, damp);
    rig.posZ = THREE.MathUtils.lerp(rig.posZ, rigTarget.posZ, damp);
    rig.rotX = THREE.MathUtils.lerp(rig.rotX, rigTarget.rotX, damp);
    rig.rotY = THREE.MathUtils.lerp(rig.rotY, rigTarget.rotY, damp);
    rig.rotZ = THREE.MathUtils.lerp(rig.rotZ, rigTarget.rotZ, damp);
    rig.scale = THREE.MathUtils.lerp(rig.scale, rigTarget.scale, damp);
    rig.riskTint = THREE.MathUtils.lerp(rig.riskTint, rigTarget.riskTint, damp);
    rig.backdropOpacity = THREE.MathUtils.lerp(rig.backdropOpacity, rigTarget.backdropOpacity, damp);

    container.style.opacity = String(rig.backdropOpacity.toFixed(3));
    if (rig.backdropOpacity < 0.03) return;

    pointer.x = THREE.MathUtils.lerp(pointer.x, pointer.tx, damp);
    pointer.y = THREE.MathUtils.lerp(pointer.y, pointer.ty, damp);

    const floatY = REDUCED_MOTION ? 0 : Math.sin(t * 1.15) * 0.08;
    const idleSpin = REDUCED_MOTION ? 0 : t * 0.14;

    pivot.position.set(rig.posX + pointer.x * 0.15, rig.posY + floatY - pointer.y * 0.1, rig.posZ);
    pivot.rotation.set(rig.rotX + pointer.y * 0.1, rig.rotY + idleSpin + pointer.x * 0.2, rig.rotZ);
    pivot.scale.setScalar(rig.scale);
    container.style.opacity = String(rig.backdropOpacity.toFixed(3));

    if (!customHero) {
      procedural.liquidMat.color.lerpColors(cyanColor, amberColor, rig.riskTint);
      procedural.meniscus.position.y = 0.105 + Math.sin(t * 2.2) * 0.012;
      procedural.cardGroup.position.y = -0.08 + Math.cos(t * 1.35) * 0.055;

      const posAttr = procedural.particles.geometry.attributes.position;
      const speedMult = 1 + rig.riskTint * 1.5;
      for (let i = 0; i < procedural.pSeeds.length; i++) {
        const s = procedural.pSeeds[i];
        const a = s.angle + t * s.speed * 0.42 * speedMult;
        posAttr.setXYZ(i, Math.cos(a) * s.rad, s.y + Math.sin(t * s.speed + i) * 0.045, Math.sin(a) * s.rad);
      }
      posAttr.needsUpdate = true;
    }

    renderer.render(scene, camera);
  };
  render();
}

/* ============================================================================
 * 5. INTERACTIVE 3-STAGE 3D CAROUSEL IN #solution (.solution-visual)
 * ========================================================================== */

async function initSolutionStage3D(sharedTex) {
  const figure = document.querySelector('.solution-visual');
  if (!figure) return;

  figure.classList.add('has-3d-stage');

  const canvasHost = document.createElement('div');
  canvasHost.className = 'solution-stage-canvas';
  figure.prepend(canvasHost);

  const hud = document.createElement('div');
  hud.className = 'solution-stage-hud';
  hud.innerHTML = `
    <span class="stage-pill"><span class="stage-pill-dot"></span><span data-stage-label>01 / 03 · KIT TEST As/Fe</span></span>
    <span class="stage-pill">3D · DRAG TO ORBIT</span>
  `;
  figure.appendChild(hud);

  const controlsBar = document.createElement('div');
  controlsBar.className = 'stage-controls';
  controlsBar.innerHTML = `
    <button type="button" class="stage-btn is-active" data-stage-select="0" aria-label="Mô hình 01">01</button>
    <button type="button" class="stage-btn" data-stage-select="1" aria-label="Mô hình 02">02</button>
    <button type="button" class="stage-btn" data-stage-select="2" aria-label="Mô hình 03">03</button>
    <button type="button" class="stage-btn" data-stage-reset aria-label="Đặt lại góc nhìn 3D">↺</button>
  `;
  figure.appendChild(controlsBar);

  const stageLabel = hud.querySelector('[data-stage-label]');
  const stageButtons = [...controlsBar.querySelectorAll('[data-stage-select]')];
  const resetBtn = controlsBar.querySelector('[data-stage-reset]');

  const scene = new THREE.Scene();
  const width = figure.clientWidth || 480;
  const height = figure.clientHeight || 600;

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
  camera.position.set(0.3, 0.55, 5.1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  canvasHost.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const spot = new THREE.SpotLight(0xdffaff, 3.0, 18, Math.PI / 4, 0.65);
  spot.position.set(2.5, 5.2, 4.2);
  scene.add(spot);

  const rim = new THREE.PointLight(0x2fd0e0, 8.5, 14);
  rim.position.set(-2.8, 1.4, -2.2);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(0x9bd7e2, 0.78));

  // Clean minimal dark metallic plinth (no outer orbit rings)
  const pedestal = new THREE.Group();
  pedestal.position.y = -1.62;
  const pedDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.28, 1.34, 0.06, 48),
    new THREE.MeshStandardMaterial({ color: 0x0f1d24, metalness: 0.78, roughness: 0.28, transparent: true, opacity: 0.72 })
  );
  pedestal.add(pedDisc);
  scene.add(pedestal);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = Math.PI * 0.24;
  controls.maxPolarAngle = Math.PI * 0.68;
  controls.autoRotate = !REDUCED_MOTION;
  controls.autoRotateSpeed = 0.9;

  const [glb0, glb1, glb2] = await Promise.all([
    tryLoadCustomGLB('stage0'),
    tryLoadCustomGLB('stage1'),
    tryLoadCustomGLB('stage2'),
  ]);

  const stage0Built = buildAsenseVialAssembly(sharedTex);
  const stage1Built = buildOpticalScannerAssembly(sharedTex);
  const stage2Built = buildFilterColumnAssembly(sharedTex);

  const stages = [
    { label: '01 / 03 · KIT TEST As/Fe', root: glb0 || stage0Built.group, camPos: new THREE.Vector3(0.35, 0.45, 5.05), accent: 0x2fd0e0 },
    { label: '02 / 03 · OPTICAL CV SCAN', root: glb1 || stage1Built.group, camPos: new THREE.Vector3(-0.35, 0.3, 4.9), accent: 0x7be3ee },
    { label: '03 / 03 · Fe/SAND FILTER', root: glb2 || stage2Built.group, camPos: new THREE.Vector3(0.5, 0.65, 5.15), accent: 0x35d07f },
  ];

  stages.forEach((s, idx) => {
    s.root.visible = idx === 0;
    s.root.scale.setScalar(idx === 0 ? 0.92 : 0.01);
    scene.add(s.root);
  });

  let activeIndex = 0;
  const focusStage = (index) => {
    if (index < 0 || index >= stages.length) return;
    activeIndex = index;
    stageLabel.textContent = stages[index].label;
    stageButtons.forEach((btn, i) => btn.classList.toggle('is-active', i === index));

    const targetColor = new THREE.Color(stages[index].accent);
    rim.color.copy(targetColor);

    stages.forEach((s, i) => {
      const isTarget = i === index;
      if (window.gsap && !REDUCED_MOTION) {
        if (isTarget) {
          s.root.visible = true;
          window.gsap.fromTo(s.root.scale, { x: 0.72, y: 0.72, z: 0.72 }, { x: 0.92, y: 0.92, z: 0.92, duration: 0.7, ease: 'power3.out' });
          window.gsap.fromTo(s.root.rotation, { y: s.root.rotation.y - 0.6 }, { y: s.root.rotation.y, duration: 0.8, ease: 'power3.out' });
        } else {
          window.gsap.to(s.root.scale, {
            x: 0.01, y: 0.01, z: 0.01, duration: 0.3, ease: 'power2.in',
            onComplete: () => { if (activeIndex !== i) s.root.visible = false; },
          });
        }
      } else {
        s.root.visible = isTarget;
        s.root.scale.setScalar(isTarget ? 0.92 : 0.01);
      }
    });

    const targetCam = stages[index].camPos;
    if (window.gsap && !REDUCED_MOTION) {
      window.gsap.to(camera.position, { x: targetCam.x, y: targetCam.y, z: targetCam.z, duration: 0.85, ease: 'power3.out' });
    } else {
      camera.position.copy(targetCam);
    }
  };

  const stepButtons = [...document.querySelectorAll('[data-solution-step]')];
  stepButtons.forEach((btn, idx) => {
    const sync = () => focusStage(idx);
    btn.addEventListener('click', sync);
    btn.addEventListener('pointerenter', sync);
    btn.addEventListener('focus', sync);
  });

  stageButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.stageSelect);
      if (stepButtons[idx]) stepButtons[idx].click();
      else focusStage(idx);
    });
  });

  resetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    focusStage(activeIndex);
  });

  let isVisible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => { isVisible = entries.some((e) => e.isIntersecting); },
      { threshold: 0.05 }
    ).observe(figure);
  } else {
    isVisible = true;
  }

  new ResizeObserver(() => {
    const w = figure.clientWidth || 480;
    const h = figure.clientHeight || 600;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }).observe(figure);

  const clock = new THREE.Clock();
  const renderStage = () => {
    requestAnimationFrame(renderStage);
    if (document.hidden || !isVisible) return;

    const t = clock.getElapsedTime();
    controls.update();

    if (!REDUCED_MOTION) {
      pedestal.rotation.y = t * 0.28;
      if (activeIndex === 1 && !glb1) stage1Built.scanBeam.position.y = 0.25 + Math.sin(t * 2.6) * 0.52;
      if (activeIndex === 0 && !glb0) stage0Built.meniscus.position.y = 0.105 + Math.sin(t * 2.4) * 0.012;
      if (activeIndex === 2 && !glb2) stage2Built.safeRing.material.emissiveIntensity = 1.15 + Math.sin(t * 3.0) * 0.4;
    }
    renderer.render(scene, camera);
  };
  renderStage();
}

/* ============================================================================
 * 5B. ABOUT US #tech — 3D EARTH/SOIL TERRAIN & REAL 3D FLUID POUR STREAM
 * ========================================================================== */

/* ============================================================================
 * 5B. ABOUT US #tech — PHOTOREALISTIC 3D KINETIC SIGNAL ENGINE
 *     Custom GLSL Volumetric Laser + Optical Focus Rings + Helical Photons
 *     + Impact Flares + UnrealBloomPass + PCB/Metal PBR + Studio HDRI
 * ========================================================================== */

async function initTechCore3D() {
  const host = document.getElementById('tech-core-3d-canvas');
  if (!host) return;

  let width = host.clientWidth || 640;
  let height = host.clientHeight || 480;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050a0e');
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
  camera.position.set(0, 1.45, 7.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  host.appendChild(renderer.domElement);

  const disposeHDRI = loadStudioHDRI(renderer, scene);

  // Fern Cinematic Post-Processing (UnrealBloomPass + Vignette + Micro Film Grain)
  let composer = null;
  let filmPass = null;
  if (!IS_MOBILE) {
    const fc = createFernComposer(renderer, scene, camera, width, height, 0.52);
    composer = fc.composer;
    filmPass = fc.filmPass;
  }

  // Chiaroscuro 3-Point Documentary Lighting (Warm Key + Strong Cyan Rim)
  const key = new THREE.DirectionalLight(0xfff1e0, 2.3);
  key.position.set(4.5, 7, 5.5);
  scene.add(key);
  const rim = new THREE.PointLight(0x2fd0e0, 14, 20);
  rim.position.set(-1.5, 3.2, -3.5);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(0x527a86, 0.42));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.enableZoom = false;

  const engineRoot = new THREE.Group();
  scene.add(engineRoot);

  // Soft Ground Contact Shadow + Atmospheric Dust Motes
  addContactShadow(engineRoot, -1.08, 3.8, 0.72);
  const dust = createDustMotes(IS_MOBILE ? 24 : 52, 7.2, 3.6, 4.0);
  scene.add(dust.points);

  const fern = createFernMaterials();
  const metalMat = fern.powderMetal;
  const trimMat = fern.brushedAlu;
  const pcbMat = fern.pcb;

  // Industrial Gantry Rail & Braided Conduit Cables linking the 3 Lab Modules
  const gantry = new THREE.Mesh(new RoundedBoxGeometry(6.1, 0.12, 0.88, 3, 0.03), metalMat);
  gantry.position.y = -0.88;
  engineRoot.add(gantry);
  addInstancedBolts(
    engineRoot,
    [[-2.85, -0.81, 0.35], [-2.85, -0.81, -0.35], [0, -0.81, 0.35], [0, -0.81, -0.35], [2.85, -0.81, 0.35], [2.85, -0.81, -0.35]],
    fern.brass,
    0.036
  );

  // Curved braided power/data conduits along the underside
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, -0.48, 0.36),
    new THREE.Vector3(-1.2, -0.78, 0.52),
    new THREE.Vector3(0, -0.62, 0.42),
    new THREE.Vector3(1.2, -0.78, 0.52),
    new THREE.Vector3(2.35, -0.48, 0.36),
  ]);
  engineRoot.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 44, 0.036, 10, false), fern.brass));

  const pickTargets = [];

  /* ---- MULTI-LAYERED CUSTOM GLSL VOLUMETRIC LASER STREAM ---- */
  const laserUniforms = {
    uTime: { value: 0 },
    uColorCore: { value: new THREE.Color('#e6ffff') },
    uColorGlow: { value: new THREE.Color('#2fd0e0') },
    uIntensity: { value: 1.45 },
  };

  // 1. Hot luminous Core Beam (high HDR brightness triggers crisp UnrealBloomPass)
  const coreBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 4.9, 16, 1, true),
    new THREE.ShaderMaterial({
      uniforms: laserUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorCore;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float pulse = 0.72 + 0.28 * sin(vUv.y * 26.0 - uTime * 12.0);
          float streak = pow(max(0.0, sin(vUv.y * 6.0 - uTime * 4.5)), 4.0);
          vec3 col = uColorCore * (uIntensity + streak * 0.85) * pulse;
          gl_FragColor = vec4(col, 0.95);
        }
      `,
    })
  );
  coreBeam.rotation.z = Math.PI / 2;
  engineRoot.add(coreBeam);

  // 2. Volumetric Outer Glow Sheath (Fresnel edge softness + traveling energy wave)
  const outerGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 4.9, 24, 1, true),
    new THREE.ShaderMaterial({
      uniforms: laserUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorGlow;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float ndotv = abs(dot(normalize(vNormal), normalize(vViewPos)));
          float softCore = pow(ndotv, 1.8);
          float wave = 0.45 + 0.55 * sin(vUv.y * 18.0 - uTime * 9.5);
          float alpha = softCore * (0.28 + 0.34 * wave);
          gl_FragColor = vec4(uColorGlow * 1.4, alpha);
        }
      `,
    })
  );
  outerGlow.rotation.z = Math.PI / 2;
  engineRoot.add(outerGlow);

  // 3. Optical Focus Rings along the laser axis (pulse sequentially with the beam)
  const focusRingXs = [-1.45, -0.95, 0.95, 1.45];
  const focusRings = focusRingXs.map((rx) => {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.016, 12, 36),
      new THREE.MeshStandardMaterial({ color: 0x2fd0e0, emissive: 0x2fd0e0, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.6 })
    );
    r.rotation.y = Math.PI / 2;
    r.position.x = rx;
    engineRoot.add(r);
    return r;
  });

  // 4. Impact Caustic Flare Sprites at Neural Core (x=0) and Receiver (x=+2.35)
  const flareCanvas = document.createElement('canvas');
  flareCanvas.width = flareCanvas.height = 128;
  const fCtx = flareCanvas.getContext('2d');
  const fg = fCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fg.addColorStop(0, 'rgba(255,255,255,1)');
  fg.addColorStop(0.22, 'rgba(123,227,238,0.85)');
  fg.addColorStop(0.55, 'rgba(47,208,224,0.22)');
  fg.addColorStop(1, 'rgba(0,0,0,0)');
  fCtx.fillStyle = fg;
  fCtx.fillRect(0, 0, 128, 128);
  const flareTex = new THREE.CanvasTexture(flareCanvas);

  const flareMat = new THREE.SpriteMaterial({ map: flareTex, color: 0xb8f8fc, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const impactFlare1 = new THREE.Sprite(flareMat);
  impactFlare1.position.set(0, 0, 0.45);
  impactFlare1.scale.set(1.15, 1.15, 1);
  engineRoot.add(impactFlare1);

  const impactFlare2 = new THREE.Sprite(flareMat.clone());
  impactFlare2.position.set(2.15, 0, 0.25);
  impactFlare2.scale.set(0.75, 0.75, 1);
  engineRoot.add(impactFlare2);

  // ---- MODULE 0 (Left, x=-2.35): Beveled Edge Sensing Lab Module + Cooling Fins + 3D SMD Chips ----
  const mod0 = new THREE.Group();
  mod0.position.x = -2.35;
  const pcbBlock = new THREE.Mesh(new RoundedBoxGeometry(1.22, 0.98, 0.98, 4, 0.07), pcbMat);
  pcbBlock.userData = { tierIdx: 0 };
  mod0.add(pcbBlock);
  pickTargets.push(pcbBlock);

  // Aluminum cooling fins on top + instanced 3D SMD chips & brass capacitors!
  addCoolingFins(mod0, 7, -0.44, 0.56, 0, 0.045, 0.16, 0.72, 0.145, trimMat);
  addInstancedBolts(
    mod0,
    [[-0.48, 0.5, 0.4], [0.48, 0.5, 0.4], [-0.48, 0.5, -0.4], [0.48, 0.5, -0.4]],
    fern.brass,
    0.032
  );
  // 3D extruded SMD IC chips on front face
  const smdGeo = new RoundedBoxGeometry(0.18, 0.18, 0.06, 2, 0.012);
  const smdInst = new THREE.InstancedMesh(smdGeo, fern.powderMetal, 6);
  const sDummy = new THREE.Object3D();
  for (let i = 0; i < 6; i++) {
    sDummy.position.set(-0.34 + (i % 3) * 0.34, -0.18 + Math.floor(i / 3) * 0.34, 0.51);
    sDummy.updateMatrix();
    smdInst.setMatrixAt(i, sDummy.matrix);
  }
  smdInst.instanceMatrix.needsUpdate = true;
  mod0.add(smdInst);

  const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.46, 32), trimMat);
  lensBarrel.rotation.z = Math.PI / 2;
  lensBarrel.position.x = 0.65;
  mod0.add(lensBarrel);
  const lensCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 32), fern.brass);
  lensCollar.rotation.z = Math.PI / 2;
  lensCollar.position.x = 0.55;
  mod0.add(lensCollar);

  const mod0Shields = [-0.62, 0.62].map((z) => {
    const sh = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.76, 0.08, 3, 0.025), metalMat);
    sh.position.z = z;
    mod0.add(sh);
    return { mesh: sh, baseZ: z };
  });
  engineRoot.add(mod0);

  // ---- MODULE 1 (Center, x=0): Real Optical Triangular Dispersion Prism + BGA AI Socket + Dual Collimators ----
  const mod1 = new THREE.Group();
  const customChip = await loadOptionalGLB('chip', 1.35);
  const cpuCore = customChip || new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.54, 0.72, 3),
    new THREE.MeshPhysicalMaterial({
      color: 0xd0fbff,
      emissive: 0x0b5866,
      emissiveIntensity: 0.65,
      transmission: IS_MOBILE ? 0.0 : 0.92,
      ior: 1.52,
      thickness: 0.95,
      iridescence: 1.0,
      iridescenceIOR: 1.4,
      roughness: 0.04,
      metalness: 0.08,
      clearcoat: 1.0,
    })
  );
  cpuCore.userData = { tierIdx: 1 };
  mod1.add(cpuCore);
  pickTargets.push(cpuCore);

  // BGA AI Processor Socket Pedestal + Brass Pin Array beneath the Optical Prism
  const bgaBase = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.14, 1.05, 3, 0.03), pcbMat);
  bgaBase.position.y = -0.48;
  mod1.add(bgaBase);
  addInstancedBolts(
    mod1,
    [[-0.42, -0.4, 0.42], [0.42, -0.4, 0.42], [-0.42, -0.4, -0.42], [0.42, -0.4, -0.42]],
    fern.brass,
    0.032
  );

  // Dual Brass-Mounted Collimator Optical Lenses on entry/exit of Module 1
  [-0.78, 0.78].forEach((cx) => {
    const colRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 12, 36), fern.brass);
    colRing.rotation.y = Math.PI / 2;
    colRing.position.x = cx;
    mod1.add(colRing);
  });

  const mod1Shields = [
    [0, 0.78, 0],
    [0, -0.78, 0],
    [0, 0, 0.78],
    [0, 0, -0.78],
  ].map(([x, y, z]) => {
    const sh = new THREE.Mesh(new RoundedBoxGeometry(0.86, y ? 0.14 : 0.68, z ? 0.14 : 0.68, 3, 0.03), metalMat);
    sh.position.set(x, y, z);
    sh.userData = { tierIdx: 1 };
    mod1.add(sh);
    pickTargets.push(sh);
    return { mesh: sh, dir: new THREE.Vector3(x, y, z).normalize() };
  });
  engineRoot.add(mod1);

  // ---- MODULE 2 (Right, x=+2.35): Cloud & Community Alert Broadcast Tower ----
  const mod2 = new THREE.Group();
  mod2.position.x = 2.35;
  const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.7, 0.88, 6), metalMat);
  hubBase.userData = { tierIdx: 2 };
  mod2.add(hubBase);
  pickTargets.push(hubBase);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.12, 1.18, 20),
    new THREE.MeshStandardMaterial({ color: 0x35d07f, emissive: 0x35d07f, emissiveIntensity: 1.6, roughness: 0.2 })
  );
  spire.position.y = 0.86;
  mod2.add(spire);

  const cloudNodes = [[-0.55, 0.95, 0.35], [0.55, 1.1, -0.25], [0.1, 1.45, 0.4]].map(([x, y, z]) => {
    const n = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x35d07f, emissive: 0x35d07f, emissiveIntensity: 1.7 })
    );
    n.position.set(x, y, z);
    mod2.add(n);
    return n;
  });
  engineRoot.add(mod2);

  // 5. Helical Photon Particle Stream spiraling around the laser axis (Tầng 1 -> Tầng 2 -> Tầng 3)
  const pCount = IS_MOBILE ? 36 : 84;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pSeeds = [];
  for (let i = 0; i < pCount; i++) {
    const x = -2.35 + (i / pCount) * 4.7;
    const rad = 0.12 + (i % 3) * 0.055;
    const ang = (i / pCount) * Math.PI * 12;
    pPos[i * 3] = x;
    pPos[i * 3 + 1] = Math.cos(ang) * rad;
    pPos[i * 3 + 2] = Math.sin(ang) * rad;
    pSeeds.push({ rad, ang, sp: 2.2 + (i % 4) * 0.35 });
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const signalStream = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xb8f8fc, size: 0.095, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  engineRoot.add(signalStream);

  const TIER_SPECS = [
    {
      kicker: 'TẦNG 01 / 03 · THU THẬP DỮ LIỆU THỰC ĐỊA',
      title: 'Cảm biến ASENSOR & Ảnh chụp tại giếng hộ dân',
      desc: 'Thiết bị cảm biến ASENSOR cắm trực tiếp tại giếng nước hoặc ao hồ của hộ dân, kết hợp ảnh chụp que thử thực tế từ điện thoại người dân để ghi nhận dữ liệu ngay tại nguồn.',
      m1: 'ASENSOR tại giếng',
      m2: 'Ảnh chụp điện thoại',
      cam: [-2.1, 1.05, 4.4],
      look: [-2.35, 0, 0],
      accent: 0x2fd0e0,
    },
    {
      kicker: 'TẦNG 02 / 03 · XỬ LÝ, PHÂN TÍCH & CẢNH BÁO AI',
      title: 'Máy chủ đám mây & Trợ lý AI AISENSE',
      desc: 'Hệ thống máy chủ tổng hợp dữ liệu theo thời gian thực và trợ lý AISENSE phân tích mức độ nhiễm phèn, Asen, mặn để đưa ra cảnh báo sớm và khuyến nghị xử lý phù hợp.',
      m1: 'Tổng hợp thời gian thực',
      m2: 'Trợ lý AI AISENSE',
      cam: [0, 1.15, 4.2],
      look: [0, 0, 0],
      accent: 0x7be3ee,
    },
    {
      kicker: 'TẦNG 03 / 03 · ỨNG DỤNG CỘNG ĐỒNG & GIẢI PHÁP LỌC',
      title: 'Bản đồ cảnh báo & Kết nối nguồn nước sạch',
      desc: 'Bản đồ cảnh báo trực quan giúp bà con tra cứu vùng nước an toàn, kết nối giải pháp bể lọc cát – sắt tiết kiệm hoặc chuyển đổi sang trạm cấp nước sạch gần nhất.',
      m1: 'Bản đồ cảnh báo',
      m2: 'Lọc cát-sắt / Nước sạch',
      cam: [2.1, 1.2, 4.5],
      look: [2.35, 0.3, 0],
      accent: 0x35d07f,
    },
  ];

  let activeTier = 0;
  let openMode = true;
  const targetCam = new THREE.Vector3(-2.1, 1.05, 4.4);
  const targetLook = new THREE.Vector3(-2.35, 0, 0);

  const tabBtns = [...document.querySelectorAll('[data-tech-core-btn]')];
  const explodeBtn = document.getElementById('tech-core-explode');
  const specBox = document.getElementById('tech-core-spec');
  const q = (sel) => document.querySelector(sel);

  const selectTier = (idx) => {
    const spec = TIER_SPECS[idx];
    if (!spec) return;
    activeTier = idx;
    rim.color.setHex(spec.accent);
    laserUniforms.uColorGlow.value.setHex(spec.accent);
    targetCam.set(spec.cam[0], spec.cam[1], spec.cam[2]);
    targetLook.set(spec.look[0], spec.look[1], spec.look[2]);

    tabBtns.forEach((b, i) => {
      b.classList.toggle('is-active', i === idx);
      b.setAttribute('aria-pressed', String(i === idx));
    });

    if (specBox) {
      specBox.classList.remove('is-swapping');
      void specBox.offsetWidth;
      specBox.classList.add('is-swapping');
    }
    if (q('[data-tc-kicker]')) q('[data-tc-kicker]').textContent = spec.kicker;
    if (q('[data-tc-title]')) q('[data-tc-title]').textContent = spec.title;
    if (q('[data-tc-desc]')) q('[data-tc-desc]').textContent = spec.desc;
    if (q('[data-tc-m1]')) q('[data-tc-m1]').textContent = spec.m1;
    if (q('[data-tc-m2]')) q('[data-tc-m2]').textContent = spec.m2;
  };

  tabBtns.forEach((b) => b.addEventListener('click', () => selectTier(Number(b.dataset.techCoreBtn))));
  if (explodeBtn) {
    explodeBtn.addEventListener('click', () => {
      openMode = !openMode;
      explodeBtn.setAttribute('aria-pressed', String(openMode));
      explodeBtn.textContent = openMode ? 'Mở tấm chắn 3D' : 'Đóng tấm chắn';
      if (!openMode) {
        targetCam.set(0, 1.45, 7.2);
        targetLook.set(0, 0, 0);
      }
    });
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dx = 0, dy = 0;
  renderer.domElement.addEventListener('pointerdown', (e) => { dx = e.clientX; dy = e.clientY; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - dx, e.clientY - dy) > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length > 0 && typeof hits[0].object.userData.tierIdx === 'number') {
      selectTier(hits[0].object.userData.tierIdx);
    }
  });

  selectTier(0);

  let isVisible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    }, { threshold: 0.05 }).observe(host);
  } else {
    isVisible = true;
  }

  const ro = new ResizeObserver(() => {
    width = host.clientWidth || 640;
    height = host.clientHeight || 480;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    if (composer) composer.setSize(width, height);
  });
  ro.observe(host);

  const clock = new THREE.Clock();
  let rafId = 0;
  const renderEngine = () => {
    rafId = requestAnimationFrame(renderEngine);
    if (document.hidden || !isVisible) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const damp = 1 - Math.exp(-dt * 6.5);
    controls.update();

    laserUniforms.uTime.value = t;
    camera.position.lerp(targetCam, damp * 0.75);
    controls.target.lerp(targetLook, damp * 0.85);

    cpuCore.rotation.y = t * 1.1;
    cpuCore.rotation.x = Math.sin(t * 0.9) * 0.35;

    // Pulse Optical Focus Rings & Impact Flares in sync with the laser wave
    focusRings.forEach((ring, i) => {
      const wave = 0.65 + 0.55 * Math.sin(t * 7.0 - i * 1.35);
      ring.material.emissiveIntensity = 1.1 + wave;
      ring.scale.setScalar(0.95 + wave * 0.12);
    });
    const flarePulse = 0.9 + Math.sin(t * 10.0) * 0.25;
    impactFlare1.scale.set(1.15 * flarePulse, 1.15 * flarePulse, 1);
    impactFlare2.scale.set(0.75 * flarePulse, 0.75 * flarePulse, 1);

    const m0Open = openMode && activeTier === 0 ? 0.42 : 0;
    mod0Shields.forEach((s) => {
      const tz = s.baseZ + Math.sign(s.baseZ) * m0Open;
      s.mesh.position.z = THREE.MathUtils.lerp(s.mesh.position.z, tz, damp);
    });

    const m1Open = openMode && activeTier === 1 ? 1.28 : 0.78;
    mod1Shields.forEach((s) => {
      s.mesh.position.x = THREE.MathUtils.lerp(s.mesh.position.x, s.dir.x * m1Open, damp);
      s.mesh.position.y = THREE.MathUtils.lerp(s.mesh.position.y, s.dir.y * m1Open, damp);
      s.mesh.position.z = THREE.MathUtils.lerp(s.mesh.position.z, s.dir.z * m1Open, damp);
    });

    cloudNodes.forEach((n, i) => {
      n.position.y = 0.95 + i * 0.2 + Math.sin(t * 2.2 + i) * 0.08;
    });

    // Helical Photon Stream Left (-2.35) -> Right (+2.35)
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      const s = pSeeds[i];
      let nx = arr[i * 3] + dt * s.sp;
      if (nx > 2.35) nx = -2.35;
      arr[i * 3] = nx;
      const helixA = s.ang + nx * 4.5 + t * 5.0;
      arr[i * 3 + 1] = Math.cos(helixA) * s.rad;
      arr[i * 3 + 2] = Math.sin(helixA) * s.rad;
    }
    pGeo.attributes.position.needsUpdate = true;

    if (filmPass) filmPass.uniforms.uTime.value = t;
    dust.update(t);

    if (composer) composer.render();
    else renderer.render(scene, camera);
  };
  renderEngine();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    controls.dispose();
    pGeo.dispose();
    flareTex.dispose();
    dust.dispose();
    disposeHDRI();
    renderer.dispose();
  });
}

/* ============================================================================
 * 6. BOOTSTRAP
 * ========================================================================== */

function boot() {
  if (!supportsWebGL()) return;

  const sharedTex = {
    graduated: createGraduatedGlassTexture(),
    calibration: createCalibrationCardTexture(),
    brushed: createBrushedMetalBumpTexture(),
  };

  window.addEventListener('pagehide', () => {
    sharedTex.graduated.dispose();
    sharedTex.calibration.dispose();
    sharedTex.brushed.dispose();
  });

  initAmbientHero3D(sharedTex);
  initAboutCharts3D();
  initSolutionStage3D(sharedTex);
  initTechCore3D();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

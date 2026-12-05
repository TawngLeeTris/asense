/**
 * ASENSE Goal 02 — Full-Viewport Interactive 3D Geological Strata Workbench
 * - Direct 3D Raycast clicking on each stratum mesh (Topsoil / Holocene Arsenic / Deep Aquifer)
 * - Left Depth Rail + Explode Layer toggle + Smooth Camera Focus
 * - Syncs with Floating Right Glassmorphic HUD (Photo, Depth Chart, Telemetry & Facts)
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadStudioHDRI, getPBRSet, createWaterSurface, addContactShadow, createDustMotes } from '/script/asense-pbr.js';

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

const STRATA_DATA = [
  {
    depth: 'ĐỘ SÂU 0 – 10M',
    kicker: 'TẦNG 01 · HOUSEHOLD TELEMETRY',
    title: 'Phù sa mặt & Điểm đo hộ gia đình',
    desc: 'Ghi nhận trực tiếp nồng độ Asen, Sắt, phương pháp đo (AI/Lab/Kit) và tọa độ GPS từng giếng trên bản đồ cộng đồng ĐBSCL.',
    img: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=800&q=80',
    riskLabel: 'Thấp · 18%',
    riskPct: 18,
    riskClass: '',
    stat1: 'GPS ±5m',
    stat2: 'CSV / JSON',
    camPos: [4.0, 2.9, 4.7],
    lookY: 0.55,
  },
  {
    depth: 'ĐỘ SÂU 15 – 45M',
    kicker: 'TẦNG 02 · HOLOCENE ARSENIC ZONE',
    title: 'Trầm tích Holocen nhiễm Asen tự nhiên',
    desc: 'Vùng đất ven sông giàu hữu cơ dễ hòa tan Asen vào giếng khoan nông. Bản đồ tự động khoanh vùng điểm nóng làm dữ liệu tiên nghiệm Bayes.',
    img: 'https://images.unsplash.com/photo-1581093588401-fbb62a02f120?auto=format&fit=crop&w=800&q=80',
    riskLabel: 'Nguy cơ cao · 84%',
    riskPct: 84,
    riskClass: 'is-high',
    stat1: '10–50+ µg/L',
    stat2: 'Bayes Prior',
    camPos: [4.3, 1.5, 4.5],
    lookY: 0.0,
  },
  {
    depth: 'ĐỘ SÂU > 60M',
    kicker: 'TẦNG 03 · CLEAN AQUIFER & NETWORK',
    title: 'Mạch nước sâu & Mạng lưới nước sạch',
    desc: 'Kết nối người dân tới trạm cấp nước sạch, giếng khoan sâu đạt chuẩn WHO và các tổ chức hỗ trợ lọc nước gần nhất.',
    img: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=800&q=80',
    riskLabel: 'An toàn WHO · 8%',
    riskPct: 8,
    riskClass: '',
    stat1: '≤ 10 µg/L',
    stat2: 'Dẫn đường nhanh',
    camPos: [4.1, 0.7, 4.9],
    lookY: -0.65,
  },
];

function makeTerrainBlock(w, h, d, colorHex, emissiveHex, roughness, waveAmp, idx, pbrName) {
  const geo = new THREE.BoxGeometry(w, h, d, 24, 4, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y > h * 0.35) {
      pos.setY(i, y + (Math.sin(x * 1.9 + z * 1.4) + Math.cos(x * 2.7 - z * 2.1)) * waveAmp);
    }
  }
  geo.computeVertexNormals();
  const pbr = getPBRSet(pbrName, 2, 2);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: pbr.roughnessMap,
    emissive: emissiveHex,
    emissiveIntensity: 0.3,
    roughness,
    metalness: 0.1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData = { strataIdx: idx, baseEmissive: 0.3 };
  return mesh;
}

function bootGeologicalStrata3D() {
  const host = document.getElementById('strata-3d-canvas');
  if (!host || !supportsWebGL()) return;

  let width = host.clientWidth || window.innerWidth;
  let height = host.clientHeight || 620;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 50);
  camera.position.set(4.1, 2.7, 4.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  host.appendChild(renderer.domElement);

  const disposeHDRI = loadStudioHDRI(renderer, scene);

  const key = new THREE.DirectionalLight(0xeefcff, 2.3);
  key.position.set(5, 7, 4);
  scene.add(key);
  const rim = new THREE.PointLight(0x2fd0e0, 9, 18);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(0x9bd7e2, 0.85));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.autoRotate = !REDUCED_MOTION;
  controls.autoRotateSpeed = 0.45;

  const root = new THREE.Group();
  root.position.x = IS_MOBILE ? 0 : -0.25;
  scene.add(root);

  addContactShadow(root, -1.75, 2.8, 0.68);
  const dust = createDustMotes(IS_MOBILE ? 20 : 42, 6.2, 4.0, 4.0);
  scene.add(dust.points);

  const pickMeshes = [];

  // Layer 0 (Top): Alluvial Topsoil (Soil PBR) + GPS Pins
  const layer0 = new THREE.Group();
  const topSoil = makeTerrainBlock(3.0, 0.54, 2.35, 0x5c8064, 0x0b2216, 0.88, 0.085, 0, 'soil');
  layer0.add(topSoil);
  pickMeshes.push(topSoil);
  const pinMat = new THREE.MeshStandardMaterial({ color: 0x2fd0e0, emissive: 0x2fd0e0, emissiveIntensity: 1.4 });
  [[-0.75, 0.44, 0.35], [0.6, 0.48, -0.45], [0.1, 0.46, 0.55]].forEach(([px, py, pz]) => {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), pinMat);
    pin.position.set(px, py, pz);
    pin.userData = { strataIdx: 0 };
    layer0.add(pin);
  });
  root.add(layer0);

  // Layer 1 (Mid): Holocene Arsenic Sediment Stratum (Iron/Rust PBR)
  const layer1 = new THREE.Group();
  const midSed = makeTerrainBlock(3.0, 0.64, 2.35, 0xb8663a, 0x3f1505, 0.84, 0.06, 1, 'iron');
  layer1.add(midSed);
  pickMeshes.push(midSed);
  const pocketMat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff6e20, emissiveIntensity: 1.2 });
  [[-0.95, 0.02, 1.18], [0.42, -0.04, 1.18], [1.51, 0.05, 0.2]].forEach(([px, py, pz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.09), pocketMat);
    p.position.set(px, py, pz);
    layer1.add(p);
  });
  root.add(layer1);

  // Layer 2 (Deep): Clean Deep Aquifer (Concrete/Rock PBR + Glowing Water Vein)
  const layer2 = new THREE.Group();
  const deepAq = makeTerrainBlock(3.0, 0.66, 2.35, 0x16748a, 0x063d4d, 0.42, 0.045, 2, 'concrete');
  layer2.add(deepAq);
  pickMeshes.push(deepAq);
  const vein = new THREE.Mesh(
    new THREE.BoxGeometry(3.04, 0.17, 2.38),
    new THREE.MeshStandardMaterial({ color: 0x2fd0e0, emissive: 0x2fd0e0, emissiveIntensity: 0.9, roughness: 0.15, transparent: true, opacity: 0.72 })
  );
  vein.position.y = 0.12;
  layer2.add(vein);

  // Horizontal Groundwater Flow Surface (Freshwater Aqua + Saline Intrusion Boundary on Right)
  const aqFlowSurf = createWaterSurface({
    shape: 'rect',
    width: 3.02,
    depth: 2.36,
    segments: IS_MOBILE ? 16 : 24,
    deepColor: 0x094e61,
    shallowColor: 0x3ce3f2,
    foamColor: 0xdffbff,
    opacity: 0.86,
    waveAmp: 0.018,
    waveFreq: 4.5,
    waveSpeed: 1.85,
    mode: 'flowX',
  });
  aqFlowSurf.mesh.position.y = 0.238;
  layer2.add(aqFlowSurf.mesh);

  // Saline Intrusion Wedge Indicator on the coastal right flank (x > 0.72)
  const salineWedge = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.19, 2.4),
    new THREE.MeshStandardMaterial({
      color: 0xd9963b,
      emissive: 0x6e3a08,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      transparent: true,
      opacity: 0.58,
    })
  );
  salineWedge.position.set(1.11, 0.12, 0);
  layer2.add(salineWedge);

  // 28 Instanced Horizontal Groundwater Flow Streamlines gliding left -> right through the aquifer
  const flowCount = 28;
  const flowGeo = new THREE.CapsuleGeometry(0.02, 0.16, 4, 8);
  flowGeo.rotateZ(Math.PI / 2);
  const flowInst = new THREE.InstancedMesh(
    flowGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 }),
    flowCount
  );
  const fDummy = new THREE.Object3D();
  const fFresh = new THREE.Color(0x6af0ff);
  const fSaline = new THREE.Color(0xffb84d);
  const fTmp = new THREE.Color();
  layer2.add(flowInst);
  root.add(layer2);

  const layers = [layer0, layer1, layer2];
  let exploded = true;
  let activeIdx = 0;
  const targetY = [1.05, 0.0, -1.05];
  const targetCam = new THREE.Vector3(4.0, 2.9, 4.7);
  const targetLook = new THREE.Vector3(0, 0.55, 0);

  // HUD DOM hooks
  const inspector = document.getElementById('wb-inspector');
  const railBtns = [...document.querySelectorAll('[data-strata-callout]')];
  const explodeBtn = document.getElementById('strata-explode-btn');
  const elImg = document.querySelector('[data-wb-img]');
  const elDepth = document.querySelector('[data-wb-depth]');
  const elKicker = document.querySelector('[data-wb-kicker]');
  const elTitle = document.querySelector('[data-wb-title]');
  const elDesc = document.querySelector('[data-wb-desc]');
  const elRiskLabel = document.querySelector('[data-wb-risk-label]');
  const elRiskBar = document.querySelector('[data-wb-risk-bar]');
  const elStat1 = document.querySelector('[data-wb-stat1]');
  const elStat2 = document.querySelector('[data-wb-stat2]');

  const updatePositions = () => {
    const spread = exploded ? 1.08 : 0.64;
    layers.forEach((_, i) => {
      const base = (1 - i) * spread;
      targetY[i] = base + (exploded && i === activeIdx ? (i === 0 ? 0.24 : i === 2 ? -0.24 : 0.05) : 0);
    });
  };

  const selectLayer = (idx) => {
    const d = STRATA_DATA[idx];
    if (!d) return;
    activeIdx = idx;
    updatePositions();

    railBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === idx);
      btn.setAttribute('aria-pressed', String(i === idx));
    });

    pickMeshes.forEach((m, i) => {
      m.material.emissiveIntensity = i === idx ? 0.72 : 0.25;
    });

    targetCam.set(d.camPos[0], d.camPos[1], d.camPos[2]);
    targetLook.set(0, d.lookY, 0);

    if (inspector) {
      inspector.classList.remove('is-updating');
      void inspector.offsetWidth;
      inspector.classList.add('is-updating');
    }
    if (elImg) elImg.src = d.img;
    if (elDepth) elDepth.textContent = d.depth;
    if (elKicker) elKicker.textContent = d.kicker;
    if (elTitle) elTitle.textContent = d.title;
    if (elDesc) elDesc.textContent = d.desc;
    if (elRiskLabel) elRiskLabel.textContent = d.riskLabel;
    if (elRiskBar) {
      elRiskBar.style.width = `${d.riskPct}%`;
      elRiskBar.className = `cost-bar-fill ${d.riskClass}`.trim();
    }
    if (elStat1) elStat1.textContent = d.stat1;
    if (elStat2) elStat2.textContent = d.stat2;
  };

  railBtns.forEach((btn) => btn.addEventListener('click', () => selectLayer(Number(btn.dataset.strataCallout))));
  if (explodeBtn) {
    explodeBtn.addEventListener('click', () => {
      exploded = !exploded;
      explodeBtn.setAttribute('aria-pressed', String(exploded));
      explodeBtn.textContent = exploded ? 'Tách lớp 3D' : 'Ghép khối 3D';
      updatePositions();
    });
  }

  // Direct 3D Raycast click on any stratum mesh!
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0, downY = 0;

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // drag, not click
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickMeshes, false);
    if (hits.length > 0 && typeof hits[0].object.userData.strataIdx === 'number') {
      selectLayer(hits[0].object.userData.strataIdx);
    }
  });

  selectLayer(0);

  let isVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    }, { threshold: 0.05 }).observe(host);
  }

  const ro = new ResizeObserver(() => {
    width = host.clientWidth || window.innerWidth;
    height = host.clientHeight || 620;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
  ro.observe(host);

  const clock = new THREE.Clock();
  let rafId = 0;
  const render = () => {
    rafId = requestAnimationFrame(render);
    if (document.hidden || !isVisible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const damp = 1 - Math.exp(-dt * 7.5);
    controls.update();

    layers.forEach((l, i) => {
      l.position.y = THREE.MathUtils.lerp(l.position.y, targetY[i], damp);
    });
    controls.target.lerp(targetLook, damp * 0.8);
    const elapsed = clock.elapsedTime;
    dust.update(elapsed);
    if (!REDUCED_MOTION) {
      aqFlowSurf.update(elapsed);
      for (let i = 0; i < flowCount; i++) {
        const lane = i % 4;
        const speed = 0.24 + (i % 3) * 0.05;
        const phase = (elapsed * speed + i * 0.13) % 1;
        const fx = -1.42 + phase * 2.84;
        const fy = 0.07 + (lane % 2) * 0.1;
        const fz = i < 16 ? 1.2 : -0.95 + (lane * 0.62);
        fDummy.position.set(fx, fy, fz);
        fDummy.scale.set(1, 1, 1);
        fDummy.updateMatrix();
        flowInst.setMatrixAt(i, fDummy.matrix);
        // Smooth transition from Freshwater Aqua -> Saline Intrusion Amber near the coastal edge
        const salMix = THREE.MathUtils.smoothstep(fx, 0.45, 1.05);
        fTmp.lerpColors(fFresh, fSaline, salMix);
        flowInst.setColorAt(i, fTmp);
      }
      flowInst.instanceMatrix.needsUpdate = true;
      if (flowInst.instanceColor) flowInst.instanceColor.needsUpdate = true;
    }

    renderer.render(scene, camera);
  };
  render();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    controls.dispose();
    dust.dispose();
    disposeHDRI();
    renderer.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGeologicalStrata3D);
} else {
  bootGeologicalStrata3D();
}

/**
 * ASENSE Home — 4-Stage Closed-Loop 3D Morphing Storytelling Engine
 *   Stage 0 (Hero):         Pure Glossy 3D Liquid Water Droplet
 *   Stage 1 (ASENSOR):      3D Optical Camera & Lens Assembly
 *   Stage 2 (GIS Map):      3D Community Constellation Network (Nodes + Luminous Filaments)
 *   Stage 3 (CTA Finale):   Morphs smoothly BACK into the pure 3D Water Droplet
 * Zero orbit rings, single continuous ScrollTrigger (scrub: 0.55) + exponential lerp damping.
 */
import * as THREE from 'three';
import {
  loadStudioHDRI,
  createFernMaterials,
  RoundedBoxGeometry,
  addInstancedBolts,
  addCoolingFins,
  createDustMotes,
  loadOptionalGLB,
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

function buildMorphTargets(basePos) {
  const count = basePos.count;
  const droplet = new Float32Array(count * 3);
  const cameraLens = new Float32Array(count * 3);
  const netCore = new Float32Array(count * 3);

  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(basePos, i).normalize();
    const x = v.x, y = v.y, z = v.z;

    // Stage 0 & 3: Pure Glossy Liquid Water Droplet
    const tY = (y + 1) * 0.5;
    const taper = Math.pow(1 - tY * 0.78, 0.72);
    const belly = 1 + Math.sin(tY * Math.PI) * 0.14;
    const dropR = 1.18 * taper * belly;
    droplet[i * 3] = x * dropR;
    droplet[i * 3 + 1] = y * 1.52 - 0.12 + (tY > 0.75 ? Math.pow(tY - 0.75, 2) * 1.38 : 0);
    droplet[i * 3 + 2] = z * dropR;

    // Stage 1: Compact Precision Camera Body + Protruding Optical Lens Barrel along +Z
    const radialXY = Math.hypot(x, y);
    if (z > 0.28 && radialXY < 0.78) {
      // Cylindrical optical lens barrel extending forward
      const barrelR = Math.min(0.68, radialXY * 0.92);
      const ang = Math.atan2(y, x);
      const barrelZ = 0.58 + (z - 0.28) * 1.05;
      cameraLens[i * 3] = Math.cos(ang) * barrelR;
      cameraLens[i * 3 + 1] = Math.sin(ang) * barrelR;
      cameraLens[i * 3 + 2] = barrelZ;
    } else {
      // Sleek rounded-rect camera chassis
      const sx = Math.sign(x) * Math.pow(Math.abs(x), 0.58) * 1.38;
      const sy = Math.sign(y) * Math.pow(Math.abs(y), 0.58) * 0.94;
      const sz = Math.sign(z) * Math.pow(Math.abs(z), 0.62) * 0.56;
      cameraLens[i * 3] = sx;
      cameraLens[i * 3 + 1] = sy;
      cameraLens[i * 3 + 2] = sz;
    }

    // Stage 2: Compact faceted crystalline core inside the Community Network
    const coreR = 0.42;
    netCore[i * 3] = x * coreR;
    netCore[i * 3 + 1] = y * coreR;
    netCore[i * 3 + 2] = z * coreR;
  }

  // Stage 3 loops cleanly back to Stage 0 (droplet)!
  return [droplet, cameraLens, netCore, droplet];
}

function buildCameraAccentGroup() {
  const grp = new THREE.Group();
  const fern = createFernMaterials();

  // 1. Beveled matte powder-coated camera chassis (no sharp 90-deg edges!)
  grp.add(new THREE.Mesh(new RoundedBoxGeometry(2.22, 1.34, 0.78, 4, 0.09), fern.powderMetal));

  // Beveled top pentaprism viewfinder hump + hot-shoe brass rails
  const prism = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.36, 0.64, 3, 0.06), fern.powderMetal);
  prism.position.set(0, 0.78, -0.02);
  grp.add(prism);

  const hotShoe = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.05, 0.34, 2, 0.015), fern.brass);
  hotShoe.position.set(0, 0.98, -0.02);
  grp.add(hotShoe);

  // Side aluminum cooling vents (instanced micro-fins)
  addCoolingFins(grp, 6, -1.12, -0.25, -0.22, 0.04, 0.42, 0.045, 0, fern.brushedAlu);
  for (let i = 0; i < 5; i++) {
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.04, 0.44, 2, 0.01), fern.brushedAlu);
    fin.position.set(-1.12, -0.24 + i * 0.12, 0);
    grp.add(fin);
  }

  // Ergonomic beveled grip + machined brass hex bolts
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 1.28, 28), fern.brushedAlu);
  grip.position.set(0.92, 0, 0.18);
  grp.add(grip);

  addInstancedBolts(
    grp,
    [
      [-0.95, 0.52, 0.39, Math.PI / 2, 0, 0],
      [-0.95, -0.52, 0.39, Math.PI / 2, 0, 0],
      [0.64, -0.52, 0.39, Math.PI / 2, 0, 0],
      [-0.95, 0.52, -0.39, Math.PI / 2, 0, 0],
      [0.95, 0.52, -0.39, Math.PI / 2, 0, 0],
      [-0.95, -0.52, -0.39, Math.PI / 2, 0, 0],
      [0.95, -0.52, -0.39, Math.PI / 2, 0, 0],
    ],
    fern.brass,
    0.028
  );

  // Top shutter button (brass collar + cyan LED) + mode dial
  const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.12, 24), fern.cyanLED);
  shutter.position.set(0.82, 0.73, 0.16);
  grp.add(shutter);

  const modeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.14, 24), fern.brushedAlu);
  modeDial.position.set(-0.72, 0.73, 0.02);
  grp.add(modeDial);

  // 2. Multi-element protruding optical lens barrel (+Z front)
  const mountRing = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.22, 48), fern.brass);
  mountRing.rotation.x = Math.PI / 2;
  mountRing.position.z = 0.46;
  grp.add(mountRing);

  const midBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.66, 0.5, 48), fern.powderMetal);
  midBarrel.rotation.x = Math.PI / 2;
  midBarrel.position.z = 0.8;
  grp.add(midBarrel);

  // Dual high-poly knurled focus & zoom rings via InstancedMesh (1 draw call!)
  const ribGeo = new RoundedBoxGeometry(0.024, 0.024, 0.18, 2, 0.005);
  const ribInst = new THREE.InstancedMesh(ribGeo, fern.brushedAlu, 72);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.642, Math.sin(a) * 0.642, 0.72);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    ribInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(Math.cos(a) * 0.632, Math.sin(a) * 0.632, 0.97);
    dummy.scale.set(0.9, 0.9, 0.68);
    dummy.updateMatrix();
    ribInst.setMatrixAt(36 + i, dummy.matrix);
    dummy.scale.set(1, 1, 1);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  grp.add(ribInst);

  // Cyan optical focus scale ring
  const focusGlow = new THREE.Mesh(new THREE.TorusGeometry(0.625, 0.018, 12, 56), fern.cyanLED);
  focusGlow.position.z = 0.58;
  grp.add(focusGlow);

  // Front lens hood bezel
  const frontBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.62, 0.24, 48, 1, true), fern.brushedAlu);
  frontBezel.rotation.x = Math.PI / 2;
  frontBezel.position.z = 1.11;
  grp.add(frontBezel);

  // Iridescent CMOS Sensor visible deep inside the lens!
  const cmos = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.42, 0.04, 2, 0.01), fern.cmos);
  cmos.position.z = 0.74;
  grp.add(cmos);

  // 6-Blade Mechanical Iris Aperture
  const irisGroup = new THREE.Group();
  irisGroup.position.z = 0.92;
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0a1318, metalness: 0.92, roughness: 0.28, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.018), bladeMat);
    blade.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, i * 0.003);
    blade.rotation.z = a + 0.52;
    irisGroup.add(blade);
  }
  grp.add(irisGroup);
  grp.userData.irisGroup = irisGroup;

  // Multi-coated Iridescent Optical Glass Front Element
  const frontLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.36),
    new THREE.MeshPhysicalMaterial({
      color: 0xd8f8ff,
      transmission: IS_MOBILE ? 0.0 : 0.92,
      ior: 1.52,
      thickness: 0.55,
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1.0,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [180, 480],
      envMapIntensity: 2.1,
      transparent: true,
      opacity: IS_MOBILE ? 0.72 : 1.0,
    })
  );
  frontLens.rotation.x = Math.PI / 2;
  frontLens.position.z = 0.67;
  grp.add(frontLens);

  grp.scale.setScalar(0.001);
  return grp;
}

function buildCommunityNetworkGroup() {
  const grp = new THREE.Group();
  const nodeCount = 26;
  const nodePositions = [];

  const nodeGeo = new THREE.SphereGeometry(0.075, 14, 14);
  const nodeMat = new THREE.MeshStandardMaterial({
    color: 0x7be3ee,
    emissive: 0x2fd0e0,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.35,
  });

  // Fibonacci sphere distribution for balanced 3D community constellation
  for (let i = 0; i < nodeCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / nodeCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const r = 1.25 + (i % 3) * 0.22;
    const pos = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta) * r,
      Math.cos(phi) * r,
      Math.sin(phi) * Math.sin(theta) * r
    );
    nodePositions.push(pos);
    const mesh = new THREE.Mesh(nodeGeo, nodeMat);
    mesh.position.copy(pos);
    grp.add(mesh);
  }

  // Luminous connecting edges between nearby community nodes
  const lineVerts = [];
  for (let i = 0; i < nodeCount; i++) {
    for (let j = i + 1; j < nodeCount; j++) {
      if (nodePositions[i].distanceTo(nodePositions[j]) < 1.32) {
        lineVerts.push(
          nodePositions[i].x, nodePositions[i].y, nodePositions[i].z,
          nodePositions[j].x, nodePositions[j].y, nodePositions[j].z
        );
      }
    }
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x2fd0e0,
    transparent: true,
    opacity: 0.62,
  });
  grp.add(new THREE.LineSegments(edgeGeo, edgeMat));

  grp.scale.setScalar(0.001);
  return { grp, nodeGeo, nodeMat, edgeGeo, edgeMat };
}

async function bootHome3D() {
  const host = document.getElementById('home-3d-stage');
  if (!host || !supportsWebGL()) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 50);
  camera.position.set(0, 0.04, IS_MOBILE ? 6.2 : 5.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  host.appendChild(renderer.domElement);

  const disposeHDRI = loadStudioHDRI(renderer, scene);

  const keyLight = new THREE.DirectionalLight(0xe8fdff, 2.5);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x2fd0e0, 10, 18);
  rimLight.position.set(-3.6, 2.4, -2.2);
  scene.add(rimLight);
  const fillLight = new THREE.PointLight(0x0a8a9b, 5.2, 16);
  fillLight.position.set(3.2, -2.8, 3.0);
  scene.add(fillLight);
  const ambient = new THREE.AmbientLight(0x9bd7e2, 0.74);
  scene.add(ambient);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const geo = new THREE.IcosahedronGeometry(1.16, IS_MOBILE ? 10 : 16);
  const posAttr = geo.attributes.position;
  const targets = buildMorphTargets(posAttr);
  posAttr.array.set(targets[0]);
  geo.computeVertexNormals();

  // Photorealistic Refractive Liquid Water Droplet (IOR 1.333, real transmission on desktop)
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#7be3ee'),
    attenuationColor: new THREE.Color('#0c8fa1'),
    attenuationDistance: 1.9,
    emissive: new THREE.Color('#042630'),
    emissiveIntensity: 0.28,
    transmission: IS_MOBILE ? 0.0 : 0.94,
    ior: 1.333,
    thickness: 1.35,
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.0,
    transparent: true,
    opacity: IS_MOBILE ? 0.9 : 1.0,
  });
  const morphMesh = new THREE.Mesh(geo, liquidMat);
  pivot.add(morphMesh);

  // Prefer drop-in /public/models/camera.glb if provided, else use high-poly procedural Camera
  const customCam = await loadOptionalGLB('camera', 2.4);
  const cameraAccent = customCam || buildCameraAccentGroup();
  cameraAccent.scale.setScalar(0.001);
  pivot.add(cameraAccent);

  const networkBuilt = buildCommunityNetworkGroup();
  pivot.add(networkBuilt.grp);

  // Cinematic atmospheric dust motes drifting in the studio light
  const dust = createDustMotes(IS_MOBILE ? 22 : 48, 7.5, 4.5, 4.5);
  scene.add(dust.points);

  const syncTheme = () => {
    const light = document.documentElement.dataset.theme === 'light';
    renderer.toneMappingExposure = light ? 1.08 : 1.24;
    ambient.intensity = light ? 1.15 : 0.74;
  };
  syncTheme();
  const themeObs = new MutationObserver(syncTheme);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const scrollTarget = { progress: 0 };
  const current = { morph: 0, posX: IS_MOBILE ? 0 : 1.05, posY: IS_MOBILE ? 0.25 : 0, rotY: 0 };

  const chapterDots = [...document.querySelectorAll('[data-chapter-dot]')];
  const setActiveChapter = (idx) => {
    chapterDots.forEach((dot, i) => dot.classList.toggle('is-active', i === idx));
  };

  const chaptersWrap = document.querySelector('.home-chapters');
  if (chaptersWrap && window.gsap && window.ScrollTrigger && !REDUCED_MOTION) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    window.gsap.to(scrollTarget, {
      progress: 3,
      ease: 'none',
      scrollTrigger: {
        trigger: chaptersWrap,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.55,
        invalidateOnRefresh: true,
        onUpdate: (self) => setActiveChapter(Math.min(3, Math.round(self.progress * 3))),
      },
    });
  } else {
    const updateFromScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      scrollTarget.progress = p * 3;
      setActiveChapter(Math.min(3, Math.round(p * 3)));
    };
    window.addEventListener('scroll', updateFromScroll, { passive: true });
    updateFromScroll();
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e) => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  if (!IS_MOBILE && !REDUCED_MOTION) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };
  window.addEventListener('resize', onResize, { passive: true });

  const colorPalette = [
    new THREE.Color('#1ac4d6'), // 0: Droplet aqua
    new THREE.Color('#1b3642'), // 1: Precision dark-teal camera body
    new THREE.Color('#27c49a'), // 2: Community network emerald-cyan
    new THREE.Color('#1ac4d6'), // 3: Loops back to pure Droplet aqua
  ];
  const chapterX = IS_MOBILE ? [0, 0, 0, 0] : [1.05, -1.15, 1.15, 0];

  const clock = new THREE.Clock();
  let rafId = 0;

  const animate = () => {
    rafId = requestAnimationFrame(animate);
    if (document.hidden) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const damp = 1 - Math.exp(-dt * 8.0);

    pointer.x = THREE.MathUtils.lerp(pointer.x, pointer.tx, damp);
    pointer.y = THREE.MathUtils.lerp(pointer.y, pointer.ty, damp);

    const targetMorph = Math.max(0, Math.min(3, scrollTarget.progress));
    current.morph = THREE.MathUtils.lerp(current.morph, targetMorph, damp);

    const idxA = Math.min(2, Math.floor(current.morph));
    const idxB = idxA + 1;
    const frac = current.morph - idxA;

    const targetX = THREE.MathUtils.lerp(chapterX[idxA], chapterX[idxB], frac);
    current.posX = THREE.MathUtils.lerp(current.posX, targetX, damp);
    current.rotY = THREE.MathUtils.lerp(current.rotY, current.morph * Math.PI * 0.9, damp);

    // Smooth vertex morphing across Droplet -> Camera -> Network Core -> Droplet
    const arrA = targets[idxA];
    const arrB = targets[idxB];
    const arr = posAttr.array;
    const dropletWeight = Math.max(0, 1 - current.morph) + Math.max(0, current.morph - 2);
    const rippleAmp = REDUCED_MOTION ? 0 : dropletWeight * 0.032 + 0.004;

    for (let i = 0; i < arr.length; i += 3) {
      const bx = arrA[i] + (arrB[i] - arrA[i]) * frac;
      const by = arrA[i + 1] + (arrB[i + 1] - arrA[i + 1]) * frac;
      const bz = arrA[i + 2] + (arrB[i + 2] - arrA[i + 2]) * frac;
      // Multi-harmonic zero-gravity surface-tension capillary oscillation
      const cap1 = Math.sin(by * 3.1 + t * 2.25 + bx * 1.7) * 0.55;
      const cap2 = Math.cos(bx * 2.8 - bz * 2.4 + t * 1.75) * 0.3;
      const cap3 = Math.sin((bx + by - bz) * 4.4 - t * 2.9) * 0.15;
      const wave = 1 + (cap1 + cap2 + cap3) * rippleAmp;
      arr[i] = bx * wave;
      arr[i + 1] = by * wave;
      arr[i + 2] = bz * wave;
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();

    liquidMat.color.lerpColors(colorPalette[idxA], colorPalette[idxB], frac);

    // Smoothly scale-in detailed 3D Camera + multi-element lens around Stage 1 (progress ≈ 1)
    const camStrength = Math.max(0, 1 - Math.abs(current.morph - 1) * 1.55);
    cameraAccent.scale.setScalar(Math.max(0.001, camStrength * 0.96));
    cameraAccent.visible = camStrength > 0.02;
    if (cameraAccent.userData.irisGroup) {
      cameraAccent.userData.irisGroup.rotation.z = Math.sin(t * 1.1) * 0.25;
    }
    // Smoothly tuck the liquid morph shell inside as the sharp Camera chassis emerges
    morphMesh.scale.setScalar(Math.max(0.28, 1 - camStrength * 0.72));

    // Smoothly scale-in 3D Community Network around Stage 2 (progress ≈ 2)
    const netStrength = Math.max(0, 1 - Math.abs(current.morph - 2) * 1.45);
    networkBuilt.grp.scale.setScalar(Math.max(0.001, netStrength));
    networkBuilt.grp.visible = netStrength > 0.02;
    networkBuilt.grp.rotation.y = -t * 0.22;

    const floatY = REDUCED_MOTION ? 0 : Math.sin(t * 1.15) * 0.075;
    pivot.position.set(current.posX + pointer.x * 0.14, current.posY + floatY - pointer.y * 0.09, 0);
    // Present the 3D Camera at a crisp 3/4 hero angle so lens barrel & body silhouette read immediately
    const camAngleY = 0.48 + Math.sin(t * 0.65) * 0.16;
    const baseSpin = THREE.MathUtils.lerp(current.rotY + t * 0.16, camAngleY, camStrength);
    const baseTiltX = THREE.MathUtils.lerp(0, 0.14, camStrength);
    pivot.rotation.set(baseTiltX + pointer.y * 0.12, baseSpin + pointer.x * 0.18, 0);
    dust.update(t);

    renderer.render(scene, camera);
  };
  animate();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    themeObs.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    geo.dispose();
    liquidMat.dispose();
    networkBuilt.nodeGeo.dispose();
    networkBuilt.nodeMat.dispose();
    networkBuilt.edgeGeo.dispose();
    networkBuilt.edgeMat.dispose();
    dust.dispose();
    disposeHDRI();
    renderer.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootHome3D);
} else {
  bootHome3D();
}

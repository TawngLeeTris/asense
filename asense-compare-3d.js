/**
 * ASENSE Goal 01 — 3 Distinct Pixel-Matched Dual-State 3D Comparison Pairs
 *   Scenario 0: Well Water Specimen Vessel (Turbid Arsenic <-> Purified WHO Aqua)
 *   Scenario 1: Sand & Iron Filtration Tank Cross-Section (Plain Sand <-> Fe-Oxide Catalytic Bed)
 *   Scenario 2: Infrastructure Transformation (Rustic Household Well <-> Modern Clean Water Station)
 * Rendered via WebGL Scissor Clipping synced 1:1 to #g1-ba-slider.
 */
import * as THREE from 'three';
import {
  loadStudioHDRI,
  getPBRSet,
  getBrickTextureSet,
  createWaterSurface,
  createFernMaterials,
  RoundedBoxGeometry,
  addInstancedBolts,
  addContactShadow,
  loadOptionalGLB,
} from '/script/asense-pbr.js';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_MOBILE = window.matchMedia('(max-width: 768px)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2);

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

/* ---------- SCENARIO 0: Water Specimen Vessel with Live Meniscus Ripples & Particle Motion ---------- */
function buildVesselPair(isAfter) {
  const root = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.98, 0.94, 2.45, 40, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: isAfter ? 0xdffbff : 0xffeedd,
      transparent: true,
      opacity: 0.24,
      roughness: isAfter ? 0.05 : 0.24,
      clearcoat: 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  glass.renderOrder = 4;
  root.add(glass);

  const capMat = new THREE.MeshStandardMaterial({ color: isAfter ? 0x162832 : 0x2c201b, metalness: 0.85, roughness: 0.28 });
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.05, 0.2, 40), capMat);
  topCap.position.y = 1.3;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.05, 0.22, 40), capMat);
  botCap.position.y = -1.3;
  root.add(topCap, botCap);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.89, 0.87, 1.82, 36, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: isAfter ? 0x2fd0e0 : 0xc96426,
      emissive: isAfter ? 0x095261 : 0x4d1706,
      emissiveIntensity: 0.52,
      roughness: isAfter ? 0.08 : 0.35,
      transparent: true,
      opacity: isAfter ? 0.82 : 0.92,
      side: THREE.DoubleSide,
    })
  );
  water.position.y = -0.17;
  const waterBot = new THREE.Mesh(
    new THREE.CircleGeometry(0.87, 36),
    new THREE.MeshStandardMaterial({ color: isAfter ? 0x10768a : 0x6e2408, roughness: 0.3 })
  );
  waterBot.rotation.x = -Math.PI / 2;
  waterBot.position.y = -1.08;
  root.add(water, waterBot);

  // Live animated water meniscus surface with concentric ripples (no z-fighting with open-top cylinder!)
  const surface = createWaterSurface({
    shape: 'circle',
    radius: 0.89,
    segments: IS_MOBILE ? 18 : 26,
    deepColor: isAfter ? 0x10768a : 0x6e2408,
    shallowColor: isAfter ? 0x4ce4f2 : 0xd9722c,
    foamColor: isAfter ? 0xe6ffff : 0xffcca0,
    opacity: isAfter ? 0.92 : 0.96,
    waveAmp: 0.024,
    waveFreq: 5.8,
    waveSpeed: isAfter ? 2.4 : 1.55,
    mode: 'concentric',
  });
  surface.mesh.position.y = 0.74;
  root.add(surface.mesh);

  // Floating particles (slowly swirling heavy arsenic clumps vs rising oxygen micro-bubbles)
  const pCount = isAfter ? 24 : 62;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pBase = [];
  for (let i = 0; i < pCount; i++) {
    const a = i * 2.4;
    const r = 0.14 + ((i * 23) % 100) / 145;
    const y0 = -0.95 + ((i * 37) % 100) / 62;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = y0;
    pPos[i * 3 + 2] = Math.sin(a) * r;
    pBase.push({ a, r, y0, sp: 0.28 + (i % 5) * 0.09 });
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  root.add(new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: isAfter ? 0xdfffff : 0xffa042, size: isAfter ? 0.055 : 0.095, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
  ));

  root.userData.update = (t) => {
    surface.update(t);
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      const b = pBase[i];
      const ang = b.a + t * (isAfter ? 0.35 : 0.18) * b.sp;
      arr[i * 3] = Math.cos(ang) * b.r;
      arr[i * 3 + 2] = Math.sin(ang) * b.r;
      if (isAfter) {
        // Rising buoyant micro-bubbles
        const span = 1.65;
        arr[i * 3 + 1] = -0.95 + (((b.y0 + 0.95 + t * 0.32 * b.sp) % span) + span) % span;
      } else {
        // Heavy turbid floc suspension slowly undulating
        arr[i * 3 + 1] = b.y0 + Math.sin(t * 1.1 + i) * 0.06;
      }
    }
    pGeo.attributes.position.needsUpdate = true;
  };
  return root;
}

/* ---------- SCENARIO 1: Real-World 5-Layer Sand & Iron Aeration Filtration Tank with Live Percolation ---------- */
function buildSandIronTankPair(isAfter) {
  const root = new THREE.Group();
  const fern = createFernMaterials();
  const sandPBR = getPBRSet('sand', 2, 1);
  const ironPBR = getPBRSet('iron', 2, 1);
  const concretePBR = getPBRSet('concrete', 2, 2);

  // Outer transparent cutaway acrylic/glass tank wall
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 2.38, 1.36),
    new THREE.MeshPhysicalMaterial({
      color: 0xdffbff,
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      clearcoat: 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  shell.renderOrder = 5;
  root.add(shell);

  // Beveled matte powder-coated tank frame + hex bolts + contact shadow
  const basePlate = new THREE.Mesh(new RoundedBoxGeometry(2.56, 0.18, 1.54, 3, 0.04), fern.powderMetal);
  basePlate.position.y = -1.25;
  const topRim = new THREE.Mesh(new RoundedBoxGeometry(2.56, 0.12, 1.54, 3, 0.03), fern.powderMetal);
  topRim.position.y = 1.23;
  root.add(basePlate, topRim);
  addContactShadow(root, -1.38, 2.3, 0.62);
  addInstancedBolts(
    root,
    [[-1.14, 1.3, 0.64], [1.14, 1.3, 0.64], [-1.14, 1.3, -0.64], [1.14, 1.3, -0.64]],
    fern.brass,
    0.036
  );

  // 1. REAL AERATION SHOWER MANIFOLD (Connected solidly from base riser -> brass elbow -> overhead spray bar)
  const riserPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 2.52, 16), fern.brushedAlu);
  riserPipe.position.set(-1.38, 0.28, 0);
  const riserClamp = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.09, 0.16, 2, 0.02), fern.brass);
  riserClamp.position.set(-1.28, 0.85, 0);
  const showerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 16), fern.brushedAlu);
  showerBar.rotation.z = Math.PI / 2;
  showerBar.position.set(-0.23, 1.54, 0);
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), fern.brass);
  elbow.position.set(-1.38, 1.54, 0);
  const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 14), fern.brass);
  endCap.rotation.z = Math.PI / 2;
  endCap.position.set(0.92, 1.54, 0);
  root.add(riserPipe, riserClamp, showerBar, elbow, endCap);

  // 7 brass spray nozzles + 42 animated falling shower droplets (InstancedMesh)
  const nozzleGeo = new THREE.CylinderGeometry(0.022, 0.03, 0.06, 10);
  const nozzleInst = new THREE.InstancedMesh(nozzleGeo, fern.brass, 7);
  const dObj = new THREE.Object3D();
  for (let i = 0; i < 7; i++) {
    dObj.position.set(-0.92 + i * 0.3, 1.49, 0);
    dObj.updateMatrix();
    nozzleInst.setMatrixAt(i, dObj.matrix);
  }
  nozzleInst.instanceMatrix.needsUpdate = true;
  root.add(nozzleInst);

  const dropCount = 42;
  const dropGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const dropMat = new THREE.MeshStandardMaterial({
    color: isAfter ? 0x9ceef7 : 0xe39652,
    emissive: isAfter ? 0x2fd0e0 : 0x732d0a,
    emissiveIntensity: 0.78,
    transparent: true,
    opacity: 0.88,
  });
  const sprayInst = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  root.add(sprayInst);

  // 18 Fizzing aeration micro-bubbles on the top water surface
  const bubbleCount = 18;
  const bubbleGeo = new THREE.SphereGeometry(0.026, 8, 8);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: isAfter ? 0xe0ffff : 0xffd7b0, transparent: true, opacity: 0.75 });
  const bubbleInst = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  root.add(bubbleInst);

  // Top Pressure Gauge Dial
  const gaugeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 12), fern.brass);
  gaugeStem.position.set(0.86, 1.38, 0.38);
  const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 24), fern.brushedAlu);
  gaugeBody.rotation.x = Math.PI / 2;
  gaugeBody.position.set(0.86, 1.54, 0.38);
  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 24),
    new THREE.MeshBasicMaterial({ color: isAfter ? 0xb8f8fc : 0xffcbb8 })
  );
  gaugeFace.position.set(0.86, 1.54, 0.42);
  root.add(gaugeStem, gaugeBody, gaugeFace);

  // 2. STRATIFIED 5-LAYER FILTER MEDIA (Tightly packed, zero air gaps, zero z-fighting)
  // Layer A: Incoming Aerated Water Head (0.74 -> 1.04) + Animated Ripple Surface cleanly above at 1.075
  const rawWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.30, 1.22),
    new THREE.MeshStandardMaterial({ color: 0xc9742a, emissive: 0x451a05, emissiveIntensity: 0.35, roughness: 0.2, transparent: true, opacity: 0.76 })
  );
  rawWater.position.y = 0.89;
  root.add(rawWater);

  const topWaterSurf = createWaterSurface({
    shape: 'rect',
    width: 2.2,
    depth: 1.2,
    segments: IS_MOBILE ? 16 : 24,
    deepColor: 0x8f4312,
    shallowColor: 0xd9863b,
    foamColor: 0xffdfbf,
    opacity: 0.9,
    waveAmp: 0.018,
    waveFreq: 7.2,
    waveSpeed: 3.1,
    mode: 'concentric',
  });
  topWaterSurf.mesh.position.y = 1.07;
  root.add(topWaterSurf.mesh);

  // Layer B: Fine Quartz Sand Bed (0.34 -> 0.74)
  const sand = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.40, 1.22),
    new THREE.MeshStandardMaterial({
      color: 0xd9c29e,
      map: sandPBR.map,
      normalMap: sandPBR.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: sandPBR.roughnessMap,
      roughness: 0.92,
    })
  );
  sand.position.y = 0.54;
  root.add(sand);

  // Layer C: Depleted Sand (Before) VS Activated Iron-Oxide Catalytic Bed (After!) (-0.10 -> 0.34)
  const ironLayer = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.44, 1.22),
    new THREE.MeshStandardMaterial({
      color: isAfter ? 0xc25429 : 0x6a6056,
      map: ironPBR.map,
      normalMap: ironPBR.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: ironPBR.roughnessMap,
      emissive: isAfter ? 0x6b2208 : 0x0c0a09,
      emissiveIntensity: isAfter ? 0.55 : 0.1,
      roughness: 0.8,
      metalness: isAfter ? 0.48 : 0.08,
    })
  );
  ironLayer.position.y = 0.12;
  root.add(ironLayer);

  if (isAfter) {
    const pelGeo = new THREE.DodecahedronGeometry(0.062, 0);
    const pelMat = new THREE.MeshStandardMaterial({ color: 0xff8c42, emissive: 0xff5a1a, emissiveIntensity: 0.85, metalness: 0.55, roughness: 0.32 });
    const pelInst = new THREE.InstancedMesh(pelGeo, pelMat, 14);
    for (let i = 0; i < 14; i++) {
      dObj.position.set(-0.92 + (i % 7) * 0.3, 0.03 + Math.floor(i / 7) * 0.17, 0.59);
      dObj.updateMatrix();
      pelInst.setMatrixAt(i, dObj.matrix);
    }
    pelInst.instanceMatrix.needsUpdate = true;
    root.add(pelInst);
  }

  // Layer D: Gravel Support Bed (-0.48 -> -0.10)
  const gravelBed = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.38, 1.22),
    new THREE.MeshStandardMaterial({
      color: 0x565c61,
      map: concretePBR.map,
      normalMap: concretePBR.normalMap,
      roughnessMap: concretePBR.roughnessMap,
      roughness: 0.94,
    })
  );
  gravelBed.position.y = -0.29;
  root.add(gravelBed);

  // Percolation Flow Streaks (36 Instanced droplets seeping top->bottom, shifting turbid orange -> clean cyan!)
  const percCount = 36;
  const percGeo = new THREE.CylinderGeometry(0.014, 0.018, 0.11, 6);
  const percMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const percInst = new THREE.InstancedMesh(percGeo, percMat, percCount);
  const colDirty = new THREE.Color(0xe37d32);
  const colClean = new THREE.Color(isAfter ? 0x2fd0e0 : 0xc45e28);
  const tmpCol = new THREE.Color();
  root.add(percInst);

  // Layer E: Bottom Clean-Water Chamber (-1.15 -> -0.55) + Animated Surface cleanly above at -0.525
  const outletWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.60, 1.22),
    new THREE.MeshPhysicalMaterial({
      color: isAfter ? 0x2fd0e0 : 0xc45e28,
      emissive: isAfter ? 0x0a6c7d : 0x471506,
      emissiveIntensity: isAfter ? 0.72 : 0.4,
      roughness: 0.1,
      transparent: true,
      opacity: 0.86,
    })
  );
  outletWater.position.y = -0.85;
  root.add(outletWater);

  const botWaterSurf = createWaterSurface({
    shape: 'rect',
    width: 2.2,
    depth: 1.2,
    segments: IS_MOBILE ? 14 : 20,
    deepColor: isAfter ? 0x0c5e70 : 0x6b2209,
    shallowColor: isAfter ? 0x4de6f5 : 0xc45e28,
    foamColor: isAfter ? 0xe0ffff : 0xffb885,
    opacity: 0.9,
    waveAmp: 0.014,
    waveFreq: 5.5,
    waveSpeed: 2.0,
    mode: 'flowX',
  });
  botWaterSurf.mesh.position.y = -0.52;
  root.add(botWaterSurf.mesh);

  // Perforated Underdrain Collector Pipe + Animated Horizontal Flow Pulses
  const underdrain = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.05, 18), fern.brushedAlu);
  underdrain.rotation.z = Math.PI / 2;
  underdrain.position.set(0.05, -0.86, 0.18);
  root.add(underdrain);

  const outFlowCount = 10;
  const outFlowInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.042, 8, 8),
    new THREE.MeshBasicMaterial({ color: isAfter ? 0x9ef7ff : 0xff9a52, transparent: true, opacity: 0.92 }),
    outFlowCount
  );
  root.add(outFlowInst);

  // Clean Outlet Pipe + Brass Flange + Shutoff Handwheel (Right) + Backwash Valve (Left)
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.105, 0.65, 20),
    new THREE.MeshStandardMaterial({ color: isAfter ? 0x2fd0e0 : 0x7c5540, emissive: isAfter ? 0x0d5c6b : 0x1a0b06, emissiveIntensity: 0.6, metalness: 0.65, roughness: 0.25 })
  );
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(1.42, -0.86, 0.18);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 20), fern.brass);
  flange.rotation.z = Math.PI / 2;
  flange.position.set(1.24, -0.86, 0.18);
  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 10, 24), isAfter ? fern.cyanLED : fern.warnLED);
  valveWheel.rotation.x = Math.PI / 2;
  valveWheel.position.set(1.48, -0.66, 0.18);
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10), fern.brass);
  valveStem.position.set(1.48, -0.76, 0.18);

  // Backwash drain port on Left side
  const backwashPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 16), fern.brass);
  backwashPipe.rotation.z = Math.PI / 2;
  backwashPipe.position.set(-1.35, -0.96, -0.2);
  root.add(pipe, flange, valveWheel, valveStem, backwashPipe);

  // Live physical fluid choreography for Scenario 2
  const animObj = new THREE.Object3D();
  root.userData.update = (t) => {
    topWaterSurf.update(t);
    botWaterSurf.update(t);

    // 1. Falling aeration shower droplets (gravity-accelerated from spray bar -> top water)
    for (let i = 0; i < dropCount; i++) {
      const nozzle = i % 7;
      const lane = Math.floor(i / 7);
      const phase = (t * 1.65 + lane * 0.167 + nozzle * 0.09) % 1;
      const y = 1.48 - phase * phase * 0.42;
      const spreadX = Math.sin(i * 3.7) * 0.045 * phase;
      const spreadZ = Math.cos(i * 2.3) * 0.045 * phase;
      animObj.position.set(-0.92 + nozzle * 0.3 + spreadX, y, spreadZ);
      animObj.scale.set(1, 1.35 + phase * 0.7, 1);
      animObj.updateMatrix();
      sprayInst.setMatrixAt(i, animObj.matrix);
    }
    sprayInst.instanceMatrix.needsUpdate = true;

    // 2. Aeration micro-bubbles popping on impact zone
    for (let i = 0; i < bubbleCount; i++) {
      const phase = (t * 1.2 + i * 0.19) % 1;
      const bx = -0.92 + (i % 7) * 0.3 + Math.sin(t * 2 + i) * 0.12;
      const bz = Math.cos(i * 1.9) * 0.28;
      animObj.position.set(bx, 1.04 + phase * 0.1, bz);
      animObj.scale.setScalar(Math.sin(phase * Math.PI) * 1.15 + 0.01);
      animObj.updateMatrix();
      bubbleInst.setMatrixAt(i, animObj.matrix);
    }
    bubbleInst.instanceMatrix.needsUpdate = true;

    // 3. Percolation flow seeping downward through Sand -> Fe-Oxide -> Gravel -> Bottom
    for (let i = 0; i < percCount; i++) {
      const phase = (t * 0.42 + (i * 0.073)) % 1;
      const py = 0.84 - phase * 1.36;
      const px = -0.96 + ((i * 37) % 100) / 100 * 1.92;
      const pz = 0.625; // Right along cutaway viewing glass!
      animObj.position.set(px, py, pz);
      animObj.scale.set(1, 1, 1);
      animObj.updateMatrix();
      percInst.setMatrixAt(i, animObj.matrix);
      // Color transforms from turbid ochre -> clean cyan once passing through Iron-Oxide catalytic bed
      const cleanMix = THREE.MathUtils.smoothstep(phase, 0.38, 0.72);
      tmpCol.lerpColors(colDirty, colClean, cleanMix);
      percInst.setColorAt(i, tmpCol);
    }
    percInst.instanceMatrix.needsUpdate = true;
    if (percInst.instanceColor) percInst.instanceColor.needsUpdate = true;

    // 4. Horizontal flow pulses gliding through underdrain collector pipe -> clean outlet
    for (let i = 0; i < outFlowCount; i++) {
      const phase = (t * 0.65 + i / outFlowCount) % 1;
      animObj.position.set(-0.92 + phase * 2.62, -0.86, 0.29);
      animObj.scale.set(1.5, 0.75, 0.75);
      animObj.updateMatrix();
      outFlowInst.setMatrixAt(i, animObj.matrix);
    }
    outFlowInst.instanceMatrix.needsUpdate = true;
  };

  return root;
}

/* ---------- SCENARIO 2: Traditional Brick Well <-> Real-World Industrial Water Treatment Plant ---------- */
function buildWellToStationPair(isAfter) {
  const root = new THREE.Group();
  const fern = createFernMaterials();
  const concretePBR = getPBRSet('concrete', 2, 2);
  const metalPBR = getPBRSet('metal', 2, 2);
  const soilPBR = getPBRSet('soil', 2, 2);
  const brickPBR = getBrickTextureSet(3, 2);

  // Shared ground pad at identical Y so both infrastructures align on the exact horizon
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.22, 2.35),
    new THREE.MeshStandardMaterial({
      color: isAfter ? 0x263942 : 0x524236,
      map: isAfter ? concretePBR.map : soilPBR.map,
      normalMap: isAfter ? concretePBR.normalMap : soilPBR.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: isAfter ? concretePBR.roughnessMap : soilPBR.roughnessMap,
      roughness: 0.9,
    })
  );
  ground.position.y = -1.1;
  root.add(ground);

  if (!isAfter) {
    /* =========================================================================
     * LEFT (BEFORE): HIGH-DETAIL TRADITIONAL BRICK WELL (Giếng Gạch Truyền Thống)
     * ========================================================================= */
    // 1. Cracked Cement Apron Pad around the well + Damp Puddle with Animated Shimmer
    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(1.32, 1.38, 0.1, 32),
      new THREE.MeshStandardMaterial({
        color: 0x7c746b,
        map: concretePBR.map,
        normalMap: concretePBR.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: concretePBR.roughnessMap,
        roughness: 0.92,
      })
    );
    apron.position.set(0, -0.95, 0);
    root.add(apron);

    // Damp stagnant puddle on the cracked cement apron
    const puddle = createWaterSurface({
      shape: 'circle',
      radius: 0.34,
      segments: 14,
      deepColor: 0x2b251c,
      shallowColor: 0x5d4c36,
      foamColor: 0xb0a490,
      opacity: 0.78,
      waveAmp: 0.005,
      waveFreq: 8.5,
      waveSpeed: 1.4,
      mode: 'concentric',
    });
    puddle.mesh.position.set(0.76, -0.892, 0.42);
    root.add(puddle.mesh);

    // 2. Dark Damp Masonry Inner Well Shaft Liner (cleanly separated from mortar core & outer bricks — zero z-fighting!)
    const innerLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.655, 0.655, 0.96, 32, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x26211c,
        map: brickPBR.map,
        bumpMap: brickPBR.bumpMap,
        bumpScale: 0.04,
        roughness: 0.95,
        side: THREE.BackSide,
      })
    );
    innerLiner.position.set(0, -0.44, 0);
    root.add(innerLiner);

    // 3. Running-Bond Staggered 3D Clay Brick Cylinder Wall via InstancedMesh (8 courses × 16 bricks = 128 bricks!)
    const courses = 8;
    const bricksPerCourse = 16;
    const totalBricks = courses * bricksPerCourse;
    const brickGeo = new RoundedBoxGeometry(0.285, 0.112, 0.13, 2, 0.012);
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: brickPBR.map,
      bumpMap: brickPBR.bumpMap,
      bumpScale: 0.055,
      roughnessMap: brickPBR.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
    });
    const brickInst = new THREE.InstancedMesh(brickGeo, brickMat, totalBricks);
    const bDummy = new THREE.Object3D();
    const bCol = new THREE.Color();
    let bIdx = 0;
    for (let r = 0; r < courses; r++) {
      const y = -0.85 + r * 0.122;
      const halfOffset = (r % 2) * (Math.PI / bricksPerCourse);
      for (let c = 0; c < bricksPerCourse; c++) {
        const seed = (r * 37 + c * 19) % 100;
        const ang = (c / bricksPerCourse) * Math.PI * 2 + halfOffset;
        const rad = 0.765 + ((seed % 7) - 3) * 0.003;
        bDummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        bDummy.rotation.set(((seed % 5) - 2) * 0.01, -ang + Math.PI / 2, ((seed % 3) - 1) * 0.008);
        const chipScale = (r === courses - 1 && (c === 3 || c === 11)) ? 0.86 : 1.0;
        bDummy.scale.set(chipScale, 1.0, 1.0);
        bDummy.updateMatrix();
        brickInst.setMatrixAt(bIdx, bDummy.matrix);

        const dampFactor = r <= 1 ? 0.72 : r === courses - 1 ? 0.88 : 1.0;
        bCol.setRGB(
          (0.76 + (seed % 18) * 0.01) * dampFactor,
          (0.36 + (seed % 11) * 0.008) * (r <= 1 ? 0.86 : dampFactor),
          (0.25 + (seed % 9) * 0.006) * dampFactor
        );
        brickInst.setColorAt(bIdx, bCol);
        bIdx++;
      }
    }
    brickInst.instanceMatrix.needsUpdate = true;
    if (brickInst.instanceColor) brickInst.instanceColor.needsUpdate = true;
    root.add(brickInst);

    // Recessed cement mortar core behind the staggered bricks so every mortar joint reads dark & deep
    const mortarCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.735, 0.742, 0.96, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x4a443e, roughness: 0.98, side: THREE.DoubleSide })
    );
    mortarCore.position.set(0, -0.42, 0);
    root.add(mortarCore);

    // 4. Moss & Damp Stain Patches clinging to the base and rim (InstancedMesh)
    const mossGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x3b5c2c, roughness: 0.96, metalness: 0.02 });
    const mossInst = new THREE.InstancedMesh(mossGeo, mossMat, 18);
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.14;
      const isRim = i >= 12;
      const my = isRim ? 0.06 : -0.84 + (i % 3) * 0.08;
      const mr = isRim ? 0.78 : 0.82;
      bDummy.position.set(Math.cos(ang) * mr, my, Math.sin(ang) * mr);
      bDummy.scale.set(1.2 + (i % 3) * 0.35, 0.45, 0.75);
      bDummy.rotation.set(0, -ang, 0);
      bDummy.updateMatrix();
      mossInst.setMatrixAt(i, bDummy.matrix);
    }
    mossInst.instanceMatrix.needsUpdate = true;
    root.add(mossInst);

    // 5. Deep Shimmering Contaminated Water inside the Brick Well (Concentric Ripples + Turbid Attenuation)
    const wellWater = createWaterSurface({
      shape: 'circle',
      radius: 0.67,
      segments: IS_MOBILE ? 18 : 26,
      deepColor: 0x2e1209,
      shallowColor: 0x8f3a1c,
      foamColor: 0xd98a52,
      opacity: 0.94,
      waveAmp: 0.022,
      waveFreq: 6.4,
      waveSpeed: 1.75,
      mode: 'concentric',
    });
    wellWater.mesh.position.set(0, -0.26, 0);
    root.add(wellWater.mesh);

    // 6. Old Weathered PVC Suction Pipe + Rural Mini-Pump resting solidly on the cement apron
    const pvcMat = new THREE.MeshStandardMaterial({ color: 0x9aa4a8, roughness: 0.52, metalness: 0.08 });
    const pvcDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.72, 14), pvcMat);
    pvcDrop.position.set(-0.46, 0.05, 0.22);
    const pvcTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.58, 14), pvcMat);
    pvcTop.rotation.z = Math.PI / 2;
    pvcTop.position.set(-0.74, 0.41, 0.22);
    const pvcOut = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.24, 14), pvcMat);
    pvcOut.position.set(-1.02, -0.21, 0.22);
    const pvcElbow1 = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), pvcMat);
    pvcElbow1.position.set(-0.46, 0.41, 0.22);
    const pvcElbow2 = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), pvcMat);
    pvcElbow2.position.set(-1.02, 0.41, 0.22);
    const footValve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.14, 12), fern.brass);
    footValve.position.set(-0.46, -0.22, 0.22);
    // Small weathered household electric pump on the apron connected to PVC pipe
    const miniPump = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.18, 0.2, 2, 0.03), new THREE.MeshStandardMaterial({ color: 0x3b5968, roughness: 0.72, metalness: 0.55 }));
    miniPump.position.set(-1.02, -0.82, 0.22);
    root.add(pvcDrop, pvcTop, pvcOut, pvcElbow1, pvcElbow2, footValve, miniPump);

    // 7. Rustic Weathered Wood & Rusted-Iron Pulley Frame grounded solidly on the apron (x = ±0.90) + Swaying Bucket
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, map: soilPBR.map, roughness: 0.94 });
    const rustIronMat = new THREE.MeshStandardMaterial({ color: 0x593626, roughness: 0.82, metalness: 0.55 });
    [-0.9, 0.9].forEach((x) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 2.04, 10), woodMat);
      post.position.set(x, 0.12, -0.05);
      root.add(post);
    });
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 2.02, 12), rustIronMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 1.12, -0.05);
    const pulleyWheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 10, 20), rustIronMat);
    pulleyWheel.rotation.y = Math.PI / 2;
    pulleyWheel.position.set(0.08, 1.12, -0.05);
    root.add(crossbar, pulleyWheel);

    const bucketPivot = new THREE.Group();
    bucketPivot.position.set(0.08, 1.02, -0.05);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8), new THREE.MeshStandardMaterial({ color: 0xa8926d, roughness: 0.95 }));
    rope.position.y = -0.31;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.28, 16), rustIronMat);
    bucket.position.y = -0.72;
    const bucketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 8, 18, Math.PI), fern.brushedAlu);
    bucketHandle.position.y = -0.58;
    bucketPivot.add(rope, bucket, bucketHandle);
    root.add(bucketPivot);

    addContactShadow(root, -1.23, 2.35, 0.64);
    root.userData.update = (t) => {
      wellWater.update(t);
      puddle.update(t);
      bucketPivot.rotation.z = Math.sin(t * 1.15) * 0.065;
    };
  } else {
    /* =========================================================================
     * RIGHT (AFTER): REAL-WORLD INDUSTRIAL WATER TREATMENT PLANT (Nhà Máy Nước Sạch)
     *   1. Clarifier / Sedimentation Tank + V-Notch Weir + Overhead Catwalk & Handrails
     *   2. Row of 3 Vertical Pressure Filters + Logical Pipe Manifold + Color-Coded Valves
     *   3. Concrete Operator Pump House (Louvered Vents) + Centrifugal Pump + Stainless Storage Tank
     * ========================================================================= */
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: 0xbcd8e0,
      map: metalPBR.map,
      normalMap: metalPBR.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: metalPBR.roughnessMap,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.35,
      envMapIntensity: 1.75,
    });
    const vesselCoatMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d4d63,
      roughness: 0.36,
      metalness: 0.68,
      clearcoat: 0.45,
      envMapIntensity: 1.5,
    });
    const concreteWallMat = new THREE.MeshStandardMaterial({
      color: 0x8b989e,
      map: concretePBR.map,
      normalMap: concretePBR.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: concretePBR.roughnessMap,
      roughness: 0.86,
    });
    const blueCleanPipeMat = new THREE.MeshStandardMaterial({
      color: 0x1f9be0,
      emissive: 0x0a5b82,
      emissiveIntensity: 0.55,
      metalness: 0.5,
      roughness: 0.24,
    });
    const rawPipeMat = new THREE.MeshStandardMaterial({ color: 0x5c6b73, metalness: 0.72, roughness: 0.36 });
    const valveRedMat = new THREE.MeshStandardMaterial({ color: 0xe84c2e, emissive: 0x4d1208, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.45 });
    const valveBlueMat = new THREE.MeshStandardMaterial({ color: 0x2fd0e0, emissive: 0x0c5966, emissiveIntensity: 0.5, roughness: 0.26, metalness: 0.45 });

    // --- 1. CLARIFIER / SEDIMENTATION TANK (Solid DoubleSide walls, zero see-through bugs!) ---
    const clX = -1.04, clZ = 0.16;
    const clarifierWallMat = concreteWallMat.clone();
    clarifierWallMat.side = THREE.DoubleSide;
    const clarifierWall = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.62, 36, 1, true), clarifierWallMat);
    clarifierWall.position.set(clX, -0.68, clZ);
    const clarifierRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 36), concreteWallMat);
    clarifierRim.rotation.x = Math.PI / 2;
    clarifierRim.position.set(clX, -0.37, clZ);
    const clarifierFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.08, 32), concreteWallMat);
    clarifierFloor.position.set(clX, -0.96, clZ);
    root.add(clarifierWall, clarifierRim, clarifierFloor);

    // Sawtooth V-Notch Overflow Weir (Máng thu nước răng cưa) via InstancedMesh (24 stainless teeth)
    const weirCount = 24;
    const weirGeo = new THREE.ConeGeometry(0.036, 0.08, 3);
    const weirInst = new THREE.InstancedMesh(weirGeo, steelMat, weirCount);
    const wDummy = new THREE.Object3D();
    for (let i = 0; i < weirCount; i++) {
      const a = (i / weirCount) * Math.PI * 2;
      wDummy.position.set(clX + Math.cos(a) * 0.54, -0.43, clZ + Math.sin(a) * 0.54);
      wDummy.rotation.set(0, -a, Math.PI);
      wDummy.updateMatrix();
      weirInst.setMatrixAt(i, wDummy.matrix);
    }
    weirInst.instanceMatrix.needsUpdate = true;
    root.add(weirInst);

    // Animated Clarifier Water overflowing radially toward the V-Notch Weir!
    const clarifierWater = createWaterSurface({
      shape: 'circle',
      radius: 0.58,
      segments: IS_MOBILE ? 18 : 26,
      deepColor: 0x0d5c73,
      shallowColor: 0x2fd0e0,
      foamColor: 0xe6ffff,
      opacity: 0.92,
      waveAmp: 0.018,
      waveFreq: 6.2,
      waveSpeed: 2.3,
      mode: 'weir',
    });
    clarifierWater.mesh.position.set(clX, -0.44, clZ);
    root.add(clarifierWater.mesh);

    // Overhead Steel Catwalk Bridge + Safety Handrails + Center Clarifier Drive Motor
    const bridgeDeck = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.05, 0.22, 2, 0.01), fern.powderMetal);
    bridgeDeck.position.set(clX, -0.26, clZ);
    const driveBox = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.16, 0.18, 2, 0.02), fern.brass);
    driveBox.position.set(clX, -0.15, clZ);
    root.add(bridgeDeck, driveBox);

    [-0.1, 0.1].forEach((rz) => {
      const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 8), fern.brushedAlu);
      topRail.rotation.z = Math.PI / 2;
      topRail.position.set(clX, -0.08, clZ + rz);
      root.add(topRail);
      [-0.58, -0.2, 0.2, 0.58].forEach((px) => {
        const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 8), fern.brushedAlu);
        stanchion.position.set(clX + px, -0.17, clZ + rz);
        root.add(stanchion);
      });
    });

    // --- 2. ROW OF 3 VERTICAL INDUSTRIAL PRESSURE FILTERS (Center x = -0.18, 0.22, 0.62, z = -0.38) ---
    const filterXs = [-0.18, 0.22, 0.62];
    const filterZ = -0.38;
    const flangePositions = [];
    const boltPositions = [];

    filterXs.forEach((fx) => {
      // Vertical powder-coated pressure shell + top/bottom hemispherical domes
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.84, 24), vesselCoatMat);
      shell.position.set(fx, -0.22, filterZ);
      const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), vesselCoatMat);
      topDome.position.set(fx, 0.2, filterZ);
      const botDome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), vesselCoatMat);
      botDome.position.set(fx, -0.64, filterZ);
      root.add(shell, topDome, botDome);

      // Bolted Top Manhole Hatch + 4 brass bolts
      const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 16), fern.brass);
      manhole.position.set(fx, 0.39, filterZ);
      root.add(manhole);
      boltPositions.push([fx + 0.06, 0.42, filterZ], [fx - 0.06, 0.42, filterZ]);

      // 3 Steel I-Beam/Channel Support Legs
      [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((a) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.032), fern.powderMetal);
        leg.position.set(fx + Math.cos(a) * 0.13, -0.78, filterZ + Math.sin(a) * 0.13);
        root.add(leg);
      });

      // Front Pressure Gauge Dial
      const gDial = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 16), steelMat);
      gDial.rotation.x = Math.PI / 2;
      gDial.position.set(fx, 0.08, filterZ + 0.185);
      const gFace = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), new THREE.MeshBasicMaterial({ color: 0xcffaff }));
      gFace.position.set(fx, 0.08, filterZ + 0.199);
      root.add(gDial, gFace);

      // Vertical inlet stub connecting upper feedHeader directly into each pressure vessel
      const inStub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 10), rawPipeMat);
      inStub.rotation.x = Math.PI / 2;
      inStub.position.set(fx, 0.24, filterZ + 0.09);
      root.add(inStub);

      // Vertical riser branch from each vessel down to the blue clean-water manifold
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 12), blueCleanPipeMat);
      branch.position.set(fx, -0.58, filterZ + 0.26);
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 12), blueCleanPipeMat);
      stub.rotation.x = Math.PI / 2;
      stub.position.set(fx, -0.32, filterZ + 0.19);
      root.add(branch, stub);

      // Color-coded valve handwheels: Orange/Red control valve (top inlet) + Blue clean-water valve (lower outlet)
      const redWheel = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 16), valveRedMat);
      redWheel.position.set(fx, 0.24, filterZ + 0.23);
      const blueWheel = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 16), valveBlueMat);
      blueWheel.position.set(fx, -0.56, filterZ + 0.31);
      root.add(redWheel, blueWheel);

      flangePositions.push([fx, -0.84, filterZ + 0.26]);
    });

    // Logical Interconnected Pipe Manifolds (100% Connected: Clarifier -> Filters -> Booster Pump -> Storage Tank)
    const clarifierRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.86, 14), rawPipeMat);
    clarifierRiser.position.set(-0.78, -0.19, filterZ + 0.16);
    const clarifierElbow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), fern.brass);
    clarifierElbow.position.set(-0.78, 0.24, filterZ + 0.16);
    const clarifierTap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.38, 12), rawPipeMat);
    clarifierTap.rotation.x = Math.PI / 2;
    clarifierTap.position.set(-0.78, -0.62, filterZ + 0.34);

    const feedHeader = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.44, 14), rawPipeMat);
    feedHeader.rotation.z = Math.PI / 2;
    feedHeader.position.set(-0.06, 0.24, filterZ + 0.16);

    const cleanHeader = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.38, 16), blueCleanPipeMat);
    cleanHeader.rotation.z = Math.PI / 2;
    cleanHeader.position.set(0.51, -0.84, filterZ + 0.26);

    // Flanged Pump Branch connecting cleanHeader (z=-0.12) forward to Booster Pump (x=0.18, z=0.44)
    const pumpBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.56, 14), blueCleanPipeMat);
    pumpBranch.rotation.x = Math.PI / 2;
    pumpBranch.position.set(0.08, -0.82, 0.16);

    const backwashHeader = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 12), fern.brass);
    backwashHeader.rotation.z = Math.PI / 2;
    backwashHeader.position.set(0.22, -0.68, filterZ - 0.24);
    root.add(clarifierRiser, clarifierElbow, clarifierTap, feedHeader, cleanHeader, pumpBranch, backwashHeader);

    // Cutaway Transparent Sight-Pipe Section with Animated Clean-Water Flow Pulses!
    const sightGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.92, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xdffbff, transparent: true, opacity: 0.34, roughness: 0.05, clearcoat: 1.0 })
    );
    sightGlass.rotation.z = Math.PI / 2;
    sightGlass.position.set(0.22, -0.84, filterZ + 0.26);
    root.add(sightGlass);

    const pipePulseCount = 12;
    const pipePulseInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x9cf8ff }),
      pipePulseCount
    );
    root.add(pipePulseInst);

    // Flanges on manifold joints
    flangePositions.forEach(([fx, fy, fz]) => {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 14), fern.brass);
      fl.rotation.z = Math.PI / 2;
      fl.position.set(fx, fy, fz);
      root.add(fl);
    });
    addInstancedBolts(root, boltPositions, fern.brushedAlu, 0.018);

    // --- 3. OPERATOR PUMP HOUSE (Louvered Vents + Centrifugal Pump) & STAINLESS STORAGE TANK (Right) ---
    // Operator Pump House (Front-Right x = 0.88, z = 0.42)
    const houseX = 0.88, houseZ = 0.44;
    const houseBody = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.56, 0.64, 2, 0.02), concreteWallMat);
    houseBody.position.set(houseX, -0.71, houseZ);
    const houseRoof = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.07, 0.74, 2, 0.015), fern.powderMetal);
    houseRoof.position.set(houseX, -0.4, houseZ);
    houseRoof.rotation.x = 0.08;
    // Control window with subtle cyan telemetry glow
    const ctrlWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), fern.cyanLED);
    ctrlWindow.position.set(houseX - 0.18, -0.66, houseZ + 0.325);
    root.add(houseBody, houseRoof, ctrlWindow);

    // Louvered Ventilation Shutters (Cửa chớp thông gió) via InstancedMesh (5 angled slats)
    const slatGeo = new THREE.BoxGeometry(0.24, 0.022, 0.03);
    const louverInst = new THREE.InstancedMesh(slatGeo, fern.brushedAlu, 5);
    for (let i = 0; i < 5; i++) {
      wDummy.position.set(houseX + 0.18, -0.76 + i * 0.048, houseZ + 0.325);
      wDummy.rotation.set(0.45, 0, 0);
      wDummy.updateMatrix();
      louverInst.setMatrixAt(i, wDummy.matrix);
    }
    louverInst.instanceMatrix.needsUpdate = true;
    root.add(louverInst);

    // Industrial Centrifugal Booster Pump on Concrete Plinth (between filters and pump house)
    const pumpX = 0.18, pumpZ = 0.44;
    const pumpPlinth = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.12, 0.36, 2, 0.02), concreteWallMat);
    pumpPlinth.position.set(pumpX, -0.93, pumpZ);
    const pumpMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 18), fern.brushedAlu);
    pumpMotor.rotation.z = Math.PI / 2;
    pumpMotor.position.set(pumpX + 0.06, -0.77, pumpZ);
    const pumpVolute = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.09, 18), blueCleanPipeMat);
    pumpVolute.rotation.x = Math.PI / 2;
    pumpVolute.position.set(pumpX - 0.1, -0.77, pumpZ);
    const statusBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), fern.emeraldLED);
    statusBeacon.position.set(houseX + 0.36, -0.32, houseZ - 0.2);
    root.add(pumpPlinth, pumpMotor, pumpVolute, statusBeacon);

    // Large Stainless Clean-Water Storage Tank (Back-Right x = 1.18, z = -0.28) + Maintenance Ladder + Cutaway Water Level
    const tankX = 1.18, tankZ = -0.28;
    const storageTank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.38, 32), steelMat);
    storageTank.position.set(tankX, -0.28, tankZ);
    const storageDome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
    storageDome.position.set(tankX, 0.41, tankZ);
    root.add(storageTank, storageDome);

    [-0.62, -0.18, 0.22].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.015, 8, 32), fern.brass);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(tankX, ry, tankZ);
      root.add(rib);
    });

    // Illuminated Glass Sight-Gauge Strip on the front of the Storage Tank showing live clean water level
    const gaugeBack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.96, 0.03), fern.powderMetal);
    gaugeBack.position.set(tankX - 0.08, -0.28, tankZ + 0.375);
    const gaugeWater = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.78, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x2fd0e0, emissive: 0x1ac4d6, emissiveIntensity: 1.05, roughness: 0.12 })
    );
    gaugeWater.position.set(tankX - 0.08, -0.35, tankZ + 0.385);
    root.add(gaugeBack, gaugeWater);

    // Maintenance Ladder with 8 Rungs + Safety Cage Hoops on front-right of Storage Tank
    const rungInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.018, 0.018), fern.brass, 8);
    for (let i = 0; i < 8; i++) {
      wDummy.position.set(tankX + 0.14, -0.84 + i * 0.175, tankZ + 0.39);
      wDummy.rotation.set(0, 0.32, 0);
      wDummy.updateMatrix();
      rungInst.setMatrixAt(i, wDummy.matrix);
    }
    rungInst.instanceMatrix.needsUpdate = true;
    root.add(rungInst);

    addContactShadow(root, -1.23, 2.55, 0.68);

    const pDummy = new THREE.Object3D();
    root.userData.update = (t) => {
      clarifierWater.update(t);
      // Animate clean water flow pulses gliding through the sight-glass manifold into the pump & storage tank
      for (let i = 0; i < pipePulseCount; i++) {
        const phase = (t * 0.62 + i / pipePulseCount) % 1;
        pDummy.position.set(-0.22 + phase * 1.18, -0.84, filterZ + 0.26);
        pDummy.scale.set(1.4, 0.75, 0.75);
        pDummy.updateMatrix();
        pipePulseInst.setMatrixAt(i, pDummy.matrix);
      }
      pipePulseInst.instanceMatrix.needsUpdate = true;
      // Gentle stable breathing water level inside storage tank sight-gauge
      const lvl = 0.88 + Math.sin(t * 1.1) * 0.06;
      gaugeWater.scale.y = lvl;
      gaugeWater.position.y = -0.74 + lvl * 0.39;
    };
  }

  return root;
}

async function bootCompare3D() {
  const host = document.getElementById('g1-compare-3d');
  const slider = document.getElementById('g1-ba-slider');
  if (!host || !supportsWebGL()) return;

  let width = host.clientWidth || 640;
  let height = host.clientHeight || 360;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.setScissorTest(true);
  host.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
  camera.position.set(0, 0.78, 6.25);
  camera.lookAt(0, -0.05, 0);

  const sceneBefore = new THREE.Scene();
  sceneBefore.background = new THREE.Color('#130b09');
  const disposeHDRIB = loadStudioHDRI(renderer, sceneBefore);
  const keyB = new THREE.DirectionalLight(0xffdec2, 2.3);
  keyB.position.set(4, 6, 5);
  sceneBefore.add(keyB, new THREE.AmbientLight(0xffb894, 0.72));
  const rimB = new THREE.PointLight(0xff5a4f, 8, 16);
  rimB.position.set(-3, 2, -2);
  sceneBefore.add(rimB);

  const sceneAfter = new THREE.Scene();
  sceneAfter.background = new THREE.Color('#071218');
  const disposeHDRIA = loadStudioHDRI(renderer, sceneAfter);
  const keyA = new THREE.DirectionalLight(0xe6fdff, 2.4);
  keyA.position.set(4, 6, 5);
  sceneAfter.add(keyA, new THREE.AmbientLight(0x9bd7e2, 0.78));
  const rimA = new THREE.PointLight(0x2fd0e0, 9, 16);
  rimA.position.set(-3, 2, -2);
  sceneAfter.add(rimA);

  const customStation = await loadOptionalGLB('station', 2.8);

  // Build all 3 completely distinct scenario pairs
  const pairs = [
    { before: buildVesselPair(false), after: buildVesselPair(true) },
    { before: buildSandIronTankPair(false), after: buildSandIronTankPair(true) },
    { before: buildWellToStationPair(false), after: customStation || buildWellToStationPair(true) },
  ];

  pairs.forEach((p, idx) => {
    p.before.visible = idx === 0;
    p.after.visible = idx === 0;
    sceneBefore.add(p.before);
    sceneAfter.add(p.after);
  });

  let activePair = 0;
  document.querySelectorAll('[data-matrix-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activePair = Number(btn.dataset.matrixIdx) || 0;
      pairs.forEach((p, i) => {
        p.before.visible = i === activePair;
        p.after.visible = i === activePair;
      });
    });
  });

  let splitRatio = slider ? Number(slider.value) / 100 : 0.54;
  if (slider) {
    slider.addEventListener('input', () => {
      splitRatio = Math.max(0.05, Math.min(0.95, Number(slider.value) / 100));
    });
  }

  let isVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    }, { threshold: 0.05 }).observe(host);
  }

  const ro = new ResizeObserver(() => {
    width = host.clientWidth || 640;
    height = host.clientHeight || 360;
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

    const t = clock.getElapsedTime();
    const rotY = REDUCED_MOTION ? 0.35 : Math.sin(t * 0.45) * 0.42;
    const p = pairs[activePair];
    p.before.rotation.set(0.14, rotY, 0);
    p.after.rotation.set(0.14, rotY, 0);
    if (!REDUCED_MOTION) {
      if (p.before.userData.update) p.before.userData.update(t);
      if (p.after.userData.update) p.after.userData.update(t);
    }

    const splitX = Math.floor(width * splitRatio);
    renderer.setViewport(0, 0, width, height);
    renderer.setScissor(0, 0, splitX, height);
    renderer.render(sceneBefore, camera);

    renderer.setScissor(splitX, 0, width - splitX, height);
    renderer.render(sceneAfter, camera);
  };
  render();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    disposeHDRIB();
    disposeHDRIA();
    renderer.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootCompare3D);
} else {
  bootCompare3D();
}

/**
 * ASENSE "Fern" Cinematic 3D Documentary Core (asense-pbr.js)
 * - Real 1K Studio HDRI (RGBELoader + PMREMGenerator)
 * - Poly Haven 1K PBR Texture Packs + Procedural Micro-Imperfection Roughness/Scratch Maps
 * - Fern Kitbashing Helpers (RoundedBoxGeometry, InstancedMesh Bolts, SMD Chips, Cooling Fins, Pipe Flanges)
 * - Soft ContactShadow Disc + Atmospheric Dust Motes
 * - Cinematic EffectComposer (UnrealBloomPass + Custom Vignette & Micro Film-Grain ShaderPass)
 * - GLTFLoader + DRACOLoader drop-in support (/public/models/)
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export { RoundedBoxGeometry };

const texLoader = new THREE.TextureLoader();
const rgbeLoader = new RGBELoader();

const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
gltfLoader.setDRACOLoader(dracoLoader);

const textureCache = new Map();
let manifestPromise = null;

/* ============================================================================
 * 1. STUDIO HDRI + PROCEDURAL IMPERFECTION & PBR TEXTURE SETS
 * ========================================================================== */

export function loadStudioHDRI(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const fallbackTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = fallbackTex;

  let hdrEnv = null;
  rgbeLoader.load(
    '/public/textures/studio_1k.hdr',
    (hdrTex) => {
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      hdrEnv = pmrem.fromEquirectangular(hdrTex).texture;
      scene.environment = hdrEnv;
      hdrTex.dispose();
      fallbackTex.dispose();
    },
    undefined,
    () => {}
  );

  return () => {
    if (hdrEnv) hdrEnv.dispose();
    else fallbackTex.dispose();
    pmrem.dispose();
  };
}

export function getPBRSet(name, repeatX = 1, repeatY = 1) {
  const key = `${name}:${repeatX}:${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const prep = (url, isSRGB) => {
    const t = texLoader.load(url);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const set = {
    map: prep(`/public/textures/${name}_albedo.jpg`, true),
    normalMap: prep(`/public/textures/${name}_normal.jpg`, false),
    roughnessMap: prep(`/public/textures/${name}_rough.jpg`, false),
  };
  textureCache.set(key, set);
  return set;
}

/**
 * Procedural Surface Imperfection Map (matte powder-coat grain + fine micro-scratches)
 */
export function getImperfectionTexture() {
  if (textureCache.has('imperfection')) return textureCache.get('imperfection');

  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, size, size);

  // Powder-coat subtle grain speckles
  for (let i = 0; i < 4200; i++) {
    const v = 115 + ((i * 37) % 68);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((i * 197) % size, (i * 313) % size, 2, 2);
  }
  // Fine brushed & edge micro-scratches
  ctx.strokeStyle = 'rgba(220, 220, 220, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 85; i++) {
    const x = (i * 131) % size;
    const y = (i * 227) % size;
    const len = 18 + (i % 55);
    const ang = ((i * 47) % 360) * (Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  textureCache.set('imperfection', tex);
  return tex;
}

export function getPCBTextureSet() {
  if (textureCache.has('pcb:1:1')) return textureCache.get('pcb:1:1');

  const size = 1024;
  const colCanvas = document.createElement('canvas');
  const metCanvas = document.createElement('canvas');
  colCanvas.width = metCanvas.width = size;
  colCanvas.height = metCanvas.height = size;
  const cCtx = colCanvas.getContext('2d');
  const mCtx = metCanvas.getContext('2d');

  cCtx.fillStyle = '#071218';
  cCtx.fillRect(0, 0, size, size);
  mCtx.fillStyle = '#181818';
  mCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 72; i++) {
    const x0 = (i % 9) * 112 + 18;
    const y0 = Math.floor(i / 9) * 124 + 20;
    const x1 = x0 + ((i % 3) - 1) * 84 + 54;
    const y1 = y0 + 48;

    cCtx.strokeStyle = i % 4 === 0 ? '#2fd0e0' : '#1b505e';
    cCtx.lineWidth = i % 3 === 0 ? 4 : 2;
    cCtx.beginPath();
    cCtx.moveTo(x0, y0);
    cCtx.lineTo(x1, y0);
    cCtx.lineTo(x1, y1);
    cCtx.stroke();

    mCtx.strokeStyle = '#ececec';
    mCtx.lineWidth = i % 3 === 0 ? 5 : 3;
    mCtx.beginPath();
    mCtx.moveTo(x0, y0);
    mCtx.lineTo(x1, y0);
    mCtx.lineTo(x1, y1);
    mCtx.stroke();

    cCtx.fillStyle = '#d4aa5a';
    cCtx.beginPath();
    cCtx.arc(x1, y1, 6, 0, Math.PI * 2);
    cCtx.fill();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const metalnessMap = new THREE.CanvasTexture(metCanvas);
  metalnessMap.wrapS = metalnessMap.wrapT = THREE.RepeatWrapping;
  metalnessMap.anisotropy = 4;

  const set = { map, metalnessMap, bumpMap: metalnessMap };
  textureCache.set('pcb:1:1', set);
  return set;
}

/**
 * Procedural Traditional Terracotta Brick + Deep Recessed Mortar + Moss/Damp PBR Set
 */
export function getBrickTextureSet(repeatX = 2, repeatY = 2) {
  const key = `brick:${repeatX}:${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 512;
  const colC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  colC.width = bumpC.width = roughC.width = size;
  colC.height = bumpC.height = roughC.height = size;
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  // Deep recessed cement mortar background
  cCtx.fillStyle = '#5a534c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 7;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const seed = (r * 31 + (c + 2) * 17) % 100;
      const x = c * colW + offset + mortar * 0.5;
      const y = r * rowH + mortar * 0.5;
      const w = colW - mortar;
      const h = rowH - mortar;

      // Natural kiln-fired brick color variation (terracotta, burnt sienna, weathered brown)
      const red = 138 + (seed % 42);
      const grn = 58 + ((seed * 7) % 26);
      const blu = 40 + ((seed * 11) % 20);
      cCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      cCtx.fillRect(x, y, w, h);

      // Subtle dark mineral speckles & chipped brick corner
      for (let s = 0; s < 14; s++) {
        const sx = x + ((seed * 19 + s * 43) % Math.max(4, Math.floor(w - 4)));
        const sy = y + ((seed * 13 + s * 29) % Math.max(4, Math.floor(h - 4)));
        cCtx.fillStyle = s % 3 === 0 ? 'rgba(42,24,18,0.38)' : 'rgba(210,140,108,0.22)';
        cCtx.fillRect(sx, sy, 4, 3);
      }
      if (seed % 7 === 0) {
        cCtx.fillStyle = '#4e4740';
        cCtx.fillRect(x, y, 8, 7);
      }

      // Elevated brick face in bump map + subtle pitted surface
      bCtx.fillStyle = `rgb(${195 + (seed % 40)},${195 + (seed % 40)},${195 + (seed % 40)})`;
      bCtx.fillRect(x + 1, y + 1, w - 2, h - 2);
      rCtx.fillStyle = `rgb(${185 + (seed % 45)},${185 + (seed % 45)},${185 + (seed % 45)})`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  // Moss patches & damp moisture stains near bottom/top edges
  for (let i = 0; i < 28; i++) {
    const mx = (i * 89) % size;
    const my = i < 18 ? size - 24 - ((i * 37) % 110) : (i * 29) % 72;
    const rad = 16 + (i % 24);
    const g = cCtx.createRadialGradient(mx, my, 2, mx, my, rad);
    if (i % 2 === 0) {
      g.addColorStop(0, 'rgba(46, 78, 38, 0.72)');
      g.addColorStop(1, 'rgba(46, 78, 38, 0)');
    } else {
      g.addColorStop(0, 'rgba(28, 34, 24, 0.55)');
      g.addColorStop(1, 'rgba(28, 34, 24, 0)');
    }
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(mx, my, rad, 0, Math.PI * 2);
    cCtx.fill();

    // Damp patches are slightly glossier (darker in roughness map)
    const rg = rCtx.createRadialGradient(mx, my, 2, mx, my, rad);
    rg.addColorStop(0, 'rgba(70, 70, 70, 0.65)');
    rg.addColorStop(1, 'rgba(70, 70, 70, 0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(mx, my, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  const wrap = (canvas, isSRGB) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 4;
    if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const set = {
    map: wrap(colC, true),
    bumpMap: wrap(bumpC, false),
    roughnessMap: wrap(roughC, false),
  };
  textureCache.set(key, set);
  return set;
}

/**
 * Shared Physical Animated Water Surface (Vertex Ripples + Concentric/Directional Flow + Fresnel + Attenuation)
 */
export function createWaterSurface({
  shape = 'circle',
  radius = 0.65,
  width = 2.2,
  depth = 1.2,
  segments = 28,
  deepColor = 0x0a4f63,
  shallowColor = 0x2fd0e0,
  foamColor = 0xdffbff,
  opacity = 0.88,
  waveAmp = 0.024,
  waveFreq = 7.0,
  waveSpeed = 2.2,
  mode = 'concentric', // 'concentric' | 'flowX' | 'weir'
} = {}) {
  const geo = shape === 'rect'
    ? new THREE.PlaneGeometry(width, depth, segments, Math.max(12, Math.floor(segments * 0.6)))
    : new THREE.PlaneGeometry(radius * 2, radius * 2, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const modeId = mode === 'flowX' ? 1.0 : mode === 'weir' ? 2.0 : 0.0;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(deepColor) },
      uShallowColor: { value: new THREE.Color(shallowColor) },
      uFoamColor: { value: new THREE.Color(foamColor) },
      uOpacity: { value: opacity },
      uWaveAmp: { value: waveAmp },
      uWaveFreq: { value: waveFreq },
      uWaveSpeed: { value: waveSpeed },
      uRadius: { value: shape === 'circle' ? radius : 999.0 },
      uMode: { value: modeId },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform float uWaveFreq;
      uniform float uWaveSpeed;
      uniform float uMode;
      varying vec2 vPosXZ;
      varying float vElev;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vec3 p = position;
        float r = length(p.xz);
        float w = 0.0;
        if (uMode < 0.5) {
          // Concentric ripples + gentle cross-chop
          w = sin(r * uWaveFreq * 2.1 - uTime * uWaveSpeed) * 0.62
            + cos(p.x * uWaveFreq * 1.1 + p.z * uWaveFreq * 0.9 + uTime * uWaveSpeed * 0.8) * 0.38;
        } else if (uMode < 1.5) {
          // Directional flow along +X (aquifer / pipe / channel)
          w = sin(p.x * uWaveFreq - uTime * uWaveSpeed * 1.35) * 0.65
            + cos(p.z * uWaveFreq * 1.4 + uTime * uWaveSpeed * 0.7) * 0.35;
        } else {
          // Outward radial overflow toward circular clarifier weir
          w = sin(r * uWaveFreq * 2.4 - uTime * uWaveSpeed * 1.4) * 0.7
            + sin(atan(p.z, p.x) * 8.0 + uTime * 1.5) * 0.3;
        }
        p.y += w * uWaveAmp;
        vElev = w;
        vPosXZ = position.xz;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        // Analytical tilted normal approximation for crisp specular shimmer
        float nx = -cos(p.x * uWaveFreq + uTime * uWaveSpeed) * uWaveAmp * 4.5;
        float nz = -sin(p.z * uWaveFreq - uTime * uWaveSpeed) * uWaveAmp * 4.5;
        vNormalW = normalize(mat3(modelMatrix) * normalize(vec3(nx, 1.0, nz)));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform float uOpacity;
      uniform float uRadius;
      uniform float uMode;
      varying vec2 vPosXZ;
      varying float vElev;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        float dist = length(vPosXZ);
        if (uRadius < 500.0 && dist > uRadius) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(vec3(0.45, 0.85, 0.55));
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 42.0);

        float crest = smoothstep(-0.4, 0.9, vElev);
        vec3 col = mix(uDeepColor, uShallowColor, crest * 0.65 + fresnel * 0.45);

        // Edge foam ring for clarifier weir or meniscus shimmer
        if (uMode > 1.5 && uRadius < 500.0) {
          float weirFoam = smoothstep(uRadius * 0.82, uRadius * 0.98, dist);
          col = mix(col, uFoamColor, weirFoam * 0.68);
        } else {
          col += uFoamColor * (spec * 0.72 + fresnel * 0.22);
        }

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  return {
    mesh,
    update(t) {
      mat.uniforms.uTime.value = t;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Shared Fern Documentary Material Library (Matte Powder-Coat, Brushed Alu, Machined Brass, Iridescent CMOS)
 */
export function createFernMaterials() {
  const metalPBR = getPBRSet('metal', 2, 2);
  const imp = getImperfectionTexture();
  const pcb = getPCBTextureSet();

  return {
    powderMetal: new THREE.MeshPhysicalMaterial({
      color: 0x151f26,
      roughnessMap: imp,
      bumpMap: imp,
      bumpScale: 0.012,
      roughness: 0.52,
      metalness: 0.78,
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
      envMapIntensity: 1.5,
    }),
    brushedAlu: new THREE.MeshPhysicalMaterial({
      color: 0x394f5c,
      map: metalPBR.map,
      normalMap: metalPBR.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: metalPBR.roughnessMap,
      roughness: 0.26,
      metalness: 0.94,
      envMapIntensity: 1.85,
    }),
    brass: new THREE.MeshPhysicalMaterial({
      color: 0xcfa252,
      roughnessMap: imp,
      bumpMap: imp,
      bumpScale: 0.008,
      roughness: 0.24,
      metalness: 0.94,
      envMapIntensity: 1.9,
    }),
    pcb: new THREE.MeshStandardMaterial({
      map: pcb.map,
      metalnessMap: pcb.metalnessMap,
      bumpMap: pcb.bumpMap,
      bumpScale: 0.024,
      roughness: 0.34,
      metalness: 0.76,
      envMapIntensity: 1.4,
    }),
    cmos: new THREE.MeshPhysicalMaterial({
      color: 0x102835,
      metalness: 0.85,
      roughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [220, 560],
      clearcoat: 1.0,
      envMapIntensity: 2.1,
    }),
    cyanLED: new THREE.MeshStandardMaterial({
      color: 0x7be3ee,
      emissive: 0x2fd0e0,
      emissiveIntensity: 1.85,
      roughness: 0.15,
    }),
    emeraldLED: new THREE.MeshStandardMaterial({
      color: 0x7ff5b8,
      emissive: 0x35d07f,
      emissiveIntensity: 1.85,
      roughness: 0.15,
    }),
    warnLED: new THREE.MeshStandardMaterial({
      color: 0xffa89e,
      emissive: 0xff5a4f,
      emissiveIntensity: 1.85,
      roughness: 0.15,
    }),
  };
}

/* ============================================================================
 * 2. INSTANCED KITBASHING HELPERS (Hex Bolts, SMD Chips, Cooling Fins, ContactShadow, Dust)
 * ========================================================================== */

export function addInstancedBolts(parent, positions, mat, radius = 0.032) {
  if (!positions.length) return null;
  const geo = new THREE.CylinderGeometry(radius, radius, radius * 0.85, 6);
  const inst = new THREE.InstancedMesh(geo, mat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
  return inst;
}

export function addCoolingFins(parent, count, startX, y, z, w, h, d, stepX, mat) {
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18);
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(startX + i * stepX, y, z);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
  return inst;
}

export function addContactShadow(parent, y = -1.35, radius = 2.4, opacity = 0.65) {
  if (!textureCache.has('contactShadow')) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    g.addColorStop(0, 'rgba(0,0,0,0.88)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    textureCache.set('contactShadow', new THREE.CanvasTexture(c));
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: textureCache.get('contactShadow'),
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

export function createDustMotes(count = 45, spreadX = 6, spreadY = 3.5, spreadZ = 4) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    const x = (((i * 73) % 100) / 100 - 0.5) * spreadX;
    const y = (((i * 137) % 100) / 100 - 0.5) * spreadY;
    const z = (((i * 199) % 100) / 100 - 0.5) * spreadZ;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    seeds.push({ x, y, z, sp: 0.25 + (i % 5) * 0.08 });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: 0xdff8ff,
      size: 0.036,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  return {
    points,
    update(t) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        arr[i * 3] = s.x + Math.sin(t * s.sp + i) * 0.14;
        arr[i * 3 + 1] = s.y + Math.cos(t * s.sp * 0.8 + i) * 0.12;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
    },
  };
}

/* ============================================================================
 * 3. CINEMATIC FERN POST-PROCESSING (Bloom + Vignette + Micro Film Grain)
 * ========================================================================== */

const FernVignetteGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.36 },
    uGrain: { value: 0.032 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float dist = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.85, 0.25, dist * (1.0 + uVignette));
      float grain = (hash(vUv * 512.0 + fract(uTime)) - 0.5) * uGrain;
      col.rgb = col.rgb * mix(1.0 - uVignette, 1.0, vig) + grain;
      gl_FragColor = col;
    }
  `,
};

export function createFernComposer(renderer, scene, camera, width, height, bloomStrength = 0.48) {
  if (renderer.shadowMap) {
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // Half-resolution Bloom buffer reduces GPU fill-rate & bandwidth by 75% with identical glow quality
  const bw = Math.max(1, Math.floor(width * 0.5));
  const bh = Math.max(1, Math.floor(height * 0.5));
  const bloom = new UnrealBloomPass(new THREE.Vector2(bw, bh), bloomStrength, 0.34, 0.8);
  composer.addPass(bloom);
  const filmPass = new ShaderPass(FernVignetteGrainShader);
  composer.addPass(filmPass);
  return { composer, bloom, filmPass };
}

/* ============================================================================
 * 3B. TRUE VIEWPORT CULLING (cancelAnimationFrame) & FULL GPU MEMORY DISPOSAL
 * ========================================================================== */

export function getOptimalDPR(isMobile = false) {
  return Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
}

/**
 * True Viewport Culling Loop:
 * Completely cancels requestAnimationFrame when the 3D host is scrolled offscreen or tab is hidden.
 */
export function createVisibilityLoop(hostEl, onFrame) {
  let rafId = 0;
  let isVisible = true;
  let destroyed = false;

  const stop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = () => {
    rafId = 0;
    if (destroyed || document.hidden || !isVisible) return;
    onFrame();
    if (!destroyed && !document.hidden && isVisible) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const start = () => {
    if (destroyed || document.hidden || !isVisible || rafId) return;
    rafId = requestAnimationFrame(tick);
  };

  let io = null;
  if (hostEl && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible) start();
        else stop();
      },
      { threshold: 0.02, rootMargin: '60px 0px' }
    );
    io.observe(hostEl);
  }

  const onVis = () => {
    if (document.hidden) stop();
    else start();
  };
  document.addEventListener('visibilitychange', onVis);

  start();

  return {
    start,
    stop,
    destroy() {
      destroyed = true;
      stop();
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}

/**
 * Thorough GPU memory cleanup on page navigation (disposes geometries, materials & forces WebGL context loss)
 */
export function disposeSceneAndRenderer(scene, renderer) {
  if (scene) {
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && typeof m.dispose === 'function') m.dispose();
        }
      }
    });
  }
  if (renderer) {
    renderer.dispose();
    if (typeof renderer.forceContextLoss === 'function') {
      try { renderer.forceContextLoss(); } catch {}
    }
  }
}

/* ============================================================================
 * 4. OPTIONAL GLB + DRACO DROP-IN LOADER (/public/models/)
 * ========================================================================== */

async function getModelManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch('/public/models/manifest.json')
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  }
  return manifestPromise;
}

export async function loadOptionalGLB(slotKey, targetSize = 2.4) {
  const manifest = await getModelManifest();
  const custom = window.ASENSE_GLB_MODELS || {};
  const url = custom[slotKey] || manifest[slotKey];
  if (!url || typeof url !== 'string') return null;

  try {
    const gltf = await gltfLoader.loadAsync(url);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = targetSize / (Math.max(size.x, size.y, size.z) || 1);
    root.scale.setScalar(scale);
    root.position.sub(center.multiplyScalar(scale));
    return root;
  } catch (err) {
    console.warn(`[ASENSE Fern] GLB fallback for "${slotKey}":`, err);
    return null;
  }
}

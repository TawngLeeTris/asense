/**
 * ASENSE Goal 03 — Interactive 3D Light Stream & Visual Leading Choreography
 * A luminous 3D knowledge conduit winds through 4 glowing milestone nodes in space:
 *   0: Inspiring Quote & Mission
 *   1: Cost Disruption Facts & Chart (< 25.000đ vs Lab/RO)
 *   2: Everyday Smartphone · 3-Minute Field Readiness
 *   3: Scalable Rural & NGO Community Deployment
 * Clicking steps (or Next/Prev) sends a glowing leading light pulse along the 3D spline
 * while smoothly gliding the 3D camera to frame each milestone node!
 */
import * as THREE from 'three';
import { loadStudioHDRI, createDustMotes } from '/script/asense-pbr.js';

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

const STEPS = [
  {
    kicker: 'CHẶNG 01 / 04 · SỨ MỆNH KHỞI NGUỒN',
    title: 'Công nghệ chỉ có ý nghĩa khi mọi gia đình đều chạm tới được.',
    quote: '“Người nông dân vùng xa xứng đáng kiểm tra nước giếng nhà mình với chi phí chỉ bằng một bữa sáng.”',
    fact: '> 95% tiết kiệm',
    desc: 'ASENSE phá bỏ rào cản tài chính để biến kiểm tra chất lượng nước giếng từ đặc quyền phòng thí nghiệm thành thói quen phổ cập.',
    img: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=800&q=80',
    chartMode: 'quote',
    nodePos: new THREE.Vector3(-4.2, 0.9, 0),
    camPos: new THREE.Vector3(-4.2, 1.3, 4.6),
    uPos: 0.04,
  },
  {
    kicker: 'CHẶNG 02 / 04 · FACTS & SO SÁNH CHI PHÍ',
    title: 'Dưới 25.000 VNĐ mỗi lần đo kép Asen & Sắt',
    quote: 'Giảm 20× chi phí so với xét nghiệm Lab UV-Vis/AAS (500.000–800.000đ) và 180× so với đầu tư máy lọc RO (4.500.000đ+).',
    fact: '< 25.000 VNĐ',
    desc: 'Mỗi hộ chỉ cần bổ sung đúng lượng vật liệu lọc sắt cần thiết thay vì mua hệ thống lọc đồng loạt tốn kém.',
    img: 'https://images.unsplash.com/photo-1581093588401-fbb62a02f120?auto=format&fit=crop&w=800&q=80',
    chartMode: 'cost',
    nodePos: new THREE.Vector3(-1.3, -0.7, -1.6),
    camPos: new THREE.Vector3(-1.3, -0.25, 3.1),
    uPos: 0.36,
  },
  {
    kicker: 'CHẶNG 03 / 04 · THIẾT BỊ SẴN CÓ TẠI NHÀ',
    title: '0 máy móc phụ · 3 phút có kết quả tại giếng',
    quote: 'Camera điện thoại phổ thông kết hợp Thẻ chuẩn màu ΔE < 1.2 thay thế hoàn toàn máy đo quang phổ cầm tay.',
    fact: '3 phút thực địa',
    desc: 'Không cần kỹ thuật viên, không phải chờ đợi gửi mẫu đi xa — mọi thao tác gói gọn trong 1 bức ảnh chụp tại chỗ.',
    img: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=800&q=80',
    chartMode: 'speed',
    nodePos: new THREE.Vector3(1.8, 0.85, -0.8),
    camPos: new THREE.Vector3(1.8, 1.25, 3.8),
    uPos: 0.68,
  },
  {
    kicker: 'CHẶNG 04 / 04 · NHÂN RỘNG CỘNG ĐỒNG',
    title: 'Đóng gói gọn nhẹ cho Trường học, Đoàn & NGO',
    quote: 'Một bộ kit nhỏ gọn có thể theo chân các đội tình nguyện tới hàng nghìn hộ dân Đồng bằng Sông Cửu Long.',
    fact: 'Quy mô cộng đồng',
    desc: 'Dữ liệu sau mỗi lần đo tự động đóng góp vào Bản đồ GIS, giúp tổ chức xã hội phân bổ nguồn lực chính xác tới điểm nóng đỏ.',
    img: 'https://images.unsplash.com/photo-1519692933481-e162a57d6721?auto=format&fit=crop&w=800&q=80',
    chartMode: 'impact',
    nodePos: new THREE.Vector3(4.5, -0.35, 0.4),
    camPos: new THREE.Vector3(4.5, 0.1, 4.9),
    uPos: 0.96,
  },
];

function bootGoal3LeadingStream() {
  const host = document.getElementById('g3-stream-3d');
  if (!host || !supportsWebGL()) return;

  let width = host.clientWidth || window.innerWidth;
  let height = host.clientHeight || 620;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
  camera.position.copy(STEPS[0].camPos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(DPR);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  host.appendChild(renderer.domElement);

  const disposeHDRI = loadStudioHDRI(renderer, scene);
  const dust = createDustMotes(IS_MOBILE ? 20 : 48, 12, 5, 5);
  scene.add(dust.points);

  const key = new THREE.DirectionalLight(0xe8fdff, 2.2);
  key.position.set(4, 8, 6);
  scene.add(key, new THREE.AmbientLight(0x8bcad6, 0.75));

  // 1. Flowing 3D Light Conduit Spline connecting all 4 milestone nodes
  const spline = new THREE.CatmullRomCurve3(STEPS.map((s) => s.nodePos));
  const conduitGeo = new THREE.TubeGeometry(spline, 96, 0.048, 12, false);
  const conduitMat = new THREE.MeshStandardMaterial({
    color: 0x2fd0e0,
    emissive: 0x0b7485,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    transparent: true,
    opacity: 0.72,
  });
  scene.add(new THREE.Mesh(conduitGeo, conduitMat));

  // 2. Four Glossy 3D Sculpted Milestone Droplet Crystals along the stream
  const nodeMeshes = STEPS.map((step, i) => {
    const geo = new THREE.OctahedronGeometry(0.42, 2);
    const mat = new THREE.MeshPhysicalMaterial({
      color: i === 3 ? 0x35d07f : 0x2fd0e0,
      emissive: i === 3 ? 0x0d5c34 : 0x0a5666,
      emissiveIntensity: i === 0 ? 1.15 : 0.45,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(step.nodePos);
    m.userData = { stepIdx: i };
    scene.add(m);
    return m;
  });

  // 3. Leading Light Pulse Comet + 48 Flowing Trail Particles along the spline
  const cometLight = new THREE.PointLight(0x7be3ee, 14, 10);
  scene.add(cometLight);
  const cometOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xe6ffff })
  );
  scene.add(cometOrb);

  const trailCount = IS_MOBILE ? 28 : 54;
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(trailCount * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trailPoints = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      color: 0x7be3ee,
      size: 0.1,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(trailPoints);

  // DOM HUD Sync
  const stepBtns = [...document.querySelectorAll('[data-g3-step]')];
  const prevBtn = document.getElementById('g3-prev');
  const nextBtn = document.getElementById('g3-next');
  const card = document.getElementById('g3-hud-card');
  const q = (sel) => document.querySelector(sel);

  let activeIdx = 0;
  let currentU = STEPS[0].uPos;
  let targetU = STEPS[0].uPos;
  const targetCam = STEPS[0].camPos.clone();
  const currentLook = STEPS[0].nodePos.clone();
  const targetLook = STEPS[0].nodePos.clone();

  const goStep = (idx) => {
    activeIdx = (idx + STEPS.length) % STEPS.length;
    const s = STEPS[activeIdx];
    targetU = s.uPos;
    targetCam.copy(s.camPos);
    targetLook.copy(s.nodePos);

    stepBtns.forEach((b, i) => {
      b.classList.toggle('is-active', i === activeIdx);
      b.setAttribute('aria-pressed', String(i === activeIdx));
    });

    nodeMeshes.forEach((m, i) => {
      m.material.emissiveIntensity = i === activeIdx ? 1.25 : 0.35;
    });

    if (card) {
      card.classList.remove('is-swapping');
      void card.offsetWidth;
      card.classList.add('is-swapping');
    }
    if (q('[data-g3-kicker]')) q('[data-g3-kicker]').textContent = s.kicker;
    if (q('[data-g3-title]')) q('[data-g3-title]').textContent = s.title;
    if (q('[data-g3-quote]')) q('[data-g3-quote]').textContent = s.quote;
    if (q('[data-g3-fact]')) q('[data-g3-fact]').textContent = s.fact;
    if (q('[data-g3-desc]')) q('[data-g3-desc]').textContent = s.desc;
    if (q('[data-g3-img]')) q('[data-g3-img]').src = s.img;

    document.querySelectorAll('[data-g3-chart]').forEach((el) => {
      el.hidden = el.dataset.g3Chart !== s.chartMode;
    });
  };

  stepBtns.forEach((b) => b.addEventListener('click', () => goStep(Number(b.dataset.g3Step))));
  if (prevBtn) prevBtn.addEventListener('click', () => goStep(activeIdx - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goStep(activeIdx + 1));

  // Allow direct clicking on any 3D milestone crystal
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  renderer.domElement.addEventListener('click', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(nodeMeshes, false);
    if (hits.length > 0 && typeof hits[0].object.userData.stepIdx === 'number') {
      goStep(hits[0].object.userData.stepIdx);
    }
  });

  goStep(0);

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
  const pt = new THREE.Vector3();
  let rafId = 0;

  const render = () => {
    rafId = requestAnimationFrame(render);
    if (document.hidden || !isVisible) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const damp = 1 - Math.exp(-dt * 5.2);

    // Smoothly glide camera & leading comet along the 3D path
    currentU = THREE.MathUtils.lerp(currentU, targetU, damp);
    spline.getPoint(Math.max(0.01, Math.min(0.99, currentU)), pt);
    cometOrb.position.copy(pt);
    cometLight.position.copy(pt);

    camera.position.lerp(targetCam, damp * 0.85);
    currentLook.lerp(targetLook, damp * 0.9);
    camera.lookAt(currentLook);

    // Gentle breathing rotation on milestone crystals
    nodeMeshes.forEach((m, i) => {
      const targetScale = i === activeIdx ? 1.22 : 0.86;
      const nextS = THREE.MathUtils.lerp(m.scale.x, targetScale, damp);
      m.scale.setScalar(nextS);
      if (!REDUCED_MOTION) {
        m.rotation.y = t * 0.45 + i;
        m.rotation.x = Math.sin(t * 0.8 + i) * 0.2;
      }
    });

    // Flowing luminous energy particles along the leading stream
    const arr = trailGeo.attributes.position.array;
    for (let i = 0; i < trailCount; i++) {
      const u = (t * 0.14 + i / trailCount) % 1;
      spline.getPoint(u, pt);
      arr[i * 3] = pt.x + Math.sin(t * 2.5 + i) * 0.09;
      arr[i * 3 + 1] = pt.y + Math.cos(t * 2.2 + i) * 0.09;
      arr[i * 3 + 2] = pt.z;
    }
    trailGeo.attributes.position.needsUpdate = true;
    dust.update(t);

    renderer.render(scene, camera);
  };
  render();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    conduitGeo.dispose();
    trailGeo.dispose();
    dust.dispose();
    disposeHDRI();
    renderer.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGoal3LeadingStream);
} else {
  bootGoal3LeadingStream();
}

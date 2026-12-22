import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SHOTS, CHARS, LABELS, FPS, E } from './data.js';

const W = 1080, H = 1920;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = k => 1 - Math.pow(1 - k, 3);
const prog = (t, a, b) => clamp((t - a) / (b - a));
const eprog = (t, a, b) => ease(prog(t, a, b));
const backOut = k => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement); renderer.domElement.style.display = 'none';
const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.appendChild(out);
const ctx = out.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, W / H, 0.05, 400);

// ---------- toon materials & textures ----------
const grad = new THREE.DataTexture(new Uint8Array([115, 115, 115, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const R = rng(22);
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7ec850'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2000; i++) {
    g.fillStyle = `hsla(${95 + R() * 18},55%,${42 + R() * 16}%,.5)`;
    g.beginPath(); g.ellipse(R() * w, R() * h, 1.8, 4 + R() * 3, R() * 0.5 - 0.25, 0, 7); g.fill();
  }
}, [4, 4]);

function add(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- sky & lighting ----------
const skyU = { top: { value: new THREE.Color('#3e9be8') }, bot: { value: new THREE.Color('#d8f0ff') } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.05,0.55,vP.y); gl_FragColor = vec4(mix(bot,top,k),1.); }',
})));
scene.fog = new THREE.Fog('#d8f0ff', 42, 150);
const hemi = new THREE.HemisphereLight('#eef8ff', '#6da345', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 2.35);
sun.position.set(-8, 18, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target); sun.target.position.set(0, 0, 0);

// Clouds
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 });
const clouds = [];
[[-12, 12, -22], [11, 14, -28], [18, 9, -18], [-18, 15, -32]].forEach(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 1.7], [-1.9, -0.4, 1.2], [1.9, -0.3, 1.3]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 16, 12), cloudMat, a, b, 0, g, false));
  scene.add(g); clouds.push([g, x]);
});

// ---------- circular ring-road island ----------
const ROAD_R = 4.2;
const ROAD_IN = 3.45;
const ROAD_OUT = 4.95;

// Ground grass disc + soil side wall
add(new THREE.CylinderGeometry(8.5, 8.2, 0.9, 64), [T('#6b4a30'), new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad }), T('#4e3522')], 0, -0.45, 0, scene, false);

// Asphalt ring surface
add(new THREE.RingGeometry(ROAD_IN, ROAD_OUT, 96).rotateX(-Math.PI / 2), T('#3f4854'), 0, 0.02, 0, scene, false);
// White border rings
add(new THREE.RingGeometry(ROAD_IN + 0.06, ROAD_IN + 0.14, 96).rotateX(-Math.PI / 2), T('#f1f5f9'), 0, 0.025, 0, scene, false);
add(new THREE.RingGeometry(ROAD_OUT - 0.14, ROAD_OUT - 0.06, 96).rotateX(-Math.PI / 2), T('#f1f5f9'), 0, 0.025, 0, scene, false);

// Dashed yellow center lane marks
for (let i = 0; i < 36; i++) {
  const a = (i / 36) * Math.PI * 2;
  const m = add(new THREE.BoxGeometry(0.32, 0.02, 0.08), T('#ffd13b'), Math.cos(a) * ROAD_R, 0.028, Math.sin(a) * ROAD_R, scene, false);
  m.rotation.y = -a + Math.PI / 2;
}

// Center park trees
const trunk = T('#8a5a33'), leafA = T('#4caf50'), leafB = T('#66bb4a');
[[0, 0], [-1.6, -1.1], [1.7, -0.9], [-1.2, 1.5], [1.3, 1.3], [-6.2, -2.5], [6.4, -2.2], [-6.0, 3.0], [6.1, 2.8]].forEach(([x, z], i) => {
  if (i === 0) return; // keep exact center open for characters
  const sc = i < 5 ? 0.78 : 1.05;
  add(new THREE.CylinderGeometry(0.11 * sc, 0.15 * sc, 0.9 * sc, 10), trunk, x, 0.45 * sc, z);
  add(new THREE.SphereGeometry(0.68 * sc, 16, 12), i % 2 ? leafA : leafB, x, 1.15 * sc, z);
  add(new THREE.SphereGeometry(0.45 * sc, 14, 10), i % 2 ? leafB : leafA, x + 0.3 * sc, 1.45 * sc, z + 0.15 * sc);
});

// Glowing backward red Phantom Wave arc floating cleanly over the road
const waveArcMat = new THREE.MeshBasicMaterial({ color: '#ff2e2e', transparent: true, opacity: 0.72, side: THREE.DoubleSide, toneMapped: false });
const waveArc = add(new THREE.RingGeometry(ROAD_IN - 0.18, ROAD_OUT + 0.18, 36, 1, 0, Math.PI * 0.48).rotateX(-Math.PI / 2), waveArcMat, 0, 0.08, 0, scene, false);

// Glowing green Buffer Cushion ring in front of Car #0 during the fix
const cushionMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.68, side: THREE.DoubleSide, toneMapped: false });
const cushionArc = add(new THREE.RingGeometry(ROAD_IN + 0.05, ROAD_OUT - 0.05, 24, 1, 0, Math.PI * 0.24).rotateX(-Math.PI / 2), cushionMat, 0, 0.09, 0, scene, false);

// ---------- cute cartoon pigeon ----------
const pigeon = new THREE.Group(); scene.add(pigeon);
add(new THREE.SphereGeometry(0.16, 14, 10).scale(1.2, 0.85, 0.9), T('#94a3b8'), 0, 0.18, 0, pigeon);
add(new THREE.SphereGeometry(0.1, 12, 10), T('#64748b'), 0.14, 0.32, 0, pigeon);
add(new THREE.ConeGeometry(0.04, 0.1, 8).rotateZ(-Math.PI / 2), T('#f97316'), 0.24, 0.31, 0, pigeon);
const wingL = add(new THREE.BoxGeometry(0.18, 0.03, 0.22), T('#cbd5e1'), -0.02, 0.24, 0.16, pigeon);
const wingR = add(new THREE.BoxGeometry(0.18, 0.03, 0.22), T('#cbd5e1'), -0.02, 0.24, -0.16, pigeon);

// ---------- 12 colorful cartoon cars with glowing rear brake lights ----------
const NUM_CARS = 12;
const CAR_COLORS = ['#facc15', '#ef4444', '#3b82f6', '#22c55e', '#f97316', '#a855f7', '#06b6d4', '#ec4899', '#ef4444', '#3b82f6', '#f97316', '#10b981'];
const cars = [];

function makeCar(color) {
  const g = new THREE.Group();
  const bodyMat = T(color);
  add(RB(0.92, 0.28, 0.5, 0.07), bodyMat, 0, 0.24, 0, g);
  add(RB(0.48, 0.24, 0.44, 0.07), T('#ffffff'), -0.04, 0.46, 0, g);
  add(RB(0.40, 0.18, 0.46, 0.04), T('#7dd3fc'), -0.04, 0.45, 0, g);
  // Headlights (+X front)
  add(new THREE.SphereGeometry(0.048, 8, 6), new THREE.MeshBasicMaterial({ color: '#fef08a' }), 0.46, 0.26, 0.15, g, false);
  add(new THREE.SphereGeometry(0.048, 8, 6), new THREE.MeshBasicMaterial({ color: '#fef08a' }), 0.46, 0.26, -0.15, g, false);
  // Brake lights (-X rear)
  const brakeMat = new THREE.MeshBasicMaterial({ color: '#450a0a', toneMapped: false });
  add(RB(0.06, 0.08, 0.14, 0.02), brakeMat, -0.46, 0.27, 0.15, g, false);
  add(RB(0.06, 0.08, 0.14, 0.02), brakeMat, -0.46, 0.27, -0.15, g, false);
  // Soft brake glow orb behind rear bumper
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff2222', transparent: true, opacity: 0, toneMapped: false });
  const glow = add(new THREE.SphereGeometry(0.26, 12, 10), glowMat, -0.62, 0.26, 0, g, false);
  // Wheels
  const wMat = T('#1e293b');
  [[-0.26, 0.24], [0.26, 0.24], [-0.26, -0.24], [0.26, -0.24]].forEach(([x, z]) => {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 14).rotateX(Math.PI / 2), wMat, x, 0.12, z, g);
  });
  return { g, bodyMat, brakeMat, glowMat, glow };
}
for (let i = 0; i < NUM_CARS; i++) {
  const c = makeCar(CAR_COLORS[i % CAR_COLORS.length]);
  scene.add(c.g);
  cars.push(c);
}

// ---------- confetti celebration ----------
function instanced(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = false; scene.add(m); return m; }
const dummy = new THREE.Object3D();
const confetti = instanced(new THREE.PlaneGeometry(0.13, 0.075), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 150);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 150; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }

// ---------- characters ----------
const loader = new THREE.TextureLoader();
const charTex = {}, charMeshes = {};
const CH = 1.6;
for (const [id, def] of Object.entries(CHARS)) {
  const h = CH * def.scale * 600 / 560, w = h * 480 / 600;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - h * (40 / 600), 0);
  const mat = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5 });
  scene.add(m); charMeshes[id] = m;
}
async function prepareTextures() {
  const names = new Set();
  for (const [id, def] of Object.entries(CHARS)) for (const tr of def.track) { names.add(`${id}_${tr[5]}_${tr[6]}`); if (!['shock', 'smug'].includes(tr[5])) names.add(`${id}_blink_${tr[6]}`); }
  await Promise.all([...names].map(async n => { const t = await loader.loadAsync(`/tex/${n}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; charTex[n] = t; }));
}

// ---------- 2D HUD labels & captions ----------
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
let CAPS = [];
function drawText2D(t) {
  for (const L of LABELS) {
    if (t < L.t0 || t > L.t1) continue;
    const k = clamp((t - L.t0) / 0.22), ko = clamp((L.t1 - t) / 0.12);
    const s = backOut(k) * (0.92 + 0.08 * ko);
    ctx.save(); ctx.globalAlpha = Math.min(1, ko * 1.2, k * 3); ctx.translate(W / 2, 300); ctx.scale(s, s);
    ctx.font = '900 56px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(L.text).width + 84, h = 100;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; roundRect(ctx, -w / 2, -h / 2 + 9, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#151515'; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = L.bg; roundRect(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, (h - 14) / 2); ctx.fill();
    ctx.fillStyle = '#151515'; ctx.fillText(L.text, 0, 4);
    ctx.restore();
  }
  const c = CAPS.find(c => t >= c.s && t < c.e);
  if (c) {
    const txt = c.text || c.t || '';
    const k = clamp((t - c.s) / 0.1), s = 0.85 + 0.15 * easeOut(k);
    ctx.save(); ctx.translate(W / 2, 1400); ctx.scale(s, s);
    ctx.font = '800 84px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.lineWidth = 15; ctx.strokeStyle = '#000'; ctx.strokeText(txt, 0, 0);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff'; ctx.fillText(txt, 0, 0);
    ctx.restore();
  }
}
let vignette;
function makeVignette() {
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H; const g = vignette.getContext('2d');
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

// ---------- camera ----------
function poseIn(s, t) {
  const K = s.keys; if (t <= K[0].t) return { p: K[0].p, l: K[0].l };
  for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1].t) { const k = ease(prog(t, K[i].t, K[i + 1].t)); return { p: K[i].p.map((v, j) => lerp(v, K[i + 1].p[j], k)), l: K[i].l.map((v, j) => lerp(v, K[i + 1].l[j], k)) }; }
  const L = K[K.length - 1]; return { p: L.p, l: L.l };
}
const TR = 0.32;
function cameraAt(t) {
  let i = SHOTS.findIndex(s => t >= s.t0 && t < s.t1); if (i < 0) i = SHOTS.length - 1;
  const s = SHOTS[i]; let { p, l } = poseIn(s, t); let fov = s.fov, blur = 0;
  if (i > 0 && !s.cut && t - s.t0 < TR) {
    const pr = SHOTS[i - 1], a = poseIn(pr, pr.t1), k = ease((t - s.t0) / TR);
    p = a.p.map((v, j) => lerp(v, p[j], k)); l = a.l.map((v, j) => lerp(v, l[j], k)); fov = lerp(pr.fov, fov, k);
    blur = Math.sin(k * Math.PI) * 5;
  }
  p = [p[0] + Math.sin(t * 1.1) * 0.014, p[1] + Math.sin(t * 1.7 + 1) * 0.012, p[2]];
  return { p, l, fov, blur };
}

// ---------- deterministic angular distance helper ----------
function angDist(a, b) {
  let d = ((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return Math.abs(d);
}

// ---------- world update ----------
function update(t) {
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.07; });

  // Wave strength: 0 (smooth) -> ramps up at pigeonTap -> stays strong -> absorbed at bufferFix!
  const waveUp = t >= E.pigeonTap ? eprog(t, E.pigeonTap, E.deadStop) : 0;
  const waveDown = t >= E.bufferFix ? eprog(t, E.bufferFix, E.smoothGreen) : 0;
  const waveStrength = clamp(waveUp * (1 - waveDown));

  // Backward-traveling phantom jam center angle (moves CLOCKWISE while cars move COUNTERCLOCKWISE!)
  const waveCenter = Math.PI * 0.5 - (t - E.pigeonTap) * 0.38;
  waveArc.visible = waveStrength > 0.05;
  if (waveArc.visible) {
    waveArc.rotation.y = waveCenter - Math.PI * 0.24;
    waveArcMat.opacity = waveStrength * (0.55 + Math.sin(t * 8) * 0.14);
  }

  // Position all 12 cars smoothly around the ring with realistic bunching & dead stops inside the red wave!
  const baseOmega = 0.52;
  for (let i = 0; i < NUM_CARS; i++) {
    const baseAngle = (i / NUM_CARS) * Math.PI * 2 + t * baseOmega;
    const dist = angDist(baseAngle, waveCenter);
    // Gaussian brake zone around the backward-moving red wave
    const brake = waveStrength * Math.exp(-(dist * dist) / 0.55);
    // Slight bunching displacement toward jam wave center
    const shift = brake * 0.14 * Math.sin((baseAngle - waveCenter) * 1.4);
    const ang = baseAngle - shift;
    const x = Math.cos(ang) * ROAD_R;
    const z = Math.sin(ang) * ROAD_R;
    const c = cars[i];
    c.g.position.set(x, 0.02, z);
    // Face forward along counterclockwise tangent
    c.g.rotation.y = -ang - Math.PI / 2;
    // Light up brake lights when inside the phantom jam wave!
    const braking = brake > 0.22 || (i === 0 && t >= E.pigeonTap && t < E.pigeonTap + 1.2);
    c.brakeMat.color.set(braking ? '#ff1f1f' : '#450a0a');
    c.glowMat.opacity = braking ? clamp(brake * 0.85 + 0.2, 0, 0.85) : 0;
    // Car #0 glows fresh emerald green when demonstrating the buffer fix!
    if (i === 0 && t >= E.bufferFix) {
      c.bodyMat.color.set('#22c55e');
    } else if (i === 0) {
      c.bodyMat.color.set('#facc15');
    }
    // Green buffer cushion zone ahead of Car #0
    if (i === 0) {
      const showCushion = t >= E.bufferFix && t < E.congrats + 3.0;
      cushionArc.visible = showCushion;
      if (showCushion) {
        const ck = eprog(t, E.bufferFix, E.bufferFix + 0.7);
        cushionArc.rotation.y = ang + 0.12;
        cushionMat.opacity = ck * (0.48 + Math.sin(t * 5) * 0.12);
      }
    }
  }

  // Pigeon crosses road in front of Car #0 at pigeonTap, then happily flies away!
  pigeon.visible = t >= E.pigeonTap - 0.6 && t < E.pigeonFly + 2.8;
  if (pigeon.visible) {
    if (t < E.pigeonFly) {
      const pk = prog(t, E.pigeonTap - 0.6, E.pigeonTap + 0.8);
      pigeon.position.set(lerp(-1.2, 1.4, pk), 0.02 + Math.abs(Math.sin(t * 14)) * 0.09, ROAD_R + 0.15);
      pigeon.rotation.set(0, -0.3, 0);
      wingL.rotation.x = 0.2; wingR.rotation.x = -0.2;
    } else {
      const fk = prog(t, E.pigeonFly, E.pigeonFly + 2.6);
      pigeon.position.set(1.4 + fk * 3.5, 0.02 + fk * 5.2, ROAD_R + 0.15 - fk * 2.5);
      wingL.rotation.x = Math.sin(t * 28) * 0.9;
      wingR.rotation.x = -Math.sin(t * 28) * 0.9;
    }
  }

  // Confetti celebration
  let cn = 0; const cr = rng(9);
  if (t >= E.congrats && t < E.congrats + 6.5) {
    for (let i = 0; i < 150; i++) {
      const x = -5 + cr() * 10, z = -5 + cr() * 10, sp = 0.8 + cr() * 0.8, y = 7 - ((t - E.congrats) * sp * 1.7 + cr() * 3);
      if (y < 0.2) continue;
      dummy.position.set(x + Math.sin(t * 2 + i) * 0.3, y, z);
      dummy.rotation.set(t * 3 + i, t * 2 + i * 0.5, 0);
      dummy.scale.setScalar(1.3); dummy.updateMatrix();
      confetti.setMatrixAt(cn++, dummy.matrix);
    }
  }
  confetti.count = cn; confetti.instanceMatrix.needsUpdate = true;

  // Characters
  for (const [id, def] of Object.entries(CHARS)) {
    const m = charMeshes[id], tr = def.track.find(r => t >= r[0] && t < r[1]);
    m.visible = !!tr; if (!tr) continue;
    const [t0, , x, y, z, ex, pose] = tr;
    const blink = !['shock', 'smug'].includes(ex) && ((t + id.length * 0.7) % 3.3) < 0.12;
    const tex = charTex[`${id}_${blink ? 'blink' : ex}_${pose}`];
    m.material.map = tex; m.customDepthMaterial.map = tex;
    const lc = t - t0, pop = 1 + 0.1 * Math.sin(clamp(lc / 0.22) * Math.PI);
    const bob = Math.sin(t * 4.5 + id.length) * 0.02 + (pose === 'cheer' ? Math.abs(Math.sin(t * 6 + id.length)) * 0.14 : 0);
    m.position.set(x, y + bob, z); m.scale.set(2 - pop, pop, 1);
    m.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
  }
}

async function init() {
  await document.fonts.load('900 60px Montserrat'); await document.fonts.load('800 60px Montserrat');
  CAPS = await (await fetch('/captions.json')).json();
  await prepareTextures();
  makeVignette();
  window.READY = true;
}
window.renderFrame = (f, q = 0.93) => {
  const t = f / FPS, c = cameraAt(t);
  camera.position.set(...c.p); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(...c.l);
  update(t);
  renderer.render(scene, camera);
  ctx.filter = c.blur > 0.5 ? `blur(${c.blur.toFixed(1)}px)` : 'none';
  ctx.drawImage(renderer.domElement, 0, 0, W, H); ctx.filter = 'none';
  ctx.drawImage(vignette, 0, 0);
  drawText2D(t);
  return out.toDataURL('image/jpeg', q);
};
init();

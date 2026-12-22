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

// ---------- toon materials & procedural textures ----------
const grad = new THREE.DataTexture(new Uint8Array([115, 115, 115, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const glassTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#38bdf8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0ea5e9';
  for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 14);
  g.strokeStyle = '#e0f2fe'; g.lineWidth = 4;
  for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
}, [1, 1]);
const goldTex = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, '#fde047'); gr.addColorStop(0.5, '#eab308'); gr.addColorStop(1, '#ca8a04');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,60,0,0.28)'; g.lineWidth = 4;
  for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
});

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
const sun = new THREE.DirectionalLight('#fff6e6', 2.4);
sun.position.set(-10, 18, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 16, bottom: -4, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target); sun.target.position.set(0, 4.5, 0);

// Clouds
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.2 });
const clouds = [];
[[-12, 12, -20], [11, 14, -26], [16, 8.5, -18], [-15, 10, -22]].forEach(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 1.8], [-2.0, -0.4, 1.3], [2.0, -0.3, 1.4]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 16, 12), cloudMat, a, b, 0, g, false));
  scene.add(g); clouds.push([g, x]);
});

// ---------- city skyline ground base ----------
add(new THREE.BoxGeometry(38, 1.0, 32), T('#7ec850'), 0, -0.5, -4, scene, false);
add(new THREE.BoxGeometry(8, 0.06, 8), T('#cbd5e1'), 0, 0.03, 0, scene, false); // plaza slab

// Surrounding shorter pastel city blocks for scale!
const cityMat = [T('#94a3b8'), T('#cbd5e1'), T('#64748b'), T('#7dd3fc')];
[[-5.2, 2.2, -3.5, 2.0, 4.4], [-3.4, 1.4, -5.2, 1.8, 2.8], [4.8, 2.6, -3.8, 2.2, 5.2], [3.5, 1.8, -6.0, 2.0, 3.6], [-6.8, 1.6, 0.8, 1.8, 3.2], [6.4, 1.5, 0.5, 1.8, 3.0]].forEach(([x, h, z, w, fullH], i) => {
  add(RB(w, fullH, w, 0.06), cityMat[i % cityMat.length], x, fullH / 2, z, scene);
});

// ---------- HERO CUTAWAY SKYSCRAPER ----------
const towerPivot = new THREE.Group(); towerPivot.position.set(0, 0, 0); scene.add(towerPivot);
const glassMat = T('#ffffff', { map: glassTex });
const steelMat = T('#334155');
const innerWallMat = T('#fef3c7');

// Lower solid glass shaft (y = 0 .. 4.4)
add(RB(2.6, 4.4, 2.4, 0.08), glassMat, 0, 2.2, 0, towerPivot);
// Decorative setback collar
add(RB(2.85, 0.25, 2.65, 0.05), steelMat, 0, 4.45, 0, towerPivot);

// OPEN CUTAWAY DAMPER ATRIUM (y = 4.55 .. 7.45) — front open so viewer sees right inside!
// Back wall + left/right walls + atrium floor & ceiling
add(RB(2.55, 2.95, 0.22, 0.04), innerWallMat, 0, 6.0, -1.08, towerPivot);
add(RB(0.22, 2.95, 2.2, 0.04), steelMat, -1.2, 6.0, 0, towerPivot);
add(RB(0.22, 2.95, 2.2, 0.04), steelMat, 1.2, 6.0, 0, towerPivot);
add(RB(2.65, 0.2, 2.4, 0.04), steelMat, 0, 4.58, 0, towerPivot);
add(RB(2.75, 0.26, 2.5, 0.05), steelMat, 0, 7.45, 0, towerPivot);

// Front glass facade cover (visible BEFORE engineers cut open the top floors!)
const frontFacade = add(RB(2.55, 2.75, 0.14, 0.04), glassMat, 0, 6.0, 1.12, towerPivot);

// Upper crown + spire (y = 7.55 .. 9.9)
add(RB(2.2, 0.75, 2.1, 0.06), glassMat, 0, 7.92, 0, towerPivot);
add(RB(1.5, 0.65, 1.45, 0.05), glassMat, 0, 8.62, 0, towerPivot);
add(new THREE.CylinderGeometry(0.06, 0.14, 1.6, 12), T('#e2e8f0'), 0, 9.75, 0, towerPivot);

// Top-floor wooden office desk + coffee mug on an open front balcony (100% visible!)
const deskG = new THREE.Group(); deskG.position.set(0.0, 7.58, 1.48); towerPivot.add(deskG);
add(RB(1.4, 0.1, 0.78, 0.02), T('#475569'), 0, -0.05, 0, deskG); // balcony floor
add(RB(1.05, 0.08, 0.52, 0.02), T('#a16207'), 0, 0.36, 0, deskG);
add(RB(0.08, 0.36, 0.44, 0.01), T('#78350f'), -0.45, 0.18, 0, deskG);
add(RB(0.08, 0.36, 0.44, 0.01), T('#78350f'), 0.45, 0.18, 0, deskG);
const mug = new THREE.Group(); mug.position.set(0.05, 0.40, 0.02); deskG.add(mug);
add(new THREE.CylinderGeometry(0.13, 0.12, 0.25, 16), T('#ffffff'), 0, 0.125, 0, mug);
add(new THREE.TorusGeometry(0.07, 0.022, 8, 14, Math.PI).rotateZ(-Math.PI / 2), T('#ffffff'), 0.13, 0.125, 0, mug);
add(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), T('#451a03'), 0, 0.24, 0, mug, false);

// ---------- 660-TON GOLDEN PENDULUM BALL (Tuned Mass Damper!) ----------
const damperGroup = new THREE.Group(); towerPivot.add(damperGroup);
const pendPivot = new THREE.Group(); pendPivot.position.set(0, 7.38, 0.05); damperGroup.add(pendPivot);

const goldMat = T('#ffffff', { map: goldTex, emissive: '#ca8a04', emissiveIntensity: 0.22 });
const ball = add(new THREE.SphereGeometry(0.76, 32, 24), goldMat, 0, -1.55, 0, pendPivot);
// Sleek structural gold rings around the sphere
add(new THREE.TorusGeometry(0.78, 0.045, 10, 32).rotateX(Math.PI / 2), T('#92400e'), 0, -1.55, 0, pendPivot);
add(new THREE.TorusGeometry(0.78, 0.035, 10, 32), T('#92400e'), 0, -1.55, 0, pendPivot);

// 4 steel suspension cables fanning down from ceiling to ball collar
const cableMat = T('#94a3b8');
[[-0.85, 0.55], [0.85, 0.55], [-0.85, -0.55], [0.85, -0.55]].forEach(([cx, cz]) => {
  const curve = new THREE.LineCurve3(new THREE.Vector3(cx, 0, cz), new THREE.Vector3(cx * 0.28, -1.15, cz * 0.28));
  add(new THREE.TubeGeometry(curve, 6, 0.032, 8, false), cableMat, 0, 0, 0, pendPivot);
});

// 8 radial hydraulic shock absorbers underneath the ball!
const pistonGroup = new THREE.Group(); damperGroup.add(pistonGroup);
const pistons = [];
for (let i = 0; i < 8; i++) {
  const ang = (i / 8) * Math.PI * 2;
  const p = add(new THREE.CylinderGeometry(0.055, 0.075, 1.0, 10).translate(0, 0.5, 0), T('#f97316'), Math.cos(ang) * 0.9, 4.72, Math.sin(ang) * 0.72, pistonGroup);
  pistons.push({ m: p, ang });
}

// ---------- typhoon wind ribbons ----------
const windMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false });
const winds = Array.from({ length: 14 }, () => add(new THREE.PlaneGeometry(3.2, 0.09), windMat, 0, 0, 0, scene, false));

// Red / green directional force arrows
const forceArrowL = add(new THREE.ConeGeometry(0.28, 0.7, 12).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false }), -2.1, 6.0, 0.5, scene, false);
const forceArrowR = add(new THREE.ConeGeometry(0.28, 0.7, 12).rotateZ(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false }), -2.1, 6.5, 0.5, scene, false);

// ---------- confetti ----------
function instanced(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = false; scene.add(m); return m; }
const dummy = new THREE.Object3D();
const confetti = instanced(new THREE.PlaneGeometry(0.14, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 150);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 150; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }

// ---------- characters ----------
const loader = new THREE.TextureLoader();
const charTex = {}, charMeshes = {};
const CH = 1.65;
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
  p = [p[0] + Math.sin(t * 1.1) * 0.015, p[1] + Math.sin(t * 1.7 + 1) * 0.012, p[2]];
  return { p, l, fov, blur };
}

// ---------- world update ----------
function update(t) {
  // Stormy typhoon sky shift during wind beats
  const storm1 = t >= E.typhoonStart && t < E.openCutaway ? Math.min(eprog(t, E.typhoonStart, E.typhoonStart + 1.0), 1 - eprog(t, E.openCutaway - 0.5, E.openCutaway)) : 0;
  const storm2 = t >= E.oppositePull && t < E.congrats ? Math.min(eprog(t, E.oppositePull, E.oppositePull + 0.9), 1 - eprog(t, E.congrats - 0.8, E.congrats)) : 0;
  const storm = Math.max(storm1, storm2);

  skyU.top.value.set('#3e9be8').lerp(new THREE.Color('#334155'), storm);
  skyU.bot.value.set('#d8f0ff').lerp(new THREE.Color('#94a3b8'), storm);
  scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(2.4, 1.1, storm);
  clouds.forEach(([g, x]) => { g.position.x = x + t * (0.08 + storm * 0.7); });

  // Open cutaway front facade
  const isOpen = t >= E.openCutaway;
  frontFacade.visible = !isOpen;
  damperGroup.visible = t >= E.ballDrop;
  if (damperGroup.visible) {
    const dk = eprog(t, E.ballDrop, E.ballDrop + 0.7);
    damperGroup.scale.setScalar(Math.max(0.01, backOut(dk)));
  }

  // Pistons appear at damperPistons
  const hasPistons = t >= E.damperPistons;
  pistonGroup.visible = hasPistons;
  if (hasPistons) {
    const pk = eprog(t, E.damperPistons, E.damperPistons + 0.5);
    pistonGroup.scale.setScalar(Math.max(0.01, backOut(pk)));
  }

  // Skyscraper sway + Golden Ball opposite-phase counter-swing!
  let sway = 0;
  let ballSwing = 0;
  if (t >= E.typhoonStart && t < E.openCutaway) {
    const wk = eprog(t, E.typhoonStart, E.typhoonStart + 1.2);
    sway = Math.sin(t * 2.4) * 0.14 * wk; // dramatic pirate-ship sway!
  } else if (t >= E.oppositePull && t < E.coffeeSteady) {
    sway = Math.sin(t * 2.1) * 0.04;
    ballSwing = -Math.sin(t * 2.1) * 0.34; // swings opposite to cancel the wind!
  } else if (t >= E.coffeeSteady && t < E.congrats) {
    sway = Math.sin(t * 2.1) * 0.008; // rock-steady coffee!
    ballSwing = -Math.sin(t * 2.1) * 0.12;
  }

  towerPivot.rotation.z = sway;
  pendPivot.rotation.z = ballSwing;

  // Coffee mug slides wildly during un-damped typhoon, stays dead-still after!
  if (t >= E.typhoonStart && t < E.openCutaway) {
    mug.position.x = 0.05 + Math.sin(t * 2.4) * 0.32;
    mug.rotation.z = -Math.sin(t * 2.4) * 0.25;
  } else {
    mug.position.x = 0.05;
    mug.rotation.z = 0;
  }

  // Radial hydraulic pistons dynamically tilt toward ball bottom
  if (hasPistons) {
    const bx = Math.sin(ballSwing) * 1.55;
    pistons.forEach(({ m, ang }) => {
      const target = new THREE.Vector3(bx, 5.2, 0.05);
      const base = new THREE.Vector3(Math.cos(ang) * 0.9, 4.72, Math.sin(ang) * 0.72);
      const dir = target.clone().sub(base);
      m.scale.set(1, Math.max(0.2, dir.length() * 0.85), 1);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    });
  }

  // Typhoon wind ribbons
  windMat.opacity = storm * 0.78;
  winds.forEach((w, i) => {
    const ph = (t * 1.8 + i * 0.31) % 1;
    w.position.set(-7 + ph * 14, 1.5 + (i * 0.58) % 7.5, 0.8 + (i % 3) * 0.6);
    w.scale.x = 0.6 + (i % 3) * 0.35;
    w.visible = storm > 0.05;
  });

  // Opposite force indicator arrows during explanation beat
  const showArrows = t >= E.oppositePull && t < E.damperPistons;
  forceArrowL.visible = showArrows;
  forceArrowR.visible = showArrows;
  if (showArrows) {
    const sw = Math.sin(t * 2.1);
    forceArrowR.position.set(-2.3 + sw * 0.3, 6.9, 0.8);
    forceArrowL.position.set(1.8 - sw * 0.3, 5.8, 0.8);
    forceArrowL.rotation.z = sw > 0 ? Math.PI / 2 : -Math.PI / 2;
    forceArrowR.rotation.z = sw > 0 ? -Math.PI / 2 : Math.PI / 2;
  }

  // Confetti celebration
  let cn = 0; const cr = rng(9);
  if (t >= E.congrats && t < E.congrats + 6.5) {
    for (let i = 0; i < 150; i++) {
      const x = -4.5 + cr() * 9, z = -1 + cr() * 4, sp = 0.8 + cr() * 0.8, y = 10 - ((t - E.congrats) * sp * 1.9 + cr() * 3);
      if (y < 0.2) continue;
      dummy.position.set(x + Math.sin(t * 2 + i) * 0.3, y, z);
      dummy.rotation.set(t * 3 + i, t * 2 + i * 0.5, 0);
      dummy.scale.setScalar(1.4); dummy.updateMatrix();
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

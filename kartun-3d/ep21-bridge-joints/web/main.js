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
const grad = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const R = rng(11);
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7cc44a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2000; i++) { g.fillStyle = `hsla(${92 + R() * 18},55%,${40 + R() * 16}%,.5)`; const x = R() * w, y = R() * h; g.beginPath(); g.ellipse(x, y, 1.5, 4 + R() * 3, R() * 0.5 - 0.25, 0, 7); g.fill(); }
}, [4, 4]);
const soilTex = canvasTex(512, 256, (g, w, h) => {
  const bands = [['#7ab446', 0, 0.08], ['#4f8a2c', 0.08, 0.12], ['#6b4a30', 0.12, 0.45], ['#5c3f28', 0.45, 0.78], ['#4e3522', 0.78, 1]];
  for (const [c, a, b] of bands) { g.fillStyle = c; g.fillRect(0, a * h, w, (b - a) * h + 1); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(30,18,8,${0.08 + R() * 0.12})`; g.beginPath(); g.arc(R() * w, 0.15 * h + R() * 0.8 * h, 1 + R() * 3, 0, 7); g.fill(); }
}, [2, 1]);
const concTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d9d5cb'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(90,85,80,${R() * 0.11})`; g.fillRect(R() * w, R() * h, 2, 2); }
});
const roadTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#47525e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 2, 2); }
  g.fillStyle = '#f8fafc'; g.fillRect(0, 14, w, 10); g.fillRect(0, h - 24, w, 10);
  g.fillStyle = '#ffd13b';
  for (let x = 20; x < w; x += 96) g.fillRect(x, h / 2 - 6, 54, 12);
});
const steelTex = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 256, 256);
  gr.addColorStop(0, '#cfd8e3'); gr.addColorStop(0.5, '#94a3b8'); gr.addColorStop(1, '#e2e8f0');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2;
  for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
});

function add(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- sky, sun, snow & lighting ----------
const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.05,0.55,vP.y); gl_FragColor = vec4(mix(bot,top,k),1.); }',
})));
scene.fog = new THREE.Fog('#d8f0ff', 42, 150);
const hemi = new THREE.HemisphereLight('#e8f6ff', '#7a9a55', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 2.4);
sun.position.set(-7, 15, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -6, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target); sun.target.position.set(0, 1.5, 0);

const sunDisc = add(new THREE.SphereGeometry(1.5, 24, 18), new THREE.MeshBasicMaterial({ color: '#ffcf33', toneMapped: false }), -4.5, 8.2, -12, scene, false);

// Mountains, clouds & trees
const mtn = T('#8fb59a');
[[-30, -65, 24, 28], [-2, -75, 32, 36], [28, -68, 25, 28]].forEach(([x, z, h, r]) => add(new THREE.ConeGeometry(r, h, 24), mtn, x, h / 2 - 1, z, scene, false));
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 });
const clouds = [];
[[-11, 13, -24], [10, 16, -34], [19, 11, -22], [-19, 17, -38]].forEach(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 1.8], [-2.0, -0.4, 1.3], [2.0, -0.3, 1.4], [0.9, 0.7, 1.2]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 18, 12), cloudMat, a, b, 0, g, false));
  scene.add(g); clouds.push([g, x]);
});

// ---------- cutaway river valley & concrete piers ----------
const grassSideMat = [T('#5c3f28'), T('#5c3f28'), new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad }), T('#4e3522'), new THREE.MeshToonMaterial({ map: soilTex, gradientMap: grad }), T('#5c3f28')];
// Left & right earthen banks
add(new THREE.BoxGeometry(10, 3.0, 12), grassSideMat, -8.5, 0.35, -4.4, scene, false);
add(new THREE.BoxGeometry(10, 3.0, 12), grassSideMat, 8.5, 0.35, -4.4, scene, false);
// Trees on banks
const trunk = T('#8a5a33'), leafA = T('#4caf50'), leafB = T('#66bb4a');
[[-5.8, -1.8], [-7.4, -3.5], [5.8, -2.0], [7.6, -3.2]].forEach(([x, z], i) => {
  add(new THREE.CylinderGeometry(0.15, 0.2, 1.4, 12), trunk, x, 2.5, z);
  add(new THREE.SphereGeometry(1.1, 18, 12), i % 2 ? leafA : leafB, x, 3.7, z);
  add(new THREE.SphereGeometry(0.75, 16, 12), i % 2 ? leafB : leafA, x + 0.45, 4.1, z + 0.25);
});
// Sparkling river bed & water
add(new THREE.BoxGeometry(8.2, 0.8, 12), T('#3d5a73'), 0, -0.9, -4.4, scene, false);
const riverMat = T('#3db5ff', { emissive: '#1d74c7', emissiveIntensity: 0.35, transparent: true, opacity: 0.88 });
add(new THREE.BoxGeometry(7.2, 0.45, 12), riverMat, 0, -0.35, -4.4, scene, false);

// Bridge concrete piers
const concMat = T('#ffffff', { map: concTex });
add(RB(1.2, 2.5, 2.5, 0.08), concMat, -3.7, 0.55, 0, scene);
add(RB(1.2, 2.5, 2.5, 0.08), concMat, 3.7, 0.55, 0, scene);
// Center pier under expansion joint (slightly lower top so buckling deck never clips it)
const centerPier = new THREE.Group(); scene.add(centerPier);
add(RB(0.95, 2.1, 2.5, 0.08), concMat, 0, 0.30, 0, centerPier);
// Flexible dark rubber seal strip under joint
const rubberSeal = add(RB(0.65, 0.09, 2.35, 0.02), T('#1e293b'), 0, 1.48, 0, centerPier);

// ---------- split bridge decks (Left & Right halves) ----------
const roadMat = new THREE.MeshToonMaterial({ map: roadTex, gradientMap: grad });
const deckMat = [concMat, concMat, roadMat, concMat, concMat, concMat];
const DECK_LEN = 3.8;
const DECK_H = 0.42;
const DECK_W = 2.4;

// Left half pivots around its outer abutment OR center during buckling
const deckLPivot = new THREE.Group(); deckLPivot.position.set(0, 1.98, 0); scene.add(deckLPivot);
const deckLBody = add(RB(DECK_LEN, DECK_H, DECK_W, 0.04), deckMat, -DECK_LEN / 2, -DECK_H / 2, 0, deckLPivot);
// Back guardrail on Left half
const railMat = T('#cbd5e1');
add(RB(DECK_LEN, 0.08, 0.08, 0.02), railMat, -DECK_LEN / 2, 0.42, -1.12, deckLPivot);
[-3.5, -2.5, -1.5, -0.5].forEach(x => add(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), railMat, x, 0.22, -1.12, deckLPivot));

// Right half
const deckRPivot = new THREE.Group(); deckRPivot.position.set(0, 1.98, 0); scene.add(deckRPivot);
const deckRBody = add(RB(DECK_LEN, DECK_H, DECK_W, 0.04), deckMat, DECK_LEN / 2, -DECK_H / 2, 0, deckRPivot);
// Back guardrail on Right half
add(RB(DECK_LEN, 0.08, 0.08, 0.02), railMat, DECK_LEN / 2, 0.42, -1.12, deckRPivot);
[0.5, 1.5, 2.5, 3.5].forEach(x => add(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), railMat, x, 0.22, -1.12, deckRPivot));

// ---------- Interlocking Steel Finger Combs (Expansion Joint!) ----------
const steelMat = T('#ffffff', { map: steelTex, emissive: '#64748b', emissiveIntensity: 0.12 });
const combL = new THREE.Group(); deckLPivot.add(combL);
const combR = new THREE.Group(); deckRPivot.add(combR);

// Base steel plates bolted to deck edges
add(RB(0.28, 0.07, DECK_W - 0.06, 0.015), steelMat, -0.14, 0.02, 0, combL);
add(RB(0.28, 0.07, DECK_W - 0.06, 0.015), steelMat, 0.14, 0.02, 0, combR);

// 5 steel teeth on Left pointing right (+X)
const Z_TEETH_L = [-0.92, -0.46, 0.0, 0.46, 0.92];
Z_TEETH_L.forEach(z => {
  add(RB(0.58, 0.065, 0.19, 0.02), steelMat, 0.18, 0.025, z, combL);
});
// 4 steel teeth on Right pointing left (-X), offset between Left teeth!
const Z_TEETH_R = [-0.69, -0.23, 0.23, 0.69];
Z_TEETH_R.forEach(z => {
  add(RB(0.58, 0.065, 0.19, 0.02), steelMat, -0.18, 0.025, z, combR);
});

// Tiny warning hazard strips along front edge of joint (offset slightly so zero z-fighting)
add(RB(0.04, 0.09, 0.06, 0.01), T('#ffd13b'), -0.05, -0.01, 1.21, deckLPivot);
add(RB(0.04, 0.09, 0.06, 0.01), T('#ffd13b'), 0.05, -0.01, 1.21, deckRPivot);

// Cut flash ring for control gap saw
const cutRing = add(new THREE.TorusGeometry(0.45, 0.05, 10, 24), new THREE.MeshBasicMaterial({ color: '#ffd84a', toneMapped: false }), 0, 2.02, 0.9, scene, false);

// 10 CM measurement bracket
const measure10 = new THREE.Group(); measure10.position.set(0, 2.48, 0.7); scene.add(measure10);
const redMat = new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false });
add(new THREE.BoxGeometry(0.46, 0.03, 0.03), redMat, 0, 0, 0, measure10, false);
add(new THREE.BoxGeometry(0.03, 0.18, 0.03), redMat, -0.23, -0.07, 0, measure10, false);
add(new THREE.BoxGeometry(0.03, 0.18, 0.03), redMat, 0.23, -0.07, 0, measure10, false);

// Thermal expansion / contraction arrows (horizontal glowing cones)
const heatArrowMat = new THREE.MeshBasicMaterial({ color: '#ff5722', toneMapped: false });
const heatArrows = new THREE.Group(); scene.add(heatArrows);
add(new THREE.ConeGeometry(0.18, 0.45, 12).rotateZ(-Math.PI / 2), heatArrowMat, -1.2, 2.28, 0.85, heatArrows, false);
add(new THREE.ConeGeometry(0.18, 0.45, 12).rotateZ(Math.PI / 2), heatArrowMat, 1.2, 2.28, 0.85, heatArrows, false);

const coldArrowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
const coldArrows = new THREE.Group(); scene.add(coldArrows);
add(new THREE.ConeGeometry(0.18, 0.45, 12).rotateZ(Math.PI / 2), coldArrowMat, -1.4, 2.28, 0.85, coldArrows, false);
add(new THREE.ConeGeometry(0.18, 0.45, 12).rotateZ(-Math.PI / 2), coldArrowMat, 1.4, 2.28, 0.85, coldArrows, false);

// Ba-dump shockwave ring when car crosses joint cleanly
const bumpRing = add(new THREE.TorusGeometry(0.28, 0.035, 10, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false, transparent: true, opacity: 0.9 }), 0, 2.04, 0.2, scene, false);

// ---------- cute cartoon cars ----------
function makeCar(bodyColor) {
  const g = new THREE.Group();
  const body = add(RB(1.05, 0.34, 0.56, 0.08), T(bodyColor), 0, 0.28, 0, g);
  add(RB(0.56, 0.28, 0.5, 0.08), T('#ffffff'), -0.05, 0.55, 0, g);
  add(RB(0.46, 0.21, 0.52, 0.04), T('#7dd3fc'), -0.05, 0.54, 0, g);
  // Headlights
  add(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }), 0.52, 0.3, 0.17, g, false);
  add(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }), 0.52, 0.3, -0.17, g, false);
  // Wheels
  const wheelMat = T('#1e293b'), rimMat = T('#e2e8f0');
  [[-0.3, 0.28], [0.3, 0.28], [-0.3, -0.28], [0.3, -0.28]].forEach(([x, z]) => {
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16).rotateX(Math.PI / 2), wheelMat, x, 0.14, z, g);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10).rotateX(Math.PI / 2), rimMat, x, 0.14, z, g);
  });
  return g;
}
const carRed = makeCar('#ef4444'); scene.add(carRed);
const carBlue = makeCar('#3b82f6'); scene.add(carBlue);
const looseBumper = add(RB(0.12, 0.1, 0.54, 0.03), T('#1d4ed8'), 0, 1.9, 0.1, scene);

// ---------- particles (snowflakes & confetti) ----------
function instanced(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = false; scene.add(m); return m; }
const dummy = new THREE.Object3D();
const snow = instanced(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 110);
const confetti = instanced(new THREE.PlaneGeometry(0.13, 0.075), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 150);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 150; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }

// ---------- sprites & helpers ----------
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function textSprite(text, bg, fg, scale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d');
  g.font = '900 84px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(text).width + 70);
  g.fillStyle = '#111'; roundRect(g, 256 - w / 2, 24, w, 144, 40); g.fill();
  g.fillStyle = bg; roundRect(g, 256 - w / 2 + 7, 31, w - 14, 130, 34); g.fill();
  g.fillStyle = fg; g.fillText(text, 256, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); s.scale.set(scale * 2.67, scale, 1); s.renderOrder = 10; scene.add(s); return s;
}
let lbl10cm;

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
let CAPS = [];
function drawText2D(t) {
  for (const L of LABELS) {
    if (t < L.t0 || t > L.t1) continue;
    const k = clamp((t - L.t0) / 0.22), ko = clamp((L.t1 - t) / 0.12);
    const s = backOut(k) * (0.92 + 0.08 * ko);
    ctx.save(); ctx.globalAlpha = Math.min(1, ko * 1.2, k * 3); ctx.translate(W / 2, 300); ctx.scale(s, s);
    ctx.font = '900 58px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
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
  p = [p[0] + Math.sin(t * 1.3) * 0.014, p[1] + Math.sin(t * 1.9 + 1) * 0.012, p[2]];
  return { p, l, fov, blur };
}

// ---------- world animation update ----------
function update(t) {
  // Sky theme: normal blue -> hot orange summer -> icy winter -> bright sunny celebration
  const heat1 = t >= E.heatBuckle && t < E.cutGap ? eprog(t, E.heatBuckle, E.heatBuckle + 1.0) : 0;
  const heat2 = t >= E.summerStart && t < E.winterStart ? Math.min(eprog(t, E.summerStart, E.summerStart + 1.0), 1 - eprog(t, E.winterStart - 0.6, E.winterStart)) : 0;
  const heat = Math.max(heat1, heat2);
  const cold = t >= E.winterStart && t < E.smoothCross ? Math.min(eprog(t, E.winterStart, E.winterStart + 0.9), 1 - eprog(t, E.smoothCross - 0.6, E.smoothCross)) : 0;

  skyU.top.value.set('#3e9be8').lerp(new THREE.Color('#ff6b1a'), heat).lerp(new THREE.Color('#6fb3e0'), cold);
  skyU.bot.value.set('#d8f0ff').lerp(new THREE.Color('#ffe08a'), heat).lerp(new THREE.Color('#e8f6ff'), cold);
  scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(lerp(2.4, 3.1, heat), 1.8, cold);
  sun.color.set('#fff6e6').lerp(new THREE.Color('#ffbe6b'), heat).lerp(new THREE.Color('#e0f2fe'), cold);
  sunDisc.visible = heat > 0.05;
  sunDisc.scale.setScalar(0.85 + heat * 0.55 + Math.sin(t * 5) * 0.05);
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.08; g.visible = heat < 0.7; });

  // Bridge buckling / gap / interlocking steel expansion joint logic
  let buckle = 0;
  let gap = 0;
  let hasJoint = t >= E.jointInstall;

  if (t >= E.heatBuckle && t < E.cutGap) {
    const bk = eprog(t, E.heatBuckle, E.heatBuckle + 1.4);
    buckle = bk * 0.28; // bends upward like a skateboard ramp!
    gap = bk * 0.04;    // tiny inner clearance so deck corners never z-fight
  }
  if (t >= E.cutGap && t < E.jointInstall) {
    gap = 0.22 * eprog(t, E.cutGap, E.cutGap + 0.7);
  }
  if (t >= E.jointInstall) {
    gap = 0.14;
    // Summer 50C -> teeth slide tightly together (keep 0.03 clearance so steel plates never z-fight!)
    if (t >= E.summerStart && t < E.winterStart) {
      const k = eprog(t, E.summerStart + 0.4, E.summerStart + 2.2);
      gap = lerp(0.14, 0.03, k);
    }
    // Winter freezing -> teeth glide smoothly apart!
    else if (t >= E.winterStart && t < E.smoothCross) {
      const k = eprog(t, E.winterStart + 0.3, E.winterStart + 2.0);
      gap = lerp(0.03, 0.34, k);
    }
    // Smooth crossing -> neutral spacing
    else if (t >= E.smoothCross) {
      const k = eprog(t, E.smoothCross, E.smoothCross + 1.0);
      gap = lerp(0.34, 0.12, k);
    }
  }

  const peakY = 1.98 + Math.sin(buckle) * 2.0;
  deckLPivot.rotation.z = buckle;
  deckRPivot.rotation.z = -buckle;
  deckLPivot.position.set(-gap, peakY, 0);
  deckRPivot.position.set(gap, peakY, 0);

  combL.visible = hasJoint;
  combR.visible = hasJoint;
  rubberSeal.visible = hasJoint;
  if (hasJoint) {
    const jk = eprog(t, E.jointInstall, E.jointInstall + 0.6);
    combL.scale.setScalar(Math.max(0.01, backOut(jk)));
    combR.scale.setScalar(Math.max(0.01, backOut(jk)));
  }

  // Cut flash ring
  cutRing.visible = t >= E.cutGap && t < E.cutGap + 0.45;
  if (cutRing.visible) { const ck = prog(t, E.cutGap, E.cutGap + 0.45); cutRing.scale.setScalar(0.5 + ck * 2.4); cutRing.material.opacity = 1 - ck; }

  // 10 CM gap measurement bracket
  const mk = eprog(t, E.controlGapLabel - 0.5, E.controlGapLabel);
  measure10.visible = t >= E.cutGap + 0.5 && t < E.gapFail;
  measure10.scale.x = Math.max(0.01, mk);
  lbl10cm.visible = measure10.visible && mk > 0.85;
  lbl10cm.position.set(0, 2.75, 0.7);

  // Thermal arrows
  heatArrows.visible = heat2 > 0.15;
  if (heatArrows.visible) {
    const s = 0.85 + Math.sin(t * 7) * 0.1;
    heatArrows.children[0].position.x = -1.25 + Math.sin(t * 5) * 0.12;
    heatArrows.children[1].position.x = 1.25 - Math.sin(t * 5) * 0.12;
    heatArrows.scale.setScalar(s);
  }
  coldArrows.visible = cold > 0.15;
  if (coldArrows.visible) {
    const s = 0.85 + Math.sin(t * 6) * 0.1;
    coldArrows.children[0].position.x = -1.25 - Math.sin(t * 5) * 0.12;
    coldArrows.children[1].position.x = 1.25 + Math.sin(t * 5) * 0.12;
    coldArrows.scale.setScalar(s);
  }

  // Red car: 1) drives firmly glued to left ramp then launches cleanly off peak! 2) smooth ba-dump crossing at end!
  carRed.visible = false;
  if (t >= E.rampCar && t < E.rampCar + 3.2) {
    carRed.visible = true;
    const ck = prog(t, E.rampCar, E.rampCar + 2.6);
    const x = lerp(-3.3, 2.8, ck);
    let y, rz;
    if (x <= 0) {
      // Exact world-space top surface of deckLPivot (tires glued to asphalt!)
      y = peakY + (x + gap) * Math.tan(buckle);
      rz = buckle;
    } else {
      // Smooth ballistic launch right off the peak (no snap/jump!)
      const air = clamp(x / 2.8);
      y = peakY + Math.tan(buckle) * x - 0.32 * x * x;
      rz = lerp(buckle, -0.45, air);
    }
    carRed.position.set(x, y, 0.2);
    carRed.rotation.z = rz;
  } else if (t >= E.smoothCross && t < E.smoothCross + 4.5) {
    carRed.visible = true;
    const ck = prog(t, E.smoothCross, E.smoothCross + 3.8);
    const x = lerp(-3.6, 3.6, ck);
    const dist = Math.abs(x);
    const bounce = dist < 0.35 ? Math.cos(dist / 0.35 * Math.PI / 2) * 0.06 : 0;
    carRed.position.set(x, 2.02 + bounce, 0.2);
    carRed.rotation.z = Math.sin(x * 12) * (dist < 0.35 ? 0.05 : 0);
  }

  // Ba-dump shockwave ring
  bumpRing.visible = t >= E.smoothCross + 1.85 && t < E.smoothCross + 2.55;
  if (bumpRing.visible) {
    const bk = prog(t, E.smoothCross + 1.85, E.smoothCross + 2.55);
    bumpRing.scale.setScalar(0.5 + bk * 3.2);
    bumpRing.material.opacity = 1 - bk;
  }

  // Blue car: hits Control Gap and swallows its own bumper!
  carBlue.visible = t >= E.gapFail - 0.5 && t < E.jointInstall;
  looseBumper.visible = false;
  if (carBlue.visible) {
    const ck = prog(t, E.gapFail - 0.5, E.gapFail + 1.2);
    const x = lerp(-3.2, -0.15, Math.min(1, ck));
    const noseDrop = ck > 0.85 ? eprog(t, E.gapFail + 0.9, E.gapFail + 1.35) : 0;
    carBlue.position.set(x, 1.98 - noseDrop * 0.28, 0.2);
    carBlue.rotation.z = -noseDrop * 0.42;
    if (noseDrop > 0.2) {
      looseBumper.visible = true;
      const bf = eprog(t, E.gapFail + 1.1, E.gapFail + 2.2);
      looseBumper.position.set(0.0, lerp(1.9, -0.15, bf), 0.2);
      looseBumper.rotation.z = bf * 2.5;
    }
  }

  // Snowflakes during winter contraction
  let sn = 0; const sr = rng(23);
  if (cold > 0.1) {
    for (let i = 0; i < 110; i++) {
      const x = -5 + sr() * 10;
      const y = 7 - ((t * (1.2 + sr() * 1.1) + sr() * 8) % 8);
      const z = -1.5 + sr() * 4;
      dummy.position.set(x + Math.sin(t * 2 + i) * 0.25, y, z);
      dummy.scale.setScalar(cold * (0.7 + sr() * 0.7));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      snow.setMatrixAt(sn++, dummy.matrix);
    }
  }
  snow.count = sn; snow.instanceMatrix.needsUpdate = true;

  // Confetti celebration
  let cn = 0; const cr = rng(9);
  if (t >= E.congrats && t < E.congrats + 6.5) {
    for (let i = 0; i < 150; i++) {
      const x = -4.2 + cr() * 8.4, z = -1 + cr() * 2.6, sp = 0.8 + cr() * 0.8, y = 7 - ((t - E.congrats) * sp * 1.8 + cr() * 3);
      if (y < 0.5) continue;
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
  lbl10cm = textSprite('10 CM', '#ffffff', '#ff3b30', 0.36);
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

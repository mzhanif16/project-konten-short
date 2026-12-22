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
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
document.body.appendChild(renderer.domElement); renderer.domElement.style.display = 'none';
const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.appendChild(out);
const ctx = out.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, W / H, 0.05, 400);

// ---------- toon materials & rich procedural textures ----------
const grad = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const R = rng(24);
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#75bf45'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `hsla(${92 + R() * 20},58%,${38 + R() * 18}%,.55)`;
    g.beginPath(); g.ellipse(R() * w, R() * h, 1.5, 4 + R() * 4, R() * 0.6 - 0.3, 0, 7); g.fill();
  }
  for (let i = 0; i < 28; i++) { g.fillStyle = '#fef08a'; g.beginPath(); g.arc(R() * w, R() * h, 2.5, 0, 7); g.fill(); }
}, [6, 3]);
const soilTex = canvasTex(1024, 512, (g, w, h) => {
  const bands = [['#6fb43f', 0, 0.06], ['#4a8229', 0.06, 0.09], ['#6b442a', 0.09, 0.36], ['#7c4d30', 0.36, 0.66], ['#523522', 0.66, 1]];
  for (const [c, a, b] of bands) { g.fillStyle = c; g.fillRect(0, a * h, w, (b - a) * h + 1); }
  for (let i = 0; i < 1200; i++) {
    g.fillStyle = `rgba(25,14,6,${0.08 + R() * 0.14})`;
    g.beginPath(); g.arc(R() * w, 0.1 * h + R() * 0.88 * h, 1 + R() * 3.5, 0, 7); g.fill();
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(195,175,145,${0.25 + R() * 0.25})`;
    g.beginPath(); g.ellipse(R() * w, 0.32 * h + R() * 0.65 * h, 4 + R() * 8, 3 + R() * 5, R() * 2, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(40,22,10,.55)'; g.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    let x = R() * w, y = 0.09 * h + R() * 0.25 * h; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 36; y += 10 + R() * 18; g.lineTo(x, y); }
    g.stroke();
  }
}, [2, 1]);
const woodTex = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#5e3d24'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 5) {
    g.fillStyle = `rgba(38,22,10,${0.18 + R() * 0.2})`;
    g.fillRect(0, y, w, 2 + R() * 2);
  }
});

function add(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- sky, sun, mountains & lighting ----------
const skyU = { top: { value: new THREE.Color('#3e9be8') }, bot: { value: new THREE.Color('#d8f0ff') } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.05,0.55,vP.y); gl_FragColor = vec4(mix(bot,top,k),1.); }',
})));
scene.fog = new THREE.Fog('#d8f0ff', 42, 150);
const hemi = new THREE.HemisphereLight('#eef8ff', '#6da345', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 2.4);
sun.position.set(-8, 16, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target); sun.target.position.set(0, 0.5, 0);

// Mountains, clouds & trees
const mtn = T('#8bb599');
[[-28, -55, 22, 26], [2, -64, 30, 34], [30, -58, 24, 28]].forEach(([x, z, h, r]) => add(new THREE.ConeGeometry(r, h, 24), mtn, x, h / 2 - 1, z, scene, false));
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 });
const clouds = [];
[[-11, 10.5, -20], [10, 13, -26], [17, 9, -18], [-16, 12, -24]].forEach(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 1.7], [-1.9, -0.4, 1.2], [1.9, -0.3, 1.3]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 16, 12), cloudMat, a, b, 0, g, false));
  scene.add(g); clouds.push([g, x]);
});

// ---------- detailed layered soil cutaway ----------
const CUT = 1.65;
const groundSideMat = [T('#5c3f28'), T('#5c3f28'), new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad }), T('#4a311e'), new THREE.MeshToonMaterial({ map: soilTex, gradientMap: grad }), T('#5c3f28')];
add(new THREE.BoxGeometry(26, 2.8, 18), groundSideMat, 0, -1.4, CUT - 9, scene, false);

// Background trees & trackside wooden signal pole
const trunk = T('#7a4d2a'), leafA = T('#43a047'), leafB = T('#66bb6a');
[[-5.8, -3.2], [-3.2, -4.6], [4.4, -3.8], [6.6, -2.8]].forEach(([x, z], i) => {
  add(new THREE.CylinderGeometry(0.14, 0.2, 1.5, 10), trunk, x, 0.75, z);
  add(new THREE.SphereGeometry(1.15, 18, 12), i % 2 ? leafA : leafB, x, 2.2, z);
  add(new THREE.SphereGeometry(0.75, 16, 12), i % 2 ? leafB : leafA, x + 0.5, 2.7, z + 0.25);
});
// Trackside railway signal lamp
const sigG = new THREE.Group(); sigG.position.set(3.4, 0, -1.9); scene.add(sigG);
add(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 10), T('#475569'), 0, 1.4, 0, sigG);
add(RB(0.32, 0.72, 0.24, 0.04), T('#1e293b'), 0, 2.6, 0.12, sigG);
const sigGreen = add(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshBasicMaterial({ color: '#22c55e', toneMapped: false }), 0, 2.76, 0.24, sigG, false);
const sigRed = add(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshBasicMaterial({ color: '#450a0a', toneMapped: false }), 0, 2.44, 0.24, sigG, false);

// Side perforated drainage pipes peeking cleanly out of soil cutaway!
const drainMat = T('#475569');
[-2.6, 2.6].forEach(x => {
  const pipe = add(new THREE.CylinderGeometry(0.16, 0.16, 0.55, 16).rotateX(Math.PI / 2), drainMat, x, -0.35, CUT + 0.02, scene, false);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.58, 14).rotateX(Math.PI / 2), T('#0f172a'), x, -0.35, CUT + 0.02, scene, false);
});

// ---------- sub-ballast core & 420 densely-packed jagged crushed granite ballast rocks ----------
const ballastGroup = new THREE.Group(); scene.add(ballastGroup);
// Inner compact dark sub-ballast core (low & narrow so ALL 420 jagged rocks sit visibly on the outside!)
const bedShape = new THREE.Shape();
bedShape.moveTo(-1.45, 0); bedShape.lineTo(1.45, 0); bedShape.lineTo(0.95, 0.36); bedShape.lineTo(-0.95, 0.36); bedShape.closePath();
const bedGeo = new THREE.ExtrudeGeometry(bedShape, { depth: 18, bevelEnabled: false });
bedGeo.rotateY(Math.PI / 2); bedGeo.translate(-9, 0.0, 0);
add(bedGeo, T('#475569'), 0, 0.0, 0.0, ballastGroup);

// 420 densely packed sharp angular crushed granite stones piled visibly over the whole bed!
const rockGeo = new THREE.DodecahedronGeometry(0.17, 0); // jagged facets!
const rockMat = T('#ffffff');
const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 420);
rocks.castShadow = true; rocks.receiveShadow = true;
ballastGroup.add(rocks);
{
  const rr = rng(77);
  const cols = ['#94a3b8', '#64748b', '#cbd5e1', '#78716c', '#a8a29e', '#57534e', '#b6bcc4'];
  const dm = new THREE.Object3D();
  for (let i = 0; i < 420; i++) {
    const x = -7.6 + rr() * 15.2;
    const h = rr();
    const y = 0.08 + h * 0.46;
    const spread = lerp(1.75, 1.15, h);
    const z = (rr() > 0.5 ? 1 : -1) * (0.35 + rr() * (spread - 0.35));
    // Fill center top between sleepers too
    const finalZ = h > 0.65 ? (rr() - 0.5) * 2.3 : z;
    dm.position.set(x, y, finalZ);
    dm.rotation.set(rr() * 6, rr() * 6, rr() * 6);
    dm.scale.set(0.8 + rr() * 0.85, 0.6 + rr() * 0.6, 0.8 + rr() * 0.85);
    dm.updateMatrix();
    rocks.setMatrixAt(i, dm.matrix);
    rocks.setColorAt(i, new THREE.Color(cols[Math.floor(rr() * cols.length)]));
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.instanceColor.needsUpdate = true;
}

// ---------- 90 smooth round river pebbles (comedy fail beat!) ----------
const pebbleGeo = new THREE.SphereGeometry(0.13, 12, 10);
const pebbles = new THREE.InstancedMesh(pebbleGeo, T('#ffffff'), 90);
pebbles.castShadow = true; pebbles.receiveShadow = true;
scene.add(pebbles);
const pebbleData = [];
{
  const pr = rng(55);
  const pCols = ['#d6c5a9', '#bfa78a', '#e2d5be', '#a69279'];
  for (let i = 0; i < 90; i++) {
    const x = -5.5 + pr() * 11;
    const z = (pr() - 0.5) * 2.5;
    const side = z >= 0 ? 1 : -1;
    pebbleData.push({ x, y: 0.14 + pr() * 0.22, z, side, spd: 1.4 + pr() * 1.8 });
    pebbles.setColorAt(i, new THREE.Color(pCols[Math.floor(pr() * pCols.length)]));
  }
  pebbles.instanceColor.needsUpdate = true;
}

// ---------- detailed wooden sleepers + steel tie plates + true I-beam rails ----------
const trackGroup = new THREE.Group(); scene.add(trackGroup);
const sleeperMat = T('#ffffff', { map: woodTex });
const plateMat = T('#334155');
const railMat = T('#cbd5e1', { emissive: '#64748b', emissiveIntensity: 0.15 });

const sleepers = [];
for (let i = -8; i <= 8; i++) {
  const sg = new THREE.Group(); sg.position.set(i * 0.92, 0.58, 0); trackGroup.add(sg);
  add(RB(0.26, 0.13, 2.15, 0.02), sleeperMat, 0, 0, 0, sg);
  // Steel tie plates + spike bolts clamping both rails
  [-0.58, 0.58].forEach(z => {
    add(RB(0.30, 0.03, 0.24, 0.008), plateMat, 0, 0.075, z, sg);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), T('#94a3b8'), -0.09, 0.09, z + 0.08, sg);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), T('#94a3b8'), 0.09, 0.09, z - 0.08, sg);
  });
  sleepers.push(sg);
}

// True I-beam profiled steel rails running along X
[-0.58, 0.58].forEach(z => {
  add(RB(18, 0.03, 0.14, 0.005), railMat, 0, 0.675, z, trackGroup); // base flange
  add(RB(18, 0.09, 0.045, 0.005), T('#64748b'), 0, 0.72, z, trackGroup); // web
  add(RB(18, 0.05, 0.095, 0.015), T('#f1f5f9'), 0, 0.775, z, trackGroup); // shiny rounded head
});

// ---------- DETAILED EXPRESS TRAIN (Locomotive + Coach!) ----------
const train = new THREE.Group(); scene.add(train);
const wheelMeshes = [];

function addBogie(parent, xPos) {
  const bg = new THREE.Group(); bg.position.set(xPos, 0.2, 0); parent.add(bg);
  add(RB(0.95, 0.14, 1.38, 0.03), T('#1e293b'), 0, 0.06, 0, bg);
  [-0.3, 0.3].forEach(wx => {
    [-0.58, 0.58].forEach(wz => {
      const w = add(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18).rotateX(Math.PI / 2), T('#475569'), wx, 0.0, wz, bg);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12).rotateX(Math.PI / 2), T('#e2e8f0'), wx, 0.0, wz, bg);
      wheelMeshes.push(w);
    });
  });
}

// Locomotive
const loco = new THREE.Group(); train.add(loco);
add(RB(3.1, 0.92, 1.52, 0.12), T('#dc2626'), 0, 0.84, 0, loco); // bright red body
add(RB(3.14, 0.2, 1.54, 0.04), T('#fef3c7'), 0, 0.62, 0, loco); // cream stripe
// Aerodynamic nose
add(new THREE.CylinderGeometry(0.46, 0.76, 0.85, 20).rotateZ(-Math.PI / 2), T('#dc2626'), 1.88, 0.68, 0, loco);
// Cowcatcher plow
add(new THREE.ConeGeometry(0.56, 0.45, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), T('#334155'), 2.15, 0.38, 0, loco);
// Cabin windshield & side windows
add(RB(0.52, 0.42, 1.28, 0.06), T('#38bdf8', { emissive: '#0284c7', emissiveIntensity: 0.2 }), 1.25, 1.12, 0, loco);
[-0.7, 0.0, 0.7].forEach(wx => {
  add(RB(0.48, 0.34, 1.56, 0.05), T('#7dd3fc'), wx - 0.1, 0.98, 0, loco);
});
// Twin glowing headlights
add(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false }), 2.28, 0.66, 0.32, loco, false);
add(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false }), 2.28, 0.66, -0.32, loco, false);
// Roof cooling vents + pantograph horn
add(RB(0.65, 0.14, 0.85, 0.04), T('#475569'), -0.6, 1.36, 0, loco);
add(RB(0.55, 0.14, 0.85, 0.04), T('#475569'), 0.4, 1.36, 0, loco);
addBogie(loco, -0.95);
addBogie(loco, 0.95);

// Accordion coupler
add(RB(0.35, 0.78, 1.18, 0.04), T('#1e293b'), -1.7, 0.8, 0, train);

// Passenger Coach
const coach = new THREE.Group(); coach.position.set(-3.4, 0, 0); train.add(coach);
add(RB(3.1, 0.92, 1.52, 0.12), T('#dc2626'), 0, 0.84, 0, coach);
add(RB(3.14, 0.2, 1.54, 0.04), T('#fef3c7'), 0, 0.62, 0, coach);
[-0.95, -0.3, 0.35, 1.0].forEach(wx => {
  add(RB(0.46, 0.34, 1.56, 0.05), T('#7dd3fc'), wx, 0.98, 0, coach);
});
add(RB(0.85, 0.14, 0.88, 0.04), T('#94a3b8'), 0, 1.36, 0, coach);
addBogie(coach, -0.95);
addBogie(coach, 0.95);

// ---------- weight-distribution force arrows (spreading outward right on the front cutaway!) ----------
const forceArrows = new THREE.Group(); forceArrows.position.set(0, 0, CUT + 0.08); scene.add(forceArrows);
const arrowMat = new THREE.MeshBasicMaterial({ color: '#ff4757', toneMapped: false });
[[-0.95, 0.58], [-0.48, 0.30], [0.0, 0.0], [0.48, -0.30], [0.95, -0.58]].forEach(([dx, rot]) => {
  const g = new THREE.Group(); g.position.set(dx, 0.55 - Math.abs(dx) * 0.14, 0); g.rotation.z = rot;
  add(new THREE.BoxGeometry(0.08, 0.34, 0.06), arrowMat, 0, 0.16, 0, g, false);
  add(new THREE.ConeGeometry(0.16, 0.28, 10).rotateX(Math.PI), arrowMat, 0, -0.06, 0, g, false);
  forceArrows.add(g);
});

// ---------- raindrops & drainage water flow ----------
const dummy = new THREE.Object3D();
const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.42, 0.025), new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.78, toneMapped: false }), 160);
rain.frustumCulled = false; scene.add(rain);
const drainDrops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false }), 24);
drainDrops.frustumCulled = false; scene.add(drainDrops);

// Confetti
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 150);
confetti.frustumCulled = false; scene.add(confetti);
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
  p = [p[0] + Math.sin(t * 1.1) * 0.014, p[1] + Math.sin(t * 1.7 + 1) * 0.012, p[2]];
  return { p, l, fov, blur };
}

// ---------- world animation update ----------
function update(t) {
  // Stormy rain sky during drainage test
  const storm = t >= E.rainStart && t < E.expressRun ? Math.min(eprog(t, E.rainStart, E.rainStart + 0.9), 1 - eprog(t, E.expressRun - 0.6, E.expressRun)) : 0;
  skyU.top.value.set('#3e9be8').lerp(new THREE.Color('#334155'), storm);
  skyU.bot.value.set('#d8f0ff').lerp(new THREE.Color('#94a3b8'), storm);
  scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(2.4, 1.0, storm);
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.08; });

  // Track states: 1) Soft dirt sink -> 2) Round pebbles roll out -> 3) Sharp crushed ballast!
  const hasBallast = t >= E.ballastDrop;
  const hasPebbles = t >= E.pebbleStart && !hasBallast;
  ballastGroup.visible = hasBallast;
  if (hasBallast) {
    const bk = eprog(t, E.ballastDrop, E.ballastDrop + 0.6);
    ballastGroup.scale.set(1, Math.max(0.01, backOut(bk)), 1);
  }

  // Round pebbles roll outward when hit by train!
  pebbles.visible = hasPebbles;
  if (hasPebbles) {
    const roll = eprog(t, E.pebbleRoll, E.pebbleRoll + 1.4);
    for (let i = 0; i < pebbleData.length; i++) {
      const p = pebbleData[i];
      dummy.position.set(p.x, p.y - roll * 0.1, p.z + p.side * roll * p.spd * 0.9);
      dummy.rotation.set(roll * 6, 0, roll * 4);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
    }
    pebbles.instanceMatrix.needsUpdate = true;
  }

  // Track height & muddy sink/twist during Beat 1
  let sinkY = -0.52; // tracks directly on plain dirt before ballast
  let twistZ = 0;
  if (hasBallast) {
    sinkY = 0;
  } else if (t >= E.mudSink && t < E.pebbleStart) {
    const sk = eprog(t, E.mudSink, E.mudSink + 1.3);
    sinkY = -0.52 - sk * 0.32;
    twistZ = sk * 0.07;
  } else if (hasPebbles) {
    sinkY = -0.22 - eprog(t, E.pebbleRoll, E.pebbleRoll + 1.0) * 0.25;
  }
  trackGroup.position.y = sinkY;
  trackGroup.rotation.z = twistZ;
  trackGroup.rotation.x = t >= E.mudSink && t < E.pebbleStart ? eprog(t, E.mudSink, E.mudSink + 1.3) * 0.08 : 0;

  // Signal lamp switches green once ballast is locked in!
  sigGreen.material.color.set(hasBallast ? '#22c55e' : '#052e16');
  sigRed.material.color.set(hasBallast ? '#450a0a' : '#ff2e2e');

  // Train motion: 1) Slow sink pass -> 2) Pebble scatter pass -> 3) Rock-solid express rocket!
  let trainX = -10;
  let wheelRot = 0;
  if (t >= E.mudSink - 1.2 && t < E.pebbleStart) {
    const k = prog(t, E.mudSink - 1.2, E.mudSink + 2.5);
    trainX = lerp(-6.5, 0.2, easeOut(k));
    wheelRot = -trainX * 4;
  } else if (t >= E.pebbleRoll - 0.8 && t < E.ballastDrop) {
    const k = prog(t, E.pebbleRoll - 0.8, E.pebbleRoll + 1.8);
    trainX = lerp(-6.0, 0.8, easeOut(k));
    wheelRot = -trainX * 4;
  } else if (t >= E.expressRun && t < E.congrats + 1.5) {
    const k = prog(t, E.expressRun, E.expressRun + 3.2);
    trainX = lerp(-8.5, 9.5, k);
    wheelRot = -trainX * 5;
  }
  train.visible = (trainX > -9.5 && trainX < 9.0);
  train.position.set(trainX, sinkY + 0.8, 0);
  train.rotation.z = twistZ;
  wheelMeshes.forEach(w => { w.rotation.z = wheelRot; });

  // Weight-distribution force arrows fanning outward through interlocking rocks
  forceArrows.visible = t >= E.puzzleLock && t < E.rainStart;
  if (forceArrows.visible) {
    const bob = Math.sin(t * 7) * 0.08;
    forceArrows.position.y = 0.05 + bob;
  }

  // Falling rain + draining water droplets exiting side pipes
  let rn = 0; const rr = rng(31);
  if (storm > 0.05) {
    for (let i = 0; i < 160; i++) {
      const x = -7 + rr() * 14;
      const y = 9 - ((t * 11 + rr() * 10) % 10);
      const z = -2 + rr() * 5;
      dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0.12);
      dummy.scale.setScalar(storm); dummy.updateMatrix();
      rain.setMatrixAt(rn++, dummy.matrix);
    }
  }
  rain.count = rn; rain.instanceMatrix.needsUpdate = true;

  let dn = 0;
  if (storm > 0.25) {
    for (let i = 0; i < 16; i++) {
      const ph = (t * 1.4 + i / 16) % 1;
      const sideX = i % 2 === 0 ? -2.6 : 2.6;
      dummy.position.set(sideX + Math.sin(i) * 0.04, -0.35 - ph * 0.55, CUT + 0.3 + ph * 0.4);
      dummy.scale.setScalar(1 - ph * 0.4); dummy.updateMatrix();
      drainDrops.setMatrixAt(dn++, dummy.matrix);
    }
  }
  drainDrops.count = dn; drainDrops.instanceMatrix.needsUpdate = true;

  // Confetti celebration
  let cn = 0; const cr = rng(9);
  if (t >= E.congrats && t < E.congrats + 6.5) {
    for (let i = 0; i < 150; i++) {
      const x = -4.5 + cr() * 9, z = -1.5 + cr() * 4, sp = 0.8 + cr() * 0.8, y = 7 - ((t - E.congrats) * sp * 1.8 + cr() * 3);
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

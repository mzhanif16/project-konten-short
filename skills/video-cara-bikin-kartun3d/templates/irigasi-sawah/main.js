import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHOTS, CHARS, LABELS, FPS, E, TOP, X0, X1, N, STEP, slopeY } from './data.js';

const W = 1080, H = 1920, CUT = 1.5, ZB = -24;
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
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.appendChild(renderer.domElement); renderer.domElement.style.display = 'none';
const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.appendChild(out);
const ctx = out.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, W / H, 0.05, 400);

const grad = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const R = rng(7);
const grassTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(40,90,20,${0.08 + R() * 0.14})`; g.beginPath(); g.ellipse(R() * w, R() * h, 1.6, 4 + R() * 3, R() - 0.5, 0, 7); g.fill(); } });
const soilTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(40,25,10,${0.05 + R() * 0.1})`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,240,210,${0.25 + R() * 0.2})`; g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 8, 3 + R() * 4, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,24,12,.35)'; g.lineCap = 'round'; g.lineWidth = 2.5;
  for (let i = 0; i < 10; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (R() - 0.5) * 40; y += 10 + R() * 18; g.lineTo(x, y); } g.stroke(); }
});
const furrowTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(60,35,15,.22)'; g.fillRect(0, y, w, 10); } for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(60,35,15,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 3, 3); } });
const crackTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,40,15,.6)'; g.lineWidth = 3; g.lineJoin = 'round';
  for (let i = 0; i < 70; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 70; y += (R() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
});
const stripeTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,255,0)`; } g.fillStyle = 'rgba(150,210,255,1)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(R() * w, R() * h, 3 + R() * 5, 18 + R() * 40); } });
const crackDecalTex = canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(80,50,20,.7)'; g.lineWidth = 3; for (let i = 0; i < 80; i++) { let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 70; y += (R() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); } });

function add(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// kotak yang bisa diubah bentuk (atas miring/datar) dengan UV koordinat dunia
function dbox(mats, cast = true) { const geo = new THREE.BoxGeometry(1, 1, 1); const m = new THREE.Mesh(geo, mats); m.userData.o = geo.attributes.position.array.slice(); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }
function shape(m, x0, x1, z0, z1, yb, yl, yr = yl, s = 6) {
  const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv, o = m.userData.o;
  for (let i = 0; i < pos.count; i++) {
    const x = o[i * 3] < 0 ? x0 : x1, z = o[i * 3 + 2] < 0 ? z0 : z1, y = o[i * 3 + 1] < 0 ? yb : (o[i * 3] < 0 ? yl : yr);
    pos.setXYZ(i, x, y, z); const f = Math.floor(i / 4);
    if (f < 2) uv.setXY(i, z / s, y / s); else if (f < 4) uv.setXY(i, x / s, z / s); else uv.setXY(i, x / s, y / s);
  }
  pos.needsUpdate = uv.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox();
}

// ---------- langit & cahaya ----------
const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(220, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.05,0.55,vP.y); gl_FragColor = vec4(mix(bot,top,k),1.); }' })));
scene.fog = new THREE.Fog('#d8f0ff', 45, 160);
const hemi = new THREE.HemisphereLight('#e8f6ff', '#7a9a55', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 2.4); sun.position.set(-6, 18, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -8, near: 1, far: 60 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target); sun.target.position.set(-1, 2, -2);
const sunDisc = add(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3b0', toneMapped: false, fog: false }), -50, 55, -150, scene, false);

const mtn = T('#8fb59a');
[[-40, -80, 26, 32], [-8, -95, 34, 40], [28, -82, 26, 30], [60, -100, 30, 36], [-70, -95, 28, 32]].forEach(([x, z, h, r]) => add(new THREE.ConeGeometry(r, h, 24), mtn, x, h / 2 - 1, z, scene, false));
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 }); const clouds = [];
[[-16, 20, -34], [12, 24, -46], [26, 17, -30], [-32, 26, -52], [2, 16, -26]].forEach(([x, y, z]) => { const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 2.0], [-2.2, -0.4, 1.4], [2.2, -0.3, 1.5], [1, 0.8, 1.3], [-1.1, 0.7, 1.2]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 20, 14), cloudMat, a, b, 0, g, false)); scene.add(g); clouds.push([g, x]); });

// ---------- tanah ----------
const grassMat = T('#7cc44a', { map: grassTex }), soilMat = T('#6b4a30', { map: soilTex }), soilDark = T('#5c3f28', { map: soilTex });
const fieldMat = T('#a77a4c', { map: furrowTex }), edgeGreen = T('#5f9e35'), edgeField = T('#4a3422');
const block = (x0, x1, top, topMat = grassMat) => { const m = dbox([soilDark, soilDark, topMat, soilDark, soilMat, soilDark], false); shape(m, x0, x1, ZB, CUT, -12, top); return m; };
const edge = (x0, x1, top, mat = edgeGreen) => { const m = dbox(mat, false); shape(m, x0, x1, CUT - 0.03, CUT + 0.006, top - 0.16, top + 0.004); return m; };
// dataran atas (dipisah sungai) dan dasar sungai
block(-20, -11.1, TOP); edge(-20, -11.1, TOP);
block(-8.9, X0, TOP); edge(-8.9, X0, TOP);
block(-11.1, -8.9, TOP - 0.85, soilDark);
// lembah
block(X1, 24, 0); edge(X1, 24, 0);
// petak lereng (bisa berubah dari miring jadi datar)
const steps = STEP.map(s => Object.assign(s, { body: dbox([soilDark, soilDark, fieldMat, soilDark, soilMat, soilDark]), rim: dbox(edgeField, false) }));
// pematang + air petak + rumpun padi dibuat di bawah

// pohon & gubuk
const trunk = T('#8a5a33'), leafA = T('#4caf50'), leafB = T('#66bb4a');
const trees = [[-14, -6, TOP], [-16, -1, TOP], [-13, -12, TOP], [-7.5, -9, TOP], [12, -6, 0], [15, -2.5, 0], [10.5, -10, 0], [18, -7, 0], [-18, -9, TOP]];
trees.forEach(([x, z, y], i) => { add(new THREE.CylinderGeometry(0.16, 0.22, 1.7, 12), trunk, x, y + 0.85, z); add(new THREE.SphereGeometry(1.25 + (i % 3) * 0.2, 20, 14), i % 2 ? leafA : leafB, x, y + 2.5, z); add(new THREE.SphereGeometry(0.85, 16, 12), i % 2 ? leafB : leafA, x + 0.6, y + 3.1, z + 0.3); });
[[-13.5, 0.6, TOP], [11.5, 0.8, 0], [-7.6, -6.5, TOP], [16, 0.5, 0]].forEach(([x, z, y]) => add(new THREE.SphereGeometry(0.45, 16, 12), leafB, x, y + 0.3, z));
const hut = new THREE.Group(); hut.position.set(10.2, 0, -2.2); scene.add(hut);
const bamboo = T('#c9a25a');
for (const [x, z] of [[-1, -0.9], [1, -0.9], [-1, 0.9], [1, 0.9]]) add(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), bamboo, x, 1.1, z, hut);
add(RB(2.3, 0.1, 2.0, 0.03), T('#b08a4a'), 0, 0.7, 0, hut);
add(new THREE.ConeGeometry(1.9, 1.2, 4).rotateY(Math.PI / 4), T('#b58b3c'), 0, 2.75, 0, hut);

// ---------- sungai, bendung ----------
const waterMat = T('#5fc0ff', { map: stripeTex, transparent: true, opacity: 0.88, emissive: '#1f73b8', emissiveIntensity: 0.3 });
const waterUp = dbox(waterMat, false), waterDown = dbox(waterMat, false);
const WZ = -2.0; // posisi bendung
const stones = [];
{ const sr = rng(4); for (let i = 0; i < 8; i++) { const s = add(new THREE.IcosahedronGeometry(0.28 + sr() * 0.08, 1), T(i % 2 ? '#8d8d86' : '#a3a29a', { flatShading: true }), -11.0 + i * 0.3, TOP - 0.62 + (i % 2) * 0.12, WZ + (sr() - 0.5) * 0.2); s.scale.set(1, 0.8, 0.9); stones.push(s); } }
const weir = add(RB(2.3, 0.85, 0.6, 0.06), T('#cfcac0', { map: soilTex }), -10, TOP - 0.85 + 0.425, WZ);
const weirFall = add(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshToonMaterial({ map: stripeTex.clone(), gradientMap: grad, transparent: true, opacity: 0.85, color: '#9fdcff' }), -10, TOP - 0.3, WZ + 0.32, scene, false);
weirFall.material.map.wrapS = weirFall.material.map.wrapT = THREE.RepeatWrapping;

// ---------- saluran ----------
const CH = [[-8.9, -3.2], [-6.75, -3.2], [-6.75, 0.4], [-6.25, 0.4]];
const segs = []; let L = 0;
for (let i = 0; i < CH.length - 1; i++) { const [ax, az] = CH[i], [bx, bz] = CH[i + 1], len = Math.hypot(bx - ax, bz - az); segs.push({ ax, az, bx, bz, len, c: L, trench: dbox(T('#4a3220'), false), bankA: dbox(T('#6f8a3a'), false), bankB: dbox(T('#6f8a3a'), false), water: dbox(waterMat, false) }); L += len; }
function segBox(m, s, f, wHalf, yb, yt, off = 0) {
  if (f <= 0.001) { m.visible = false; return; } m.visible = true;
  const ex = s.ax + (s.bx - s.ax) * f, ez = s.az + (s.bz - s.az) * f;
  if (s.az === s.bz) { const x0 = Math.min(s.ax, ex) - (s.c > 0 ? wHalf : 0), x1 = Math.max(s.ax, ex) + wHalf * (f >= 1 ? 1 : 0); shape(m, x0, x1, s.az - wHalf + off, s.az + wHalf + off, yb, yt); }
  else { const z0 = Math.min(s.az, ez) - wHalf, z1 = Math.max(s.az, ez) + (f >= 1 ? wHalf : 0); shape(m, s.ax - wHalf + off, s.ax + wHalf + off, z0, z1, yb, yt); }
}
// pintu air
const gate = new THREE.Group(); gate.position.set(-6.42, TOP, 0.4); scene.add(gate);
const wood = T('#8a5a33'), woodL = T('#b07a45');
add(RB(0.12, 0.9, 0.12, 0.02), wood, 0, 0.35, -0.36, gate); add(RB(0.12, 0.9, 0.12, 0.02), wood, 0, 0.35, 0.36, gate);
add(RB(0.14, 0.1, 0.86, 0.02), wood, 0, 0.82, 0, gate);
const plank = add(RB(0.07, 0.45, 0.62, 0.02), woodL, 0, 0.18, 0, gate);
add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), T('#555'), 0, 0.9, 0, plank);

// ---------- pematang, air petak, padi ----------
const bundMat = T('#7b8a3c');
const NOTCH = [0.35, 0.85];
STEP.forEach((s, i) => {
  s.bunds = [];
  const zs = i < N - 1 ? [[ZB, NOTCH[0]], [NOTCH[1], CUT]] : [[ZB, CUT]];
  for (const [z0, z1] of zs) { const b = add(RB(0.26, 0.24, z1 - z0, 0.06), bundMat, s.b - 0.13, s.h + 0.1, (z0 + z1) / 2); b.userData.y = s.h + 0.1; s.bunds.push(b); }
  s.water = dbox(T('#62c4ff', { map: stripeTex, transparent: true, opacity: 0.82, emissive: '#1f73b8', emissiveIntensity: 0.35 }), false);
  s.water.material.map = stripeTex.clone(); s.water.material.map.wrapS = s.water.material.map.wrapT = THREE.RepeatWrapping; s.water.material.map.repeat.set(1, 0.4);
});
const fallMat = () => { const m = new THREE.MeshToonMaterial({ map: stripeTex.clone(), gradientMap: grad, transparent: true, opacity: 0.9, color: '#a8e0ff', side: THREE.DoubleSide, emissive: '#2a86cc', emissiveIntensity: 0.3 }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; return m; };
const falls = STEP.slice(0, N - 1).map((s, i) => { const dh = s.h - STEP[i + 1].h; const m = add(new THREE.PlaneGeometry(0.5, dh).rotateY(Math.PI / 2).translate(0, -dh / 2, 0), fallMat(), s.b + 0.02, s.h + 0.14, (NOTCH[0] + NOTCH[1]) / 2, scene, false); m.userData.dh = dh; return m; });
const inFall = add(new THREE.PlaneGeometry(0.4, 1).rotateY(Math.PI / 2).translate(0, -0.5, 0), fallMat(), X0 + 0.02, TOP + 0.03, 0.4, scene, false);

const tuft = mergeGeometries([0, 1, 2].map(k => new THREE.ConeGeometry(0.035, 0.42, 4).translate(0, 0.21, 0).rotateZ((k - 1) * 0.32).rotateY(k * 2.1)));
const riceMat = T('#57b947');
const rice = new THREE.InstancedMesh(tuft, riceMat, 400); rice.castShadow = true; scene.add(rice);
const seed = new THREE.InstancedMesh(tuft, T('#6cc04a'), 200); seed.castShadow = true; scene.add(seed);
const RICE = []; STEP.forEach((s, i) => { for (let xi = 0; xi < 4; xi++) for (let zi = 0; zi < 14; zi++) RICE.push({ i, x: s.a + 0.35 + xi * (s.b - s.a - 0.75) / 3, z: -6 + zi * 0.52 }); });
const SEEDS = []; for (let x = X0 + 0.5; x < X1 - 0.3; x += 0.75) for (let z = -5.5; z < 1.3; z += 0.6) SEEDS.push({ x, z });

// ---------- partikel ----------
const dummy = new THREE.Object3D();
function inst(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m; }
const rain = inst(new THREE.CylinderGeometry(0.01, 0.01, 0.35, 4), new THREE.MeshBasicMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.8 }), 350);
const drops = inst(new THREE.SphereGeometry(1, 10, 8), T('#7fd0ff', { emissive: '#2a86cc', emissiveIntensity: 0.4 }), 260);
const mud = inst(new THREE.IcosahedronGeometry(1, 0), T('#6b4a30', { flatShading: true }), 120);
const dust = inst(new THREE.SphereGeometry(1, 12, 10), T('#e2d3b6', { transparent: true }), 60);
const confetti = inst(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 160; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }
const flowDots = inst(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: '#8ee6ff', toneMapped: false }), 40);
const flowPts = [[-10, 5.75, -9], [-10, 5.85, -4.0], [-9.2, 6.05, -3.2], [-6.75, 6.05, -3.2], [-6.75, 6.05, 0.4], [-6.15, 6.0, 0.55], [X0 + 0.2, STEP[0].h + 0.2, 0.6]];
STEP.forEach((s, i) => { flowPts.push([s.b - 0.3, s.h + 0.2, 0.6]); if (i < N - 1) flowPts.push([s.b + 0.15, STEP[i + 1].h + 0.2, 0.6]); });
const flowCurve = new THREE.CatmullRomCurve3(flowPts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.1);
const crackDecal = new THREE.MeshBasicMaterial({ map: crackDecalTex, transparent: true, opacity: 0, depthWrite: false });
crackDecalTex.repeat.set(4, 4);
add(new THREE.PlaneGeometry(19, 26).rotateX(-Math.PI / 2), crackDecal, 14.5, 0.01, -11.5, scene, false);
add(new THREE.PlaneGeometry(8.6, 26).rotateX(-Math.PI / 2), crackDecal, -15.4, TOP + 0.01, -11.5, scene, false);

// ---------- karakter ----------
const loader = new THREE.TextureLoader(); const charTex = {}, charMeshes = {};
for (const [id, def] of Object.entries(CHARS)) {
  const h = 1.8 * def.scale * 600 / 560, w = h * 480 / 600;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - h * (40 / 600), 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })); m.castShadow = true;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5 }); scene.add(m); charMeshes[id] = m;
}
async function prepareTextures() {
  const names = new Set();
  for (const [id, def] of Object.entries(CHARS)) for (const tr of def.track) { names.add(`${id}_${tr[5]}_${tr[6]}`); if (!['shock', 'smug'].includes(tr[5])) names.add(`${id}_blink_${tr[6]}`); }
  await Promise.all([...names].map(async n => { const t = await loader.loadAsync(`/tex/${n}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; charTex[n] = t; }));
}

// ---------- teks 2D ----------
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
let CAPS = [], vignette;
function drawText2D(t) {
  for (const Lb of LABELS) {
    if (t < Lb.t0 || t > Lb.t1) continue;
    const k = clamp((t - Lb.t0) / 0.22), ko = clamp((Lb.t1 - t) / 0.12), s = backOut(k) * (0.92 + 0.08 * ko);
    ctx.save(); ctx.globalAlpha = Math.min(1, ko * 1.2, k * 3); ctx.translate(W / 2, 300); ctx.scale(s, s);
    ctx.font = '900 58px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(Lb.text).width + 84, h = 100;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; roundRect(ctx, -w / 2, -h / 2 + 9, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#151515'; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = Lb.bg; roundRect(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, (h - 14) / 2); ctx.fill();
    ctx.fillStyle = '#151515'; ctx.fillText(Lb.text, 0, 4); ctx.restore();
  }
  const c = CAPS.find(c => t >= c.s && t < c.e);
  if (c) { const k = clamp((t - c.s) / 0.1), s = 0.85 + 0.15 * easeOut(k);
    ctx.save(); ctx.translate(W / 2, 1400); ctx.scale(s, s); ctx.font = '800 88px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6; ctx.lineWidth = 15; ctx.strokeStyle = '#000'; ctx.strokeText(c.t, 0, 0);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff'; ctx.fillText(c.t, 0, 0); ctx.restore(); }
}
function makeVignette() { vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H; const g = vignette.getContext('2d'); const gr = g.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }

// ---------- kamera ----------
function poseIn(s, t) { const K = s.keys; if (t <= K[0].t) return { p: K[0].p, l: K[0].l };
  for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1].t) { const k = ease(prog(t, K[i].t, K[i + 1].t)); return { p: K[i].p.map((v, j) => lerp(v, K[i + 1].p[j], k)), l: K[i].l.map((v, j) => lerp(v, K[i + 1].l[j], k)) }; }
  const Lk = K[K.length - 1]; return { p: Lk.p, l: Lk.l }; }
function cameraAt(t) {
  let i = SHOTS.findIndex(s => t >= s.t0 && t < s.t1); if (i < 0) i = SHOTS.length - 1;
  const s = SHOTS[i]; let { p, l } = poseIn(s, t); let fov = s.fov, blur = 0;
  if (i > 0 && !s.cut && t - s.t0 < 0.32) { const pr = SHOTS[i - 1], a = poseIn(pr, pr.t1), k = ease((t - s.t0) / 0.32); p = a.p.map((v, j) => lerp(v, p[j], k)); l = a.l.map((v, j) => lerp(v, l[j], k)); fov = lerp(pr.fov, fov, k); blur = Math.sin(k * Math.PI) * 5; }
  p = [p[0] + Math.sin(t * 1.3) * 0.018, p[1] + Math.sin(t * 1.9 + 1) * 0.014, p[2]];
  if (t > E.erosi0 && t < E.erosi1) { const sh = 0.035; p = [p[0] + Math.sin(t * 70) * sh, p[1] + Math.cos(t * 63) * sh, p[2]]; }
  return { p, l, fov, blur };
}

// ---------- update ----------
const C = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
function surfaceY(x, t) { // tinggi permukaan petak/lereng saat t
  const i = clamp(Math.floor((x - X0) / ((X1 - X0) / N)), 0, N - 1), s = STEP[i], k = eprog(t, E.potong0 + i * 0.25, E.potong0 + 0.9 + i * 0.25);
  return lerp(slopeY(x), s.h, k);
}
function update(t) {
  const dry = t >= E.kemarau0 && t < E.normal ? eprog(t, E.kemarau0, E.kemarau1) : 0;
  skyU.top.value.copy(C('#3e9be8', '#e0a347', dry)); skyU.bot.value.copy(C('#d8f0ff', '#fff0b8', dry)); scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(2.4, 3.0, dry); sun.color.copy(C('#fff6e6', '#ffd28a', dry)); hemi.intensity = lerp(1.25, 1.1, dry);
  sunDisc.scale.setScalar(1 + dry * 0.8); sunDisc.material.color.copy(C('#fff3b0', '#ffb347', dry));
  grassMat.color.copy(C('#7cc44a', '#cdb66a', dry)); edgeGreen.color.copy(C('#5f9e35', '#a8914c', dry));
  leafA.color.copy(C('#4caf50', '#b3a04a', dry)); leafB.color.copy(C('#66bb4a', '#c2ac55', dry));
  crackDecal.opacity = dry * 0.8;
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.08; g.visible = dry < 0.5; });

  // tanah sawah: kering -> basah -> kering retak -> tanah baru
  const wet = t < E.potong0 ? Math.max(eprog(t, E.hujan0 + 0.3, E.hujan1) * (1 - eprog(t, 3.7, E.kering1)), t >= E.erosi0 ? 0.7 : 0) : 0;
  fieldMat.color.copy(t < E.potong0 ? C('#b8895a', '#6e4c31', wet) : C('#9a6c44', '#9a6c44', 0));
  fieldMat.map = t >= E.kering0 && t < E.potong0 && t < E.erosi0 ? crackTex : furrowTex;
  steps.forEach((s, i) => {
    const k = eprog(t, E.potong0 + i * 0.25, E.potong0 + 0.9 + i * 0.25);
    const yl = lerp(slopeY(s.a), s.h, k), yr = lerp(slopeY(s.b), s.h, k);
    shape(s.body, s.a, s.b, ZB, CUT, -12, yl, yr); shape(s.rim, s.a, s.b, CUT - 0.03, CUT + 0.006, Math.min(yl, yr) - 0.16, yl + 0.004, yr + 0.004);
    const bk = t < E.pematang0 ? 0 : backOut(prog(t, E.pematang0 + i * 0.12, E.pematang0 + 0.35 + i * 0.12));
    s.bunds.forEach(b => { b.visible = bk > 0.01; b.scale.y = Math.max(0.01, bk); b.position.y = s.h + 0.1 * bk; });
    const [f0, f1] = E.isi[i], lv = t < f0 ? 0 : eprog(t, f0, f1) * 0.15;
    s.water.visible = lv > 0.003; if (s.water.visible) shape(s.water, s.a + 0.03, s.b - 0.26, ZB, CUT - 0.01, s.h - 0.02, s.h + lv);
    s.water.material.map.offset.y = -t * 0.05;
  });
  // sungai & bendung
  const wk = eprog(t, E.bendungAir, E.bendungAir + 0.9);
  shape(waterUp, -11.08, -8.92, ZB, WZ - 0.28, TOP - 0.85, lerp(TOP - 0.42, TOP - 0.06, wk), undefined, 3);
  shape(waterDown, -11.08, -8.92, WZ + 0.28, CUT - 0.005, TOP - 0.85, lerp(TOP - 0.42, TOP - 0.55, wk), undefined, 3);
  stripeTex.offset.y = t * 0.35; stripeTex.offset.x = 0;
  stones.forEach((s, i) => { const k = backOut(prog(t, E.batu0 + i * 0.1, E.batu0 + 0.3 + i * 0.1)); s.visible = k > 0.01; s.scale.set(k, 0.8 * k, 0.9 * k); });
  const ck = eprog(t, E.semen0, E.semen1); weir.visible = ck > 0.01; weir.scale.y = Math.max(0.01, ck); weir.position.y = TOP - 0.85 + 0.425 * ck;
  weirFall.visible = t > E.bendungAir + 0.6; weirFall.material.map.offset.y = t * 1.5;
  // saluran
  const dug = L * eprog(t, E.gali0, E.gali1), wl = L * prog(t, E.alir0, E.alir1);
  segs.forEach(s => { const f = clamp((dug - s.c) / s.len), fw = clamp((wl - s.c) / s.len);
    segBox(s.trench, s, f, 0.3, TOP - 0.1, TOP + 0.006); segBox(s.bankA, s, f, 0.08, TOP - 0.05, TOP + 0.09, 0.36); segBox(s.bankB, s, f, 0.08, TOP - 0.05, TOP + 0.09, -0.36);
    segBox(s.water, s, fw, 0.24, TOP - 0.05, TOP + 0.04); });
  // pintu air
  const gk = backOut(prog(t, E.pintu, E.pintu + 0.4)); gate.visible = t >= E.pintu; gate.scale.setScalar(Math.max(0.01, gk));
  plank.position.y = 0.18 + 0.45 * eprog(t, E.buka, E.buka + 0.5);
  // aliran masuk dari ujung saluran
  const pourSlope = t >= E.alir1 && t < E.potong0, pourGate = t >= E.buka + 0.2;
  const tgtY = pourGate ? STEP[0].h + 0.12 : slopeY(X0 + 0.1);
  inFall.visible = pourSlope || pourGate; inFall.scale.y = Math.max(0.05, TOP + 0.03 - tgtY); inFall.material.map.offset.y = t * 1.6;
  falls.forEach((f, i) => { const k = prog(t, E.terjun[i], E.terjun[i] + 0.35); f.visible = k > 0; f.scale.y = Math.max(0.01, k); f.material.map.offset.y = t * 1.6; });

  // padi di lereng (awal) dan di petak (setelah air)
  let sn = 0; const yellow = eprog(t, E.kering0, E.kering1);
  seed.material.color.copy(C('#6cc04a', '#c9a44a', yellow));
  if (t < E.erosi1) SEEDS.forEach((p, j) => { const washed = t > E.erosi0 && p.z > -0.3 && p.z < 1.3 ? prog(t, E.erosi0 + (p.x - X0) * 0.1, E.erosi0 + 0.4 + (p.x - X0) * 0.1) : 0; const sc = (1 - washed) * (0.75 - yellow * 0.2); if (sc < 0.02) return;
    dummy.position.set(p.x, slopeY(p.x), p.z); dummy.scale.set(sc, sc * (1 - yellow * 0.35), sc); dummy.rotation.set(yellow * 0.4 * ((j % 3) - 1), j, 0); dummy.updateMatrix(); seed.setMatrixAt(sn++, dummy.matrix); });
  seed.count = sn; seed.instanceMatrix.needsUpdate = true;
  let rn = 0;
  RICE.forEach((p, j) => { const [f0, f1] = E.isi[p.i]; if (t < f0 + 0.4) return; const g = 0.55 * eprog(t, f0 + 0.4, f1 + 0.6) + 0.55 * eprog(t, E.padi0 + 6, E.padi1); if (g < 0.02) return;
    dummy.position.set(p.x, STEP[p.i].h, p.z); dummy.scale.setScalar(g); dummy.rotation.set(Math.sin(t * 1.5 + j) * 0.05, j, 0); dummy.updateMatrix(); rice.setMatrixAt(rn++, dummy.matrix); });
  rice.count = rn; rice.instanceMatrix.needsUpdate = true;

  // hujan
  let hn = 0; const hr = rng(21);
  if (t >= E.hujan0 && t < E.hujan1) { const a = Math.min(prog(t, E.hujan0, E.hujan0 + 0.3), 1 - prog(t, E.hujan1 - 0.3, E.hujan1));
    for (let i = 0; i < 350; i++) { const x = X0 - 1 + hr() * 13, z = -6 + hr() * 8, ph = (t * 1.6 + hr()) % 1, y = 12 - ph * 12; if (y < slopeY(clamp(x, X0, X1))) continue; dummy.position.set(x, y, z); dummy.scale.setScalar(a); dummy.rotation.set(0, 0, 0.08); dummy.updateMatrix(); rain.setMatrixAt(hn++, dummy.matrix); } }
  rain.count = hn; rain.instanceMatrix.needsUpdate = true;

  // tetes/percikan + erosi
  let dn = 0, mn = 0; const dr = rng(11);
  const drop = (x, y, z, s) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); drops.setMatrixAt(dn++, dummy.matrix); };
  if (t >= E.alir1 && t < E.potong0) { const fast = t >= E.erosi0 ? 1 : 0.25;
    for (let i = 0; i < 90; i++) { const ph = (t * (0.25 + fast * 0.5) + dr()) % 1, x = X0 + ph * (X1 - X0) * (fast > 0.5 ? 1 : 0.35), z = 0.4 + (dr() - 0.5) * (0.4 + fast * 0.8); drop(x, slopeY(x) + 0.05, z, 0.05 + fast * 0.03); }
    if (fast > 0.5) for (let i = 0; i < 120; i++) { const ph = (t * 0.7 + dr()) % 1, x = X0 + ph * (X1 - X0), z = 0.4 + (dr() - 0.5) * 1.4; dummy.position.set(x, slopeY(x) + 0.06 + Math.abs(Math.sin(ph * 30 + i)) * 0.1, z); dummy.scale.setScalar(0.05 + dr() * 0.06); dummy.rotation.set(t * 5 + i, i, 0); dummy.updateMatrix(); mud.setMatrixAt(mn++, dummy.matrix); } }
  for (let i = 0; i < N - 1; i++) if (t > E.terjun[i]) for (let k = 0; k < 10; k++) { const ph = (t * 2 + k / 10) % 1, a = k * 2.4; drop(STEP[i].b + 0.15 + Math.cos(a) * ph * 0.3, STEP[i + 1].h + 0.16 + Math.sin(ph * Math.PI) * 0.18, 0.6 + Math.sin(a) * ph * 0.3, 0.03 * (1 - ph)); }
  if (inFall.visible && pourGate) for (let k = 0; k < 10; k++) { const ph = (t * 2 + k / 10) % 1, a = k * 2.4; drop(X0 + 0.15 + Math.cos(a) * ph * 0.3, tgtY + 0.04 + Math.sin(ph * Math.PI) * 0.18, 0.4 + Math.sin(a) * ph * 0.3, 0.03 * (1 - ph)); }
  drops.count = dn; drops.instanceMatrix.needsUpdate = true; mud.count = mn; mud.instanceMatrix.needsUpdate = true;

  // debu saat lereng dipotong
  let un = 0; const ur = rng(5);
  if (t >= E.potong0 && t < E.potong1 + 1.0) STEP.forEach((s, i) => { const k = prog(t, E.potong0 + i * 0.25, E.potong0 + 1.6 + i * 0.25); if (k <= 0 || k >= 1) return;
    for (let j = 0; j < 12; j++) { const x = s.a + ur() * (s.b - s.a), z = -2 + ur() * 3.4; dummy.position.set(x, s.h + 0.1 + k * 0.6 * ur(), z); dummy.scale.setScalar(0.15 + k * 0.35); dummy.updateMatrix(); dust.setMatrixAt(un++, dummy.matrix); } });
  dust.count = un; dust.instanceMatrix.needsUpdate = true; dust.material.opacity = 0.75;

  // konfeti & titik aliran
  let cn = 0; const cr = rng(9);
  if (t >= E.selamat && t < E.selamat + 3.2) for (let i = 0; i < 160; i++) { const x = 3.5 + cr() * 7, z = -1.5 + cr() * 3.2, sp = 0.8 + cr() * 0.8, y = 7 - ((t - E.selamat) * sp * 2 + cr() * 3); if (y < 0) continue;
    dummy.position.set(x + Math.sin(t * 2 + i) * 0.3, y, z); dummy.rotation.set(t * 3 + i, t * 2 + i * 0.5, 0); dummy.scale.setScalar(1.4); dummy.updateMatrix(); confetti.setMatrixAt(cn++, dummy.matrix); }
  confetti.count = cn; confetti.instanceMatrix.needsUpdate = true;
  let fn = 0;
  if (t >= E.aliran0 && t < E.aliran1) for (let i = 0; i < 40; i++) { const u = (t * 0.12 + i / 40) % 1; dummy.position.copy(flowCurve.getPointAt(u)); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); flowDots.setMatrixAt(fn++, dummy.matrix); }
  flowDots.count = fn; flowDots.instanceMatrix.needsUpdate = true;

  // karakter
  for (const [id, def] of Object.entries(CHARS)) {
    const m = charMeshes[id], tr = def.track.find(r => t >= r[0] && t < r[1]); m.visible = !!tr; if (!tr) continue;
    const [t0, , x, y, z, ex, pose] = tr; const blink = !['shock', 'smug'].includes(ex) && ((t + id.length * 0.7) % 3.3) < 0.12;
    const tex = charTex[`${id}_${blink ? 'blink' : ex}_${pose}`]; m.material.map = tex; m.customDepthMaterial.map = tex;
    const pop = 1 + 0.1 * Math.sin(clamp((t - t0) / 0.22) * Math.PI), bob = Math.sin(t * 4.5 + id.length) * 0.02 + (pose === 'cheer' ? Math.abs(Math.sin(t * 6 + id.length)) * 0.14 : 0);
    m.position.set(x, y + bob, z); m.scale.set(2 - pop, pop, 1); m.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
  }
}

async function init() {
  await document.fonts.load('900 60px Montserrat'); await document.fonts.load('800 60px Montserrat');
  CAPS = await (await fetch('/captions.json')).json(); await prepareTextures(); makeVignette(); window.READY = true;
}
window.renderFrame = (f, q = 0.93) => {
  const t = f / FPS, c = cameraAt(t);
  camera.position.set(...c.p); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(...c.l);
  update(t); renderer.render(scene, camera);
  ctx.filter = c.blur > 0.5 ? `blur(${c.blur.toFixed(1)}px)` : 'none'; ctx.drawImage(renderer.domElement, 0, 0, W, H); ctx.filter = 'none';
  ctx.drawImage(vignette, 0, 0); drawText2D(t);
  return out.toDataURL('image/jpeg', q);
};
init();

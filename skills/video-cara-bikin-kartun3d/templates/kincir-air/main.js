import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHOTS, CHARS, LABELS, FPS, E, WY, AY, RW, PY, BZ } from './data.js';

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

// ---------- dunia kincir ----------
const grassMat = T('#7cc44a', { map: grassTex }), soilMat = T('#6b4a30', { map: soilTex }), soilDark = T('#5c3f28', { map: soilTex });
const edgeGreen = T('#5f9e35');
const block = (x0, x1, z0, z1, top, topMat = grassMat, front = soilMat) => { const m = dbox([soilDark, soilDark, topMat, soilDark, front, soilDark], false); shape(m, x0, x1, z0, z1, -12, top); return m; };
// dataran sawah (tinggi), tepi sungai (rendah), dasar sungai
block(-30, 30, ZB, -5.5, PY);
block(-30, 30, -5.5, -1.4, 0);
block(-30, 30, -1.4, CUT, WY - 1.0, soilDark);
{ const e = dbox(edgeGreen, false); shape(e, -30, 30, -5.5, -5.46, PY - 0.16, PY + 0.004); }
{ const e = dbox(edgeGreen, false); shape(e, -30, 30, -1.44, -1.4, -0.16, 0.004); }
// air sungai
const waterMat = T('#5fc0ff', { map: stripeTex, transparent: true, opacity: 0.86, emissive: '#1f73b8', emissiveIntensity: 0.3 });
const river = dbox(waterMat, false); shape(river, -30, 30, -1.4, CUT - 0.004, WY - 1.0, WY, WY, 3);
stripeTex.rotation = Math.PI / 2;

// pohon, semak, gubuk di dataran atas
const trunk = T('#8a5a33'), leafA = T('#4caf50'), leafB = T('#66bb4a');
[[-9, -9], [-12, -7], [9.5, -10], [12.5, -7], [-6, -14], [5, -15], [-15, -12], [15, -13], [0, -17], [-9.5, -4.4, 0], [8, -3.5, 0]].forEach(([x, z, yy], i) => {
  const y = yy === 0 ? 0 : PY;
  add(new THREE.CylinderGeometry(0.16, 0.22, 1.7, 12), trunk, x, y + 0.85, z);
  add(new THREE.SphereGeometry(1.25 + (i % 3) * 0.2, 20, 14), i % 2 ? leafA : leafB, x, y + 2.5, z);
  add(new THREE.SphereGeometry(0.85, 16, 12), i % 2 ? leafB : leafA, x + 0.6, y + 3.1, z + 0.3);
});
[[-5.2, -2.0, 0], [5.6, -4.6, 0], [-5.8, -6.2, PY], [6.0, -6.3, PY]].forEach(([x, z, y]) => add(new THREE.SphereGeometry(0.42, 16, 12), leafB, x, y + 0.3, z));
const hut = new THREE.Group(); hut.position.set(7.0, PY, -8.6); scene.add(hut);
const bambooMat = T('#c9a25a'), bambooDark = T('#a8823e');
for (const [x, z] of [[-1, -0.9], [1, -0.9], [-1, 0.9], [1, 0.9]]) add(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), bambooMat, x, 1.1, z, hut);
add(RB(2.3, 0.1, 2.0, 0.03), T('#b08a4a'), 0, 0.7, 0, hut);
add(new THREE.ConeGeometry(1.9, 1.2, 4).rotateY(Math.PI / 4), T('#b58b3c'), 0, 2.75, 0, hut);
const lampMat = T('#fff3c4', { emissive: '#ffc85a', emissiveIntensity: 0 });
add(new THREE.SphereGeometry(0.13, 12, 10), lampMat, 0, 1.9, 0, hut);

// sawah (3 petak) di dataran atas
const fieldMat = T('#b8895a', { map: crackTex });
const PLOTS = [[-4.6, -1.6], [-1.4, 1.4], [1.6, 4.6]].map(([a, b], i) => {
  const f = dbox(fieldMat, false); shape(f, a, b, -11.5, -6.0, PY - 0.05, PY + 0.02);
  const w = dbox(T('#62c4ff', { map: stripeTex, transparent: true, opacity: 0.82, emissive: '#1f73b8', emissiveIntensity: 0.35 }), false); w.visible = false;
  return { a, b, f, w, i };
});
const bund = T('#7b8a3c');
for (const x of [-4.75, -1.5, 1.5, 4.75]) add(RB(0.24, 0.22, 5.6, 0.06), bund, x, PY + 0.1, -8.75);
for (const z of [-5.9, -11.6]) add(RB(9.7, 0.22, 0.24, 0.06), bund, 0, PY + 0.1, z);
const riceGeo = mergeGeometries([0, 1, 2].map(k => new THREE.ConeGeometry(0.035, 0.42, 4).translate(0, 0.21, 0).rotateZ((k - 1) * 0.32).rotateY(k * 2.1)));
const rice = new THREE.InstancedMesh(riceGeo, T('#57b947'), 300); rice.castShadow = true; scene.add(rice);
const RICE = []; PLOTS.forEach(p => { for (let xi = 0; xi < 5; xi++) for (let zi = 0; zi < 9; zi++) RICE.push({ p: p.i, x: p.a + 0.35 + xi * (p.b - p.a - 0.7) / 4, z: -6.4 - zi * 0.6 }); });

// tiang & poros
const wood = T('#8a5a33'), woodL = T('#b07a45');
const posts = [-0.8, 0.8].map(z => add(RB(0.22, AY - (WY - 1.0) + 0.35, 0.22, 0.03), wood, 0, 0, z));
posts.forEach(p => p.geometry.translate(0, (AY - (WY - 1.0) + 0.35) / 2, 0));
const axle = add(new THREE.CylinderGeometry(0.11, 0.11, 2.1, 16).rotateX(Math.PI / 2), woodL, 0, AY, 0);

// roda
const wheelRoot = new THREE.Group(); scene.add(wheelRoot);
const wheel = new THREE.Group(); wheelRoot.add(wheel);
const NS = 16;
const hub = add(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 20).rotateX(Math.PI / 2), bambooDark, 0, 0, 0, wheel);
const spokes = Array.from({ length: NS }, (_, k) => { const a = k / NS * Math.PI * 2; const g = new THREE.Group(); g.rotation.z = a; wheel.add(g);
  for (const z of [-0.16, 0.16]) add(new THREE.CylinderGeometry(0.035, 0.035, RW, 8).rotateZ(Math.PI / 2).translate(RW / 2, 0, 0), bambooMat, 0, 0, z, g);
  return g; });
const rimMat = bambooMat; let rimArc = -1; const rims = [];
function setRim(k) { const arc = Math.max(0.01, k) * Math.PI * 2; if (Math.abs(arc - rimArc) < 1e-4) return; rimArc = arc;
  rims.forEach(r => { r.parent.remove(r); r.geometry.dispose(); }); rims.length = 0;
  for (const z of [-0.16, 0.16]) rims.push(add(new THREE.TorusGeometry(RW, 0.065, 8, 96, arc), rimMat, 0, 0, z, wheel)); }
const paddles = Array.from({ length: NS }, (_, k) => { const a = (k + 0.5) / NS * Math.PI * 2; const g = new THREE.Group(); g.rotation.z = a; wheel.add(g);
  const m = add(RB(0.55, 0.08, 0.46, 0.02), woodL, RW + 0.18, 0, 0, g); return m; });
const buckets = Array.from({ length: NS }, (_, k) => { const a = k / NS * Math.PI * 2 + 0.1; const g = new THREE.Group(); g.rotation.z = a; wheel.add(g);
  const b = new THREE.Group(); b.position.set(RW - 0.05, 0, BZ); b.rotation.z = -1.0; g.add(b);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 12, 1, true), T('#9cc45a', { side: THREE.DoubleSide }), 0, 0, 0, b);
  add(new THREE.CircleGeometry(0.09, 12).rotateX(Math.PI / 2), T('#7da540'), 0, -0.275, 0, b);
  add(new THREE.TorusGeometry(0.092, 0.015, 6, 12).rotateX(Math.PI / 2), T('#7da540'), 0, 0.1, 0, b);
  return { g: b, a }; });
// garis ukur 6 m
const measure = new THREE.Group(); measure.position.set(-2.9, 0, -2.6); scene.add(measure);
const red = new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false });
add(new THREE.BoxGeometry(0.04, 6, 0.04).translate(0, 3, 0), red, 0, 0, 0, measure, false);
for (let y = 0; y <= 6; y++) add(new THREE.BoxGeometry(y % 6 ? 0.18 : 0.34, 0.04, 0.04), red, 0, y, 0, measure, false);

// talang
const TX0 = -2.1, TX1 = -0.2, TZ = -0.78, TY = 3.95, TEND = -5.7, TYEND = 3.5;
const talangHead = dbox([bambooMat, bambooMat, T('#3a2a14'), bambooMat, bambooMat, bambooMat]);
const talangLong = dbox([bambooMat, bambooMat, T('#3a2a14'), bambooMat, bambooMat, bambooMat]);
const talangPosts = [-1.6, -3.0, -4.4].map(z => add(new THREE.CylinderGeometry(0.06, 0.06, 1, 8).translate(0, 0.5, 0), bambooMat, -1.1, 0, z));
const tWaterHead = dbox(waterMat, false), tWaterLong = dbox(waterMat, false);
const endFall = add(new THREE.PlaneGeometry(0.3, 1).translate(0, -0.5, 0), (() => { const m = new THREE.MeshToonMaterial({ map: stripeTex.clone(), gradientMap: grad, transparent: true, opacity: 0.9, color: '#a8e0ff', side: THREE.DoubleSide, emissive: '#2a86cc', emissiveIntensity: 0.3 }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; return m; })(), -1.1, TYEND, TEND - 0.05, scene, false);

// partikel
const dummy = new THREE.Object3D();
function inst(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m; }
const drops = inst(new THREE.SphereGeometry(1, 10, 8), T('#7fd0ff', { emissive: '#2a86cc', emissiveIntensity: 0.45 }), 400);
const confetti = inst(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 160; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }
const flowDots = inst(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: '#8ee6ff', toneMapped: false }), 40);
const blob = add(new THREE.SphereGeometry(0.3, 18, 14), T('#7fd0ff', { emissive: '#2a86cc', emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }), 2.2, WY, -0.6, scene, false);
const flowCurve = new THREE.CatmullRomCurve3([[-9, WY + 0.06, 0.3], [-3, WY + 0.06, 0.1], [-0.8, WY - 0.2, BZ], [0, AY - RW + 0.1, BZ], [RW * 0.71, AY - RW * 0.71, BZ], [RW, AY, BZ], [RW * 0.71, AY + RW * 0.71, BZ], [0, AY + RW, BZ], [-0.9, AY + RW * 0.92, BZ - 0.2], [-1.1, TY + 0.06, TZ], [-1.1, 3.8, -2.5], [-1.1, TYEND + 0.06, TEND], [-0.6, PY + 0.12, -7.6]].map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 900 }, (_, i) => { const r = rng(77 + i); return 0; }), 3)), new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
{ const sr = rng(77), arr = stars.geometry.attributes.position.array; for (let i = 0; i < 300; i++) { const th = sr() * Math.PI * 2, ph = 0.15 + sr() * 1.2; arr[i * 3] = Math.cos(th) * Math.cos(ph) * 200; arr[i * 3 + 1] = Math.sin(ph) * 200; arr[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 200; } stars.geometry.attributes.position.needsUpdate = true; }
scene.add(stars);
const moon = add(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8', toneMapped: false, fog: false }), 40, 60, -150, scene, false);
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
  return { p, l, fov, blur };
}

// ---------- update ----------
const C = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
function wheelAngle(t) { // percepatan konstan lalu kecepatan tetap
  const w = 0.55, r = E.putar1 - E.putar0; if (t < E.putar0) return 0;
  if (t < E.putar1) return w * (t - E.putar0) ** 2 / (2 * r);
  return w * r / 2 + w * (t - E.putar1);
}
function update(t) {
  const hot = t >= E.terik0 && t < E.malam0 ? eprog(t, E.terik0, E.terik1) : 0;
  const night = t >= E.malam0 && t < E.siang ? eprog(t, E.malam0, E.malam1) : 0;
  skyU.top.value.copy(C('#3e9be8', '#e8a640', hot).lerp(new THREE.Color('#0c1844'), night));
  skyU.bot.value.copy(C('#d8f0ff', '#fff1b8', hot).lerp(new THREE.Color('#2b3f7e'), night));
  scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(2.4, 3.0, hot) * (1 - night) + 0.55 * night; sun.color.copy(C('#fff6e6', '#ffd28a', hot).lerp(new THREE.Color('#9fb4ff'), night));
  hemi.intensity = lerp(1.25, 1.1, hot) * (1 - night) + 0.45 * night;
  sunDisc.visible = night < 0.5; sunDisc.scale.setScalar(1 + hot * 0.8); sunDisc.material.color.copy(C('#fff3b0', '#ffb347', hot));
  moon.visible = night > 0.3; stars.material.opacity = night;
  lampMat.emissiveIntensity = night * 2.2;
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.08; g.visible = hot < 0.5 && night < 0.5; });
  const bright = 1 - 0.35 * night;
  stripeTex.offset.x = -t * 0.35;

  // lompatan air (gag)
  const jk = prog(t, E.lompat, E.lompat + 0.9); blob.visible = jk > 0 && jk < 1;
  blob.position.set(2.2, WY + Math.sin(jk * Math.PI) * 1.0, -0.9); blob.scale.set(1, 1 + 0.3 * Math.sin(jk * Math.PI), 1);

  // tiang & poros
  posts.forEach((p, i) => { const k = prog(t, E.tiang[i] - 0.35, E.tiang[i]); p.visible = t >= E.tiang[i] - 0.35; p.position.y = (WY - 1.0) + (1 - k * k) * 7; });
  const ak = backOut(prog(t, E.poros0, E.poros1)); axle.visible = t >= E.poros0; axle.scale.set(1, Math.max(0.01, ak), 1);

  // roda: dirakit di tepi, lalu dipasang di poros
  const built = t >= E.hub; wheelRoot.visible = built;
  hub.scale.setScalar(Math.max(0.01, backOut(prog(t, E.hub, E.hub + 0.3))));
  spokes.forEach((s, k) => { const sk = eprog(t, E.jari0 + k * 0.065, E.jari0 + 0.25 + k * 0.065); s.visible = sk > 0; s.scale.set(Math.max(0.01, sk), 1, 1); });
  setRim(eprog(t, E.rim0, E.rim1)); rims.forEach(r => r.visible = t >= E.rim0);
  const mk = eprog(t, E.ukur, E.ukur + 0.6); measure.visible = t >= E.ukur && t < E.pasang0; measure.scale.y = Math.max(0.01, mk);
  const A = new THREE.Vector3(-6.4, RW, -3.4), B = new THREE.Vector3(0, AY, 0), pk = eprog(t, E.pasang0, E.pasang1);
  wheelRoot.position.lerpVectors(A, B, pk); wheelRoot.position.y += Math.sin(pk * Math.PI) * 1.2;
  paddles.forEach((p, k) => { const s = backOut(prog(t, E.sudu0 + k * 0.12, E.sudu0 + 0.3 + k * 0.12)); p.visible = s > 0.01; p.scale.setScalar(Math.max(0.01, s)); });
  buckets.forEach((b, k) => { const s = backOut(prog(t, E.tabung0 + k * 0.13, E.tabung0 + 0.3 + k * 0.13)); b.g.visible = s > 0.01; b.g.scale.setScalar(Math.max(0.01, s)); });
  const phi = wheelAngle(t); wheel.rotation.z = phi;

  // talang
  const th = backOut(prog(t, E.talang0, E.talang0 + 0.4)), tl = eprog(t, E.talang1, E.talangPanjang1);
  talangHead.visible = th > 0.01; if (talangHead.visible) shape(talangHead, TX0, TX0 + (TX1 - TX0) * clamp(th, 0, 1.1), TZ - 0.17, TZ + 0.17, TY - 0.12, TY);
  talangLong.visible = tl > 0.01; if (talangLong.visible) { const z1 = TZ - 0.17, z0 = z1 + (TEND - z1) * tl; shape(talangLong, -1.27, -0.93, z0, z1, lerp(TY, TYEND, tl) - 0.12, TY); }
  talangPosts.forEach(p => { const zk = (TZ - p.position.z) / (TZ - TEND); p.visible = tl > zk + 0.05; p.scale.y = Math.max(0.01, lerp(TY, TYEND, zk) - 0.12); });
  const wh = prog(t, E.alirTalang0, E.alirTalang0 + 0.4), wlong = prog(t, E.alirTalang0 + 0.3, E.alirTalang1);
  tWaterHead.visible = wh > 0.01; if (tWaterHead.visible) shape(tWaterHead, TX0 + 0.04, TX0 + 0.04 + (TX1 - TX0 - 0.08) * wh, TZ - 0.12, TZ + 0.12, TY - 0.1, TY - 0.03);
  tWaterLong.visible = wlong > 0.01; if (tWaterLong.visible) { const z1 = TZ - 0.12, z0 = z1 + (TEND + 0.05 - z1) * wlong; shape(tWaterLong, -1.22, -0.98, z0, z1, lerp(TY, TYEND, wlong) - 0.1, TY - 0.03, TY - 0.03, 3); }
  endFall.visible = t >= E.alirTalang1; endFall.scale.y = TYEND - PY; endFall.material.map.offset.y = t * 1.6;

  // sawah terisi + padi
  fieldMat.map = t < E.isiTengah[0] ? crackTex : furrowTex;
  fieldMat.color.copy(t < E.isiTengah[0] ? C('#c9985f', '#c9985f', 0) : C('#7a5636', '#7a5636', 0));
  PLOTS.forEach(p => { const [f0, f1] = p.i === 1 ? E.isiTengah : E.isiSamping; const lv = t < f0 ? 0 : eprog(t, f0, f1) * 0.13;
    p.w.visible = lv > 0.003; if (p.w.visible) shape(p.w, p.a + 0.08, p.b - 0.08, -11.4, -6.1, PY, PY + 0.02 + lv); });
  let rn = 0;
  RICE.forEach((r, j) => { const f0 = r.p === 1 ? E.isiTengah[0] : E.isiSamping[0]; const g = eprog(t, f0 + 0.6, E.padi1); if (g < 0.03) return;
    dummy.position.set(r.x, PY + 0.02, r.z); dummy.scale.setScalar(g); dummy.rotation.set(Math.sin(t * 1.5 + j) * 0.05, j, 0); dummy.updateMatrix(); rice.setMatrixAt(rn++, dummy.matrix); });
  rice.count = rn; rice.instanceMatrix.needsUpdate = true;

  // air: cipratan di bawah roda, tuang dari tabung
  let dn = 0; const dr = rng(11);
  const drop = (x, y, z, s) => { if (dn >= 400) return; dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); drops.setMatrixAt(dn++, dummy.matrix); };
  if (t >= E.putar0 + 0.3) for (let i = 0; i < 24; i++) { const ph = (t * 1.8 + i / 24) % 1, x = (dr() - 0.3) * 2.2; drop(x + ph * 0.6, WY + 0.05 + Math.sin(ph * Math.PI) * 0.35, (dr() - 0.5) * 0.9, 0.04 * (1 - ph)); }
  if (t >= E.tabung1) {
    const talangOn = t >= E.alirTalang0;
    buckets.forEach(b => { let th2 = ((b.a + phi) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); const deg = th2 * 180 / Math.PI;
      if (deg > 95 && deg < 150) { const bx = Math.cos(th2) * (RW - 0.1), by = AY + Math.sin(th2) * (RW - 0.1);
        for (let i = 0; i < 9; i++) { const ph = (t * 2.2 + i / 9) % 1;
          if (talangOn) drop(bx + ph * 0.1, by - ph * (by - TY + 0.02), BZ + (TZ - BZ) * ph, 0.045);
          else drop(bx - ph * 0.35 * (dr() + 0.4), by - ph * ph * (by - WY), BZ + (dr() - 0.5) * ph * 1.6 - ph * 0.6, 0.05); } }
      if (deg > 250 && deg < 300) for (let i = 0; i < 3; i++) drop(Math.cos(th2) * RW + (dr() - 0.5) * 0.3, WY + 0.08 + dr() * 0.2, BZ + (dr() - 0.5) * 0.3, 0.04); });
  }
  if (t >= E.alirTalang1) for (let i = 0; i < 8; i++) { const ph = (t * 2 + i / 8) % 1, a = i * 2.4; drop(-1.1 + Math.cos(a) * ph * 0.3, PY + 0.14 + Math.sin(ph * Math.PI) * 0.15, TEND - 0.15 + Math.sin(a) * ph * 0.3, 0.03 * (1 - ph)); }
  if (t >= E.tiang[0] && t < E.tiang[1] + 0.6) [0, 1].forEach(i => { const k = prog(t, E.tiang[i], E.tiang[i] + 0.6); if (k <= 0 || k >= 1) return; for (let j = 0; j < 14; j++) { const a = j / 14 * Math.PI * 2; drop(Math.cos(a) * k * 0.7, WY + Math.sin(k * Math.PI) * 0.5, posts[i].position.z + Math.sin(a) * k * 0.7, 0.05 * (1 - k)); } });
  drops.count = dn; drops.instanceMatrix.needsUpdate = true;

  let cn = 0; const cr = rng(9);
  if (t >= E.selamat && t < E.selamat + 2.8) for (let i = 0; i < 160; i++) { const x = -3 + cr() * 8, z = -9 + cr() * 4, sp = 0.8 + cr() * 0.8, y = PY + 6 - ((t - E.selamat) * sp * 2 + cr() * 3); if (y < PY) continue;
    dummy.position.set(x + Math.sin(t * 2 + i) * 0.3, y, z); dummy.rotation.set(t * 3 + i, t * 2 + i * 0.5, 0); dummy.scale.setScalar(1.4); dummy.updateMatrix(); confetti.setMatrixAt(cn++, dummy.matrix); }
  confetti.count = cn; confetti.instanceMatrix.needsUpdate = true;
  let fn = 0;
  if (t >= E.aliran0 && t < E.aliran1) for (let i = 0; i < 40; i++) { const u = (t * 0.1 + i / 40) % 1; dummy.position.copy(flowCurve.getPointAt(u)); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); flowDots.setMatrixAt(fn++, dummy.matrix); }
  flowDots.count = fn; flowDots.instanceMatrix.needsUpdate = true;

  for (const [id, def] of Object.entries(CHARS)) {
    const m = charMeshes[id], tr = def.track.find(r => t >= r[0] && t < r[1]); m.visible = !!tr; if (!tr) continue;
    const [t0, , x, y, z, ex, pose] = tr; const blink = !['shock', 'smug'].includes(ex) && ((t + id.length * 0.7) % 3.3) < 0.12;
    const tex = charTex[`${id}_${blink ? 'blink' : ex}_${pose}`]; m.material.map = tex; m.customDepthMaterial.map = tex; m.material.color.setScalar(bright);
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

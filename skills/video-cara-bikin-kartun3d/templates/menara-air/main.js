import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SHOTS, CHARS, LABELS, FPS, E, P } from './data.js';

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

// ---------- material kartun ----------
const grad = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const T = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const R = rng(7);
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7cc44a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { g.fillStyle = `hsla(${92 + R() * 18},55%,${40 + R() * 16}%,.55)`; const x = R() * w, y = R() * h; g.beginPath(); g.ellipse(x, y, 1.6, 4 + R() * 3, R() * 0.6 - 0.3, 0, 7); g.fill(); }
}, [14, 10]);
const soilTex = canvasTex(1024, 512, (g, w, h) => {
  const bands = [['#7ab446', 0, 0.045], ['#4f8a2c', 0.045, 0.06], ['#6b4a30', 0.06, 0.32], ['#5c3f28', 0.32, 0.62], ['#4e3522', 0.62, 1]];
  for (const [c, a, b] of bands) { g.fillStyle = c; g.fillRect(0, a * h, w, (b - a) * h + 1); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,18,8,${0.08 + R() * 0.12})`; g.beginPath(); g.arc(R() * w, 0.08 * h + R() * 0.9 * h, 1 + R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(180,160,130,${0.25 + R() * 0.2})`; g.beginPath(); g.ellipse(R() * w, 0.35 * h + R() * 0.6 * h, 4 + R() * 7, 3 + R() * 4, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,24,12,.55)'; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { let x = R() * w, y = 0.1 * h + R() * 0.8 * h; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (R() - 0.5) * 40; y += 10 + R() * 18; g.lineTo(x, y); } g.stroke(); }
}, [3, 1]);
const concreteTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d6d2c8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,85,80,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 2, 2); } });
const wallTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fbeed2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(160,130,90,${R() * 0.07})`; g.fillRect(R() * w, R() * h, 3, 3); } }, [2, 1]);
const roofTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d6532f'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = '#b8401f'; g.fillRect(0, y + 26, w, 6); for (let x = (y / 32 % 2) * 16; x < w; x += 32) g.fillRect(x, y, 3, 32); }
}, [3, 2]);
const torenLabel = canvasTex(512, 128, (g, w, h) => {
  g.fillStyle = '#2b8be0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.fillRect(0, 30, w, 68);
  g.fillStyle = '#1d5fa8'; g.font = '900 46px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const x of [128, 384]) g.fillText('1000 L', x, 66);
});

function add(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- langit, cahaya ----------
const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.05,0.55,vP.y); gl_FragColor = vec4(mix(bot,top,k),1.); }',
})));
scene.fog = new THREE.Fog('#d8f0ff', 40, 140);
const hemi = new THREE.HemisphereLight('#e8f6ff', '#7a9a55', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 2.4);
sun.position.set(-9, 16, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -5, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target); sun.target.position.set(1, 0, -1);

// gunung & awan halus
const mtn = T('#8fb59a');
[[-34, -70, 24, 30], [-4, -80, 32, 38], [30, -72, 24, 28], [58, -90, 28, 34], [-60, -85, 26, 30]].forEach(([x, z, h, r]) => add(new THREE.ConeGeometry(r, h, 24), mtn, x, h / 2 - 1, z, scene, false));
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 });
const clouds = [];
[[-14, 17, -30], [11, 21, -42], [22, 14, -26], [-28, 23, -48], [3, 13, -22]].forEach(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 2.0], [-2.2, -0.4, 1.4], [2.2, -0.3, 1.5], [1, 0.8, 1.3], [-1.1, 0.7, 1.2]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 20, 14), cloudMat, a, b, 0, g, false));
  scene.add(g); clouds.push([g, x]);
});

// ---------- tanah dengan potongan rapi ----------
const CUT = 1.5;
add(new THREE.BoxGeometry(50, 3.4, 36), [T('#5c3f28'), T('#5c3f28'), T('#7cc44a'), T('#4e3522'), new THREE.MeshToonMaterial({ map: soilTex, gradientMap: grad }), T('#5c3f28')], 0, -1.7, CUT - 18, scene, false);
add(new THREE.BoxGeometry(50, 12, 36), T('#4e3522'), 0, -9.4, CUT - 18.001, scene, false);
add(new THREE.PlaneGeometry(50, 36).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad }), 0, 0.002, CUT - 18, scene, false);

// pohon bulat & semak
const trunk = T('#8a5a33'), leafA = T('#4caf50'), leafB = T('#66bb4a');
[[-7.5, -4], [-10, -1.5], [10, -5.5], [12.5, -2.5], [-5.5, -9], [6.5, -10.5], [-13.5, -6], [15, -8.5], [-2.5, -13], [17, -4]].forEach(([x, z], i) => {
  add(new THREE.CylinderGeometry(0.16, 0.22, 1.7, 12), trunk, x, 0.85, z);
  add(new THREE.SphereGeometry(1.25 + (i % 3) * 0.2, 20, 14), i % 2 ? leafA : leafB, x, 2.5, z);
  add(new THREE.SphereGeometry(0.85, 16, 12), i % 2 ? leafB : leafA, x + 0.6, 3.1, z + 0.3);
});
[[-5.8, 0.9], [9.2, 0.8], [-4.8, 1.1], [1.8, -2.9], [-1.6, -2.6]].forEach(([x, z]) => add(new THREE.SphereGeometry(0.42, 16, 12), leafB, x, 0.3, z));

// ---------- rumah ----------
const house = new THREE.Group(); house.position.set(6.6, 0, -1.6); scene.add(house);
add(RB(5, 3, 4, 0.06), T('#ffffff', { map: wallTex }), 0, 1.5, 0, house);
add(RB(5.2, 0.35, 4.2, 0.05), T('#a39a8c'), 0, 0.17, 0, house);
const rs = new THREE.Shape(); rs.moveTo(-3, 0); rs.lineTo(3, 0); rs.lineTo(0, 1.8); rs.closePath();
const roofGeo = new THREE.ExtrudeGeometry(rs, { depth: 4.7, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }); roofGeo.translate(0, 0, -2.35);
add(roofGeo, [T('#d6532f'), T('#ffffff', { map: roofTex })], 0, 3.0, 0, house);
add(RB(0.95, 1.95, 0.1, 0.03), T('#8a5634'), 0.7, 1.15, 2.02, house);
add(new THREE.SphereGeometry(0.05, 10, 8), T('#f0c23a'), 1.0, 1.15, 2.1, house);
const winMat = T('#4a6f93', { emissive: '#ffcf6a', emissiveIntensity: 0 });
[[-1.3, 1.75]].forEach(([x, y]) => { add(RB(1.1, 1.0, 0.08, 0.03), T('#ffffff'), x, y, 2.01, house); add(RB(0.9, 0.8, 0.1, 0.02), winMat, x, y, 2.02, house); add(RB(0.05, 0.8, 0.12, 0.02), T('#ffffff'), x, y, 2.03, house); });

// keran berdiri + ember (di depan, dekat potongan)
const FX = 3.8, FZ = 1.0;
const pvc = T('#eef1f4'), joint = T('#9aa4ad');
add(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 14), pvc, FX, 0.475, FZ);
add(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 14), joint, FX, 0.9, FZ);
add(new THREE.CylinderGeometry(0.035, 0.03, 0.2, 12).rotateX(Math.PI / 2), T('#c9ced3'), FX, 0.88, FZ + 0.11);
add(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), T('#c9ced3'), FX, 0.83, FZ + 0.2);
const handle = add(RB(0.2, 0.04, 0.05, 0.015), T('#e53935'), FX, 0.98, FZ);
const SPOUT = new THREE.Vector3(FX, 0.78, FZ + 0.2);
add(new THREE.CylinderGeometry(0.25, 0.2, 0.38, 24, 1, true), T('#2e7fd6', { side: THREE.DoubleSide }), FX, 0.19, FZ + 0.2);
add(new THREE.TorusGeometry(0.25, 0.018, 8, 24).rotateX(Math.PI / 2), T('#2468b4'), FX, 0.38, FZ + 0.2);
const bucketWater = add(new THREE.CircleGeometry(0.235, 24).rotateX(-Math.PI / 2), T('#5cc1ff', { emissive: '#1f73b8', emissiveIntensity: 0.3 }), FX, 0.08, FZ + 0.2, scene, false);

// tiang listrik + kabel
const pole = new THREE.Group(); pole.position.set(-5, 0, -1.8); scene.add(pole);
add(new THREE.CylinderGeometry(0.09, 0.12, 7, 12), T('#9b9b9b'), 0, 3.5, 0, pole);
add(RB(1.4, 0.1, 0.1, 0.02), T('#6f6f6f'), 0, 6.6, 0, pole);
const lampMat = T('#fff7d0', { emissive: '#ffd36a', emissiveIntensity: 0 });
add(new THREE.SphereGeometry(0.16, 14, 10), lampMat, 0.45, 6.3, 0.15, pole);
const wire = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const k = i / 11; return new THREE.Vector3(lerp(-4.4, 4.1, k), lerp(6.6, 4.0, k) - Math.sin(k * Math.PI) * 0.6, lerp(-1.8, -1.6, k)); }));
add(new THREE.TubeGeometry(wire, 60, 0.015, 6), new THREE.MeshBasicMaterial({ color: '#2a2a2a' }), 0, 0, 0, scene, false);

// ---------- pondasi ----------
const C = 1.1;
const CORNERS = [[-C, C], [C, C], [-C, -C], [C, -C]];
const holeMat = T('#3a2616'), conc = T('#ffffff', { map: concreteTex }), rebarMat = T('#b5652f');
const footings = CORNERS.map(([x, z]) => {
  const front = z > 0, zc = front ? CUT - 0.45 : z;
  const g = new THREE.Group(); g.position.set(x, 0, zc); scene.add(g);
  const hole = add(new THREE.BoxGeometry(1.1, 1.6, 0.9), holeMat, 0, -0.8, 0.003, g, false);
  const pad = add(RB(1.0, 0.35, 0.9, 0.03), conc, 0, -1.4, 0.008, g, false);
  const neck = add(RB(0.42, 1.3, 0.9, 0.03), conc, 0, -0.6, 0.012, g, false);
  const rebar = new THREE.Group(); g.add(rebar);
  for (const dx of [-0.35, -0.12, 0.12, 0.35]) add(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6).rotateX(Math.PI / 2), rebarMat, dx, -1.45, 0.02, rebar, false);
  for (const dx of [-0.12, 0.12]) add(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), rebarMat, dx, -0.75, 0.46, rebar, false);
  for (let y = -1.2; y < 0; y += 0.25) add(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6).rotateZ(Math.PI / 2), rebarMat, 0, y, 0.46, rebar, false);
  return { hole, pad, neck, rebar };
});

// ---------- menara ----------
const TOWER = new THREE.Group(); scene.add(TOWER);
const colMat = T('#ffffff', { map: concreteTex });
const cols = CORNERS.map(([x, z]) => add(RB(0.32, 6.2, 0.32, 0.03).translate(0, 3.1, 0), colMat, x, 0, z, TOWER));
const beams = [];
for (const y of [2.0, 4.0, 5.95]) {
  for (const z of [-C, C]) beams.push(add(RB(2 * C + 0.3, 0.22, 0.24, 0.03), colMat, 0, y, z, TOWER));
  for (const x of [-C, C]) beams.push(add(RB(0.24, 0.22, 2 * C + 0.3, 0.03), colMat, x, y, 0, TOWER));
}
const platform = add(RB(2.7, 0.22, 2.7, 0.04), colMat, 0, 6.19, 0, TOWER);
const rails = new THREE.Group(); TOWER.add(rails);
const railMat = T('#3d4a56');
for (const [x, z, w, d] of [[0, 1.33, 2.7, 0.05], [0, -1.33, 2.7, 0.05], [1.33, 0, 0.05, 2.7], [-1.33, 0, 0.05, 2.7]]) add(RB(w, 0.05, d, 0.02), railMat, x, 6.95, z, rails);
for (const [x, z] of [[1.33, 1.33], [-1.33, 1.33], [1.33, -1.33], [-1.33, -1.33], [0, 1.33], [0, -1.33], [1.33, 0], [-1.33, 0]]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8), railMat, x, 6.63, z, rails);

// ---------- toren ----------
const toren = new THREE.Group(); scene.add(toren);
const torMat = T('#2b8be0', { transparent: true }), torDark = T('#1d64b0', { transparent: true }), torLab = T('#ffffff', { map: torenLabel, transparent: true });
add(new THREE.CylinderGeometry(0.72, 0.7, 1.4, 40, 1, true), [torMat], 0, 0.7, 0, toren).material = torMat;
add(new THREE.CylinderGeometry(0.725, 0.725, 0.34, 40, 1, true), torLab, 0, 0.82, 0, toren);
add(new THREE.SphereGeometry(0.72, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 1), torMat, 0, 1.4, 0, toren);
add(new THREE.CircleGeometry(0.7, 40).rotateX(Math.PI / 2), torDark, 0, 0.005, 0, toren);
for (const y of [0.2, 0.45, 1.15]) add(new THREE.TorusGeometry(0.73, 0.028, 8, 40).rotateX(Math.PI / 2), torDark, 0, y, 0, toren);
add(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 24), torDark, 0, 1.62, 0, toren);
torMat.side = THREE.DoubleSide;
const water = add(new THREE.CylinderGeometry(0.68, 0.68, 1, 32).translate(0, 0.5, 0), T('#66c6ff', { emissive: '#1f73b8', emissiveIntensity: 0.35, transparent: true, opacity: 0.85 }), 0, 0.01, 0, toren, false);
const floatG = new THREE.Group(); toren.add(floatG);
const floatBall = add(new THREE.SphereGeometry(0.13, 18, 14), T('#ff8a1e', { emissive: '#ff6a00', emissiveIntensity: 0.3 }), 0.36, 0, 0.18, floatG, false);
const floatRod = add(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), T('#333'), 0.36, 0, 0.18, floatG, false);
add(RB(0.3, 0.2, 0.2, 0.03), T('#f2f2f2'), 0.36, 1.6, 0.18, floatG);
const led = add(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: '#3f3' }), 0.36, 1.64, 0.29, floatG, false);

// ---------- pompa ----------
const pump = new THREE.Group(); pump.position.set(-2.4, 0, 1.0); scene.add(pump);
add(RB(0.95, 0.12, 0.75, 0.03), conc, 0, 0.06, 0, pump);
const pumpBody = new THREE.Group(); pumpBody.position.y = 0.12; pump.add(pumpBody);
add(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 24).rotateZ(Math.PI / 2), T('#2f74c9'), 0.05, 0.23, 0, pumpBody);
add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 24).rotateZ(Math.PI / 2), T('#1f4f8e'), -0.24, 0.23, 0, pumpBody);
for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.182, 0.008, 6, 20).rotateY(Math.PI / 2), T('#1f4f8e'), -0.12 + i * 0.07, 0.23, 0, pumpBody);
add(RB(0.52, 0.06, 0.36, 0.02), T('#3a3a3a'), 0.05, 0.03, 0, pumpBody);
const panelCanvas = document.createElement('canvas'); panelCanvas.width = 256; panelCanvas.height = 128;
const panelTex = new THREE.CanvasTexture(panelCanvas); panelTex.colorSpace = THREE.SRGBColorSpace;
let panelState = '';
function setPanel(s) {
  if (s === panelState) return; panelState = s; const g = panelCanvas.getContext('2d');
  g.fillStyle = '#16181b'; g.fillRect(0, 0, 256, 128);
  if (s !== 'dark') { g.fillStyle = s === 'on' ? '#2bd65d' : '#ff3b30'; g.font = '900 80px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s === 'on' ? 'ON' : 'OFF', 128, 68); }
  panelTex.needsUpdate = true;
}
add(RB(0.32, 0.22, 0.07, 0.02), T('#555b62'), 0.05, 0.54, 0.12, pumpBody);
add(new THREE.PlaneGeometry(0.27, 0.15), new THREE.MeshBasicMaterial({ map: panelTex, toneMapped: false }), 0.05, 0.54, 0.158, pumpBody, false);
add(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 12), pvc, -0.35, -1.4, 0.5, pump, false);
add(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12).rotateZ(Math.PI / 2), pvc, -0.24, 0.23, 0.5, pump, false);
add(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12).rotateX(Math.PI / 2), pvc, -0.35, 0.23, 0.35, pump, false);

// ---------- pipa tumbuh ----------
function pipe(points, r = 0.055, mat = pvc) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.08);
  const geo = new THREE.TubeGeometry(curve, 260, r, 12, false);
  const m = add(geo, mat, 0, 0, 0); m.userData = { curve, total: geo.index.count, per: 12 * 6 }; return m;
}
const setGrow = (m, k) => { const n = Math.floor(m.userData.total * clamp(k) / m.userData.per) * m.userData.per; m.geometry.setDrawRange(0, n); m.visible = n > 0; };
const inPipe = pipe([[-2.35, 0.35, 1.0], [-2.0, 0.35, 1.2], [-1.6, 0.32, 1.32], [-1.34, 0.4, 1.32], [-1.34, 3.0, 1.32], [-1.34, 6.0, 1.32], [-1.34, 7.25, 1.25], [-0.8, 7.72, 0.6], [-0.2, 7.74, 0.08], [0, 7.62, 0]]);
const cable = pipe([[-2.2, 0.75, 1.1], [-1.45, 0.5, 1.4], [-1.42, 3.0, 1.4], [-1.42, 6.0, 1.4], [-1.4, 7.1, 1.33], [-0.4, 7.95, 0.4], [0.36, 7.9, 0.18]], 0.018, T('#1a1a1a'));
const outPipe = pipe([[0, 6.32, 0], [0.45, 6.1, 0.45], [1.32, 5.95, 1.32], [1.34, 3.0, 1.34], [1.34, 0.35, 1.34], [1.55, 0.12, 1.3], [3.0, 0.12, 1.15], [3.65, 0.12, 1.02], [3.8, 0.12, 1.0]]);
const groundPipe = pipe([[3.12, 0.12, 0.5], [3.6, 0.12, 0.6], [3.8, 0.12, 0.85], [3.8, 0.12, 1.0]]);
setGrow(groundPipe, 1);

// ---------- partikel ----------
function instanced(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = false; scene.add(m); return m; }
const dummy = new THREE.Object3D();
const waterMat = T('#7fd0ff', { emissive: '#2a86cc', emissiveIntensity: 0.45, transparent: true, opacity: 0.92 });
const drops = instanced(new THREE.SphereGeometry(1, 10, 8), waterMat, 200);
const confetti = instanced(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 160; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }
const dust = instanced(new THREE.SphereGeometry(1, 14, 10), T('#e2d3b6', { transparent: true }), 26);
const flowDots = instanced(new THREE.SphereGeometry(0.078, 12, 10), new THREE.MeshBasicMaterial({ color: '#8ee6ff', toneMapped: false }), 26);
const windMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const winds = Array.from({ length: 9 }, () => add(new THREE.PlaneGeometry(2.2, 0.05), windMat, 0, 0, 0, scene, false));
const stream = add(new THREE.CylinderGeometry(0.032, 0.048, 1, 12, 1, true).translate(0, -0.5, 0), waterMat, SPOUT.x, SPOUT.y, SPOUT.z, scene, false);

// garis ukur 6 m
const measure = new THREE.Group(); measure.position.set(1.55, 0, 1.25); scene.add(measure);
const red = new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false });
add(new THREE.BoxGeometry(0.04, 6, 0.04).translate(0, 3, 0), red, 0, 0, 0, measure, false);
for (let y = 0; y <= 6; y++) add(new THREE.BoxGeometry(y % 6 ? 0.18 : 0.34, 0.04, 0.04), red, 0, y, 0, measure, false);
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function textSprite(text, bg, fg, scale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d');
  g.font = '900 100px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(text).width + 70);
  g.fillStyle = '#111'; roundRect(g, 256 - w / 2, 24, w, 144, 40); g.fill();
  g.fillStyle = bg; roundRect(g, 256 - w / 2 + 7, 31, w - 14, 130, 34); g.fill();
  g.fillStyle = fg; g.fillText(text, 256, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); s.scale.set(scale * 2.67, scale, 1); s.renderOrder = 10; scene.add(s); return s;
}
let measureLbl;

// ---------- karakter ----------
const loader = new THREE.TextureLoader();
const charTex = {}, charMeshes = {};
const CH = 1.8;
for (const [id, def] of Object.entries(CHARS)) {
  const h = CH * def.scale * 600 / 560, w = h * 480 / 600;   // tekstur 480x600, kaki di y=560
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - h * (40 / 600) + 0.0, 0);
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

// ---------- teks 2D ----------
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
    const k = clamp((t - c.s) / 0.1), s = 0.85 + 0.15 * easeOut(k);
    ctx.save(); ctx.translate(W / 2, 1400); ctx.scale(s, s);
    ctx.font = '800 88px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.lineWidth = 15; ctx.strokeStyle = '#000'; ctx.strokeText(c.t, 0, 0);
    ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff'; ctx.fillText(c.t, 0, 0);
    ctx.restore();
  }
}
let vignette;
function makeVignette() {
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H; const g = vignette.getContext('2d');
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

// ---------- kamera ----------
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
  p = [p[0] + Math.sin(t * 1.3) * 0.018, p[1] + Math.sin(t * 1.9 + 1) * 0.014, p[2]];
  if (t > E.jatuh + 0.1 && t < E.jatuh + 0.6) { const sh = (1 - prog(t, E.jatuh + 0.1, E.jatuh + 0.6)) * 0.1; p = [p[0] + Math.sin(t * 90) * sh, p[1] + Math.cos(t * 77) * sh, p[2]]; }
  return { p, l, fov, blur };
}

// ---------- state toren ----------
const GROUND_T = new THREE.Vector3(2.4, 0, 0.5);
function torenState(t) {
  const pos = GROUND_T.clone(); let level = 0.15, op = 1;
  if (t >= E.naik0 && t < E.jatuh) pos.y = 6 * eprog(t, E.naik0, E.naik1);
  if (t >= E.jatuh && t < E.jatuh + 0.15) pos.y = 6 * (1 - Math.pow(prog(t, E.jatuh, E.jatuh + 0.15), 2));
  if (t >= E.jatuh + 0.15 && t < E.jatuh + 0.45) pos.y = Math.sin(prog(t, E.jatuh + 0.15, E.jatuh + 0.45) * Math.PI) * 0.22;
  if (t >= E.isi0 - 0.2 && t < E.jatuh) { level = 0.15 + 0.82 * eprog(t, E.isi0, E.isi1); op = 0.42; }
  if (t >= E.jatuh && t < E.angkat0) level = 0.97;
  if (t >= E.angkat0) {
    const k = eprog(t, E.angkat0, E.angkat1);
    pos.set(lerp(GROUND_T.x, 0, k), lerp(0, P, k) + Math.sin(k * Math.PI) * 2.2, lerp(GROUND_T.z, 0, k));
    level = t < E.angkat1 ? 0.97 * (1 - k) : 0;
  }
  if (t >= 33.05 && t < 34.75) op = 0.4;
  if (t >= E.pompaOn) level = 0.05 + 0.95 * eprog(t, E.pompaOn, E.tumpah0);
  if (t >= 42.05) { level = 0.45 + 0.5 * eprog(t, 42.2, E.penuh); op = 0.32; }
  if (t >= E.pompaOff - 0.3) level = 0.95;
  if (t >= 46.35 && t < 48.65) op = 0.32;
  if (t >= 48.65) level = 0.95 - 0.12 * eprog(t, E.ngucur, 62);
  if (t >= 62.45 && t < 64.5) op = 0.45;
  return { pos, level, op };
}

// ---------- update ----------
function update(t) {
  const dusk = t >= E.senja0 && t < E.siang ? eprog(t, E.senja0, E.senja0 + 1.0) : 0;
  skyU.top.value.set('#3e9be8').lerp(new THREE.Color('#2f356e'), dusk);
  skyU.bot.value.set('#d8f0ff').lerp(new THREE.Color('#ffa36e'), dusk);
  scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(2.4, 0.8, dusk); sun.color.set('#fff6e6').lerp(new THREE.Color('#ffb27a'), dusk);
  hemi.intensity = lerp(1.25, 0.6, dusk);
  const powerOn = !(t >= E.padam && t < E.siang) || (t < E.padam + 0.18 && Math.sin(t * 120) > 0);
  const lit = dusk > 0.2 && powerOn ? 1 : 0;
  winMat.emissiveIntensity = lit * 1.3; lampMat.emissiveIntensity = lit * 2.2;
  const bright = lerp(1, 0.7, dusk);
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.08; });

  footings.forEach((f, i) => {
    const dig = eprog(t, E.gali + i * 0.12, E.gali + 0.45 + i * 0.12), reb = eprog(t, E.besi + i * 0.1, E.besi + 0.6 + i * 0.1), pour = eprog(t, E.cor0, E.cor1), done = t >= E.cor1 + 0.05;
    f.hole.visible = t >= E.gali && !done; f.hole.scale.y = Math.max(0.001, dig); f.hole.position.y = 0.012 - 0.8 * dig;
    f.rebar.visible = t >= E.besi && !done; f.rebar.scale.y = Math.max(0.001, reb);
    f.pad.visible = t >= E.cor0; f.pad.scale.y = Math.max(0.001, clamp(pour * 3));
    f.neck.visible = t >= E.cor0 + 0.1; f.neck.scale.y = Math.max(0.001, clamp(pour * 1.25 - 0.2)); f.neck.position.y = -1.25 + 0.65 * f.neck.scale.y;
  });
  cols.forEach((c, i) => { const k = eprog(t, E.tiang + i * 0.2, E.tiang + 0.9 + i * 0.2); c.visible = k > 0; c.scale.y = Math.max(0.001, k); });
  beams.forEach((b, i) => { const lv = Math.floor(i / 4), k = eprog(t, E.balok + lv * 0.28 + (i % 4) * 0.06, E.balok + 0.3 + lv * 0.28 + (i % 4) * 0.06); b.visible = k > 0; const along = b.geometry.parameters.depth > 1; b.scale.set(along ? 1 : Math.max(0.01, k), 1, along ? Math.max(0.01, k) : 1); });
  const pk = eprog(t, E.platform, E.platform + 0.4); platform.visible = pk > 0; platform.scale.set(Math.max(0.01, pk), 1, Math.max(0.01, pk));
  rails.visible = t > E.platform + 0.4; rails.scale.y = Math.max(0.01, eprog(t, E.platform + 0.4, E.platform + 0.8));
  TOWER.rotation.z = t > 26.55 && t < E.balok + 1.2 ? Math.sin(t * 7) * 0.03 * (1 - eprog(t, E.balok, E.balok + 1.1)) : 0;
  const wk = t > E.angin0 && t < E.angin1 ? Math.min(prog(t, E.angin0, E.angin0 + 0.4), 1 - prog(t, E.angin1 - 0.4, E.angin1)) : 0;
  windMat.opacity = 0.7 * wk;
  winds.forEach((w, i) => { const ph = (t * 0.9 + i * 0.37) % 1; w.position.set(-6 + ph * 12, 1.2 + (i * 0.71) % 5.5, 0.5 + (i % 3) * 0.6); w.scale.x = 0.6 + (i % 3) * 0.4; w.visible = wk > 0; });

  const ts = torenState(t);
  toren.position.copy(ts.pos); toren.rotation.y = 0.35;
  for (const m of [torMat, torDark, torLab]) { m.opacity = ts.op; m.depthWrite = ts.op > 0.99; }
  water.visible = ts.level > 0.01 && ts.op < 1; water.scale.y = Math.max(0.01, ts.level * 1.38);
  floatG.visible = t >= E.pelampung;
  const fy = 0.01 + ts.level * 1.38; floatBall.position.y = fy; floatRod.scale.y = Math.max(0.01, 1.6 - fy); floatRod.position.y = (fy + 1.6) / 2;
  floatG.scale.setScalar(t < E.pelampung + 0.35 ? Math.max(0.01, backOut(prog(t, E.pelampung, E.pelampung + 0.35))) : 1);
  const pumpOn = t >= E.pompaOn && t < E.pompaOff;
  led.material.color.set(pumpOn ? '#33ff55' : '#ff3333');
  setGrow(cable, t < E.pelampung ? 0 : eprog(t, E.pelampung + 0.1, E.pelampung + 1.1));
  groundPipe.visible = ts.pos.y < 0.05 && t < E.angkat0 && !(t >= E.isi0 - 0.2 && t < E.jatuh + 0.5);
  setGrow(inPipe, t < E.pipaIn0 ? 0 : eprog(t, E.pipaIn0, E.pipaIn1));
  setGrow(outPipe, t < E.pipaOut0 ? 0 : prog(t, E.pipaOut0, E.pipaOut1));
  pump.visible = t >= E.pompaMuncul;
  pump.scale.setScalar(t < E.pompaMuncul + 0.4 ? Math.max(0.01, backOut(prog(t, E.pompaMuncul, E.pompaMuncul + 0.4))) : 1);
  setPanel(t >= E.padam ? (powerOn ? 'off' : 'dark') : pumpOn ? 'on' : 'off');
  pumpBody.position.x = pumpOn ? Math.sin(t * 160) * 0.007 : 0;

  let flow = 0;
  if (t >= E.deras0 + 0.1 && t < E.deras1) flow = 1;
  if (t >= E.ngucur) flow = eprog(t, E.ngucur, E.ngucur + 0.35);
  handle.rotation.y = (t >= E.keran + 0.3 && t < 4.65) || (t >= E.deras0 && t < E.deras1) || t >= E.bukaKeran ? Math.PI / 2 * 0.8 : 0;
  stream.visible = flow > 0.01; stream.scale.set(flow * (1 + Math.sin(t * 40) * 0.07), SPOUT.y - 0.12, flow * (1 + Math.cos(t * 37) * 0.07));
  bucketWater.position.y = 0.08 + 0.22 * (t >= E.ngucur ? eprog(t, E.ngucur, 62) : t >= E.deras0 && t < E.deras1 ? eprog(t, E.deras0, E.deras1) : 0.15);

  let n = 0; const dr = rng(11);
  const setDrop = (x, y, z, s) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); drops.setMatrixAt(n++, dummy.matrix); };
  if (t >= E.netes && t < 4.65) for (let i = 0; i < 2; i++) { const ph = ((t - E.netes) / 0.7 + i * 0.5) % 1; setDrop(SPOUT.x, SPOUT.y - 0.04 - ph * ph * 0.5, SPOUT.z, 0.03 * Math.min(1, ph / 0.12)); }
  if (flow > 0) for (let i = 0; i < 16; i++) { const ph = (t * 2.2 + i / 16) % 1, a = i * 2.4; setDrop(SPOUT.x + Math.cos(a) * ph * 0.22, bucketWater.position.y + 0.02 + Math.sin(ph * Math.PI) * 0.16, SPOUT.z + Math.sin(a) * ph * 0.22, 0.022 * (1 - ph) * flow); }
  if (t >= E.tumpah0 && t < E.tumpah1 + 0.2) { const k = Math.min(prog(t, E.tumpah0, E.tumpah0 + 0.25), 1 - prog(t, E.tumpah1, E.tumpah1 + 0.2));
    for (let i = 0; i < 120; i++) { const a = dr() * Math.PI * 2, ph = (t * 0.9 + dr()) % 1, y = P + 1.4 - ph * ph * (P + 1.4); if (y < 0) continue; setDrop(Math.cos(a) * (0.76 + ph * 0.4), y, Math.sin(a) * (0.76 + ph * 0.4), 0.075 * k); } }
  drops.count = n; drops.instanceMatrix.needsUpdate = true;

  let dn = 0; const ds = rng(5);
  if (t >= E.jatuh + 0.12 && t < E.jatuh + 1.2) { const k = prog(t, E.jatuh + 0.12, E.jatuh + 1.2);
    for (let i = 0; i < 26; i++) { const a = ds() * Math.PI * 2, r = 0.75 + easeOut(k) * (0.8 + ds()); dummy.position.set(GROUND_T.x + Math.cos(a) * r, 0.1 + k * 0.45 * ds(), GROUND_T.z + Math.sin(a) * r); dummy.scale.setScalar(0.16 + k * 0.32); dummy.updateMatrix(); dust.setMatrixAt(dn++, dummy.matrix); }
    dust.material.opacity = 0.85 * (1 - k); }
  dust.count = dn; dust.instanceMatrix.needsUpdate = true;

  let cn = 0; const cr = rng(9);
  if (t >= E.selamat && t < E.selamat + 4.8) for (let i = 0; i < 160; i++) { const x = -3 + cr() * 8.5, z = -1 + cr() * 3.4, sp = 0.8 + cr() * 0.8, y = 10 - ((t - E.selamat) * sp * 2 + cr() * 3); if (y < 0) continue;
    dummy.position.set(x + Math.sin(t * 2 + i) * 0.3, y, z); dummy.rotation.set(t * 3 + i, t * 2 + i * 0.5, 0); dummy.scale.setScalar(1.4); dummy.updateMatrix(); confetti.setMatrixAt(cn++, dummy.matrix); }
  confetti.count = cn; confetti.instanceMatrix.needsUpdate = true;

  let fn = 0;
  if (t >= E.aliran0 && t < E.aliran1) { const cv = outPipe.userData.curve; for (let i = 0; i < 26; i++) { const u = (t * 0.28 + i / 26) % 1; dummy.position.copy(cv.getPointAt(u)); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); flowDots.setMatrixAt(fn++, dummy.matrix); } }
  flowDots.count = fn; flowDots.instanceMatrix.needsUpdate = true;

  const mk = eprog(t, E.ukur, E.ukur + 0.8); measure.visible = t >= E.ukur && t < 12.15; measure.scale.y = Math.max(0.01, mk);
  measureLbl.visible = measure.visible && mk > 0.95; measureLbl.position.set(1.55, 6.45, 1.25);

  for (const [id, def] of Object.entries(CHARS)) {
    const m = charMeshes[id], tr = def.track.find(r => t >= r[0] && t < r[1]);
    m.visible = !!tr; if (!tr) continue;
    const [t0, , x, y, z, ex, pose] = tr;
    const blink = !['shock', 'smug'].includes(ex) && ((t + id.length * 0.7) % 3.3) < 0.12;
    const tex = charTex[`${id}_${blink ? 'blink' : ex}_${pose}`];
    m.material.map = tex; m.customDepthMaterial.map = tex; m.material.color.setScalar(bright);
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
  setPanel('x'); setPanel('off');
  torenLabel.image.getContext('2d'); // redraw label dengan font yang sudah dimuat
  { const g = torenLabel.image.getContext('2d'); g.fillStyle = '#2b8be0'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.fillRect(0, 30, 512, 68); g.fillStyle = '#1d5fa8'; g.font = '900 46px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [128, 384]) g.fillText('1000 L', x, 66); torenLabel.needsUpdate = true; }
  measureLbl = textSprite('6 M', '#ffffff', '#ff3b30', 0.6);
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

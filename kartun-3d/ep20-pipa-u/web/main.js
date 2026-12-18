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
const R = rng(7);
const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7cc44a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { g.fillStyle = `hsla(${92 + R() * 18},55%,${40 + R() * 16}%,.55)`; g.beginPath(); g.ellipse(R() * w, R() * h, 1.6, 4 + R() * 3, R() * 0.6 - 0.3, 0, 7); g.fill(); }
}, [14, 10]);
const soilTex = canvasTex(1024, 512, (g, w, h) => {
  const bands = [['#7ab446', 0, 0.045], ['#4f8a2c', 0.045, 0.06], ['#6b4a30', 0.06, 0.35], ['#5c3f28', 0.35, 0.68], ['#4e3522', 0.68, 1]];
  for (const [c, a, b] of bands) { g.fillStyle = c; g.fillRect(0, a * h, w, (b - a) * h + 1); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,18,8,${0.08 + R() * 0.12})`; g.beginPath(); g.arc(R() * w, 0.08 * h + R() * 0.9 * h, 1 + R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(180,160,130,${0.25 + R() * 0.2})`; g.beginPath(); g.ellipse(R() * w, 0.35 * h + R() * 0.6 * h, 4 + R() * 7, 3 + R() * 4, 0, 0, 7); g.fill(); }
}, [3, 1]);
const tileTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e7f1f8'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c2d8e8'; g.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
}, [3, 2]);
const wallTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fdf4df'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(170,140,100,${R() * 0.07})`; g.fillRect(R() * w, R() * h, 3, 3); }
}, [2, 1]);
const roofTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d6532f'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = '#b8401f'; g.fillRect(0, y + 26, w, 6); for (let x = (y / 32 % 2) * 16; x < w; x += 32) g.fillRect(x, y, 3, 32); }
}, [3, 2]);
const jugLabel = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#2b8be0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.fillRect(0, 26, w, 76);
  g.fillStyle = '#1d5fa8'; g.font = '900 54px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('20 L', 128, 66);
});

function add(geo, mat, x = 0, y = 0, z = 0, parent = scene, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- sky, sun & lighting ----------
const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.05,0.55,vP.y); gl_FragColor = vec4(mix(bot,top,k),1.); }',
})));
scene.fog = new THREE.Fog('#d8f0ff', 40, 140);
const hemi = new THREE.HemisphereLight('#e8f6ff', '#7a9a55', 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff6e6', 2.4);
sun.position.set(-8, 16, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -5, near: 1, far: 50 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target); sun.target.position.set(0, 1, 0);

// Sun disc for heat wave scene
const sunDisc = add(new THREE.SphereGeometry(1.4, 24, 18), new THREE.MeshBasicMaterial({ color: '#ffcf33', toneMapped: false }), -5, 7.5, -12, scene, false);

// Mountains, clouds & trees
const mtn = T('#8fb59a');
[[-34, -70, 24, 30], [-4, -80, 32, 38], [30, -72, 24, 28], [58, -90, 28, 34]].forEach(([x, z, h, r]) => add(new THREE.ConeGeometry(r, h, 24), mtn, x, h / 2 - 1, z, scene, false));
const cloudMat = T('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 });
const clouds = [];
[[-12, 14, -26], [10, 17, -36], [20, 12, -24], [-22, 18, -40]].forEach(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  [[0, 0, 1.8], [-2.0, -0.4, 1.3], [2.0, -0.3, 1.4], [0.9, 0.7, 1.2]].forEach(([a, b, r]) => add(new THREE.SphereGeometry(r, 18, 12), cloudMat, a, b, 0, g, false));
  scene.add(g); clouds.push([g, x]);
});
const trunk = T('#8a5a33'), leafA = T('#4caf50'), leafB = T('#66bb4a');
[[-6.5, -3.5], [7.5, -3.0], [-8.5, -7.5], [9.5, -6.5], [0, -10.5]].forEach(([x, z], i) => {
  add(new THREE.CylinderGeometry(0.16, 0.22, 1.7, 12), trunk, x, 0.85, z);
  add(new THREE.SphereGeometry(1.25 + (i % 3) * 0.2, 20, 14), i % 2 ? leafA : leafB, x, 2.5, z);
  add(new THREE.SphereGeometry(0.85, 16, 12), i % 2 ? leafB : leafA, x + 0.55, 3.1, z + 0.3);
});

// ---------- cutaway terrain + underground sewer trench ----------
const CUT = 1.4;
add(new THREE.BoxGeometry(46, 3.4, 34), [T('#5c3f28'), T('#5c3f28'), T('#7cc44a'), T('#4e3522'), new THREE.MeshToonMaterial({ map: soilTex, gradientMap: grad }), T('#5c3f28')], 0, -1.7, CUT - 17, scene, false);
add(new THREE.BoxGeometry(46, 10, 34), T('#4e3522'), 0, -8.4, CUT - 17.001, scene, false);
add(new THREE.PlaneGeometry(46, 34).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ map: grassTex, gradientMap: grad }), 0, 0.002, CUT - 17, scene, false);

// Underground cutaway cavity showing sewer main at y = -0.55 (front face cleanly at z = 1.41 > CUT)
add(new THREE.BoxGeometry(4.6, 1.2, 0.92), T('#2b1d12'), 0.7, -0.6, 0.95, scene, false);
const sewerPipeMat = T('#4b5866');
add(new THREE.CylinderGeometry(0.22, 0.22, 5.2, 20).rotateZ(Math.PI / 2), sewerPipeMat, 0.9, -0.55, 1.18, scene, false);
// Toxic green glowing sludge inside sewer main
add(new THREE.CylinderGeometry(0.13, 0.13, 5.1, 16).rotateZ(Math.PI / 2), T('#6be03b', { emissive: '#3ea818', emissiveIntensity: 0.6 }), 0.9, -0.60, 1.24, scene, false);
// Sewer manhole on right side
add(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 20), T('#55606e'), 2.8, -0.45, 0.85, scene, false);
add(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 20), T('#363d46'), 2.8, 0.12, 0.85, scene, false);

// ---------- cutaway bathroom house ----------
const house = new THREE.Group(); scene.add(house);
// Concrete foundation slab
add(RB(4.4, 0.22, 2.8, 0.04), T('#b9b4aa'), 0, 0.11, -0.2, house);
// Back wall (interior tiled, exterior cream)
add(RB(4.2, 3.6, 0.16, 0.03), T('#ffffff', { map: wallTex }), 0, 2.0, -1.52, house);
add(new THREE.PlaneGeometry(4.0, 2.8).translate(0, 0, 0), new THREE.MeshToonMaterial({ map: tileTex, gradientMap: grad }), 0, 1.7, -1.43, house, false);
// Left & right side walls (cutaway depth)
add(RB(0.16, 3.6, 2.6, 0.03), T('#ffffff', { map: wallTex }), -2.02, 2.0, -0.2, house);
add(RB(0.16, 3.6, 2.6, 0.03), T('#ffffff', { map: wallTex }), 2.02, 2.0, -0.2, house);
// Bathroom window on back wall
add(RB(0.95, 0.85, 0.08, 0.02), T('#ffffff'), 1.05, 2.65, -1.42, house);
const winMat = T('#8fd4ff', { emissive: '#ffcf6a', emissiveIntensity: 0 });
add(RB(0.78, 0.68, 0.1, 0.02), winMat, 1.05, 2.65, -1.41, house);
// Bathroom floor deck at y = 0.25 (with hole under sink pipe)
add(RB(4.0, 0.1, 2.4, 0.02), T('#ffffff', { map: tileTex }), 0, 0.25, -0.2, house);
// Pitched terracotta roof (open slightly in front so cutaway reads clearly)
const rs = new THREE.Shape(); rs.moveTo(-2.5, 0); rs.lineTo(2.5, 0); rs.lineTo(0, 1.45); rs.closePath();
const roofGeo = new THREE.ExtrudeGeometry(rs, { depth: 2.9, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
roofGeo.translate(0, 0, -1.65);
add(roofGeo, [T('#d6532f'), T('#ffffff', { map: roofTex })], 0, 3.78, 0, house);

// ---------- sink & vanity counter ----------
const sinkG = new THREE.Group(); sinkG.position.set(-0.45, 0.3, 0.2); scene.add(sinkG);
// Countertop slab supported by side legs (open underneath so P-Trap is 100% visible!)
add(RB(1.55, 0.1, 0.9, 0.03), T('#f0ece1'), 0, 1.7, 0, sinkG);
add(RB(0.08, 1.7, 0.82, 0.02), T('#b8926a'), -0.7, 0.85, 0, sinkG);
add(RB(0.08, 1.7, 0.82, 0.02), T('#b8926a'), 0.7, 0.85, 0, sinkG);
// Porcelain sink basin
add(new THREE.CylinderGeometry(0.42, 0.28, 0.26, 28), T('#ffffff'), 0, 1.78, 0, sinkG);
add(new THREE.CylinderGeometry(0.36, 0.24, 0.22, 24), T('#d9edf7'), 0, 1.82, 0, sinkG, false);
// Drain ring
add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), T('#b8c2cc'), 0, 1.71, 0, sinkG);
// Chrome faucet
const chrome = T('#dce3ea');
add(new THREE.CylinderGeometry(0.035, 0.042, 0.36, 14), chrome, 0, 1.93, -0.34, sinkG);
add(new THREE.TorusGeometry(0.11, 0.026, 10, 20, Math.PI).rotateY(Math.PI / 2), chrome, 0, 2.11, -0.23, sinkG);
add(new THREE.CylinderGeometry(0.025, 0.022, 0.07, 12), chrome, 0, 2.09, -0.12, sinkG);
const tapHandle = add(RB(0.14, 0.03, 0.04, 0.01), T('#e53935'), 0.1, 1.95, -0.34, sinkG);
const SPOUT = new THREE.Vector3(-0.45, 2.34, 0.08);
const stream = add(new THREE.CylinderGeometry(0.026, 0.034, 1, 12, 1, true).translate(0, -0.5, 0),
  T('#5cc4ff', { emissive: '#1e88e5', emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }), SPOUT.x, SPOUT.y, SPOUT.z, scene, false);

// ---------- pipes: straight pipe vs transparent P-trap + 2m Vent Pipe ----------
const glassPipeMat = T('#dff4ff', { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
const collarMat = T('#ffffff');

function makeTube(pts, r = 0.075, mat = glassPipeMat) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.1);
  const geo = new THREE.TubeGeometry(curve, 160, r, 16, false);
  const m = add(geo, mat, 0, 0, 0, scene, false);
  m.userData = { curve, total: geo.index.count, per: 16 * 6 };
  return m;
}
const setGrow = (m, k) => {
  const n = Math.floor(m.userData.total * clamp(k) / m.userData.per) * m.userData.per;
  m.geometry.setDrawRange(0, n); m.visible = n > 0;
};

// 1) Straight Pipe (sink drain at (-0.45, 1.98, 0.2) down and forward into sewer at y=-0.55, z=1.18)
const straightPipe = makeTube([
  [-0.45, 1.98, 0.2], [-0.45, 1.0, 0.2], [-0.45, 0.25, 0.6], [-0.45, -0.05, 1.18], [-0.45, -0.55, 1.18]
], 0.075, glassPipeMat);

// 2) P-Trap (U-bend under sink) -> goes down from (-0.45, 1.98) to U-bottom y=1.18, up to y=1.52, across to tee at x=0.45, then down to sewer!
const ptrapPts = [
  [-0.45, 1.98, 0.2],
  [-0.45, 1.48, 0.2],
  [-0.42, 1.24, 0.2],
  [-0.25, 1.15, 0.2],
  [-0.08, 1.24, 0.2],
  [-0.05, 1.48, 0.2],
  [0.12, 1.54, 0.2],
  [0.45, 1.54, 0.2],
  [0.48, 1.35, 0.2],
  [0.48, 0.25, 0.6],
  [0.48, -0.05, 1.18],
  [0.48, -0.55, 1.18],
];
const ptrapPipe = makeTube(ptrapPts, 0.075, glassPipeMat);
// PVC joint collars on P-Trap
const ptrapCollars = new THREE.Group(); scene.add(ptrapCollars);
[[-0.45, 1.92, 0.2], [-0.45, 1.56, 0.2], [-0.05, 1.50, 0.2], [0.45, 1.54, 0.2]].forEach(([x, y, z]) => {
  add(new THREE.CylinderGeometry(0.092, 0.092, 0.07, 16), collarMat, x, y, z, ptrapCollars);
});

// Water inside U-bend (blue glowing water meshes inside the transparent U-curve)
const waterSealG = new THREE.Group(); scene.add(waterSealG);
const sealWaterMat = T('#3db5ff', { emissive: '#1976d2', emissiveIntensity: 0.45, transparent: true, opacity: 0.92 });
const uSealCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.45, 1.52, 0.2),
  new THREE.Vector3(-0.42, 1.24, 0.2),
  new THREE.Vector3(-0.25, 1.15, 0.2),
  new THREE.Vector3(-0.08, 1.24, 0.2),
  new THREE.Vector3(-0.05, 1.52, 0.2),
], false, 'catmullrom', 0.15);
const uSealFull = add(new THREE.TubeGeometry(uSealCurve, 64, 0.062, 14, false), sealWaterMat, 0, 0, 0, waterSealG, false);
// Lower evaporated water level (for 3-week scorching heat: still seals the bottom U-curve!)
const uSealLowCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.41, 1.28, 0.2),
  new THREE.Vector3(-0.36, 1.19, 0.2),
  new THREE.Vector3(-0.25, 1.15, 0.2),
  new THREE.Vector3(-0.14, 1.19, 0.2),
  new THREE.Vector3(-0.09, 1.28, 0.2),
], false, 'catmullrom', 0.15);
const uSealLow = add(new THREE.TubeGeometry(uSealLowCurve, 48, 0.062, 14, false), sealWaterMat, 0, 0, 0, waterSealG, false);

// 3) 2-Meter Vent Pipe rising from tee at (0.48, 1.54, 0.2) straight up through the roof to y = 5.05!
const ventPipe = makeTube([
  [0.48, 1.54, 0.2], [0.48, 2.5, 0.2], [0.48, 3.8, 0.2], [0.48, 5.05, 0.2]
], 0.065, T('#eef4f8', { transparent: true, opacity: 0.75 }));
const ventCap = add(new THREE.CylinderGeometry(0.11, 0.08, 0.1, 16), collarMat, 0.48, 5.08, 0.2, scene);

// 5 CM measurement bracket beside U-bend
const measure5 = new THREE.Group(); measure5.position.set(-0.66, 1.15, 0.25); scene.add(measure5);
const redMat = new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false });
add(new THREE.BoxGeometry(0.025, 0.38, 0.025).translate(0, 0.19, 0), redMat, 0, 0, 0, measure5, false);
add(new THREE.BoxGeometry(0.12, 0.025, 0.025), redMat, 0.05, 0, 0, measure5, false);
add(new THREE.BoxGeometry(0.12, 0.025, 0.025), redMat, 0.05, 0.38, 0, measure5, false);

// 20 L Water Jug that tips and pours into the sink
const jug20L = new THREE.Group(); jug20L.position.set(-0.98, 2.45, 0.2); scene.add(jug20L);
add(new THREE.CylinderGeometry(0.24, 0.22, 0.48, 24), T('#2b8be0', { transparent: true, opacity: 0.85 }), 0, 0, 0, jug20L);
add(new THREE.CylinderGeometry(0.245, 0.245, 0.2, 24, 1, true), T('#ffffff', { map: jugLabel }), 0, 0, 0, jug20L);
add(new THREE.CylinderGeometry(0.07, 0.12, 0.1, 16), T('#1d64b0'), 0, 0.29, 0, jug20L);

// Snip / Cut flash ring
const cutRing = add(new THREE.TorusGeometry(0.18, 0.03, 10, 24), new THREE.MeshBasicMaterial({ color: '#ffd84a', toneMapped: false }), -0.45, 1.5, 0.25, scene, false);

// ---------- particles (toxic green gas, water drops, vent air arrows, heat waves, confetti) ----------
function instanced(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = false; scene.add(m); return m; }
const dummy = new THREE.Object3D();
const gasMat = T('#72f238', { emissive: '#47b814', emissiveIntensity: 0.65, transparent: true, opacity: 0.85 });
const gasPuffs = instanced(new THREE.SphereGeometry(1, 12, 10), gasMat, 90);
const waterMat = T('#5cc4ff', { emissive: '#1e88e5', emissiveIntensity: 0.4, transparent: true, opacity: 0.9 });
const drops = instanced(new THREE.SphereGeometry(1, 10, 8), waterMat, 120);
const airDots = instanced(new THREE.ConeGeometry(0.055, 0.14, 10).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#6be6ff', toneMapped: false }), 16);
const confetti = instanced(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 150);
{ const cr = rng(3); const cs = ['#ff4d4d', '#ffd23a', '#3fbf5f', '#3b8cff', '#ff7ad9', '#ffffff']; for (let i = 0; i < 150; i++) confetti.setColorAt(i, new THREE.Color(cs[Math.floor(cr() * cs.length)])); }

// ---------- sprites & helpers ----------
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function textSprite(text, bg, fg, scale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d');
  g.font = '900 88px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(text).width + 70);
  g.fillStyle = '#111'; roundRect(g, 256 - w / 2, 24, w, 144, 40); g.fill();
  g.fillStyle = bg; roundRect(g, 256 - w / 2 + 7, 31, w - 14, 130, 34); g.fill();
  g.fillStyle = fg; g.fillText(text, 256, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); s.scale.set(scale * 2.67, scale, 1); s.renderOrder = 10; scene.add(s); return s;
}
let lbl5cm;

// ---------- characters ----------
const loader = new THREE.TextureLoader();
const charTex = {}, charMeshes = {};
const CH = 1.75;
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
  p = [p[0] + Math.sin(t * 1.3) * 0.015, p[1] + Math.sin(t * 1.9 + 1) * 0.012, p[2]];
  return { p, l, fov, blur };
}

// ---------- world animation update ----------
function update(t) {
  // Scorching 3-week heat sky shift
  const heat = t >= E.heatStart && t < E.congrats ? Math.min(eprog(t, E.heatStart, E.heatStart + 1.5), 1 - eprog(t, E.congrats - 0.8, E.congrats)) : 0;
  skyU.top.value.set('#3e9be8').lerp(new THREE.Color('#ff7e29'), heat);
  skyU.bot.value.set('#d8f0ff').lerp(new THREE.Color('#ffe19c'), heat);
  scene.fog.color.copy(skyU.bot.value);
  sun.intensity = lerp(2.4, 3.1, heat);
  sun.color.set('#fff6e6').lerp(new THREE.Color('#ffcb77'), heat);
  sunDisc.visible = heat > 0.05;
  sunDisc.scale.setScalar(0.8 + heat * 0.5 + Math.sin(t * 5) * 0.06);
  clouds.forEach(([g, x]) => { g.position.x = x + t * 0.08; g.visible = heat < 0.7; });

  // Sink pop-in
  const sk = eprog(t, E.sinkPop - 0.4, E.sinkPop);
  sinkG.scale.setScalar(Math.max(0.01, sk < 1 ? backOut(sk) : 1));
  sinkG.visible = t >= E.sinkPop - 0.4;

  // Straight pipe vs P-Trap
  const isBent = t >= E.cutPipe;
  straightPipe.visible = !isBent;
  if (!isBent) setGrow(straightPipe, eprog(t, E.straightPipe, E.straightPipe + 1.2));

  ptrapPipe.visible = isBent;
  ptrapCollars.visible = isBent;
  if (isBent) setGrow(ptrapPipe, eprog(t, E.cutPipe, E.bendPipe + 0.6));

  // Cut flash ring
  cutRing.visible = t >= E.cutPipe && t < E.cutPipe + 0.45;
  if (cutRing.visible) { const ck = prog(t, E.cutPipe, E.cutPipe + 0.45); cutRing.scale.setScalar(0.5 + ck * 2.5); cutRing.material.opacity = 1 - ck; }

  // 5 cm measurement bracket
  const mk = eprog(t, E.measure5cm, E.measure5cm + 0.5);
  measure5.visible = t >= E.measure5cm && t < 24.2;
  measure5.scale.y = Math.max(0.01, mk);
  lbl5cm.visible = measure5.visible && mk > 0.85;
  lbl5cm.position.set(-0.25, 1.52, 0.35);

  // Tap handle & clean stream
  const tapActive = (t >= E.tapOn && t < 35.8) || (t >= E.pressureBalance && t < 53.0);
  tapHandle.rotation.z = tapActive ? -0.7 : 0;
  stream.visible = tapActive;
  if (tapActive) stream.scale.set(1 + Math.sin(t * 40) * 0.06, 0.36, 1 + Math.cos(t * 37) * 0.06);

  // 20L Water Jug dump
  jug20L.visible = t >= E.dump20L - 0.3 && t < 43.2;
  if (jug20L.visible) {
    const jk = eprog(t, E.dump20L, E.dump20L + 0.9);
    const jOut = eprog(t, 42.3, 43.2);
    jug20L.rotation.z = -1.65 * jk * (1 - jOut);
    jug20L.position.set(lerp(-1.05, -0.78, jk), lerp(2.45, 2.38, jk), 0.2);
  }

  // Water Seal state inside P-Trap U-bend
  let hasSeal = false;
  let lowSeal = false;
  if (t >= E.fillCurve && t < E.siphonDry + 0.5) hasSeal = true;
  if (t >= E.siphonDry + 0.5 && t < E.pressureBalance) hasSeal = false;
  if (t >= E.pressureBalance) { hasSeal = true; }
  if (t >= E.heatPeak + 1.0 && t < E.congrats) { lowSeal = true; }
  uSealFull.visible = hasSeal && !lowSeal;
  uSealLow.visible = hasSeal && lowSeal;

  // Vent pipe (2m vertical air pipe up to roof)
  const hasVent = t >= E.ventPipe;
  ventPipe.visible = hasVent;
  ventCap.visible = hasVent && t >= E.ventPipe + 1.1;
  if (hasVent) setGrow(ventPipe, eprog(t, E.ventPipe, E.ventPipe + 1.2));

  // Air intake arrows inside Vent Pipe
  let an = 0;
  if (t >= E.pressureBalance && t < 55.0) {
    for (let i = 0; i < 8; i++) {
      const ph = (t * 0.8 + i / 8) % 1;
      dummy.position.set(0.48, lerp(5.0, 1.65, ph), 0.2);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      airDots.setMatrixAt(an++, dummy.matrix);
    }
  }
  airDots.count = an; airDots.instanceMatrix.needsUpdate = true;

  // Toxic green sewer gas puffs!
  let gn = 0; const gr = rng(19);
  const putGas = (x, y, z, s) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); gasPuffs.setMatrixAt(gn++, dummy.matrix); };
  if (t >= E.gasStart) {
    // 1) Rising freely up straight pipe & filling house (6.4 - 16.4)
    if (t < E.cutPipe) {
      for (let i = 0; i < 36; i++) {
        const ph = (t * 0.45 + i / 36) % 1;
        const y = lerp(-1.05, 3.2, ph);
        const spread = y > 2.0 ? (y - 2.0) * 1.1 : 0.04;
        putGas(-0.45 + Math.sin(t * 3 + i) * spread, y, 0.2 + Math.cos(t * 2.5 + i) * spread * 0.4, 0.08 + (y > 2.0 ? 0.14 : 0));
      }
    }
    // 2) Sneaking through empty U-bend (24.5 - 31.3) or siphoned-dry U-bend (42.8 - 50.5)
    else if ((t >= E.gasSneak && t < E.fillCurve) || (t >= E.siphonDry + 0.5 && t < E.pressureBalance)) {
      const cv = ptrapPipe.userData.curve;
      for (let i = 0; i < 28; i++) {
        const ph = (t * 0.45 + i / 28) % 1;
        const pt = cv.getPointAt(1 - ph);
        putGas(pt.x + Math.sin(t * 4 + i) * 0.03, pt.y, pt.z, 0.075);
      }
      for (let i = 0; i < 12; i++) {
        const ph = (t * 0.6 + i / 12) % 1;
        putGas(-0.45 + Math.sin(t * 3 + i) * 0.22, 2.05 + ph * 0.9, 0.2, 0.09 * (1 - ph * 0.4));
      }
    }
    // 3) Blocked by Water Seal! Gas rises up sewer riser to right side of U-bend and bounces back down
    else if (hasSeal) {
      for (let i = 0; i < 22; i++) {
        const ph = (t * 0.5 + i / 22) % 1;
        const y = lerp(-1.05, 1.38, Math.sin(ph * Math.PI * 0.85));
        putGas(0.48 + Math.sin(t * 5 + i) * 0.04, y, 0.2, 0.07);
      }
    }
  }
  gasPuffs.count = gn; gasPuffs.instanceMatrix.needsUpdate = true;

  // Water droplets (tap + 20L flush)
  let dn = 0;
  if (tapActive) {
    for (let i = 0; i < 14; i++) {
      const ph = (t * 2.0 + i / 14) % 1;
      dummy.position.set(SPOUT.x + Math.sin(i * 2.1) * 0.06, 2.02 + Math.sin(ph * Math.PI) * 0.08, SPOUT.z + Math.cos(i * 2.1) * 0.06);
      dummy.scale.setScalar(0.024 * (1 - ph * 0.5)); dummy.updateMatrix(); drops.setMatrixAt(dn++, dummy.matrix);
    }
  }
  if (t >= E.dump20L + 0.3 && t < 43.2) {
    for (let i = 0; i < 36; i++) {
      const ph = (t * 1.4 + i / 36) % 1;
      const pt = ptrapPipe.userData.curve.getPointAt(ph);
      dummy.position.set(pt.x, pt.y, pt.z); dummy.scale.setScalar(0.055); dummy.updateMatrix(); drops.setMatrixAt(dn++, dummy.matrix);
    }
  }
  drops.count = dn; drops.instanceMatrix.needsUpdate = true;

  // Confetti celebration
  let cn = 0; const cr = rng(9);
  if (t >= E.congrats && t < E.congrats + 6.5) {
    for (let i = 0; i < 150; i++) {
      const x = -3.2 + cr() * 6.4, z = -0.8 + cr() * 2.8, sp = 0.8 + cr() * 0.8, y = 7 - ((t - E.congrats) * sp * 1.8 + cr() * 3);
      if (y < 0) continue;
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
  lbl5cm = textSprite('5 CM', '#ffffff', '#ff3b30', 0.30);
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

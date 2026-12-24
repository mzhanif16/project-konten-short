import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080;
const H = 1920;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};
const prog = (t, a, b) => clamp((t - a) / Math.max(0.0001, b - a));
const sprog = (t, a, b) => smooth(prog(t, a, b));
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- renderer + studio IBL + subtle bloom ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#5fb8d6');
scene.fog = new THREE.Fog('#8ecae6', 18, 48);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 100);

const composer = new EffectComposer(renderer);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.14, 0.4, 0.94));
composer.addPass(new OutputPass());

// ---------- Lighting ----------
const hemi = new THREE.HemisphereLight('#e0f7ff', '#334155', 0.95);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff8eb', 2.4);
sun.position.set(6, 10, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, near: 1, far: 30 });
sun.shadow.bias = -0.0004;
scene.add(sun);

const rim = new THREE.DirectionalLight('#38bdf8', 1.15);
rim.position.set(-5, 4, -5);
scene.add(rim);

// ---------- Shared Procedural Peak Cap Geometry (identical mesh across ALL scenes!) ----------
function createPeakCapGeo(scale = 1.0) {
  const g = new THREE.BoxGeometry(1.55 * scale, 0.78 * scale, 0.95 * scale, 22, 12, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / scale;
    const y = p.getY(i) / scale;
    const z = p.getZ(i) / scale;
    const yn = clamp((y + 0.39) / 0.78);
    // Double-hump Everest silhouette matching the reference video!
    const hLeft = 0.56 * Math.exp(-Math.pow((x + 0.34) / 0.36, 2));
    const hRight = 0.80 * Math.exp(-Math.pow((x - 0.28) / 0.40, 2));
    const ridgeZ = Math.exp(-Math.pow(z / 0.42, 2));
    const targetH = Math.max(hLeft, hRight) * (0.45 + 0.55 * ridgeZ) + 0.14;
    const noise = (Math.sin(x * 7.5 + z * 5.2) * 0.03 + Math.cos(x * 13.0 - z * 9.0) * 0.015) * yn;
    const taper = 1.0 - 0.30 * yn;
    p.setX(i, x * taper * scale);
    p.setZ(i, z * (1.0 - 0.25 * yn) * scale);
    p.setY(i, (yn * targetH + noise) * scale);
  }
  g.computeVertexNormals();
  return g;
}

const snowMat = new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.76, metalness: 0.02 });
const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92, metalness: 0.05 });

// =========================================================================
// WORLD 1: MOUNT EVEREST EXTERIOR
// =========================================================================
const mountainWorld = new THREE.Group();
scene.add(mountainWorld);

// Main jagged mountain base ridge
const baseGeo = new THREE.ConeGeometry(4.6, 5.2, 18, 12);
const bp = baseGeo.attributes.position;
for (let i = 0; i < bp.count; i++) {
  const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
  const r = Math.hypot(x, z);
  const n = Math.sin(x * 1.9 + z * 1.4) * 0.28 + Math.cos(x * 3.1 - z * 2.5) * 0.14;
  if (y < 2.2) bp.setX(i, x + n * (r / 4.2));
  if (y < 2.2) bp.setZ(i, z + n * (r / 4.2) * 0.8);
}
baseGeo.computeVertexNormals();
const mountainBase = new THREE.Mesh(baseGeo, rockMat);
mountainBase.position.y = -2.6;
mountainBase.receiveShadow = true;
mountainWorld.add(mountainBase);

// Snow slope mantle around summit
const snowSlopeGeo = new THREE.ConeGeometry(3.4, 3.0, 20, 8);
const sp = snowSlopeGeo.attributes.position;
for (let i = 0; i < sp.count; i++) {
  const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
  sp.setX(i, x + Math.sin(y * 2 + z) * 0.16);
  sp.setZ(i, z + Math.cos(y * 2 + x) * 0.14);
}
snowSlopeGeo.computeVertexNormals();
const snowSlope = new THREE.Mesh(snowSlopeGeo, snowMat);
snowSlope.position.y = -1.2;
snowSlope.receiveShadow = true;
mountainWorld.add(snowSlope);

// Flat snowy ledge where peak sits & gets cut
const ledge = new THREE.Mesh(RB(2.6, 0.22, 1.8, 0.08), snowMat);
ledge.position.set(0, -0.05, 0);
ledge.receiveShadow = true;
mountainWorld.add(ledge);

// Background distant alpine peaks
[[-5.2, -3.2, -8.5, 4.2], [5.5, -2.9, -9.5, 4.8], [-1.5, -3.8, -12.0, 5.4]].forEach(([x, y, z, s]) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(s * 0.72, s, 7), new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.9 }));
  m.position.set(x, y, z);
  mountainWorld.add(m);
});

// Removable Peak Cap + Yellow Lifting Sling + Red 6 FT Arrow
const summitLiftGroup = new THREE.Group();
mountainWorld.add(summitLiftGroup);

const peakCap = new THREE.Mesh(createPeakCapGeo(1.0), snowMat);
peakCap.castShadow = true;
peakCap.receiveShadow = true;
summitLiftGroup.add(peakCap);

// Dark steel cutting wire wrapping base of peak
const wireMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.9, roughness: 0.28 });
const cutWire = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.025, 10, 48).rotateX(Math.PI / 2), wireMat);
cutWire.position.set(0, 0.08, 0);
cutWire.scale.set(1.02, 1.0, 0.68);
mountainWorld.add(cutWire);

// Engine winch box on snow ridge
const engineGroup = new THREE.Group();
engineGroup.position.set(-1.18, 0.22, 0.12);
const engBody = new THREE.Mesh(RB(0.38, 0.32, 0.30, 0.04), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4, metalness: 0.45 }));
const engSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.85, roughness: 0.3 }));
engSpool.position.set(0.18, 0.02, 0);
engineGroup.add(engBody, engSpool);
mountainWorld.add(engineGroup);

// Snow spray particles when cutting
const snowSparks = new THREE.Group();
const sparkMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
const sparkSeeds = [];
for (let i = 0; i < 18; i++) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), sparkMat);
  snowSparks.add(s);
  sparkSeeds.push({ a: i * 1.7, v: 0.6 + (i % 5) * 0.25, h: 0.2 + (i % 4) * 0.18 });
}
mountainWorld.add(snowSparks);

// Yellow Industrial Lifting Sling Straps
const slingGroup = new THREE.Group();
const slingMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.52, metalness: 0.12 });
const hookMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.88, roughness: 0.25 });
[[-0.45, -0.35], [0.45, 0.35]].forEach(([x]) => {
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.82), slingMat);
  strap.position.set(x, 0.50, 0);
  strap.rotation.z = x > 0 ? 0.34 : -0.34;
  slingGroup.add(strap);
});
const hoistCable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.8, 8), hookMat);
hoistCable.position.set(0, 2.8, 0);
const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 10, 20), hookMat);
hookRing.position.set(0, 0.96, 0);
slingGroup.add(hoistCable, hookRing);
summitLiftGroup.add(slingGroup);

// Vertical Red 6 FT Measurement Arrow beside lifted peak
const arrow6ft = new THREE.Group();
const redMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
const aShaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.04), redMat);
const aTop = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 10), redMat);
aTop.position.y = 0.44;
const aBot = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 10).rotateX(Math.PI), redMat);
aBot.position.y = -0.44;
arrow6ft.add(aShaft, aTop, aBot);
arrow6ft.position.set(-0.98, 0.42, 0.3);
summitLiftGroup.add(arrow6ft);

// Stylized 3D Helicopter
const heli = new THREE.Group();
const heliBodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.6 });
const heliCabin = new THREE.Mesh(RB(0.95, 0.55, 0.58, 0.18), heliBodyMat);
const heliTail = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.16), heliBodyMat);
heliTail.position.set(-0.92, 0.08, 0);
const heliSkid1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), hookMat);
heliSkid1.position.set(0, -0.42, 0.28);
const heliSkid2 = heliSkid1.clone();
heliSkid2.position.z = -0.28;
const rotorHub = new THREE.Group();
rotorHub.position.set(0, 0.38, 0);
const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.03, 0.12), hookMat);
const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 2.6), hookMat);
rotorHub.add(blade1, blade2);
heli.add(heliCabin, heliTail, heliSkid1, heliSkid2, rotorHub);
heli.position.set(0, 3.6, 0);
summitLiftGroup.add(heli);

// =========================================================================
// WORLD 2: CYAN EXHIBITION GALLERY
// =========================================================================
const galleryWorld = new THREE.Group();
scene.add(galleryWorld);

// Glossy wood floor
const woodCanvas = document.createElement('canvas');
woodCanvas.width = 512; woodCanvas.height = 512;
const wc = woodCanvas.getContext('2d');
wc.fillStyle = '#7c5333'; wc.fillRect(0, 0, 512, 512);
for (let y = 0; y < 512; y += 32) {
  wc.fillStyle = y % 64 === 0 ? 'rgba(255,220,180,0.08)' : 'rgba(0,0,0,0.09)';
  wc.fillRect(0, y, 512, 30);
  wc.fillStyle = 'rgba(0,0,0,0.22)';
  wc.fillRect(0, y + 30, 512, 2);
}
const woodTex = new THREE.CanvasTexture(woodCanvas);
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
woodTex.repeat.set(4, 4);
const gFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.28, metalness: 0.1 }));
gFloor.receiveShadow = true;
galleryWorld.add(gFloor);

// Cyan gallery walls + ceiling
const wallMat = new THREE.MeshStandardMaterial({ color: '#1b9cc4', roughness: 0.72 });
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), wallMat);
backWall.position.set(0, 3, -3.4);
galleryWorld.add(backWall);

const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6).rotateY(Math.PI / 2), wallMat);
leftWall.position.set(-5.0, 3, 1.5);
galleryWorld.add(leftWall);

const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6).rotateY(-Math.PI / 2), wallMat);
rightWall.position.set(5.0, 3, 1.5);
galleryWorld.add(rightWall);

const gCeiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 }));
gCeiling.position.y = 4.6;
galleryWorld.add(gCeiling);

// Framed evidence photo screens on back wall
function makePhotoFrame(w, h, x, y, drawFn) {
  const grp = new THREE.Group();
  const frame = new THREE.Mesh(RB(w + 0.12, h + 0.12, 0.08, 0.02), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }));
  const cvs = document.createElement('canvas');
  cvs.width = 256; cvs.height = 192;
  drawFn(cvs.getContext('2d'));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cvs) }));
  pic.position.z = 0.045;
  grp.add(frame, pic);
  grp.position.set(x, y, -3.32);
  galleryWorld.add(grp);
}
makePhotoFrame(2.0, 1.35, -2.0, 2.35, (ctx) => {
  ctx.fillStyle = '#60b8d8'; ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.moveTo(40, 150); ctx.lineTo(105, 65); ctx.lineTo(145, 95); ctx.lineTo(185, 55); ctx.lineTo(225, 150); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#eab308'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(128, 12); ctx.lineTo(80, 115); ctx.moveTo(128, 12); ctx.lineTo(175, 115); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px sans-serif'; ctx.fillText('PLAY ▶', 14, 28);
});
makePhotoFrame(1.4, 1.0, 1.9, 2.45, (ctx) => {
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(20, 192); ctx.lineTo(128, 40); ctx.lineTo(236, 192); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#dc2626'; ctx.fillRect(102, 100, 28, 46);
});

// Display podium + glass case + duplicate peak replica (with X-ray material!)
const podium = new THREE.Mesh(RB(2.1, 0.85, 1.35, 0.04), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.35 }));
podium.position.set(0, 0.425, 0);
podium.receiveShadow = true;
podium.castShadow = true;
galleryWorld.add(podium);

const displayPeakMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.72, metalness: 0.02, transparent: true, opacity: 1.0 });
const displayPeak = new THREE.Mesh(createPeakCapGeo(1.0), displayPeakMat);
displayPeak.position.set(0, 0.86, 0);
galleryWorld.add(displayPeak);

// Inner hollow wireframe cavity visible when X-ray engages!
const hollowShellMat = new THREE.MeshBasicMaterial({ color: '#e11d48', wireframe: true, transparent: true, opacity: 0.0 });
const hollowShell = new THREE.Mesh(createPeakCapGeo(0.76), hollowShellMat);
hollowShell.position.set(0, 0.90, 0);
galleryWorld.add(hollowShell);
const hollowInnerMat = new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.0, side: THREE.BackSide });
const hollowInner = new THREE.Mesh(createPeakCapGeo(0.72), hollowInnerMat);
hollowInner.position.set(0, 0.90, 0);
galleryWorld.add(hollowInner);

// Glass case panels
const glassMat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
const glassBox = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.26, 1.22), glassMat);
glassBox.position.set(0, 1.48, 0);
galleryWorld.add(glassBox);

const edgeMat = new THREE.LineBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.55 });
const glassEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.96, 1.26, 1.22)), edgeMat);
glassEdges.position.copy(glassBox.position);
galleryWorld.add(glassEdges);

// Pulsing red reporter inspection ring on glass
const tapRingMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0, side: THREE.DoubleSide });
const tapRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 28), tapRingMat);
tapRing.position.set(0.32, 1.38, 0.64);
galleryWorld.add(tapRing);

// Stylized Gallery Crowd (simple editorial 3D figures standing back/side of display)
function makeVisitor(shirtColor, x, z, rotY) {
  const g = new THREE.Group();
  const sMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
  const pMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c69072', roughness: 0.7 });
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.52, 6, 10), pMat); legs.position.y = 0.42;
  const torso = new THREE.Mesh(RB(0.42, 0.58, 0.24, 0.1), sMat); torso.position.y = 1.04;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), skinMat); head.position.y = 1.52;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#1e293b' })); hair.position.y = 1.53;
  g.add(legs, torso, head, hair);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}
const crowdGroup = new THREE.Group();
crowdGroup.add(
  makeVisitor('#84cc16', -1.55, 1.95, Math.PI * 0.9),
  makeVisitor('#3b82f6', 1.65, 1.85, -Math.PI * 0.9),
  makeVisitor('#94a3b8', -1.15, 2.35, Math.PI * 0.95),
  makeVisitor('#a855f7', 1.25, 2.45, -Math.PI * 0.95)
);
galleryWorld.add(crowdGroup);

// =========================================================================
// CLOSE-UP "FIBERGLASS" SAMPLE SHARD (overlay prop!)
// =========================================================================
const shardGroup = new THREE.Group();
const shardCvs = document.createElement('canvas');
shardCvs.width = 512; shardCvs.height = 192;
const scx = shardCvs.getContext('2d');
scx.fillStyle = '#f8fafc'; scx.fillRect(0, 0, 512, 192);
scx.fillStyle = '#e2e8f0'; scx.fillRect(28, 36, 456, 120);
scx.strokeStyle = '#64748b'; scx.lineWidth = 6; scx.strokeRect(28, 36, 456, 120);
scx.fillStyle = '#0f172a'; scx.font = '900 66px Montserrat, sans-serif'; scx.textAlign = 'center'; scx.textBaseline = 'middle';
scx.fillText('FIBERGLASS', 256, 98);
const shardMesh = new THREE.Mesh(RB(1.06, 0.38, 0.06, 0.03), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(shardCvs), roughness: 0.42 }));
shardGroup.add(shardMesh);
shardGroup.visible = false;
scene.add(shardGroup);

// =========================================================================
// REALISTIC RIGGED 3D HERO CHARACTER (GLTFLoader -> /public/hero.glb)
// =========================================================================
const hero = new THREE.Group();
scene.add(hero);
const bones = {};
const restLocalQ = {};
const parentRestWorldQ = {};
const parentRestWorldQInv = {};
const poseState = {};
const _qX = new THREE.Quaternion(), _qY = new THREE.Quaternion(), _qZ = new THREE.Quaternion(), _qD = new THREE.Quaternion();
const _axX = new THREE.Vector3(1, 0, 0), _axY = new THREE.Vector3(0, 1, 0), _axZ = new THREE.Vector3(0, 0, 1);

function clearPose() { for (const k in poseState) { poseState[k][0] = 0; poseState[k][1] = 0; poseState[k][2] = 0; } }
function addBone(n, rx = 0, ry = 0, rz = 0, w = 1) {
  if (!w) return;
  let v = poseState[n];
  if (!v) poseState[n] = v = [0, 0, 0];
  v[0] += rx * w; v[1] += ry * w; v[2] += rz * w;
}
function applyRootPose() {
  for (const name in bones) {
    const b = bones[name], p = poseState[name];
    if (!p || (p[0] === 0 && p[1] === 0 && p[2] === 0)) { b.quaternion.copy(restLocalQ[name]); continue; }
    _qZ.setFromAxisAngle(_axZ, p[2]); _qY.setFromAxisAngle(_axY, p[1]); _qX.setFromAxisAngle(_axX, p[0]);
    _qD.copy(_qX).multiply(_qY).multiply(_qZ);
    b.quaternion.copy(parentRestWorldQInv[name]).multiply(_qD).multiply(parentRestWorldQ[name]).multiply(restLocalQ[name]);
  }
}

async function loadHeroGLB() {
  const gltf = await new GLTFLoader().loadAsync('/public/hero.glb');
  const m = gltf.scene;
  m.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.side = THREE.FrontSide; }
  });
  const box = new THREE.Box3().setFromObject(m);
  const sz = box.getSize(new THREE.Vector3());
  m.scale.setScalar(1.62 / Math.max(0.01, sz.y));
  box.setFromObject(m);
  m.position.y = -box.min.y;
  hero.add(m);
  hero.updateMatrixWorld(true);
  const tmpQ = new THREE.Quaternion();
  m.traverse((o) => {
    if (o.isBone) {
      bones[o.name] = o;
      restLocalQ[o.name] = o.quaternion.clone();
      if (o.parent) o.parent.getWorldQuaternion(tmpQ); else tmpQ.identity();
      parentRestWorldQ[o.name] = tmpQ.clone();
      parentRestWorldQInv[o.name] = tmpQ.clone().invert();
      poseState[o.name] = [0, 0, 0];
    }
  });
}

// =========================================================================
// TIMELINE & HUD
// =========================================================================
const badgeEl = document.getElementById('hud-badge');
const capEl = document.getElementById('captions');
let TIMINGS = null, CUES = null;

function setBadge(text, color = '#38bdf8', op = 1) {
  if (!text || op <= 0.02) { badgeEl.style.opacity = '0'; return; }
  badgeEl.textContent = text;
  badgeEl.style.borderColor = color;
  badgeEl.style.opacity = op.toFixed(3);
}

function updateSceneAt(t) {
  const c = CUES;
  const inGallery = (t >= c.gallery - 0.1 && t < c.neverShort) || t >= c.test - 0.1;
  const inShard = t >= c.fiberglass - 0.15 && t < c.neverShort - 0.1;

  mountainWorld.visible = !inGallery;
  galleryWorld.visible = inGallery;
  shardGroup.visible = inShard;
  hero.visible = !inShard;

  scene.background.set(inGallery ? '#116d8a' : '#5fb8d6');
  scene.fog.color.set(inGallery ? '#116d8a' : '#8ecae6');

  // --- MOUNTAIN WORLD ANIMATIONS ---
  const sliceK = sprog(t, c.slice, c.lift);
  const liftK = sprog(t, c.lift, c.gallery - 0.2);
  const heliIn = t >= c.heli - 0.4 && t < c.gallery;
  cutWire.visible = t < c.lift;
  cutWire.position.set(sliceK * 0.6, 0.08, 0);
  engineGroup.visible = t < c.lift;
  snowSparks.visible = t >= c.slice && t < c.lift + 0.3;
  if (snowSparks.visible) {
    snowSparks.children.forEach((s, idx) => {
      const sd = sparkSeeds[idx];
      const ph = ((t * 2.4 + sd.a) % 1);
      s.position.set(-0.5 + ph * 1.6, 0.12 + Math.sin(ph * Math.PI) * sd.h, Math.cos(sd.a) * 0.35);
    });
  }
  slingGroup.visible = t >= c.lift - 0.3 && t < c.gallery;
  arrow6ft.visible = t >= c.lift - 0.1 && t < c.heli;
  heli.visible = heliIn;
  rotorHub.rotation.y = t * 28.0;

  if (t >= c.neverShort && t < c.test - 0.1) {
    // Intact Everest peak!
    summitLiftGroup.position.set(0, 0, 0);
    slingGroup.visible = false;
    arrow6ft.visible = false;
    cutWire.visible = false;
    engineGroup.visible = false;
  } else {
    summitLiftGroup.position.set(lerp(0, 0.2, liftK), liftK * 2.6, 0);
  }

  // --- GALLERY WORLD ANIMATIONS ---
  const tapOn = t >= c.reporter + 0.6 && t < c.hollow + 0.3;
  tapRing.visible = tapOn;
  if (tapOn) {
    const p = ((t - c.reporter) * 2.2) % 1;
    tapRing.scale.setScalar(0.6 + p * 1.8);
    tapRingMat.opacity = (1 - p) * 0.9;
  }
  const xrayK = sprog(t, c.hollow - 0.25, c.hollow + 0.45);
  displayPeakMat.opacity = lerp(1.0, 0.22, xrayK);
  displayPeakMat.color.set(xrayK > 0.2 ? '#fbcfe8' : '#f1f5f9');
  hollowShellMat.opacity = xrayK * 0.95;
  hollowInnerMat.opacity = xrayK * 0.42;
  crowdGroup.visible = (t >= c.gallery && t < c.hollow - 0.1) || t >= c.test - 0.1;

  // --- CLOSE-UP FIBERGLASS SHARD ---
  if (inShard) {
    const k = sprog(t, c.fiberglass - 0.15, c.fiberglass + 0.4);
    shardGroup.position.set(0, 1.35 + Math.sin(t * 2.2) * 0.04, 3.2);
    shardGroup.rotation.set(0.08 * Math.sin(t * 1.8), lerp(-0.35, 0.12, k) + Math.sin(t * 1.2) * 0.06, -0.05);
  }

  // --- HERO CHARACTER POSES (Smooth organic motion!) ---
  clearPose();
  const breath = Math.sin(t * 2.3);
  if (!inGallery) {
    // Climber on Everest ridge facing summit
    hero.position.set(0.95, -0.02, 0.28);
    hero.rotation.set(0, -1.05, 0);
    addBone('mixamorigLeftArm', -0.45 + breath * 0.05, 0.15, -0.82);
    addBone('mixamorigRightArm', -0.52 - breath * 0.05, -0.15, 0.78);
    addBone('mixamorigLeftForeArm', -0.75, 0.2, 0);
    addBone('mixamorigRightForeArm', -0.75, -0.2, 0);
    addBone('mixamorigHead', -0.15, Math.sin(t * 1.8) * 0.12, 0);
  } else if (t < c.test - 0.1) {
    // Reporter inspecting & tapping glass display case
    hero.position.set(0.92, 0, 1.02);
    hero.rotation.set(0, -2.15, 0);
    const tap = Math.sin(t * 9) * 0.12;
    addBone('mixamorigLeftArm', -0.1, 0, -1.24);
    addBone('mixamorigLeftForeArm', -0.35, 0.1, 0);
    addBone('mixamorigRightArm', -0.75 + tap, -0.15, 0.92);
    addBone('mixamorigRightForeArm', -0.85 + tap, -0.2, 0);
    addBone('mixamorigHead', -0.08, 0.08, 0);
  } else {
    // Hero outro: smiling/confident arms crossed in the gallery!
    hero.position.set(0, 0, 1.95);
    hero.rotation.set(0, 0, 0);
    addBone('mixamorigLeftArm', -0.45, 0.35, -1.05);
    addBone('mixamorigRightArm', -0.42, -0.35, 1.02);
    addBone('mixamorigLeftForeArm', -1.22, 0.45, 0.25);
    addBone('mixamorigRightForeArm', -1.18, -0.45, -0.25);
    addBone('mixamorigHead', -0.04 + breath * 0.02, Math.sin(t * 1.4) * 0.08, 0);
    addBone('mixamorigSpine', 0.02 + breath * 0.015, 0, 0);
  }
  applyRootPose();

  // --- CAMERA CHOREOGRAPHY ---
  let cp = [0, 1.6, 5.5], cl = [0, 0.6, 0];
  if (t < c.wireWrap) {
    const k = sprog(t, 0, c.wireWrap);
    cp = [lerp(1.4, 0.8, k), lerp(1.9, 1.2, k), lerp(6.8, 5.2, k)];
    cl = [0.2, 0.55, 0];
  } else if (t < c.lift) {
    const k = sprog(t, c.wireWrap, c.lift);
    cp = [lerp(-0.6, 0.3, k), lerp(1.1, 0.9, k), lerp(5.8, 5.2, k)];
    cl = [0, 0.42, 0];
  } else if (t < c.heli) {
    const k = sprog(t, c.lift, c.heli);
    cp = [lerp(0.6, -0.4, k), lerp(1.7, 2.4, k), lerp(6.6, 7.2, k)];
    cl = [-0.1, lerp(1.1, 2.0, k), 0];
  } else if (t < c.gallery) {
    const k = sprog(t, c.heli, c.gallery);
    cp = [lerp(-1.2, 1.0, k), lerp(3.4, 4.0, k), lerp(8.8, 9.6, k)];
    cl = [0, 3.8, 0];
  } else if (t < c.reporter) {
    const k = sprog(t, c.gallery, c.reporter);
    cp = [lerp(-1.8, 0.8, k), lerp(2.2, 1.85, k), lerp(6.2, 5.2, k)];
    cl = [0, 1.35, -0.4];
  } else if (t < c.hollow) {
    const k = sprog(t, c.reporter, c.hollow);
    cp = [lerp(1.4, 0.75, k), lerp(1.65, 1.5, k), lerp(4.8, 4.1, k)];
    cl = [0.25, 1.28, 0];
  } else if (t < c.fiberglass) {
    const k = sprog(t, c.hollow, c.fiberglass);
    cp = [lerp(0.5, -0.45, k), lerp(1.65, 1.45, k), lerp(4.6, 4.0, k)];
    cl = [0, 1.22, 0];
  } else if (t < c.neverShort) {
    cp = [0, 1.35, 6.9];
    cl = [0, 1.35, 3.2];
  } else if (t < c.test) {
    const k = sprog(t, c.neverShort, c.test);
    cp = [lerp(0.8, -0.6, k), lerp(1.4, 1.9, k), lerp(5.0, 6.2, k)];
    cl = [0, 0.55, 0];
  } else {
    const k = sprog(t, c.test, TIMINGS.duration);
    cp = [lerp(0.35, 0.0, k), lerp(1.55, 1.42, k), lerp(5.2, 4.4, k)];
    cl = [0, 1.18, 1.2];
  }
  camera.position.set(cp[0], cp[1], cp[2]);
  camera.lookAt(cl[0], cl[1], cl[2]);

  // --- HUD BADGES ---
  if (t >= c.wireWrap && t < c.lift) setBadge('WIRE CUTTING PEAK', '#ef4444', 1);
  else if (t >= c.lift && t < c.heli) setBadge('6 FT SLICE LIFTED', '#eab308', 1);
  else if (t >= c.heli && t < c.gallery) setBadge('AIRLIFT TO GALLERY', '#38bdf8', 1);
  else if (t >= c.gallery && t < c.reporter) setBadge('ON DISPLAY', '#38bdf8', 1);
  else if (t >= c.reporter && t < c.hollow) setBadge('INSPECTING DISPLAY', '#f97316', 1);
  else if (t >= c.hollow && t < c.fiberglass) setBadge('X-RAY: HOLLOW INSIDE!', '#f43f5e', 1);
  else if (t >= c.fiberglass && t < c.neverShort) setBadge('100% FIBERGLASS', '#22c55e', 1);
  else if (t >= c.neverShort && t < c.test) setBadge('EVEREST UNTOUCHED', '#22c55e', 1);
  else setBadge('', '#38bdf8', 0);

  // Word-synced captions
  const cap = TIMINGS.captions.find((x) => t >= x.start && t <= x.end + 0.08);
  capEl.textContent = cap ? cap.text : '';
}

window.DirectorTimeline = {
  setTime(t) {
    if (!TIMINGS) return false;
    updateSceneAt(clamp(t, 0, TIMINGS.duration));
    composer.render();
    return true;
  },
  getDuration() { return TIMINGS ? TIMINGS.duration : 0; },
  getCues() { return CUES; },
};

async function init() {
  await document.fonts.load('900 72px Montserrat');
  await document.fonts.load('900 36px Montserrat');
  await loadHeroGLB();
  const res = await fetch('/public/timings.json');
  TIMINGS = await res.json();
  CUES = TIMINGS.cues;
  updateSceneAt(0);
  composer.render();
  window.READY = true;
}
init();

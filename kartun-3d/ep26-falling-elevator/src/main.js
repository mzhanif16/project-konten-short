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
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const prog = (t, a, b) => clamp((t - a) / Math.max(0.0001, b - a));
const eprog = (t, a, b) => ease(prog(t, a, b));
const RB = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- renderer + studio IBL + bloom ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b1120');
scene.fog = new THREE.Fog('#0b1120', 12, 32);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 80);

const composer = new EffectComposer(renderer);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.18, 0.42, 0.94);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// ---------- dramatic studio lighting ----------
const hemi = new THREE.HemisphereLight('#c8e4ff', '#1e293b', 0.72);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight('#fff6ea', 2.6);
keyLight.position.set(4.5, 6.5, 6.0);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
Object.assign(keyLight.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, near: 1, far: 25 });
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#38bdf8', 2.0);
rimLight.position.set(-4.5, 3.0, -4.0);
scene.add(rimLight);

const alarmLight = new THREE.PointLight('#ef4444', 0, 9);
alarmLight.position.set(0, 2.35, 0);
scene.add(alarmLight);

// ---------- industrial vertical shaft & streaking floor markers ----------
const railMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.85, roughness: 0.3 });
[-1.75, 1.75].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 40, 0.22), railMat);
  rail.position.set(x, 0, -0.35);
  scene.add(rail);
});

// Streaking floor markers (scroll UPWARD to sell blazing free-fall speed!)
const markers = [];
const markerMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.5 });
for (let i = 0; i < 16; i++) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.12), markerMat);
  bar.position.set(0, -10 + i * 1.4, -1.65);
  scene.add(bar);
  markers.push(bar);
}

// ---------- glass elevator cabin ----------
const cabin = new THREE.Group();
scene.add(cabin);

const steelMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.86, roughness: 0.28 });
const floorMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.35 });
const cabFloor = new THREE.Mesh(RB(2.6, 0.16, 2.1, 0.03), floorMat);
cabFloor.position.y = -0.08;
cabFloor.receiveShadow = true;
cabin.add(cabFloor);

const cabRoof = new THREE.Mesh(RB(2.6, 0.16, 2.1, 0.03), steelMat);
cabRoof.position.y = 2.68;
cabRoof.castShadow = true;
cabin.add(cabRoof);

// Corner structural columns
[[-1.22, -0.96], [1.22, -0.96], [-1.22, 0.96], [1.22, 0.96]].forEach(([x, z]) => {
  const col = new THREE.Mesh(RB(0.14, 2.7, 0.14, 0.02), steelMat);
  col.position.set(x, 1.32, z);
  cabin.add(col);
});

// Subtle translucent back & side glass panels (open front so hero reads 100% cleanly!)
const glassMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 2.6), glassMat);
backGlass.position.set(0, 1.32, -0.95);
cabin.add(backGlass);
[-1.2, 1.2].forEach((x) => {
  const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.6).rotateY(Math.PI / 2), glassMat);
  sideGlass.position.set(x, 1.32, 0);
  cabin.add(sideGlass);
});

// Handrail on back wall
const hRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 }));
hRail.position.set(0, 1.05, -0.78);
cabin.add(hRail);

// Emergency ceiling beacon
const beaconMat = new THREE.MeshBasicMaterial({ color: '#450a0a' });
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 16), beaconMat);
beacon.position.set(0, 2.55, 0);
cabin.add(beacon);

// Top braided steel suspension cable (snaps at cableSnap!)
const cableMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.88, roughness: 0.35 });
const cableBot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.4, 12), cableMat);
cableBot.position.set(0, 3.45, 0);
cabin.add(cableBot);
const cableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 4.0, 12), cableMat);
cableTop.position.set(0, 6.2, 0);
cabin.add(cableTop);

// Cable snap spark flash ring
const sparkRingMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0, side: THREE.DoubleSide });
const sparkRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.42, 24), sparkRingMat);
sparkRing.position.set(0, 4.15, 0.1);
cabin.add(sparkRing);

// ---------- REALISTIC RIGGED 3D HUMAN (GLTFLoader -> /public/hero.glb) ----------
const hero = new THREE.Group();
cabin.add(hero);

const bones = {};
const restLocalQ = {};
const parentRestWorldQInv = {};
const parentRestWorldQ = {};
let heroModel = null;
let heroScale = 1;
let restHipsY = 0;

const _qX = new THREE.Quaternion();
const _qY = new THREE.Quaternion();
const _qZ = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _axX = new THREE.Vector3(1, 0, 0);
const _axY = new THREE.Vector3(0, 1, 0);
const _axZ = new THREE.Vector3(0, 0, 1);

// Smooth cubic interpolation helper for organic pose transitions
const smooth = (k) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};
const sprog = (t, a, b) => smooth(prog(t, a, b));

// Accumulator for root-space bone Euler deltas (applied cleanly via parent rest basis)
const poseState = {};
function clearPose() {
  for (const k in poseState) {
    poseState[k][0] = 0;
    poseState[k][1] = 0;
    poseState[k][2] = 0;
  }
}
function addBone(name, rx = 0, ry = 0, rz = 0, w = 1) {
  if (!w) return;
  let v = poseState[name];
  if (!v) {
    v = [0, 0, 0];
    poseState[name] = v;
  }
  v[0] += rx * w;
  v[1] += ry * w;
  v[2] += rz * w;
}

// Root-space delta rotation (character faces +Z, +Y up, +X viewer-right/char-left)
// Order: Z first (lower arms from T-pose), then Y (twist/yaw), then X (swing forward/back)
function applyRootPose() {
  for (const name in bones) {
    const b = bones[name];
    const p = poseState[name];
    if (!p || (p[0] === 0 && p[1] === 0 && p[2] === 0)) {
      b.quaternion.copy(restLocalQ[name]);
      continue;
    }
    _qZ.setFromAxisAngle(_axZ, p[2]);
    _qY.setFromAxisAngle(_axY, p[1]);
    _qX.setFromAxisAngle(_axX, p[0]);
    // D = qX * qY * qZ
    _qDelta.copy(_qX).multiply(_qY).multiply(_qZ);
    // L_new = inv(P_rest) * D * P_rest * L_rest
    b.quaternion
      .copy(parentRestWorldQInv[name])
      .multiply(_qDelta)
      .multiply(parentRestWorldQ[name])
      .multiply(restLocalQ[name]);
  }
}

function curlFingers(side, amount, spread = 0) {
  // Subtle natural finger curl (rotates around X/Z depending on hand orientation)
  const sgn = side === 'Left' ? -1 : 1;
  ['Index', 'Middle', 'Ring', 'Pinky'].forEach((f, idx) => {
    const stagger = amount * (0.85 + idx * 0.08);
    const s = spread * (idx - 1.5) * 0.1 * sgn;
    addBone(`mixamorig${side}Hand${f}1`, 0, s, stagger * 0.75 * sgn);
    addBone(`mixamorig${side}Hand${f}2`, 0, 0, stagger * 0.9 * sgn);
    addBone(`mixamorig${side}Hand${f}3`, 0, 0, stagger * 0.65 * sgn);
  });
  addBone(`mixamorig${side}HandThumb1`, amount * 0.25, 0, amount * 0.35 * sgn);
  addBone(`mixamorig${side}HandThumb2`, 0, 0, amount * 0.45 * sgn);
}

async function loadHeroGLB() {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/public/hero.glb');
  heroModel = gltf.scene;
  heroModel.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) obj.material.side = THREE.FrontSide;
    }
  });
  // Normalize height to exact 1.72m grounded cleanly at y = 0
  const box = new THREE.Box3().setFromObject(heroModel);
  const sz = box.getSize(new THREE.Vector3());
  heroScale = 1.72 / Math.max(0.01, sz.y);
  heroModel.scale.setScalar(heroScale);
  box.setFromObject(heroModel);
  heroModel.position.y = -box.min.y;
  hero.add(heroModel);
  hero.updateMatrixWorld(true);

  const tmpQ = new THREE.Quaternion();
  heroModel.traverse((obj) => {
    if (obj.isBone) {
      bones[obj.name] = obj;
      restLocalQ[obj.name] = obj.quaternion.clone();
      if (obj.parent) {
        obj.parent.getWorldQuaternion(tmpQ);
      } else {
        tmpQ.identity();
      }
      parentRestWorldQ[obj.name] = tmpQ.clone();
      parentRestWorldQInv[obj.name] = tmpQ.clone().invert();
      poseState[obj.name] = [0, 0, 0];
    }
  });
  if (bones.mixamorigHips) restHipsY = bones.mixamorigHips.position.y;
  console.log('Loaded hero.glb! Bones:', Object.keys(bones).length);
}

// ---------- glowing physics force / velocity vectors ----------
function makeBigArrow(color, dir = -1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.08), mat);
  shaft.position.y = -dir * 0.25;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 12), mat);
  cone.rotation.x = dir > 0 ? 0 : Math.PI;
  cone.position.y = dir * 0.22;
  g.add(shaft, cone);
  g.userData.mat = mat;
  return g;
}

const arrowCabDown = makeBigArrow('#ef4444', -1); // 80 km/h cabin drop!
arrowCabDown.position.set(-0.82, 1.4, 0.45);
cabin.add(arrowCabDown);

const arrowJumpUp = makeBigArrow('#38bdf8', 1); // 10 km/h jump!
arrowJumpUp.position.set(0.75, 1.15, 0.4);
arrowJumpUp.scale.setScalar(0.68);
cabin.add(arrowJumpUp);

// Floor impact ring (70 km/h!)
const impactMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0, side: THREE.DoubleSide });
const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.48, 32).rotateX(-Math.PI / 2), impactMat);
impactRing.position.set(0, 0.03, 0);
cabin.add(impactRing);

// 6 emerald-green upward force-distribution arrows underneath flat hero!
const spreadArrows = new THREE.Group();
const spreadMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0 });
[-0.68, -0.40, -0.12, 0.16, 0.44, 0.72].forEach((x) => {
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 12), spreadMat);
  c.position.set(x, 0.11, 0.56);
  spreadArrows.add(c);
});
cabin.add(spreadArrows);

// ---------- Timeline & HUD ----------
const badgeEl = document.getElementById('hud-badge');
const capEl = document.getElementById('captions');

let TIMINGS = null;
let CUES = null;

function setBadge(text, color = '#38bdf8', op = 1) {
  if (!text || op <= 0.02) {
    badgeEl.style.opacity = '0';
    return;
  }
  badgeEl.textContent = text;
  badgeEl.style.borderColor = color;
  badgeEl.style.opacity = op.toFixed(3);
}

function updateSceneAt(t) {
  const c = CUES;

  // 1) Cable snap & emergency red beacon
  const snapped = t >= c.cableSnap + 0.05;
  cableTop.position.y = snapped ? 6.2 + eprog(t, c.cableSnap, c.cableSnap + 1.5) * 3.8 : 6.2;
  cableBot.position.y = snapped ? 3.45 - Math.sin(t * 8) * 0.04 : 3.45;
  cableBot.rotation.z = snapped ? Math.sin(t * 14) * 0.18 : 0;

  const sparkOp = t >= c.cableSnap && t < c.cableSnap + 0.45 ? 1 - prog(t, c.cableSnap, c.cableSnap + 0.45) : 0;
  sparkRing.visible = sparkOp > 0.01;
  sparkRingMat.opacity = sparkOp;
  sparkRing.scale.setScalar(0.5 + (1 - sparkOp) * 2.5);

  const alarmOn = snapped && t < c.lieFlat;
  const flash = alarmOn ? (Math.sin(t * 14) > 0 ? 1 : 0.2) : 0;
  beaconMat.color.set(alarmOn ? (flash > 0.5 ? '#ff2222' : '#7f1d1d') : '#22c55e');
  alarmLight.intensity = alarmOn ? flash * 3.2 : 0;

  // 2) Streaking shaft floor markers (blazing free-fall velocity!)
  const fallSpeed = snapped ? (t < c.lieFlat ? 18.0 : 4.5) : 0.8;
  markers.forEach((m, i) => {
    const y = ((-10 + i * 1.4 + t * fallSpeed) % 22.4 + 22.4) % 22.4 - 10;
    m.position.y = y;
  });

  // Cabin micro free-fall jitter
  const shake = snapped && t < c.lieFlat ? 0.025 : 0;
  cabin.position.set(Math.sin(t * 42) * shake, Math.cos(t * 37) * shake * 0.7, 0);

  // 3) Organic Realistic Human Animation (Smooth Blended Layers + Secondary Motion)
  clearPose();

  // Overlapping smoothstate weights (ZERO hard cuts between poses!)
  const wSnap = sprog(t, c.cableSnap - 0.08, c.cableSnap + 0.28) * (1 - sprog(t, c.jumpTry - 0.9, c.jumpTry - 0.4));
  const wFreeFall = sprog(t, c.freeFall - 0.6, c.freeFall + 0.5) * (1 - sprog(t, c.jumpTry - 0.9, c.jumpTry - 0.35));
  const wCrouch = sprog(t, c.jumpTry - 0.95, c.jumpTry - 0.18) * (1 - sprog(t, c.jumpTry - 0.05, c.jumpTry + 0.14));
  const jumpUpP = prog(t, c.jumpTry - 0.12, c.jumpTry + 0.55);
  const wJump = Math.sin(clamp(jumpUpP) * Math.PI) * (jumpUpP > 0 && jumpUpP < 1 ? 1 : 0);
  const wLand = sprog(t, c.jumpTry + 0.5, c.jumpTry + 0.68) * (1 - sprog(t, c.jumpTry + 0.78, c.jumpTry + 1.25));
  const wCeiling = sprog(t, c.ceilingBonk - 0.55, c.ceilingBonk - 0.05) * (1 - sprog(t, c.lieFlat - 0.3, c.lieFlat + 0.25));
  const wLiePrep = sprog(t, c.lieFlat - 0.45, c.lieFlat + 0.25) * (1 - sprog(t, c.lieFlat + 0.55, c.lieFlat + 1.15));
  const wLie = sprog(t, c.lieFlat + 0.05, c.lieFlat + 1.05);
  const wStand = clamp(1 - wLie * 0.98);

  // Subtle breathing cadence (calm -> rapid panting in free fall -> steady brace)
  const breathFreq = wFreeFall > 0.2 ? 1.15 : 0.38;
  const breath = Math.sin(t * breathFreq * Math.PI * 2);
  const breathFast = Math.sin(t * 2.1 + 0.6);

  // Root position & orientation
  const idleSwayX = Math.sin(t * 0.9) * 0.018 * wStand;
  const jumpArcY = Math.sin(clamp(prog(t, c.jumpTry - 0.08, c.jumpTry + 0.56)) * Math.PI) * 0.52;
  const ceilFloatY = Math.sin(clamp(prog(t, c.ceilingBonk - 0.4, c.ceilingBonk + 0.48)) * Math.PI) * 0.44;
  const crouchDropY = -0.22 * wCrouch - 0.14 * wLand - 0.32 * wLiePrep;
  const fallBobY = (Math.sin(t * 7.5) * 0.018 + Math.sin(t * 13.0) * 0.008) * wFreeFall;

  // Base standing root + smooth roll to lying flat on back DEAD-CENTER inside cabin!
  // (Pivot is at her feet; when rotated flat on her back toward -X, shift root X to +0.82 to center body)
  const rootPosX = lerp(idleSwayX, 0.82, wLie);
  const rootPosY = lerp(crouchDropY + jumpArcY + ceilFloatY + fallBobY, 0.14, wLie);
  const rootPosZ = lerp(0, 0.22, wLie);
  hero.position.set(rootPosX, rootPosY, rootPosZ);

  // Smooth standing -> slight yaw -> flat on her back (face & chest UP, tilted slightly toward camera!)
  // Using quaternion slerp avoids all Euler gimbal jumps!
  const qStand = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0, Math.sin(t * 0.55) * 0.06 * wStand + 0.06 * wFreeFall, Math.sin(t * 0.7) * 0.015 * wStand)
  );
  // Lie on back: rotate -90° around X (face UP), then yaw around world Y by 1.24 rad (~71°) so full body reads cleanly
  const qFlat = new THREE.Quaternion()
    .setFromAxisAngle(_axY, 1.26)
    .multiply(new THREE.Quaternion().setFromAxisAngle(_axX, -Math.PI / 2))
    .multiply(new THREE.Quaternion().setFromAxisAngle(_axZ, 0.0));
  hero.quaternion.copy(qStand).slerp(qFlat, wLie);

  // --- LAYER 1: Natural Relaxed Standing Base (Arms DOWN, slight asymmetric elbow bend, slight weight shift) ---
  addBone('mixamorigLeftArm', -0.06 + breath * 0.02, 0.08, -1.28 + breath * 0.025, wStand);
  addBone('mixamorigRightArm', -0.08 + breath * 0.02, -0.08, 1.26 - breath * 0.025, wStand);
  // Bend elbows gently forward/inward so arms NEVER look like straight sticks!
  addBone('mixamorigLeftForeArm', -0.34, 0.18, 0.12, wStand);
  addBone('mixamorigRightForeArm', -0.38, -0.16, -0.1, wStand);
  addBone('mixamorigLeftHand', 0.05, 0, 0.08, wStand);
  addBone('mixamorigRightHand', 0.05, 0, -0.08, wStand);
  // Natural relaxed spine & head sway
  addBone('mixamorigSpine', 0.03 + breath * 0.02, Math.sin(t * 0.6) * 0.025, Math.sin(t * 0.5) * 0.015, wStand);
  addBone('mixamorigSpine1', 0.02 - breath * 0.025, 0, 0, wStand);
  addBone('mixamorigSpine2', -breath * 0.02, 0, 0, wStand);
  addBone('mixamorigNeck', -0.02, Math.sin(t * 0.8 + 0.5) * 0.04, 0, wStand);
  addBone('mixamorigHead', -0.04 + Math.sin(t * 1.1) * 0.03, Math.sin(t * 0.65) * 0.11, Math.sin(t * 0.45) * 0.03, wStand);
  // Subtle knee softness & asymmetric stance (never stiff locked legs!)
  addBone('mixamorigLeftUpLeg', -0.04, 0.04, 0.03, wStand);
  addBone('mixamorigRightUpLeg', -0.07, -0.05, -0.02, wStand);
  addBone('mixamorigLeftLeg', 0.06, 0, 0, wStand);
  addBone('mixamorigRightLeg', 0.1, 0, 0, wStand);
  addBone('mixamorigLeftFoot', -0.02, 0, 0, wStand);
  addBone('mixamorigRightFoot', -0.03, 0, 0, wStand);

  // --- LAYER 2: Cable Snap Startled Flinch (looks UP sharply, shoulders hunch, hands pull close!) ---
  const flinch = wSnap * (1 - wFreeFall * 0.65);
  addBone('mixamorigSpine', -0.08, 0, 0, flinch);
  addBone('mixamorigHead', -0.36 + Math.sin(t * 6) * 0.04, Math.sin(t * 3.2) * 0.14, 0.04, flinch);
  addBone('mixamorigLeftShoulder', 0, 0, 0.12, flinch);
  addBone('mixamorigRightShoulder', 0, 0, -0.12, flinch);
  addBone('mixamorigLeftArm', -0.45, 0, 0.25, flinch);
  addBone('mixamorigRightArm', -0.48, 0, -0.22, flinch);
  addBone('mixamorigLeftForeArm', -0.68, 0.22, 0, flinch);
  addBone('mixamorigRightForeArm', -0.65, -0.22, 0, flinch);

  // --- LAYER 3: Free-Fall Panic Balance (athletic low stance, bent elbows out for balance, darting gaze!) ---
  const swayA = Math.sin(t * 5.8);
  const swayB = Math.cos(t * 4.9);
  addBone('mixamorigSpine', 0.18 + breathFast * 0.04, swayB * 0.06, swayA * 0.05, wFreeFall);
  addBone('mixamorigSpine1', 0.12, 0, -swayA * 0.03, wFreeFall);
  addBone('mixamorigNeck', -0.08, 0, 0, wFreeFall);
  addBone('mixamorigHead', -0.22 + swayB * 0.06, Math.sin(t * 3.6) * 0.26, -swayA * 0.05, wFreeFall);
  // Bent arms hovering outward asymmetrically (NOT straight T-pose!)
  addBone('mixamorigLeftArm', -0.48 + swayA * 0.12, 0.12, 0.52 + swayB * 0.09, wFreeFall);
  addBone('mixamorigRightArm', -0.56 - swayB * 0.12, -0.12, -0.48 + swayA * 0.09, wFreeFall);
  addBone('mixamorigLeftForeArm', -0.82 + swayB * 0.1, 0.28, 0.08, wFreeFall);
  addBone('mixamorigRightForeArm', -0.78 - swayA * 0.1, -0.28, -0.08, wFreeFall);
  // Athletic bent knees bracing for impact
  addBone('mixamorigLeftUpLeg', -0.32, 0.08, 0.08, wFreeFall);
  addBone('mixamorigRightUpLeg', -0.28, -0.08, -0.08, wFreeFall);
  addBone('mixamorigLeftLeg', 0.44, 0, 0, wFreeFall);
  addBone('mixamorigRightLeg', 0.4, 0, 0, wFreeFall);
  addBone('mixamorigLeftFoot', -0.12, 0, 0, wFreeFall);
  addBone('mixamorigRightFoot', -0.1, 0, 0, wFreeFall);

  // --- LAYER 4: Deep Crouch Anticipation (before jump) ---
  addBone('mixamorigSpine', 0.34, 0, 0, wCrouch);
  addBone('mixamorigSpine1', 0.18, 0, 0, wCrouch);
  addBone('mixamorigHead', -0.26, 0, 0, wCrouch);
  // Swing arms slightly BACK behind torso for real momentum!
  addBone('mixamorigLeftArm', 0.48, 0, 0.15, wCrouch);
  addBone('mixamorigRightArm', 0.48, 0, -0.15, wCrouch);
  addBone('mixamorigLeftForeArm', -0.28, 0, 0, wCrouch);
  addBone('mixamorigRightForeArm', -0.28, 0, 0, wCrouch);
  // Deep squat knee bend
  addBone('mixamorigLeftUpLeg', -0.92, 0.06, 0.08, wCrouch);
  addBone('mixamorigRightUpLeg', -0.92, -0.06, -0.08, wCrouch);
  addBone('mixamorigLeftLeg', 1.28, 0, 0, wCrouch);
  addBone('mixamorigRightLeg', 1.28, 0, 0, wCrouch);
  addBone('mixamorigLeftFoot', -0.34, 0, 0, wCrouch);
  addBone('mixamorigRightFoot', -0.34, 0, 0, wCrouch);

  // --- LAYER 5: Explosive Jump & Mid-Air Tuck ---
  addBone('mixamorigSpine', -0.14, 0.05, 0, wJump);
  addBone('mixamorigHead', -0.26, 0, 0, wJump);
  // Dynamic asymmetric bent-elbow upward pump (looks like a real athletic jump!)
  addBone('mixamorigLeftArm', -1.15, 0.18, 1.55, wJump);
  addBone('mixamorigRightArm', -1.05, -0.18, -1.42, wJump);
  addBone('mixamorigLeftForeArm', -0.82, 0.22, 0.12, wJump);
  addBone('mixamorigRightForeArm', -0.88, -0.22, -0.12, wJump);
  // Slight asymmetric knee tuck while airborne
  addBone('mixamorigLeftUpLeg', -0.62, 0.05, 0.06, wJump);
  addBone('mixamorigRightUpLeg', -0.46, -0.05, -0.06, wJump);
  addBone('mixamorigLeftLeg', 0.96, 0, 0, wJump);
  addBone('mixamorigRightLeg', 0.78, 0, 0, wJump);
  addBone('mixamorigLeftFoot', 0.38, 0, 0, wJump);
  addBone('mixamorigRightFoot', 0.32, 0, 0, wJump);

  // --- LAYER 6: Shock-Absorbing Landing ---
  addBone('mixamorigSpine', 0.28, 0, 0, wLand);
  addBone('mixamorigLeftArm', -0.35, 0, 0.42, wLand);
  addBone('mixamorigRightArm', -0.35, 0, -0.42, wLand);
  addBone('mixamorigLeftForeArm', -0.65, 0.2, 0, wLand);
  addBone('mixamorigRightForeArm', -0.65, -0.2, 0, wLand);
  addBone('mixamorigLeftUpLeg', -0.65, 0.06, 0.05, wLand);
  addBone('mixamorigRightUpLeg', -0.62, -0.06, -0.05, wLand);
  addBone('mixamorigLeftLeg', 0.92, 0, 0, wLand);
  addBone('mixamorigRightLeg', 0.88, 0, 0, wLand);

  // --- LAYER 7: Ceiling Danger Recoil (ducking head & throwing forearms UP to shield!) ---
  addBone('mixamorigSpine', 0.24, 0.06, 0, wCeiling);
  addBone('mixamorigHead', 0.34, Math.sin(t * 7) * 0.08, 0.06, wCeiling);
  addBone('mixamorigLeftArm', -1.25, 0.32, 1.48, wCeiling);
  addBone('mixamorigRightArm', -1.18, -0.32, -1.42, wCeiling);
  addBone('mixamorigLeftForeArm', -1.28, 0.42, 0.18, wCeiling);
  addBone('mixamorigRightForeArm', -1.22, -0.42, -0.18, wCeiling);
  addBone('mixamorigLeftUpLeg', -0.42, 0, 0.05, wCeiling);
  addBone('mixamorigRightUpLeg', -0.34, 0, -0.05, wCeiling);
  addBone('mixamorigLeftLeg', 0.62, 0, 0, wCeiling);
  addBone('mixamorigRightLeg', 0.52, 0, 0, wCeiling);

  // --- LAYER 8: Kneel / Drop down before lying back ---
  addBone('mixamorigSpine', 0.4, 0, 0, wLiePrep);
  addBone('mixamorigLeftUpLeg', -1.05, 0.05, 0.06, wLiePrep);
  addBone('mixamorigRightUpLeg', -1.05, -0.05, -0.06, wLiePrep);
  addBone('mixamorigLeftLeg', 1.45, 0, 0, wLiePrep);
  addBone('mixamorigRightLeg', 1.45, 0, 0, wLiePrep);
  addBone('mixamorigLeftArm', -0.75, 0, 0.2, wLiePrep);
  addBone('mixamorigRightArm', -0.75, 0, -0.2, wLiePrep);

  // --- LAYER 9: Lie Flat on Back (realistic brace: chin tucked, arms folded over face/chest, relaxed bent knees!) ---
  const bFlat = Math.sin(t * 1.9);
  addBone('mixamorigSpine', 0.04 + bFlat * 0.015, 0, 0, wLie);
  addBone('mixamorigSpine1', 0.03 + bFlat * 0.02, 0, 0, wLie);
  addBone('mixamorigNeck', 0.16, 0, 0, wLie);
  addBone('mixamorigHead', 0.20 + bFlat * 0.02, 0.06, 0, wLie);
  // Arms lowered along ribs and folded naturally across chest/face to protect head
  addBone('mixamorigLeftArm', -0.62, 0.35, -1.12, wLie);
  addBone('mixamorigRightArm', -0.58, -0.35, 1.08, wLie);
  addBone('mixamorigLeftForeArm', -1.35, 0.45, 0.35, wLie);
  addBone('mixamorigRightForeArm', -1.28, -0.45, -0.35, wLie);
  // Gently relaxed knees slightly bent upward (NOT stiff frozen planks!)
  addBone('mixamorigLeftUpLeg', -0.30, 0.05, 0.05, wLie);
  addBone('mixamorigRightUpLeg', -0.24, -0.05, -0.04, wLie);
  addBone('mixamorigLeftLeg', 0.50, 0, 0, wLie);
  addBone('mixamorigRightLeg', 0.42, 0, 0, wLie);
  addBone('mixamorigLeftFoot', 0.18, 0, 0, wLie);
  addBone('mixamorigRightFoot', 0.15, 0, 0, wLie);

  // Subtle finger articulation (relaxed curl -> splayed in panic -> tucked shielding face)
  const fingerAmt = lerp(0.32, 0.12, wFreeFall) + 0.38 * wLie + 0.22 * wCeiling;
  curlFingers('Left', fingerAmt, wFreeFall * 0.6);
  curlFingers('Right', fingerAmt, wFreeFall * 0.6);

  // Apply complete root-space pose cleanly to all Mixamo bones!
  applyRootPose();

  // 4) Physics Velocity Arrows
  arrowCabDown.visible = t >= c.freeFall && t < c.lieFlat;
  arrowJumpUp.visible = t >= c.jumpTry - 0.2 && t < c.ceilingBonk;
  if (arrowCabDown.visible) arrowCabDown.position.y = 1.35 + Math.sin(t * 9) * 0.14;
  if (arrowJumpUp.visible) arrowJumpUp.position.y = 1.15 + Math.sin(t * 10) * 0.12;

  // Floor impact ring at 70 km/h slam
  const impOn = t >= c.subtract70 && t < c.subtract70 + 0.9;
  impactRing.visible = impOn;
  if (impOn) {
    const k = prog(t, c.subtract70, c.subtract70 + 0.9);
    impactRing.scale.setScalar(0.5 + k * 3.0);
    impactMat.opacity = 1 - k;
  }

  // Green force-distribution arrows underneath flat character!
  const spreadAmt = t >= c.spreadForce ? eprog(t, c.spreadForce, c.spreadForce + 0.5) : 0;
  spreadArrows.visible = spreadAmt > 0.01;
  spreadMat.opacity = spreadAmt * (0.78 + Math.sin(t * 6) * 0.18);
  if (spreadArrows.visible) spreadArrows.position.y = Math.sin(t * 6) * 0.04;

  // 5) Camera Choreography
  let cp = [0.6, 1.85, 6.2];
  let cl = [0, 1.35, 0];
  let fov = 40;

  if (t < c.freeFall - 0.2) {
    // Hook: slight push-in showing character + snapping cable above!
    const k = eprog(t, 0, c.freeFall - 0.2);
    cp = [lerp(0.8, 0.2, k), lerp(2.2, 1.85, k), lerp(6.8, 5.8, k)];
    cl = [0, lerp(2.0, 1.45, k), 0];
  } else if (t < c.jumpTry - 0.2) {
    // Wide free-fall shot showing cabin arrow ↓ 80 km/h + streaking markers
    const k = eprog(t, c.freeFall - 0.2, c.jumpTry - 0.2);
    cp = [lerp(-0.9, 0.5, k), 1.6, 6.2];
    cl = [-0.2, 1.3, 0];
  } else if (t < c.ceilingBonk + 0.8) {
    // Dynamic jump vs gravity side-3/4 angle
    const k = eprog(t, c.jumpTry - 0.2, c.ceilingBonk + 0.8);
    cp = [lerp(1.4, -0.8, k), lerp(1.5, 1.9, k), lerp(5.6, 5.2, k)];
    cl = [0, 1.35, 0];
  } else if (t < c.outro) {
    // Low clean hero shot showing full character lying flat + green force-spread arrows!
    const k = eprog(t, c.ceilingBonk + 0.8, c.outro);
    cp = [lerp(0.2, -0.2, k), lerp(1.75, 1.45, k), lerp(6.6, 6.2, k)];
    cl = [0, 0.65, 0];
  } else {
    // Smooth outro pull-back
    const k = eprog(t, c.outro, TIMINGS.duration);
    cp = [lerp(-0.2, 0.4, k), lerp(1.45, 1.85, k), lerp(6.2, 6.8, k)];
    cl = [0, 0.85, 0];
  }

  camera.position.set(cp[0], cp[1], cp[2]);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(cl[0], cl[1], cl[2]);

  // HUD Badges
  if (t >= c.cableSnap && t < c.freeFall) {
    setBadge('CABLE SNAPPED!', '#ef4444', 1);
  } else if (t >= c.freeFall && t < c.jumpTry) {
    setBadge('FREE FALL: ↓ 80 KM/H', '#ef4444', 1);
  } else if (t >= c.jumpTry && t < c.subtract70) {
    setBadge('JUMP: ↑ 10 KM/H', '#38bdf8', 1);
  } else if (t >= c.subtract70 && t < c.ceilingBonk) {
    setBadge('STILL 70 KM/H IMPACT!', '#ef4444', 1);
  } else if (t >= c.ceilingBonk && t < c.lieFlat) {
    setBadge('CEILING DANGER!', '#f97316', 1);
  } else if (t >= c.lieFlat && t < c.spreadForce) {
    setBadge('LIE FLAT ON BACK', '#22c55e', 1);
  } else if (t >= c.spreadForce && t < c.outro) {
    setBadge('FORCE SPREAD EVENLY ✓', '#22c55e', 1);
  } else {
    setBadge('', '#38bdf8', 0);
  }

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
  getDuration() {
    return TIMINGS ? TIMINGS.duration : 0;
  },
  getCues() {
    return CUES;
  },
};

async function init() {
  await document.fonts.load('900 74px Montserrat');
  await document.fonts.load('900 38px Montserrat');
  await loadHeroGLB();
  const res = await fetch('/public/timings.json');
  TIMINGS = await res.json();
  CUES = TIMINGS.cues;
  updateSceneAt(0);
  composer.render();
  window.READY = true;
}

init();

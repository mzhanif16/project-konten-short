import * as THREE from 'three';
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

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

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
scene.background = new THREE.Color('#0c1322');
scene.fog = new THREE.Fog('#0c1322', 14, 34);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, W / H, 0.05, 80);

const composer = new EffectComposer(renderer);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.42, 0.55, 0.82);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// ---------- studio lighting ----------
const hemi = new THREE.HemisphereLight('#c8e4ff', '#1e293b', 0.65);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight('#fff6ea', 2.8);
keyLight.position.set(4.5, 7.5, 5.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
Object.assign(keyLight.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
keyLight.shadow.bias = -0.0004;
keyLight.shadow.radius = 3;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#38bdf8', 2.1);
rimLight.position.set(-5.0, 4.0, -4.5);
scene.add(rimLight);

const warmFill = new THREE.PointLight('#fb923c', 1.2, 14);
warmFill.position.set(3.2, 1.5, -2.5);
scene.add(warmFill);

// ---------- minimalist studio stage & brushed steel anvil ----------
const floorGeo = new THREE.CylinderGeometry(14, 14, 0.2, 64);
const floorMat = new THREE.MeshStandardMaterial({ color: '#11192c', roughness: 0.72, metalness: 0.18 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.position.y = -1.6;
floor.receiveShadow = true;
scene.add(floor);

// Subtle concentric stage ring
const stageRing = new THREE.Mesh(
  new THREE.RingGeometry(2.35, 2.42, 64).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.35 })
);
stageRing.position.y = -1.49;
scene.add(stageRing);

// Heavy forged steel anvil pedestal supporting the teardrop head
const anvilMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.82, roughness: 0.34 });
const anvil = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 1.15, 48), anvilMat);
anvil.position.set(-0.95, -0.92, 0);
anvil.receiveShadow = true;
anvil.castShadow = true;
scene.add(anvil);

const anvilTop = new THREE.Mesh(
  new THREE.CylinderGeometry(1.18, 1.18, 0.12, 48),
  new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.88, roughness: 0.22 })
);
anvilTop.position.set(-0.95, -0.32, 0);
anvilTop.receiveShadow = true;
scene.add(anvilTop);

// ---------- HERO: PRINCE RUPERT'S DROP (Sculpted Glass PBR + X-Ray Stress Field) ----------
function createDropProfile(scale = 1.0) {
  const pts = [];
  const N = 56;
  for (let i = 0; i <= N; i++) {
    const u = i / N; // 0 = front tip of rounded bulb, 1 = tip of thin tail
    let r;
    if (u < 0.28) {
      // True smooth rounded spherical glass droplet bulb
      const k = u / 0.28;
      r = Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k))) * 0.72;
    } else {
      // Graceful exponential taper into a razor-thin tail
      const k = (u - 0.28) / 0.72;
      r = 0.72 * Math.pow(1 - k, 2.5) + 0.02 * (1 - k);
    }
    const y = (u - 0.16) * 4.4;
    pts.push(new THREE.Vector2(Math.max(0.008, r * scale), y * scale));
  }
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateZ(-Math.PI / 2); // rounded bulb faces LEFT (-X), thin tail sweeps RIGHT (+X)
  return geo;
}

const dropGroup = new THREE.Group();
dropGroup.position.set(-0.45, 0.42, 0);
scene.add(dropGroup);

const glassMat = new THREE.MeshPhysicalMaterial({
  color: '#e0f2fe',
  metalness: 0.0,
  roughness: 0.05,
  transmission: 0.92,
  ior: 1.52,
  thickness: 1.1,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  transparent: true,
  opacity: 1.0,
});
const dropMesh = new THREE.Mesh(createDropProfile(1.0), glassMat);
dropMesh.castShadow = true;
dropGroup.add(dropMesh);

// Glowing molten outer layer (used during molten drop -> quench beat)
const moltenMat = new THREE.MeshStandardMaterial({
  color: '#f97316',
  emissive: '#ff5500',
  emissiveIntensity: 0.0,
  roughness: 0.25,
  transparent: true,
  opacity: 0.0,
});
const moltenMesh = new THREE.Mesh(createDropProfile(1.015), moltenMat);
dropGroup.add(moltenMesh);

// X-Ray outer cyan compression armor shell
const shellMat = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  transparent: true,
  opacity: 0.0,
  wireframe: false,
  depthWrite: false,
  side: THREE.FrontSide,
});
const shellMesh = new THREE.Mesh(createDropProfile(1.045), shellMat);
dropGroup.add(shellMesh);

// Internal fiery crimson tension core inside the bulb & tail
const coreMat = new THREE.MeshBasicMaterial({
  color: '#ff2e2e',
  transparent: true,
  opacity: 0.0,
});
const coreMesh = new THREE.Mesh(createDropProfile(0.56), coreMat);
coreMesh.position.set(0.18, 0, 0);
dropGroup.add(coreMesh);

// 14 inward-pointing cyan compression force arrows around the bulb
const compArrows = new THREE.Group();
const compArrowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.0 });
for (let i = 0; i < 14; i++) {
  const ang = (i / 14) * Math.PI * 2;
  const g = new THREE.Group();
  const rOut = 1.15;
  const cx = -0.35 + Math.cos(ang) * rOut * 0.45;
  const cy = Math.sin(ang) * rOut;
  const cz = Math.cos(ang) * rOut * 0.65;
  g.position.set(cx, cy, cz);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 10), compArrowMat);
  g.add(cone);
  g.lookAt(-0.35, 0, 0);
  cone.rotateX(Math.PI / 2);
  compArrows.add(g);
}
dropGroup.add(compArrows);

// Glowing supersonic crack wave ring racing from tail -> bulb
const crackRingMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.0 });
const crackRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 12, 32).rotateY(Math.PI / 2), crackRingMat);
dropGroup.add(crackRing);

// ---------- PROPS ----------
// 1) Forged Steel Hammer
const hammer = new THREE.Group();
const hHeadMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.92, roughness: 0.22 });
const hHandleMat = new THREE.MeshStandardMaterial({ color: '#7c4a2d', roughness: 0.65 });
const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.56), hHeadMat);
hHead.castShadow = true;
hammer.add(hHead);
const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 2.2, 14), hHandleMat);
hHandle.position.set(0, 1.35, 0);
hammer.add(hHandle);
hammer.position.set(-0.9, 3.2, 0);
scene.add(hammer);

// Impact shockwave ring when hammer / press / bullet hits bulb
const impactRingMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.0, side: THREE.DoubleSide });
const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.34, 32).rotateX(-Math.PI / 2), impactRingMat);
impactRing.position.set(-0.9, 1.12, 0);
scene.add(impactRing);

// 2) Hydraulic Press Ram
const press = new THREE.Group();
const pRam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.75, 0.75, 2.4, 32),
  new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 })
);
pRam.position.y = 1.2;
press.add(pRam);
const pPlate = new THREE.Mesh(
  new THREE.CylinderGeometry(1.05, 1.05, 0.28, 32),
  new THREE.MeshStandardMaterial({ color: '#f97316', metalness: 0.3, roughness: 0.45 })
);
pPlate.position.y = 0.0;
press.add(pPlate);
press.position.set(-0.9, 3.8, 0);
scene.add(press);

// 3) Freezing Water Quench Tank (non-transmissive so glowing molten drop inside shines straight through!)
const tankGroup = new THREE.Group();
const waterMat = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const tankWater = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.6, 3.2), waterMat);
tankWater.position.set(0.3, -0.1, 0);
tankGroup.add(tankWater);
const tankRim = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(5.64, 2.64, 3.24)),
  new THREE.LineBasicMaterial({ color: '#7dd3fc' })
);
tankRim.position.set(0.3, -0.1, 0);
tankGroup.add(tankRim);
scene.add(tankGroup);

// 4) Speeding Brass Bullet
const bullet = new THREE.Group();
const bBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.11, 0.11, 0.42, 16).rotateZ(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.92, roughness: 0.2 })
);
const bTip = new THREE.Mesh(
  new THREE.ConeGeometry(0.11, 0.28, 16).rotateZ(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.95, roughness: 0.15 })
);
bTip.position.x = 0.34;
bullet.add(bBody, bTip);
bullet.position.set(-4.5, 0.42, 0);
scene.add(bullet);

// 5) Machined Steel Pliers pinching the thin tail
const pliers = new THREE.Group();
const pMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.88, roughness: 0.25 });
const jawTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.42), pMat);
const jawBot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.42), pMat);
const pGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 }));
pGrip.position.set(0.75, 0.16, 0);
pliers.add(jawTop, jawBot, pGrip);
pliers.position.set(3.25, 0.42, 0);
scene.add(pliers);

// ---------- 360 Shimmering Glass Dust Shards (explosion finale!) ----------
const SHARD_N = 360;
const shardGeo = new THREE.TetrahedronGeometry(0.085, 0);
const shardMat = new THREE.MeshStandardMaterial({
  color: '#e0f2fe',
  emissive: '#38bdf8',
  emissiveIntensity: 0.45,
  metalness: 0.1,
  roughness: 0.1,
});
const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_N);
shards.frustumCulled = false;
scene.add(shards);

const sr = rng(99);
const shardData = Array.from({ length: SHARD_N }, () => {
  const u = sr();
  const bx = -0.45 + (u - 0.16) * 4.4;
  const ang = sr() * Math.PI * 2;
  const r = u < 0.32 ? Math.sin((u / 0.32) * Math.PI * 0.5) * 0.62 : 0.62 * Math.pow(1 - (u - 0.32) / 0.68, 2.2);
  const by = 0.42 + Math.sin(ang) * r;
  const bz = Math.cos(ang) * r;
  const spd = 2.0 + sr() * 5.2;
  return {
    bx, by, bz,
    vx: (sr() - 0.35) * spd * 1.1,
    vy: Math.sin(ang) * spd * 0.9 + sr() * 1.4,
    vz: Math.cos(ang) * spd,
    rx: sr() * 10, ry: sr() * 10, rz: sr() * 10,
    sc: 0.4 + sr() * 1.2,
  };
});

// Steam/bubble particles for water quench
const BUB_N = 80;
const bubbles = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.055, 8, 6),
  new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.72 }),
  BUB_N
);
bubbles.frustumCulled = false;
scene.add(bubbles);
const bubSeed = rng(42);
const bubData = Array.from({ length: BUB_N }, () => ({
  x: -1.4 + bubSeed() * 3.8,
  y: -0.6 + bubSeed() * 1.8,
  z: (bubSeed() - 0.5) * 2.0,
  sp: 0.8 + bubSeed() * 1.6,
  sc: 0.5 + bubSeed() * 1.1,
}));

// ---------- Timeline state & HUD ----------
const dummy = new THREE.Object3D();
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

  // Determine hero state
  const isShattered = t >= c.crackWave + 0.16;
  dropMesh.visible = !isShattered;

  // 1) Molten quench beat
  const moltenAmt = t >= c.moltenDrop && t < c.waterQuench + 1.8
    ? Math.min(eprog(t, c.moltenDrop, c.moltenDrop + 0.4), 1 - eprog(t, c.waterQuench + 0.2, c.waterQuench + 1.5))
    : 0;
  moltenMesh.visible = moltenAmt > 0.01 && !isShattered;
  moltenMat.opacity = moltenAmt * 0.9;
  moltenMat.emissiveIntensity = moltenAmt * 2.4;

  tankGroup.visible = t >= c.moltenDrop - 0.3 && t < c.xrayShell + 0.5;
  if (tankGroup.visible) {
    const tk = Math.min(eprog(t, c.moltenDrop - 0.3, c.moltenDrop + 0.3), 1 - eprog(t, c.xrayShell - 0.2, c.xrayShell + 0.5));
    tankGroup.scale.setScalar(Math.max(0.01, tk));
  }

  // Bubbles inside water quench tank
  let bn = 0;
  if (t >= c.waterQuench - 0.2 && t < c.xrayShell + 0.4) {
    const bk = Math.min(prog(t, c.waterQuench - 0.2, c.waterQuench + 0.3), 1 - prog(t, c.xrayShell, c.xrayShell + 0.4));
    for (const b of bubData) {
      const y = -0.6 + ((b.y + (t - c.waterQuench) * b.sp) % 2.1 + 2.1) % 2.1;
      dummy.position.set(b.x, y, b.z);
      dummy.scale.setScalar(b.sc * bk);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bubbles.setMatrixAt(bn++, dummy.matrix);
    }
  }
  bubbles.count = bn;
  bubbles.instanceMatrix.needsUpdate = true;

  // 2) X-Ray Stress Field (make outer crystal glass translucent so fiery crimson tension core glows through!)
  const xrayAmt = t >= c.xrayShell && !isShattered
    ? Math.min(eprog(t, c.xrayShell, c.xrayShell + 0.55), 1 - (t >= c.bulletHit ? eprog(t, c.bulletHit, c.bulletHit + 0.5) : 0))
    : 0;
  glassMat.transmission = lerp(0.92, 0.12, xrayAmt);
  glassMat.opacity = lerp(1.0, 0.28, xrayAmt);
  glassMat.depthWrite = xrayAmt < 0.05;
  shellMesh.visible = xrayAmt > 0.01;
  shellMat.opacity = xrayAmt * (0.20 + Math.sin(t * 6) * 0.04);

  const coreAmt = t >= c.tensionCore && !isShattered
    ? Math.min(eprog(t, c.tensionCore, c.tensionCore + 0.5), 1 - (t >= c.bulletHit ? eprog(t, c.bulletHit, c.bulletHit + 0.5) : 0))
    : 0;
  coreMesh.visible = coreAmt > 0.01;
  coreMat.opacity = coreAmt * (0.95 + Math.sin(t * 9) * 0.05);

  const compAmt = t >= c.compression && t < c.bulletHit
    ? Math.min(eprog(t, c.compression, c.compression + 0.5), 1 - eprog(t, c.bulletHit - 0.3, c.bulletHit))
    : 0;
  compArrows.visible = compAmt > 0.01;
  compArrowMat.opacity = compAmt * 0.92;
  if (compArrows.visible) {
    compArrows.scale.setScalar(1.0 + Math.sin(t * 7) * 0.05);
  }

  // 3) Hammer slam (Frame-1 hook!)
  hammer.visible = t < c.pressStart - 0.2;
  if (hammer.visible) {
    const down = eprog(t, Math.max(0, c.hammerHit - 0.22), c.hammerHit + 0.16);
    const bounce = t >= c.hammerHit + 0.16 ? easeOut(prog(t, c.hammerHit + 0.16, c.hammerHit + 0.55)) : 0;
    hammer.position.set(-0.95, lerp(2.85, 1.48, down) + bounce * 0.58, 0);
    hammer.rotation.z = -bounce * 0.28;
  }

  // 4) Hydraulic Press
  press.visible = t >= c.pressStart - 0.3 && t < c.moltenDrop - 0.2;
  if (press.visible) {
    const pk = eprog(t, c.pressStart, c.pressStart + 1.0);
    press.position.set(-0.95, lerp(3.4, 1.24, pk), 0);
  }

  // 5) Speeding Bullet hitting the bulb
  bullet.visible = t >= c.bulletHit - 0.4 && t < c.tailPinch;
  if (bullet.visible) {
    const bk = prog(t, c.bulletHit - 0.25, c.bulletHit + 0.22);
    const bx = bk < 1 ? lerp(-4.8, -1.35, bk) : -1.35 + (t - (c.bulletHit + 0.22)) * -1.4;
    bullet.position.set(bx, 0.42, 0);
    bullet.scale.set(bk < 1 ? 1 : 0.65, bk < 1 ? 1 : 1.5, bk < 1 ? 1 : 1.5);
  }

  // Impact shockwave ring (hammer or bullet)
  let impOp = 0;
  if (t >= c.hammerHit + 0.14 && t < c.hammerHit + 0.7) {
    const k = prog(t, c.hammerHit + 0.14, c.hammerHit + 0.7);
    impactRing.position.set(-0.95, 1.12, 0);
    impactRing.scale.setScalar(0.6 + k * 3.4);
    impactRingMat.color.set('#fbbf24');
    impOp = 1 - k;
  } else if (t >= c.bulletHit + 0.2 && t < c.bulletHit + 0.75) {
    const k = prog(t, c.bulletHit + 0.2, c.bulletHit + 0.75);
    impactRing.position.set(-1.35, 0.42, 0);
    impactRing.scale.setScalar(0.5 + k * 3.8);
    impactRingMat.color.set('#38bdf8');
    impOp = 1 - k;
  }
  impactRingMat.opacity = impOp;
  impactRing.visible = impOp > 0.01;

  // 6) Steel Pliers pinching razor-thin tail
  pliers.visible = t >= c.tailPinch - 0.5 && t < c.crackWave + 0.6;
  if (pliers.visible) {
    const clampK = eprog(t, c.tailPinch, c.tailPinch + 0.35);
    jawTop.position.y = lerp(0.24, 0.06, clampK);
    jawBot.position.y = lerp(-0.24, -0.06, clampK);
    pliers.position.set(3.25, 0.42, 0);
  }

  // 7) Supersonic Crack Wave racing tail -> bulb
  const crackOn = t >= c.crackWave - 0.15 && t < c.crackWave + 0.22;
  crackRing.visible = crackOn;
  if (crackOn) {
    const ck = prog(t, c.crackWave - 0.15, c.crackWave + 0.18);
    crackRing.position.set(lerp(3.5, -0.6, ck), 0, 0);
    crackRing.scale.setScalar(lerp(0.25, 2.2, ck));
    crackRingMat.opacity = 1 - ck * 0.6;
  }

  // 8) 360 Glass Dust Shards Explosion!
  let sn = 0;
  if (isShattered) {
    const dt = t - (c.crackWave + 0.16);
    const slow = Math.pow(dt, 0.78);
    for (const s of shardData) {
      dummy.position.set(
        s.bx + s.vx * slow,
        s.by + s.vy * slow - 1.6 * slow * slow,
        s.bz + s.vz * slow
      );
      dummy.rotation.set(s.rx + dt * 5, s.ry + dt * 4, s.rz + dt * 3);
      dummy.scale.setScalar(s.sc * clamp(1 - dt / 5.5, 0.15, 1));
      dummy.updateMatrix();
      shards.setMatrixAt(sn++, dummy.matrix);
    }
  }
  shards.count = sn;
  shards.instanceMatrix.needsUpdate = true;

  // ---------- Macro Camera Choreography (Zack D. Films style!) ----------
  let cp = [0.2, 1.45, 7.6];
  let cl = [0.2, 0.3, 0];
  let fov = 36;

  if (t < c.pressStart - 0.1) {
    // Tight punchy hook on steel hammer denting glass!
    const k = eprog(t, 0, c.pressStart - 0.1);
    cp = [lerp(-0.4, 0.1, k), lerp(1.5, 1.2, k), lerp(6.8, 5.9, k)];
    cl = [-0.65, 0.45, 0];
  } else if (t < c.moltenDrop - 0.1) {
    // Hydraulic press squeeze
    const k = eprog(t, c.pressStart - 0.1, c.moltenDrop - 0.1);
    cp = [lerp(0.8, -0.3, k), lerp(1.6, 1.35, k), lerp(6.6, 6.0, k)];
    cl = [-0.6, 0.55, 0];
  } else if (t < c.xrayShell) {
    // Molten glass quench tank hero sweep
    const k = eprog(t, c.moltenDrop - 0.1, c.xrayShell);
    cp = [lerp(-1.2, 1.8, k), lerp(2.0, 1.4, k), lerp(7.8, 7.0, k)];
    cl = [0.3, 0.25, 0];
  } else if (t < c.bulletHit - 0.2) {
    // Orbital X-Ray cutaway inspection
    const k = eprog(t, c.xrayShell, c.bulletHit - 0.2);
    const ang = lerp(-0.35, 0.42, k);
    cp = [Math.sin(ang) * 6.8 + 0.2, lerp(1.3, 1.0, k), Math.cos(ang) * 6.8];
    cl = [0.25, 0.35, 0];
  } else if (t < c.tailPinch - 0.2) {
    // Bullet impact profile
    const k = eprog(t, c.bulletHit - 0.2, c.tailPinch - 0.2);
    cp = [lerp(-1.2, 0.0, k), 1.1, lerp(6.5, 6.0, k)];
    cl = [-0.8, 0.4, 0];
  } else if (t < c.crackWave - 0.1) {
    // Macro zoom straight onto the razor-thin tail + pliers!
    const k = eprog(t, c.tailPinch - 0.2, c.crackWave - 0.1);
    cp = [lerp(2.6, 3.0, k), 1.05, lerp(5.2, 4.4, k)];
    cl = [2.85, 0.42, 0];
    fov = 34;
  } else {
    // Pull back cleanly to witness the entire supersonic dust explosion!
    const k = eprog(t, c.crackWave - 0.1, c.crackWave + 2.5);
    cp = [lerp(0.6, -0.4, k), lerp(1.3, 1.8, k), lerp(7.2, 8.8, k)];
    cl = [0.3, 0.35, 0];
    fov = 38;
  }

  // Micro impact camera shake
  if (t >= c.hammerHit + 0.14 && t < c.hammerHit + 0.45) {
    const sh = (1 - prog(t, c.hammerHit + 0.14, c.hammerHit + 0.45)) * 0.08;
    cp[0] += Math.sin(t * 95) * sh;
    cp[1] += Math.cos(t * 82) * sh;
  } else if (t >= c.crackWave + 0.14 && t < c.crackWave + 0.6) {
    const sh = (1 - prog(t, c.crackWave + 0.14, c.crackWave + 0.6)) * 0.14;
    cp[0] += Math.sin(t * 110) * sh;
    cp[1] += Math.cos(t * 90) * sh;
  }

  camera.position.set(cp[0], cp[1], cp[2]);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(cl[0], cl[1], cl[2]);

  // HUD pill badges
  if (t >= c.steelDent - 0.2 && t < c.pressStart) {
    setBadge('STEEL DENTS FIRST', '#fbbf24', 1);
  } else if (t >= c.pressStart && t < c.moltenDrop - 0.1) {
    setBadge('HYDRAULIC PRESS TEST', '#f97316', 1);
  } else if (t >= c.moltenDrop && t < c.xrayShell) {
    setBadge("PRINCE RUPERT'S DROP", '#fb923c', 1);
  } else if (t >= c.xrayShell && t < c.tensionCore) {
    setBadge('OUTER ARMOR: COMPRESSION', '#38bdf8', 1);
  } else if (t >= c.tensionCore && t < c.compression) {
    setBadge('INNER CORE: EXTREME TENSION', '#ef4444', 1);
  } else if (t >= c.bulletHit && t < c.tailPinch - 0.1) {
    setBadge('BULLETPROOF HEAD', '#22c55e', 1);
  } else if (t >= c.tailPinch && t < c.crackWave) {
    setBadge('WEAK POINT: THE TAIL', '#ef4444', 1);
  } else if (t >= c.crackWave) {
    setBadge('1,600 M/S SHATTER', '#38bdf8', 1);
  } else {
    setBadge('', '#38bdf8', 0);
  }

  // Word-synced 1-2 word captions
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
  const res = await fetch('/public/timings.json');
  TIMINGS = await res.json();
  CUES = TIMINGS.cues;
  updateSceneAt(0);
  composer.render();
  window.READY = true;
}

init();

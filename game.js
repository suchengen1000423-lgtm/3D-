"use strict";

const hpEl = document.getElementById("hp");
const waveEl = document.getElementById("wave");
const scoreEl = document.getElementById("score");
const enemiesLeftEl = document.getElementById("enemiesLeft");
const startOverlay = document.getElementById("startOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const finalStatsEl = document.getElementById("finalStats");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

// Web Audio 合成音效
let audioCtx = null;
function playSound(freq, type = "square", duration = 0.08, volume = 0.05) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

// Three.js 場景設定
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050811);
scene.fog = new THREE.FogExp2(0x050811, 0.018);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// 燈光與陰影
scene.add(new THREE.AmbientLight(0xffffff, 0.68));
const dirLight = new THREE.DirectionalLight(0x4fc3f7, 1.35);
dirLight.position.set(15, 30, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 85;
const shadowBound = 26;
dirLight.shadow.camera.left = -shadowBound;
dirLight.shadow.camera.right = shadowBound;
dirLight.shadow.camera.top = shadowBound;
dirLight.shadow.camera.bottom = -shadowBound;
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0xffb74d, 0.45);
rimLight.position.set(-12, 12, -14);
scene.add(rimLight);

// 共用高細節戰術步槍本體（-Z 為槍口前方）
function createTacticalRifleMesh(options = {}) {
  const reticleColor = options.reticleColor ?? 0x38bdf8;
  const includeFlash = options.includeFlash ?? false;

  const rifleGroup = new THREE.Group();

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c343e,
    roughness: 0.32,
    metalness: 0.84
  });
  const anodizedDarkMat = new THREE.MeshStandardMaterial({
    color: 0x15191e,
    roughness: 0.26,
    metalness: 0.9
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.76,
    metalness: 0.14
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x171a1f,
    roughness: 0.88,
    metalness: 0.08
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.25
  });
  const reticleMat = new THREE.MeshBasicMaterial({
    color: reticleColor
  });

  // 1. 下機匣與上機匣本體
  const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.24), gunmetalMat);
  lowerReceiver.position.set(0, -0.012, -0.02);
  rifleGroup.add(lowerReceiver);

  const magWell = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.036, 0.095), anodizedDarkMat);
  magWell.position.set(0, -0.052, -0.072);
  rifleGroup.add(magWell);

  const upperReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.084, 0.27), gunmetalMat);
  upperReceiver.position.set(0, 0.045, -0.035);
  rifleGroup.add(upperReceiver);

  const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.032, 0.075), anodizedDarkMat);
  ejectionPort.position.set(0.038, 0.048, -0.03);
  rifleGroup.add(ejectionPort);

  const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.016, 0.055), anodizedDarkMat);
  chargingHandle.position.set(0, 0.088, 0.095);
  rifleGroup.add(chargingHandle);

  // 2. 機匣頂部戰術滑軌齒紋
  for (let i = 0; i < 8; i++) {
    const railSlot = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.011, 0.016), anodizedDarkMat);
    railSlot.position.set(0, 0.092, 0.08 - i * 0.032);
    rifleGroup.add(railSlot);
  }

  // 3. 全像式瞄準鏡
  const sightGroup = new THREE.Group();
  sightGroup.position.set(0, 0.116, 0.01);

  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.095), anodizedDarkMat);
  sightBase.position.set(0, -0.01, 0);
  sightGroup.add(sightBase);

  const sightLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.046, 0.08), polymerMat);
  sightLeftWall.position.set(-0.027, 0.018, 0);
  sightGroup.add(sightLeftWall);

  const sightRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.046, 0.08), polymerMat);
  sightRightWall.position.set(0.027, 0.018, 0);
  sightGroup.add(sightRightWall);

  const sightHood = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.0085, 0.08), polymerMat);
  sightHood.position.set(0, 0.041, 0);
  sightGroup.add(sightHood);

  const sightGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.032), glassMat);
  sightGlass.position.set(0, 0.018, 0);
  sightGroup.add(sightGlass);

  const reticleDot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), reticleMat);
  reticleDot.position.set(0, 0.018, 0.002);
  sightGroup.add(reticleDot);

  rifleGroup.add(sightGroup);

  // 4. 護木與散熱孔/側邊戰術模組
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.082, 0.29), polymerMat);
  handguard.position.set(0, 0.035, -0.295);
  rifleGroup.add(handguard);

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.024), anodizedDarkMat);
      vent.position.set(0, 0.022 + row * 0.024, -0.21 - col * 0.052);
      rifleGroup.add(vent);
    }
  }

  const peqBox = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.085), anodizedDarkMat);
  peqBox.position.set(0.048, 0.042, -0.34);
  rifleGroup.add(peqBox);

  const peqLens = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 10), reticleMat);
  peqLens.rotation.x = Math.PI / 2;
  peqLens.position.set(0.048, 0.044, -0.385);
  rifleGroup.add(peqLens);

  // 5. 槍管與多槽制退器
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.19, 16), anodizedDarkMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.038, -0.5);
  rifleGroup.add(barrel);

  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.062, 16), gunmetalMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.038, -0.605);
  rifleGroup.add(muzzleBrake);

  for (let s = 0; s < 3; s++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.008), anodizedDarkMat);
    slot.position.set(0, 0.038, -0.59 - s * 0.014);
    rifleGroup.add(slot);
  }

  // 6. 彎曲彈匣與底板
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.13, -0.072);
  magGroup.rotation.x = 0.18;

  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.165, 0.072), anodizedDarkMat);
  magGroup.add(magazine);

  const magRib = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.11, 0.016), gunmetalMat);
  magRib.position.set(0, 0.01, 0.022);
  magGroup.add(magRib);

  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.078), polymerMat);
  magPlate.position.set(0, -0.088, 0);
  magGroup.add(magPlate);

  rifleGroup.add(magGroup);

  // 7. 人體工學握把
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.132, 0.068), gripMat);
  grip.position.set(0, -0.1, 0.065);
  grip.rotation.x = 0.28;
  rifleGroup.add(grip);

  for (let g = 0; g < 4; g++) {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.007, 0.071), anodizedDarkMat);
    groove.position.set(0, -0.068 - g * 0.022, 0.052 + g * 0.006);
    groove.rotation.x = 0.28;
    rifleGroup.add(groove);
  }

  // 8. 伸縮槍托
  const stockTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.19, 14), anodizedDarkMat);
  stockTube.rotation.x = Math.PI / 2;
  stockTube.position.set(0, 0.035, 0.175);
  rifleGroup.add(stockTube);

  const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.135, 0.12), polymerMat);
  stockBody.position.set(0, -0.008, 0.245);
  stockBody.rotation.x = -0.06;
  rifleGroup.add(stockBody);

  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.145, 0.022), gripMat);
  buttPad.position.set(0, -0.012, 0.308);
  buttPad.rotation.x = -0.06;
  rifleGroup.add(buttPad);

  // 槍口位置標記（-Z 方向為槍口前方）
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.038, -0.64);
  rifleGroup.add(muzzlePoint);

  // 9. 槍口閃光（可選）
  let muzzleFlashGroup = null;
  if (includeFlash) {
    muzzleFlashGroup = new THREE.Group();
    muzzleFlashGroup.position.set(0, 0.038, -0.65);
    muzzleFlashGroup.visible = false;

    const flashCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    muzzleFlashGroup.add(flashCore);

    const flashSpike1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.048, 0.17, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb703 })
    );
    flashSpike1.rotation.x = -Math.PI / 2;
    flashSpike1.position.z = -0.065;
    muzzleFlashGroup.add(flashSpike1);

    const flashSpike2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.12, 6),
      new THREE.MeshBasicMaterial({ color: 0xfb8500 })
    );
    flashSpike2.rotation.z = Math.PI / 2;
    muzzleFlashGroup.add(flashSpike2);

    rifleGroup.add(muzzleFlashGroup);
  }

  return { rifleGroup, muzzleFlashGroup, muzzlePoint };
}

// 第一人稱手持戰術步槍模型
function createViewModelGun() {
  const gunRoot = new THREE.Group();
  gunRoot.position.set(0.24, -0.22, -0.48);

  const recoilGroup = new THREE.Group();
  gunRoot.add(recoilGroup);

  const { rifleGroup, muzzleFlashGroup, muzzlePoint } = createTacticalRifleMesh({
    reticleColor: 0x38bdf8,
    includeFlash: true
  });
  recoilGroup.add(rifleGroup);

  camera.add(gunRoot);
  scene.add(camera);

  return {
    root: gunRoot,
    recoil: recoilGroup,
    muzzleFlash: muzzleFlashGroup,
    muzzlePoint,
    recoilAmount: 0,
    flashTimer: 0,
    bobPhase: 0
  };
}

const viewGun = createViewModelGun();

// 地板與格線
const ARENA_SIZE = 44;
const floorGeo = new THREE.PlaneGeometry(ARENA_SIZE, ARENA_SIZE);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x0c1528, roughness: 0.85, metalness: 0.2 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(ARENA_SIZE, 22, 0x29b6f6, 0x162844);
grid.position.y = 0.02;
scene.add(grid);

// 四周圍牆
const wallMat = new THREE.MeshStandardMaterial({ color: 0x10203b, emissive: 0x07243d, roughness: 0.6 });
function addWall(w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
const half = ARENA_SIZE / 2;
addWall(ARENA_SIZE, 4, 1, 0, 2, -half);
addWall(ARENA_SIZE, 4, 1, 0, 2, half);
addWall(1, 4, ARENA_SIZE, -half, 2, 0);
addWall(1, 4, ARENA_SIZE, half, 2, 0);

// 場內 3D 掩體
const obstacles = [];
const coverMat = new THREE.MeshStandardMaterial({ color: 0x1b3358, emissive: 0x0a2540, roughness: 0.5 });
const coverLayout = [
  { x: -8, z: -8, w: 4, h: 2.6, d: 1.4 },
  { x: 8, z: -8, w: 4, h: 2.6, d: 1.4 },
  { x: -8, z: 8, w: 4, h: 2.6, d: 1.4 },
  { x: 8, z: 8, w: 4, h: 2.6, d: 1.4 },
  { x: 0, z: 0, w: 3, h: 3.2, d: 3 }
];
for (const c of coverLayout) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), coverMat);
  mesh.position.set(c.x, c.h / 2, c.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  obstacles.push({
    minX: c.x - c.w / 2,
    maxX: c.x + c.w / 2,
    minZ: c.z - c.d / 2,
    maxZ: c.z + c.d / 2
  });
}

// 選用：嘗試載入外部 enemy.glb（若無則自動用精細多關節人型）
let enemyTemplate = null;
if (typeof THREE.GLTFLoader === "function") {
  const gltfLoader = new THREE.GLTFLoader();
  gltfLoader.load(
    "./enemy.glb",
    (gltf) => {
      enemyTemplate = gltf.scene;
      enemyTemplate.scale.set(1.0, 1.0, 1.0);
    },
    undefined,
    () => {}
  );
}

function makeLimbGeometry(radius, length, fallbackRadius) {
  if (typeof THREE.CapsuleGeometry === "function") {
    return new THREE.CapsuleGeometry(radius, length, 10, 16);
  }
  return new THREE.CylinderGeometry(
    fallbackRadius ?? radius,
    fallbackRadius ?? radius,
    length + radius * 2,
    16
  );
}

function createHandAssembly(skinMat, gloveMat) {
  const handGroup = new THREE.Group();

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.115, 0.068), gloveMat);
  palm.position.set(0, -0.055, 0);
  handGroup.add(palm);

  const thumb = new THREE.Mesh(makeLimbGeometry(0.022, 0.052), skinMat);
  thumb.position.set(0.055, -0.055, 0.032);
  thumb.rotation.set(0.55, 0.35, -0.45);
  handGroup.add(thumb);

  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(makeLimbGeometry(0.017, 0.058), gloveMat);
    finger.position.set(-0.036 + f * 0.024, -0.115, 0.012);
    finger.rotation.x = 0.65;
    handGroup.add(finger);
  }

  return handGroup;
}

function enableShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

// 精細多關節分層、裝備護具、五官與雙手持槍姿態的戰術步槍人型角色
function createProceduralHumanoid(isFast) {
  const group = new THREE.Group();

  const suitColor = isFast ? 0xb45309 : 0x991b1b;
  const accentColor = isFast ? 0xf59e0b : 0x38bdf8;
  const vestColor = isFast ? 0x292524 : 0x1e293b;
  const strapColor = 0x111827;
  const skinColor = 0xf1c29b;
  const hairColor = isFast ? 0x291810 : 0x18202c;

  const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.78, metalness: 0.06 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.38, metalness: 0.28 });
  const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.66, metalness: 0.2 });
  const strapMat = new THREE.MeshStandardMaterial({ color: strapColor, roughness: 0.82, metalness: 0.12 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85, metalness: 0.04 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.45
  });

  const rig = new THREE.Group();
  group.add(rig);

  // 骨盆、腰帶與戰術裝備包
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.16, 18), vestMat);
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.12, 1, 0.82);
  rig.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.075, 0.39), strapMat);
  belt.position.set(0, 0.85, 0);
  rig.add(belt);

  const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.16), vestMat);
  backPack.position.set(0, 1.24, -0.24);
  rig.add(backPack);

  const packTopFlap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.18), accentMat);
  packTopFlap.position.set(0, 1.44, -0.24);
  rig.add(packTopFlap);

  // 胸腔與護甲層次
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.96, 0);
  rig.add(chestGroup);

  const torso = new THREE.Mesh(makeLimbGeometry(0.27, 0.36), suitMat);
  torso.position.y = 0.24;
  torso.scale.set(1.16, 1, 0.78);
  chestGroup.add(torso);

  const tacticalVest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.38), vestMat);
  tacticalVest.position.set(0, 0.26, 0.01);
  chestGroup.add(tacticalVest);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.05), accentMat);
  chestPlate.position.set(0, 0.33, 0.2);
  chestGroup.add(chestPlate);

  for (let p = -1; p <= 1; p++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.06), strapMat);
    pouch.position.set(p * 0.14, 0.15, 0.2);
    chestGroup.add(pouch);
  }

  // 頸圈、脖子與頭部五官/戰術頭盔
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.08, 16), vestMat);
  collar.position.set(0, 0.51, 0.01);
  chestGroup.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.11, 16), skinMat);
  neck.position.set(0, 0.56, 0.01);
  chestGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.74, 0.03);
  chestGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 20), skinMat);
  head.scale.set(0.92, 1.06, 0.98);
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.045), skinMat);
  nose.position.set(0, -0.005, 0.22);
  headGroup.add(nose);

  const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.015), strapMat);
  mouthLine.position.set(0, -0.078, 0.205);
  headGroup.add(mouthLine);

  const leftEar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.065, 0.045), skinMat);
  leftEar.position.set(-0.205, 0.005, 0.01);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.065, 0.045), skinMat);
  rightEar.position.set(0.205, 0.005, 0.01);
  headGroup.add(rightEar);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.232, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.03, -0.02);
  hairCap.rotation.x = -0.22;
  hairCap.scale.set(0.95, 1.05, 1.04);
  headGroup.add(hairCap);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.248, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    vestMat
  );
  helmetShell.position.set(0, 0.055, -0.01);
  helmetShell.rotation.x = -0.14;
  helmetShell.scale.set(1.02, 1.02, 1.06);
  headGroup.add(helmetShell);

  const helmetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.028, 0.46), accentMat);
  helmetTrim.position.set(0, 0.085, 0);
  headGroup.add(helmetTrim);

  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.055), visorMat);
  goggles.position.set(0, 0.135, 0.195);
  headGroup.add(goggles);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), eyeMat);
  leftEye.position.set(-0.075, 0.022, 0.205);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), eyeMat);
  rightEye.position.set(0.075, 0.022, 0.205);
  headGroup.add(rightEye);

  const browGeo = new THREE.BoxGeometry(0.07, 0.02, 0.024);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.075, 0.062, 0.202);
  leftBrow.rotation.z = -0.08;
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.075, 0.062, 0.202);
  rightBrow.rotation.z = 0.08;
  headGroup.add(rightBrow);

  // 左臂（肩甲 → 上臂 → 肘護 → 前臂 → 手掌手指）
  const leftShoulderPivot = new THREE.Group();
  leftShoulderPivot.position.set(-0.36, 0.44, 0);
  chestGroup.add(leftShoulderPivot);
  leftShoulderPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 14), accentMat));
  const leftPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.22), vestMat);
  leftPauldron.position.set(-0.03, 0.03, 0);
  leftShoulderPivot.add(leftPauldron);

  const leftUpperArm = new THREE.Mesh(makeLimbGeometry(0.082, 0.2), suitMat);
  leftUpperArm.position.set(0, -0.15, 0);
  leftShoulderPivot.add(leftUpperArm);

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(0, -0.3, 0);
  leftShoulderPivot.add(leftElbowPivot);
  leftElbowPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), vestMat));
  const leftElbowPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), accentMat);
  leftElbowPad.position.set(0, 0, -0.03);
  leftElbowPivot.add(leftElbowPad);

  const leftForearm = new THREE.Mesh(makeLimbGeometry(0.074, 0.2), suitMat);
  leftForearm.position.set(0, -0.14, 0);
  leftElbowPivot.add(leftForearm);

  const leftHand = createHandAssembly(skinMat, strapMat);
  leftHand.position.set(0, -0.25, 0);
  leftElbowPivot.add(leftHand);

  // 右臂（肩甲 → 上臂 → 肘護 → 前臂 → 手掌手指）
  const rightShoulderPivot = new THREE.Group();
  rightShoulderPivot.position.set(0.36, 0.44, 0);
  chestGroup.add(rightShoulderPivot);
  rightShoulderPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 14), accentMat));
  const rightPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.22), vestMat);
  rightPauldron.position.set(0.03, 0.03, 0);
  rightShoulderPivot.add(rightPauldron);

  const rightUpperArm = new THREE.Mesh(makeLimbGeometry(0.082, 0.2), suitMat);
  rightUpperArm.position.set(0, -0.15, 0);
  rightShoulderPivot.add(rightUpperArm);

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0, -0.3, 0);
  rightShoulderPivot.add(rightElbowPivot);
  rightElbowPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), vestMat));
  const rightElbowPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), accentMat);
  rightElbowPad.position.set(0, 0, -0.03);
  rightElbowPivot.add(rightElbowPad);

  const rightForearm = new THREE.Mesh(makeLimbGeometry(0.074, 0.2), suitMat);
  rightForearm.position.set(0, -0.14, 0);
  rightElbowPivot.add(rightForearm);

  const rightHand = createHandAssembly(skinMat, strapMat);
  rightHand.position.set(0, -0.25, 0);
  rightElbowPivot.add(rightHand);

  // 槍枝瞄準樞紐
  const aimGunPivot = new THREE.Group();
  aimGunPivot.position.set(-0.04, -0.34, 0.14);
  rightShoulderPivot.add(aimGunPivot);

  const { rifleGroup: enemyGun, muzzlePoint } = createTacticalRifleMesh({
    reticleColor: isFast ? 0xffab40 : 0xff5252,
    includeFlash: false
  });
  enemyGun.scale.setScalar(1.3);
  enemyGun.position.set(0, 0, -0.24);
  aimGunPivot.add(enemyGun);

  // 左腿（髖 → 大腿 → 護膝 → 小腿 → 戰術靴與鞋底）
  const leftHipPivot = new THREE.Group();
  leftHipPivot.position.set(-0.15, 0.82, 0);
  rig.add(leftHipPivot);
  leftHipPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 14), vestMat));

  const leftThigh = new THREE.Mesh(makeLimbGeometry(0.102, 0.24), suitMat);
  leftThigh.position.set(0, -0.18, 0);
  leftHipPivot.add(leftThigh);

  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.36, 0);
  leftHipPivot.add(leftKneePivot);
  const leftKneePad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), accentMat);
  leftKneePad.position.set(0, 0, 0.03);
  leftKneePivot.add(leftKneePad);

  const leftCalf = new THREE.Mesh(makeLimbGeometry(0.088, 0.22), suitMat);
  leftCalf.position.set(0, -0.17, 0);
  leftKneePivot.add(leftCalf);

  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.3), vestMat);
  leftShoe.position.set(0, -0.33, 0.05);
  leftKneePivot.add(leftShoe);

  const leftSole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.31), strapMat);
  leftSole.position.set(0, -0.39, 0.05);
  leftKneePivot.add(leftSole);

  // 右腿（髖 → 大腿 → 護膝 → 小腿 → 戰術靴與鞋底）
  const rightHipPivot = new THREE.Group();
  rightHipPivot.position.set(0.15, 0.82, 0);
  rig.add(rightHipPivot);
  rightHipPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 14), vestMat));

  const rightThigh = new THREE.Mesh(makeLimbGeometry(0.102, 0.24), suitMat);
  rightThigh.position.set(0, -0.18, 0);
  rightHipPivot.add(rightThigh);

  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.36, 0);
  rightHipPivot.add(rightKneePivot);
  const rightKneePad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), accentMat);
  rightKneePad.position.set(0, 0, 0.03);
  rightKneePivot.add(rightKneePad);

  const rightCalf = new THREE.Mesh(makeLimbGeometry(0.088, 0.22), suitMat);
  rightCalf.position.set(0, -0.17, 0);
  rightKneePivot.add(rightCalf);

  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.3), vestMat);
  rightShoe.position.set(0, -0.33, 0.05);
  rightKneePivot.add(rightShoe);

  const rightSole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.31), strapMat);
  rightSole.position.set(0, -0.39, 0.05);
  rightKneePivot.add(rightSole);

  enableShadows(group);

  group.userData = {
    rig,
    chestGroup,
    headGroup,
    leftLeg: leftHipPivot,
    rightLeg: rightHipPivot,
    leftKnee: leftKneePivot,
    rightKnee: rightKneePivot,
    leftArm: leftShoulderPivot,
    rightArm: rightShoulderPivot,
    leftElbow: leftElbowPivot,
    rightElbow: rightElbowPivot,
    aimGunPivot,
    gun: enemyGun,
    muzzlePoint,
    walkPhase: Math.random() * Math.PI * 2,
    breathPhase: Math.random() * Math.PI * 2,
    aimRaise: 0
  };
  return group;
}

// 遊戲狀態
let gameRunning = false;
let pointerLocked = false;
let score = 0;
let wave = 1;
let hp = 100;
let invulnTimer = 0;

let yaw = 0;
let pitch = 0;
let velY = 0;
let onGround = true;
const PLAYER_HEIGHT = 1.7;

const keys = {};
const bullets = [];
const enemies = [];
let enemiesToSpawn = 0;
let spawnTimer = 0;
let lastShot = 0;
let mouseDown = false;

// 射線狀子彈
function createRayBulletMesh(isPlayer) {
  const rayGroup = new THREE.Group();
  const length = isPlayer ? 2.2 : 1.5;
  const radius = isPlayer ? 0.045 : 0.055;

  const coreGeo = new THREE.CylinderGeometry(radius, radius, length, 8);
  coreGeo.rotateX(Math.PI / 2);

  const coreMat = new THREE.MeshBasicMaterial({
    color: isPlayer ? 0x7df9ff : 0xff6b6b
  });

  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  rayGroup.add(coreMesh);

  const auraGeo = new THREE.CylinderGeometry(radius * 2.1, radius * 2.1, length * 0.85, 8);
  auraGeo.rotateX(Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: isPlayer ? 0x00b8d4 : 0xff1744,
    transparent: true,
    opacity: 0.42
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  rayGroup.add(auraMesh);

  return rayGroup;
}

function spawnRayBullet(origin, dir, speed, fromPlayer, life) {
  const mesh = createRayBulletMesh(fromPlayer);
  mesh.position.copy(origin);
  mesh.lookAt(origin.clone().add(dir));
  scene.add(mesh);

  bullets.push({
    mesh,
    vel: dir.clone().normalize().multiplyScalar(speed),
    fromPlayer,
    life
  });
}

function updateHud() {
  hpEl.textContent = Math.max(0, Math.ceil(hp));
  waveEl.textContent = wave;
  scoreEl.textContent = score;
  enemiesLeftEl.textContent = enemies.length + enemiesToSpawn;
}

function startWave(w) {
  wave = w;
  enemiesToSpawn = 4 + w * 2;
  spawnTimer = 0.5;
  updateHud();
}

function spawnEnemy() {
  const edge = Math.floor(Math.random() * 4);
  let x = 0, z = 0;
  const dist = half - 2.5;
  if (edge === 0) { x = (Math.random() - 0.5) * (ARENA_SIZE - 6); z = -dist; }
  else if (edge === 1) { x = (Math.random() - 0.5) * (ARENA_SIZE - 6); z = dist; }
  else if (edge === 2) { x = -dist; z = (Math.random() - 0.5) * (ARENA_SIZE - 6); }
  else { x = dist; z = (Math.random() - 0.5) * (ARENA_SIZE - 6); }

  const isFast = Math.random() < Math.min(0.45, wave * 0.08);
  const mesh = enemyTemplate ? enemyTemplate.clone() : createProceduralHumanoid(isFast);
  mesh.position.set(x, 0, z);
  scene.add(mesh);

  enemies.push({
    mesh,
    hp: isFast ? 25 + wave * 5 : 40 + wave * 10,
    speed: isFast ? 6.2 + wave * 0.3 : 3.8 + wave * 0.25,
    shootCooldown: 1.4 + Math.random() * 1.2,
    raiseHoldTimer: 0,
    gunRecoil: 0,
    isFast
  });
}

function collidesWithObstacles(x, z, r = 0.65) {
  if (Math.abs(x) > half - 1 - r || Math.abs(z) > half - 1 - r) return true;
  for (const ob of obstacles) {
    if (x + r > ob.minX && x - r < ob.maxX && z + r > ob.minZ && z - r < ob.maxZ) {
      return true;
    }
  }
  return false;
}

function shootPlayer(now) {
  if (now - lastShot < 150) return;
  lastShot = now;

  viewGun.recoilAmount = 0.085;
  viewGun.flashTimer = 0.04;
  viewGun.muzzleFlash.visible = true;
  viewGun.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;

  camera.updateMatrixWorld(true);

  const origin = new THREE.Vector3();
  if (viewGun.muzzlePoint) {
    viewGun.muzzlePoint.getWorldPosition(origin);
  } else {
    origin.copy(camera.position);
  }

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  spawnRayBullet(origin, dir, 65, true, 2.0);
  playSound(560, "sawtooth", 0.06, 0.04);
}

function resetGame() {
  for (const b of bullets) scene.remove(b.mesh);
  for (const e of enemies) scene.remove(e.mesh);
  bullets.length = 0;
  enemies.length = 0;

  score = 0;
  hp = 100;
  invulnTimer = 0;
  yaw = 0;
  pitch = 0;
  velY = 0;
  onGround = true;

  camera.position.set(0, PLAYER_HEIGHT, 14);
  camera.rotation.order = "YXZ";
  camera.rotation.set(0, 0, 0);

  gameRunning = true;
  startOverlay.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
  startWave(1);
  renderer.domElement.requestPointerLock();
}

function endGame() {
  gameRunning = false;
  if (document.pointerLockElement === renderer.domElement) {
    document.exitPointerLock();
  }
  finalStatsEl.textContent = `最終分數：${score}｜最高波數：${wave}`;
  gameOverOverlay.classList.remove("hidden");
}

function update(dt, now) {
  if (!gameRunning || !pointerLocked) return;

  if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();

  if (keys["KeyW"] || keys["ArrowUp"]) move.add(forward);
  if (keys["KeyS"] || keys["ArrowDown"]) move.sub(forward);
  if (keys["KeyD"] || keys["ArrowRight"]) move.add(right);
  if (keys["KeyA"] || keys["ArrowLeft"]) move.sub(right);

  const isMoving = move.lengthSq() > 0;
  if (isMoving) {
    move.normalize().multiplyScalar(10.5 * dt);
    const nextX = camera.position.x + move.x;
    const nextZ = camera.position.z + move.z;
    if (!collidesWithObstacles(nextX, camera.position.z)) camera.position.x = nextX;
    if (!collidesWithObstacles(camera.position.x, nextZ)) camera.position.z = nextZ;
  }

  if (keys["Space"] && onGround) {
    velY = 7.5;
    onGround = false;
  }
  velY -= 20 * dt;
  camera.position.y += velY * dt;
  if (camera.position.y <= PLAYER_HEIGHT) {
    camera.position.y = PLAYER_HEIGHT;
    velY = 0;
    onGround = true;
  }

  // 第一人稱槍枝晃動、後座力回彈與槍口閃光
  if (isMoving && onGround) {
    viewGun.bobPhase += dt * 11;
  } else {
    viewGun.bobPhase += dt * 2;
  }
  const bobAmp = isMoving && onGround ? 0.014 : 0.003;
  viewGun.root.position.x = 0.24 + Math.cos(viewGun.bobPhase * 0.5) * bobAmp;
  viewGun.root.position.y = -0.22 + Math.abs(Math.sin(viewGun.bobPhase)) * bobAmp;

  if (viewGun.recoilAmount > 0) {
    viewGun.recoilAmount = Math.max(0, viewGun.recoilAmount - dt * 0.55);
  }
  viewGun.recoil.position.z = viewGun.recoilAmount;
  viewGun.recoil.rotation.x = viewGun.recoilAmount * 0.45;

  if (viewGun.flashTimer > 0) {
    viewGun.flashTimer -= dt;
    if (viewGun.flashTimer <= 0) {
      viewGun.muzzleFlash.visible = false;
    }
  }

  if (mouseDown) shootPlayer(now);

  if (enemiesToSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      enemiesToSpawn--;
      spawnTimer = Math.max(0.4, 1.3 - wave * 0.08);
    }
  } else if (enemies.length === 0) {
    startWave(wave + 1);
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.mesh.position.addScaledVector(b.vel, dt);
    b.life -= dt;

    let remove = b.life <= 0 || b.mesh.position.y < 0.05 || collidesWithObstacles(b.mesh.position.x, b.mesh.position.z, 0.15);

    if (!remove && b.fromPlayer) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        const hitCenter = new THREE.Vector3(e.mesh.position.x, e.mesh.position.y + 1.15, e.mesh.position.z);
        if (b.mesh.position.distanceTo(hitCenter) < 1.25) {
          e.hp -= 20;
          remove = true;
          playSound(240, "triangle", 0.06, 0.04);
          if (e.hp <= 0) {
            score += e.isFast ? 150 : 100;
            scene.remove(e.mesh);
            enemies.splice(j, 1);
            playSound(140, "sawtooth", 0.14, 0.06);
          }
          break;
        }
      }
    } else if (!remove && !b.fromPlayer) {
      if (b.mesh.position.distanceTo(camera.position) < 1.1) {
        remove = true;
        if (invulnTimer <= 0) {
          hp -= 12;
          invulnTimer = 0.4;
          playSound(110, "sawtooth", 0.14, 0.07);
        }
      }
    }

    if (remove) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
    }
  }

  const aimTargetPos = new THREE.Vector3(camera.position.x, camera.position.y - 0.15, camera.position.z);

  for (const e of enemies) {
    e.mesh.lookAt(camera.position.x, e.mesh.position.y, camera.position.z);
    e.mesh.updateMatrixWorld(true);

    const toPlayer = new THREE.Vector3().subVectors(camera.position, e.mesh.position);
    const dist = toPlayer.length();
    toPlayer.y = 0;

    if (dist < 22 || e.shootCooldown < 0.8) {
      e.raiseHoldTimer = 1.6;
    } else if (e.raiseHoldTimer > 0) {
      e.raiseHoldTimer = Math.max(0, e.raiseHoldTimer - dt);
    }

    const keepGunRaised = e.raiseHoldTimer > 0;
    e.shootCooldown -= dt;

    if (e.mesh.userData && e.mesh.userData.leftLeg) {
      e.mesh.userData.walkPhase += dt * e.speed * 1.8;
      e.mesh.userData.breathPhase += dt * 3.2;
      const phase = e.mesh.userData.walkPhase;
      const breath = Math.sin(e.mesh.userData.breathPhase) * 0.015;
      const swing = Math.sin(phase) * 0.55;

      const targetRaise = keepGunRaised ? 1 : 0;
      e.mesh.userData.aimRaise += (targetRaise - e.mesh.userData.aimRaise) * Math.min(1, dt * 14);

      const leftHipAngle = THREE.MathUtils.lerp(swing, swing * 0.6 + 0.2, e.mesh.userData.aimRaise);
      const rightHipAngle = THREE.MathUtils.lerp(-swing, -swing * 0.6 - 0.26, e.mesh.userData.aimRaise);
      e.mesh.userData.leftLeg.rotation.x = leftHipAngle;
      e.mesh.userData.rightLeg.rotation.x = rightHipAngle;

      if (e.mesh.userData.leftKnee && e.mesh.userData.rightKnee) {
        const leftKneeBend = Math.max(0.08, -swing * 0.75 + THREE.MathUtils.lerp(0.12, 0.28, e.mesh.userData.aimRaise));
        const rightKneeBend = Math.max(0.08, swing * 0.75 + THREE.MathUtils.lerp(0.12, 0.34, e.mesh.userData.aimRaise));
        e.mesh.userData.leftKnee.rotation.x = leftKneeBend;
        e.mesh.userData.rightKnee.rotation.x = rightKneeBend;
      }

      e.mesh.userData.rightArm.rotation.x = THREE.MathUtils.lerp(
        swing * 0.65,
        -Math.PI * 0.42,
        e.mesh.userData.aimRaise
      ) + breath * 0.4;
      e.mesh.userData.rightArm.rotation.y = THREE.MathUtils.lerp(0, -0.14, e.mesh.userData.aimRaise);
      e.mesh.userData.rightArm.rotation.z = THREE.MathUtils.lerp(0, -0.12, e.mesh.userData.aimRaise);

      e.mesh.userData.leftArm.rotation.x = THREE.MathUtils.lerp(
        -swing * 0.65,
        -Math.PI * 0.48,
        e.mesh.userData.aimRaise
      ) + breath * 0.4;
      e.mesh.userData.leftArm.rotation.y = THREE.MathUtils.lerp(0, 0.48, e.mesh.userData.aimRaise);
      e.mesh.userData.leftArm.rotation.z = THREE.MathUtils.lerp(0, -0.25, e.mesh.userData.aimRaise);

      if (e.mesh.userData.rightElbow && e.mesh.userData.leftElbow) {
        e.mesh.userData.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.22, -0.52, e.mesh.userData.aimRaise);
        e.mesh.userData.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.22, -0.36, e.mesh.userData.aimRaise);
      }

      if (e.gunRecoil > 0) {
        e.gunRecoil = Math.max(0, e.gunRecoil - dt * 0.55);
      }

      if (e.mesh.userData.aimGunPivot && e.mesh.userData.rightArm.parent) {
        e.mesh.userData.rightArm.parent.updateMatrixWorld(true);
        const worldPivotPos = new THREE.Vector3();
        e.mesh.userData.aimGunPivot.getWorldPosition(worldPivotPos);

        const shoulderSightAimPos = aimTargetPos.clone().add(new THREE.Vector3(0, 0.22, 0));
        const worldAimDir = shoulderSightAimPos.sub(worldPivotPos);
        if (worldAimDir.lengthSq() < 1e-6) {
          worldAimDir.set(0, 0, -1);
        } else {
          worldAimDir.normalize();
        }

        const parentQuatInv = e.mesh.userData.rightArm.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
        const localAimDir = worldAimDir.applyQuaternion(parentQuatInv).normalize();

        const baseAimQuat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, -1),
          localAimDir
        );
        const stanceOffset = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(0.04, -0.16, -0.05)
        );
        const aimQuat = baseAimQuat.multiply(stanceOffset);

        const idleGunQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.45, 0, 0));
        e.mesh.userData.aimGunPivot.quaternion.copy(idleGunQuat.slerp(aimQuat, e.mesh.userData.aimRaise));
      }

      if (e.mesh.userData.gun) {
        e.mesh.userData.gun.position.z = -0.24 + (e.gunRecoil || 0);
        e.mesh.userData.gun.rotation.x = (e.gunRecoil || 0) * 0.45;
      }

      if (e.mesh.userData.chestGroup) {
        e.mesh.userData.chestGroup.rotation.x = THREE.MathUtils.lerp(0.03, 0.11, e.mesh.userData.aimRaise) + breath;
      }

      if (e.mesh.userData.headGroup) {
        e.mesh.userData.headGroup.rotation.x = THREE.MathUtils.lerp(0, -0.08, e.mesh.userData.aimRaise) - breath * 0.5;
      }

      if (e.mesh.userData.rig) {
        const crouchDrop = THREE.MathUtils.lerp(0, -0.08, e.mesh.userData.aimRaise);
        e.mesh.userData.rig.position.y = crouchDrop + Math.abs(Math.cos(phase)) * 0.05 + breath * 0.35;
      }
    }

    if (dist > 3.5) {
      const step = toPlayer.clone().normalize().multiplyScalar(e.speed * dt);
      const nx = e.mesh.position.x + step.x;
      const nz = e.mesh.position.z + step.z;
      if (!collidesWithObstacles(nx, e.mesh.position.z, 0.85)) e.mesh.position.x = nx;
      if (!collidesWithObstacles(e.mesh.position.x, nz, 0.85)) e.mesh.position.z = nz;
    }

    if (dist < 1.7 && invulnTimer <= 0) {
      hp -= 15;
      invulnTimer = 0.55;
      playSound(100, "sawtooth", 0.16, 0.07);
    }

    if (e.shootCooldown <= 0) {
      e.shootCooldown = Math.max(1.0, 2.3 - wave * 0.08) + Math.random() * 0.6;
      e.raiseHoldTimer = 1.6;
      e.gunRecoil = 0.085;

      e.mesh.updateMatrixWorld(true);
      const origin = new THREE.Vector3();
      if (e.mesh.userData && e.mesh.userData.muzzlePoint) {
        e.mesh.userData.muzzlePoint.getWorldPosition(origin);
      } else {
        origin.set(e.mesh.position.x, e.mesh.position.y + 1.3, e.mesh.position.z);
      }

      const shotDir = aimTargetPos.clone().sub(origin);
      if (shotDir.lengthSq() < 1e-6) {
        shotDir.set(0, 0, -1);
      } else {
        shotDir.normalize();
      }
      spawnRayBullet(origin, shotDir, 22, false, 3.0);
    }
  }

  updateHud();
  if (hp <= 0) endGame();
}

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt, now);
  renderer.render(scene, camera);
}

window.addEventListener("keydown", (e) => { keys[e.code] = true; });
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

window.addEventListener("mousemove", (e) => {
  if (!pointerLocked) return;
  yaw -= e.movementX * 0.0022;
  pitch -= e.movementY * 0.0022;
  pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch));
  camera.rotation.set(pitch, yaw, 0);
});

window.addEventListener("mousedown", (e) => { if (e.button === 0) mouseDown = true; });
window.addEventListener("mouseup", () => { mouseDown = false; });

document.addEventListener("pointerlockchange", () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
  if (!pointerLocked && gameRunning && hp > 0) {
    startOverlay.classList.remove("hidden");
  } else if (pointerLocked && gameRunning) {
    startOverlay.classList.add("hidden");
  }
});

startBtn.addEventListener("click", () => {
  if (gameRunning && hp > 0) {
    renderer.domElement.requestPointerLock();
  } else {
    resetGame();
  }
});
restartBtn.addEventListener("click", resetGame);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

camera.position.set(0, PLAYER_HEIGHT, 14);
animate(performance.now());
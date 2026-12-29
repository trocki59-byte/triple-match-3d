import * as THREE from 'three';
import { ITEM_CATALOG, createItemMesh } from './models.js';
import { sound } from './audio.js';

const STORAGE_KEY = 'triple_match_3d_progress_v1';
const MAX_TRAY_SLOTS = 7;
const SLOT_SPACING = 1.24;
const TRAY_Z = 4.55;
const TRAY_Y = 0.42;

const ARENA_BOUNDS = {
  minX: -4.15,
  maxX: 4.15,
  minZ: -3.75,
  maxZ: 2.65,
};

const LEVEL_CONFIGS = [
  { types: 6, setsPerType: 1, time: 110 },
  { types: 8, setsPerType: 1, time: 125 },
  { types: 10, setsPerType: 1, time: 140 },
  { types: 11, setsPerType: 1, time: 150 },
  { types: 12, setsPerType: 1, time: 160 },
  { types: 13, setsPerType: 1, time: 170 },
  { types: 14, setsPerType: 1, time: 180 },
  { types: 15, setsPerType: 1, time: 190 },
  { types: 16, setsPerType: 1, time: 205 },
  { types: 16, setsPerType: 1, extraSets: 3, time: 225 },
];

function getLevelConfig(level) {
  if (level <= LEVEL_CONFIGS.length) {
    return LEVEL_CONFIGS[level - 1];
  }
  const extra = Math.min(8, 3 + (level - LEVEL_CONFIGS.length));
  return {
    types: 16,
    setsPerType: 1,
    extraSets: extra,
    time: Math.max(195, 240 - (level - 10) * 5),
  };
}

function getSlotPosition(slotIdx) {
  const x = (slotIdx - (MAX_TRAY_SLOTS - 1) / 2) * SLOT_SPACING;
  return new THREE.Vector3(x, TRAY_Y + 0.32, TRAY_Z);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export class TripleMatchGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ui = this.bindUI();
    this.progress = this.loadProgress();

    this.state = 'menu'; // menu | playing | paused | win | lose
    this.level = this.progress.unlockedLevel;
    this.score = 0;
    this.timeLeft = 120;
    this.levelDuration = 120;
    this.freezeRemaining = 0;

    this.combo = 0;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.comboDuration = 4.6;

    this.boosters = { undo: 3, magnet: 3, shuffle: 3, freeze: 2 };

    this.nextUid = 1;
    this.arenaItems = [];
    this.trayItems = [];
    this.undoAnimations = [];
    this.mergeGroups = [];
    this.particles = [];
    this.hoveredItem = null;

    this.pointerNDC = new THREE.Vector2(-10, -10);
    this.pointerClient = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = null;

    this.initScene();
    this.buildBoardAndTray();
    this.setupEvents();
    this.refreshStartModal();
    this.spawnDemoPile();

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  bindUI() {
    return {
      level: document.getElementById('hud-level'),
      remaining: document.getElementById('hud-remaining'),
      timer: document.getElementById('hud-timer'),
      timerPill: document.getElementById('timer-pill'),
      timerIcon: document.getElementById('timer-icon'),
      score: document.getElementById('hud-score'),
      comboWrap: document.getElementById('combo-wrap'),
      comboText: document.getElementById('combo-text'),
      comboFill: document.getElementById('combo-bar-fill'),
      dangerBanner: document.getElementById('danger-banner'),
      freezeOverlay: document.getElementById('freeze-overlay'),
      floatingLayer: document.getElementById('floating-layer'),
      hoverPill: document.getElementById('hover-pill'),

      btnSound: document.getElementById('btn-sound'),
      btnPause: document.getElementById('btn-pause'),

      boosterBtns: {
        undo: document.getElementById('booster-undo'),
        magnet: document.getElementById('booster-magnet'),
        shuffle: document.getElementById('booster-shuffle'),
        freeze: document.getElementById('booster-freeze'),
      },
      boosterCounts: {
        undo: document.getElementById('count-undo'),
        magnet: document.getElementById('count-magnet'),
        shuffle: document.getElementById('count-shuffle'),
        freeze: document.getElementById('count-freeze'),
      },

      modalStart: document.getElementById('modal-start'),
      startBestScore: document.getElementById('start-best-score'),
      startUnlocked: document.getElementById('start-unlocked-level'),
      levelSelect: document.getElementById('level-select'),
      btnPlay: document.getElementById('btn-play'),

      modalPause: document.getElementById('modal-pause'),
      pauseLevel: document.getElementById('pause-level'),
      btnResume: document.getElementById('btn-resume'),
      btnRestartPause: document.getElementById('btn-restart-pause'),
      btnHomePause: document.getElementById('btn-home-pause'),

      modalWin: document.getElementById('modal-win'),
      winLevel: document.getElementById('win-level'),
      winStars: document.getElementById('win-stars'),
      winScore: document.getElementById('win-score'),
      winTimeBonus: document.getElementById('win-time-bonus'),
      winMaxCombo: document.getElementById('win-max-combo'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnReplayWin: document.getElementById('btn-replay-win'),

      modalLose: document.getElementById('modal-lose'),
      loseReasonBadge: document.getElementById('lose-reason-badge'),
      loseTitle: document.getElementById('lose-title'),
      loseSubtitle: document.getElementById('lose-subtitle'),
      loseScore: document.getElementById('lose-score'),
      loseRemaining: document.getElementById('lose-remaining'),
      btnRetry: document.getElementById('btn-retry'),
      btnHomeLose: document.getElementById('btn-home-lose'),
    };
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
          bestScore: Math.max(0, Number(parsed.bestScore) || 0),
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { unlockedLevel: 1, bestScore: 0 };
  }

  saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // Ignore storage errors
    }
  }

  initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 80);

    // Warm studio lighting
    const hemi = new THREE.HemisphereLight(0xfffaf2, 0xc7d2fe, 0.95);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 1.35);
    key.position.set(6, 16, 8);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 36;
    const d = 8.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xc4b5fd, 0.55);
    rim.position.set(-8, 9, -8);
    this.scene.add(rim);

    // Hover ring highlight
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.72, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff9f1c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    this.handleResize();
  }

  buildBoardAndTray() {
    // Main play board floor
    const boardGroup = new THREE.Group();

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ee,
      roughness: 0.72,
      metalness: 0.02,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.4, 7.6), floorMat);
    floor.position.set(0, -0.2, -0.55);
    floor.receiveShadow = true;
    boardGroup.add(floor);

    // Subtle checkered inner mat
    const matCanvas = document.createElement('canvas');
    matCanvas.width = 256;
    matCanvas.height = 256;
    const ctx = matCanvas.getContext('2d');
    ctx.fillStyle = '#fff5e6';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f8ead5';
    const tile = 32;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillRect(x * tile, y * tile, tile, tile);
        }
      }
    }
    const matTex = new THREE.CanvasTexture(matCanvas);
    matTex.colorSpace = THREE.SRGBColorSpace;
    matTex.wrapS = THREE.RepeatWrapping;
    matTex.wrapT = THREE.RepeatWrapping;
    matTex.repeat.set(2, 2);

    const innerMat = new THREE.Mesh(
      new THREE.PlaneGeometry(8.9, 6.9),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.8 })
    );
    innerMat.rotation.x = -Math.PI / 2;
    innerMat.position.set(0, 0.006, -0.55);
    innerMat.receiveShadow = true;
    boardGroup.add(innerMat);

    // Warm wooden frame borders
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xd99b66,
      roughness: 0.5,
      metalness: 0.05,
    });

    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.65, 0.46), woodMat);
    wallBack.position.set(0, 0.14, -4.45);
    wallBack.castShadow = true;
    wallBack.receiveShadow = true;

    const wallFront = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.48, 0.42), woodMat);
    wallFront.position.set(0, 0.06, 3.35);
    wallFront.castShadow = true;
    wallFront.receiveShadow = true;

    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 8.2), woodMat);
    wallLeft.position.set(-4.82, 0.12, -0.55);
    wallLeft.castShadow = true;
    wallLeft.receiveShadow = true;

    const wallRight = wallLeft.clone();
    wallRight.position.x = 4.82;

    boardGroup.add(wallBack, wallFront, wallLeft, wallRight);
    this.scene.add(boardGroup);

    // 3D 7-Slot Match Tray
    const trayGroup = new THREE.Group();
    const trayBase = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.42, 1.62),
      new THREE.MeshStandardMaterial({
        color: 0x6c5ce7,
        roughness: 0.34,
        metalness: 0.08,
      })
    );
    trayBase.position.set(0, 0.18, TRAY_Z);
    trayBase.castShadow = true;
    trayBase.receiveShadow = true;
    trayGroup.add(trayBase);

    const trayRim = new THREE.Mesh(
      new THREE.BoxGeometry(9.84, 0.18, 1.82),
      new THREE.MeshStandardMaterial({
        color: 0x4f46e5,
        roughness: 0.36,
      })
    );
    trayRim.position.set(0, 0.05, TRAY_Z);
    trayRim.receiveShadow = true;
    trayGroup.add(trayRim);

    this.slotMeshes = [];
    for (let i = 0; i < MAX_TRAY_SLOTS; i++) {
      const pos = getSlotPosition(i);
      const slotMat = new THREE.MeshStandardMaterial({
        color: 0xf4f2ff,
        roughness: 0.45,
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.18), slotMat);
      pad.position.set(pos.x, TRAY_Y - 0.01, TRAY_Z);
      pad.receiveShadow = true;
      trayGroup.add(pad);
      this.slotMeshes.push(pad);
    }

    this.scene.add(trayGroup);
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;

    const aspect = w / h;
    // Compute distance so full board + 7-slot tray fit neatly on desktop & mobile portrait
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTanV = Math.tan(vFovRad / 2);

    const neededWidth = 11.2;
    const neededHeight = 12.8;

    const distForH = neededHeight / 2 / halfTanV;
    const distForW = neededWidth / 2 / (halfTanV * Math.max(aspect, 0.45));
    const dist = Math.max(distForH, distForW);

    const targetZ = aspect < 0.8 ? 1.25 : 1.55;
    const pitch = aspect < 0.8 ? 0.94 : 0.9; // radians from horizontal
    this.camera.position.set(
      0,
      Math.sin(pitch) * dist,
      targetZ + Math.cos(pitch) * dist
    );
    this.camera.lookAt(0, 0.15, targetZ);
    this.camera.updateProjectionMatrix();
  }

  setupEvents() {
    window.addEventListener('resize', () => this.handleResize());

    this.canvas.addEventListener('pointermove', (e) => {
      this.updatePointer(e);
      if (this.state === 'playing') {
        this.updateHover();
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.updatePointer(e);
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.state !== 'playing' || !this.pointerDownPos) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      this.pointerDownPos = null;
      if (Math.hypot(dx, dy) > 26) return;

      this.updatePointer(e);
      const hit = this.pickArenaItem();
      if (hit) {
        this.selectArenaItem(hit);
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.clearHover();
    });

    // HUD buttons
    this.ui.btnSound.addEventListener('click', () => {
      const muted = sound.toggleMute();
      this.ui.btnSound.textContent = muted ? '🔇' : '🔊';
    });

    this.ui.btnPause.addEventListener('click', () => {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.clearHover();
        this.ui.pauseLevel.textContent = String(this.level);
        this.ui.modalPause.classList.remove('hidden');
      }
    });

    // Booster buttons
    this.ui.boosterBtns.undo.addEventListener('click', () => this.useUndo());
    this.ui.boosterBtns.magnet.addEventListener('click', () => this.useMagnet());
    this.ui.boosterBtns.shuffle.addEventListener('click', () => this.useShuffle());
    this.ui.boosterBtns.freeze.addEventListener('click', () => this.useFreeze());

    // Modals
    this.ui.btnPlay.addEventListener('click', () => {
      sound.ensureContext();
      const chosen = Number(this.ui.levelSelect.value) || 1;
      this.ui.modalStart.classList.add('hidden');
      this.startLevel(chosen, true);
    });

    this.ui.btnResume.addEventListener('click', () => {
      this.ui.modalPause.classList.add('hidden');
      this.state = 'playing';
      this.clock.getDelta();
    });

    this.ui.btnRestartPause.addEventListener('click', () => {
      this.ui.modalPause.classList.add('hidden');
      this.startLevel(this.level, false);
    });

    this.ui.btnHomePause.addEventListener('click', () => {
      this.ui.modalPause.classList.add('hidden');
      this.returnToMenu();
    });

    this.ui.btnNextLevel.addEventListener('click', () => {
      this.ui.modalWin.classList.add('hidden');
      this.startLevel(this.level + 1, false);
    });

    this.ui.btnReplayWin.addEventListener('click', () => {
      this.ui.modalWin.classList.add('hidden');
      this.startLevel(this.level, false);
    });

    this.ui.btnRetry.addEventListener('click', () => {
      this.ui.modalLose.classList.add('hidden');
      this.startLevel(this.level, false);
    });

    this.ui.btnHomeLose.addEventListener('click', () => {
      this.ui.modalLose.classList.add('hidden');
      this.returnToMenu();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.state !== 'playing') return;
      if (e.key === 'z' || e.key === 'Z') this.useUndo();
      else if (e.key === 'm' || e.key === 'M') this.useMagnet();
      else if (e.key === 's' || e.key === 'S') this.useShuffle();
      else if (e.key === 'f' || e.key === 'F') this.useFreeze();
      else if (e.key === 'Escape') {
        this.state = 'paused';
        this.clearHover();
        this.ui.pauseLevel.textContent = String(this.level);
        this.ui.modalPause.classList.remove('hidden');
      }
    });
  }

  refreshStartModal() {
    this.ui.startBestScore.textContent = String(this.progress.bestScore);
    this.ui.startUnlocked.textContent = String(this.progress.unlockedLevel);

    const select = this.ui.levelSelect;
    select.innerHTML = '';
    const maxOption = Math.max(this.progress.unlockedLevel, 1);
    for (let i = 1; i <= maxOption; i++) {
      const cfg = getLevelConfig(i);
      const count = (cfg.types * cfg.setsPerType + (cfg.extraSets || 0)) * 3;
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `Seviye ${i} (${count} nesne)`;
      if (i === this.progress.unlockedLevel) opt.selected = true;
      select.appendChild(opt);
    }
  }

  returnToMenu() {
    this.state = 'menu';
    this.clearHover();
    this.ui.freezeOverlay.classList.add('hidden');
    this.ui.dangerBanner.classList.add('hidden');
    this.refreshStartModal();
    this.ui.modalStart.classList.remove('hidden');
  }

  clearSceneItems() {
    for (const item of this.arenaItems) this.scene.remove(item.mesh);
    for (const item of this.trayItems) this.scene.remove(item.mesh);
    for (const item of this.undoAnimations) this.scene.remove(item.mesh);
    for (const grp of this.mergeGroups) {
      for (const item of grp.items) this.scene.remove(item.mesh);
    }
    for (const p of this.particles) this.scene.remove(p.mesh);

    this.arenaItems = [];
    this.trayItems = [];
    this.undoAnimations = [];
    this.mergeGroups = [];
    this.particles = [];
    this.clearHover();
  }

  spawnDemoPile() {
    this.clearSceneItems();
    const types = ITEM_CATALOG.slice(0, 7);
    types.forEach((def, idx) => {
      for (let c = 0; c < 3; c++) {
        this.spawnSingleArenaItem(def, idx * 3 + c, 21);
      }
    });
    this.updateHUD();
  }

  startLevel(levelNum, resetScore) {
    this.clearSceneItems();
    this.level = levelNum;
    const cfg = getLevelConfig(levelNum);

    if (resetScore) {
      this.score = 0;
      this.boosters = { undo: 3, magnet: 3, shuffle: 3, freeze: 2 };
    }

    this.levelDuration = cfg.time;
    this.timeLeft = cfg.time;
    this.freezeRemaining = 0;
    this.combo = 0;
    this.maxCombo = 1;
    this.comboTimer = 0;

    // Pick shuffled item types for variety
    const pool = [...ITEM_CATALOG];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, cfg.types);

    const spawnList = [];
    for (const def of chosen) {
      for (let s = 0; s < cfg.setsPerType * 3; s++) {
        spawnList.push(def);
      }
    }
    if (cfg.extraSets) {
      for (let e = 0; e < cfg.extraSets; e++) {
        const def = chosen[e % chosen.length];
        spawnList.push(def, def, def);
      }
    }

    // Shuffle spawn order so identical items are mixed naturally
    for (let i = spawnList.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [spawnList[i], spawnList[j]] = [spawnList[j], spawnList[i]];
    }

    spawnList.forEach((def, idx) => {
      this.spawnSingleArenaItem(def, idx, spawnList.length);
    });

    this.state = 'playing';
    this.ui.freezeOverlay.classList.add('hidden');
    this.ui.dangerBanner.classList.add('hidden');
    this.updateHUD();
    this.clock.getDelta();
  }

  spawnSingleArenaItem(def, index, total) {
    const mesh = createItemMesh(def.id);
    const radius = 0.56;

    // Distribute in layers inside the board so they tumble into a natural 3D pile
    const layer = Math.floor(index / 14);
    const angle = index * 2.39996 + Math.random() * 0.4;
    const spread = Math.min(1, Math.sqrt((index % 14) / 14));
    const rx = (Math.cos(angle) * spread * 3.25) + (Math.random() - 0.5) * 0.7;
    const rz = -0.55 + (Math.sin(angle) * spread * 2.45) + (Math.random() - 0.5) * 0.6;
    const y = 1.6 + layer * 1.15 + Math.random() * 0.85;

    const pos = new THREE.Vector3(
      THREE.MathUtils.clamp(rx, ARENA_BOUNDS.minX + radius, ARENA_BOUNDS.maxX - radius),
      y,
      THREE.MathUtils.clamp(rz, ARENA_BOUNDS.minZ + radius, ARENA_BOUNDS.maxZ - radius)
    );

    mesh.position.copy(pos);
    mesh.rotation.set(
      (Math.random() - 0.5) * 0.9,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.9
    );

    const uid = this.nextUid++;
    mesh.userData.uid = uid;
    mesh.traverse((child) => {
      if (child.isMesh) child.userData.uid = uid;
    });

    this.scene.add(mesh);

    this.arenaItems.push({
      uid,
      typeId: def.id,
      label: def.label,
      accent: def.accent,
      mesh,
      radius,
      pos,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, -1.5, (Math.random() - 0.5) * 1.2),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 2.5
      ),
      baseScale: 1.06,
      hoverMix: 0,
    });
  }

  updatePointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerClient.x = e.clientX;
    this.pointerClient.y = e.clientY;
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  pickArenaItem() {
    if (this.arenaItems.length === 0) return null;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const meshes = this.arenaItems.map((it) => it.mesh);
    const hits = this.raycaster.intersectObjects(meshes, true);

    if (hits.length > 0) {
      const uid = hits[0].object.userData.uid;
      return this.arenaItems.find((it) => it.uid === uid) || null;
    }

    // Fallback: closest item center to ray for effortless picking of donuts/mugs/stars
    let closest = null;
    let bestScore = Infinity;
    const tempVec = new THREE.Vector3();
    for (const item of this.arenaItems) {
      const distToRay = this.raycaster.ray.distanceToPoint(item.pos);
      if (distToRay < item.radius * 1.05) {
        const camDist = tempVec.copy(item.pos).distanceTo(this.camera.position);
        const score = camDist + distToRay * 2;
        if (score < bestScore) {
          bestScore = score;
          closest = item;
        }
      }
    }
    return closest;
  }

  updateHover() {
    const hit = this.pickArenaItem();
    if (hit !== this.hoveredItem) {
      this.hoveredItem = hit;
    }
    if (hit) {
      this.canvas.style.cursor = 'pointer';
      this.hoverRing.visible = true;
      this.hoverRing.position.set(hit.pos.x, Math.max(0.04, hit.pos.y - hit.radius * 0.72), hit.pos.z);

      this.ui.hoverPill.textContent = hit.label;
      this.ui.hoverPill.style.left = `${this.pointerClient.x}px`;
      this.ui.hoverPill.style.top = `${this.pointerClient.y - 10}px`;
      this.ui.hoverPill.classList.remove('hidden');
    } else {
      this.clearHover();
    }
  }

  clearHover() {
    this.hoveredItem = null;
    this.hoverRing.visible = false;
    this.canvas.style.cursor = 'default';
    this.ui.hoverPill.classList.add('hidden');
  }

  getActiveTrayItems() {
    return this.trayItems.filter((it) => !it.matched);
  }

  selectArenaItem(item) {
    const activeCount = this.getActiveTrayItems().length;
    if (activeCount >= MAX_TRAY_SLOTS) return;

    const idx = this.arenaItems.indexOf(item);
    if (idx === -1) return;
    this.arenaItems.splice(idx, 1);

    // Wake up nearby stacked items so they settle down smoothly
    for (const other of this.arenaItems) {
      if (other.pos.distanceTo(item.pos) < 2.2) {
        other.vel.y -= 0.4;
      }
    }

    if (this.hoveredItem === item) {
      this.clearHover();
    }

    sound.playPick();
    this.insertIntoTray(item);
    this.updateHUD();
  }

  insertIntoTray(item) {
    // Find insertion index right next to existing matching items
    let insertAt = this.trayItems.length;
    for (let i = this.trayItems.length - 1; i >= 0; i--) {
      if (this.trayItems[i].typeId === item.typeId && !this.trayItems[i].matched) {
        insertAt = i + 1;
        break;
      }
    }

    const startPos = item.mesh.position.clone();
    const startQuat = item.mesh.quaternion.clone();

    const trayEntry = {
      uid: item.uid,
      typeId: item.typeId,
      label: item.label,
      accent: item.accent,
      mesh: item.mesh,
      radius: item.radius,
      startPos,
      startQuat,
      targetPos: getSlotPosition(Math.min(insertAt, MAX_TRAY_SLOTS - 1)),
      targetQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.25, 0)),
      flyT: 0,
      flyDuration: 0.28,
      landed: false,
      matched: false,
      matchGroupId: null,
      originPos: item.pos.clone(),
    };

    this.trayItems.splice(insertAt, 0, trayEntry);
    this.recomputeTrayTargets();

    // Check if this forms a triple match
    const sameType = this.trayItems.filter(
      (entry) => entry.typeId === item.typeId && !entry.matched
    );
    if (sameType.length >= 3) {
      const triple = sameType.slice(0, 3);
      const groupId = this.nextUid++;
      triple.forEach((entry) => {
        entry.matched = true;
        entry.matchGroupId = groupId;
      });
    }
  }

  recomputeTrayTargets() {
    let slotIdx = 0;
    for (const entry of this.trayItems) {
      const clampedIdx = Math.min(slotIdx, MAX_TRAY_SLOTS - 1);
      entry.targetPos = getSlotPosition(clampedIdx);
      slotIdx++;
    }
  }

  triggerMergeGroup(groupId) {
    const members = this.trayItems.filter((it) => it.matchGroupId === groupId);
    if (members.length !== 3) return;

    // Remove from tray immediately so remaining items slide left cleanly
    this.trayItems = this.trayItems.filter((it) => it.matchGroupId !== groupId);
    this.recomputeTrayTargets();

    const center = new THREE.Vector3();
    members.forEach((m) => center.add(m.mesh.position));
    center.divideScalar(3);
    center.y += 0.35;

    this.mergeGroups.push({
      items: members,
      center,
      t: 0,
      duration: 0.26,
      accent: members[0].accent,
    });

    // Update combo & score
    if (this.comboTimer > 0) {
      this.combo += 1;
    } else {
      this.combo = 1;
    }
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = this.comboDuration;

    const gained = 30 * this.combo;
    this.score += gained;
    sound.playMatch(this.combo);

    this.spawnFloatingText(
      center,
      this.combo > 1 ? `+${gained}  KOMBO x${this.combo}!` : `+${gained}`,
      this.combo > 1 ? 'combo' : ''
    );

    this.updateHUD();
  }

  spawnParticles(worldPos, colorHex) {
    const count = 16;
    const baseColor = new THREE.Color(colorHex);
    const goldColor = new THREE.Color(0xffd166);

    for (let i = 0; i < count; i++) {
      const isStar = i % 3 === 0;
      const geo = isStar
        ? new THREE.OctahedronGeometry(0.11, 0)
        : new THREE.SphereGeometry(0.085, 8, 8);
      const col = isStar ? goldColor : baseColor.clone().offsetHSL((Math.random() - 0.5) * 0.1, 0.1, 0.1);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.35,
          roughness: 0.3,
        })
      );
      mesh.position.copy(worldPos);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.4 + Math.random() * 3.6;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          3.2 + Math.random() * 3.4,
          Math.sin(angle) * speed
        ),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
      });
    }
  }

  spawnFloatingText(worldPos, text, variant = '') {
    const projected = worldPos.clone().project(this.camera);
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;

    const el = document.createElement('div');
    el.className = `float-pop ${variant}`.trim();
    el.textContent = text;
    el.style.left = `${THREE.MathUtils.clamp(x, 70, window.innerWidth - 70)}px`;
    el.style.top = `${THREE.MathUtils.clamp(y, 90, window.innerHeight - 100)}px`;
    this.ui.floatingLayer.appendChild(el);

    setTimeout(() => {
      el.remove();
    }, 1080);
  }

  // Boosters
  useUndo() {
    if (this.state !== 'playing' || this.boosters.undo <= 0) return;

    // Find last unmatched item in tray
    let targetIdx = -1;
    for (let i = this.trayItems.length - 1; i >= 0; i--) {
      if (!this.trayItems[i].matched) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx === -1) {
      this.spawnFloatingText(new THREE.Vector3(0, 1, 2), 'Tepsi zaten boş!', 'info');
      return;
    }

    this.boosters.undo -= 1;
    const [entry] = this.trayItems.splice(targetIdx, 1);
    this.recomputeTrayTargets();
    sound.playUndo();

    const returnPos = entry.originPos.clone();
    returnPos.y = Math.max(returnPos.y, 2.2);

    this.undoAnimations.push({
      entry,
      mesh: entry.mesh,
      startPos: entry.mesh.position.clone(),
      endPos: returnPos,
      t: 0,
      duration: 0.28,
    });

    this.updateHUD();
  }

  useMagnet() {
    if (this.state !== 'playing' || this.boosters.magnet <= 0) return;

    const activeTray = this.getActiveTrayItems();
    // Choose a type that already has the most items in the tray (to free slots!),
    // otherwise pick the first available type in the arena.
    const counts = new Map();
    for (const t of activeTray) {
      counts.set(t.typeId, (counts.get(t.typeId) || 0) + 1);
    }

    let chosenType = null;
    let bestTrayCount = 0;
    for (const [typeId, cnt] of counts.entries()) {
      const needed = 3 - cnt;
      const inArena = this.arenaItems.filter((a) => a.typeId === typeId).length;
      if (inArena >= needed && cnt > bestTrayCount) {
        bestTrayCount = cnt;
        chosenType = typeId;
      }
    }

    if (!chosenType) {
      // Find any type with 3 items in arena if we have at least 3 free slots or enough room
      const arenaCounts = new Map();
      for (const a of this.arenaItems) {
        arenaCounts.set(a.typeId, (arenaCounts.get(a.typeId) || 0) + 1);
      }
      for (const [typeId, cnt] of arenaCounts.entries()) {
        if (cnt >= 3) {
          chosenType = typeId;
          break;
        }
      }
    }

    if (!chosenType) return;

    const inTray = activeTray.filter((t) => t.typeId === chosenType).slice(0, 2);
    const needFromArena = 3 - inTray.length;

    // Make sure tray won't overflow during pull
    if (activeTray.length + needFromArena > MAX_TRAY_SLOTS && inTray.length === 0) {
      // Pull directly from arena and burst them in midair!
      const arenaTriples = this.arenaItems.filter((a) => a.typeId === chosenType).slice(0, 3);
      if (arenaTriples.length < 3) return;

      this.boosters.magnet -= 1;
      sound.playMagnet();

      arenaTriples.forEach((a) => {
        const idx = this.arenaItems.indexOf(a);
        if (idx !== -1) this.arenaItems.splice(idx, 1);
      });

      const center = new THREE.Vector3(0, 2.2, 0);
      this.mergeGroups.push({
        items: arenaTriples.map((a) => ({ mesh: a.mesh, accent: a.accent })),
        center,
        t: 0,
        duration: 0.34,
        accent: arenaTriples[0].accent,
      });

      this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.comboTimer = this.comboDuration;
      const gained = 30 * this.combo;
      this.score += gained;
      this.spawnFloatingText(center, `🧲 +${gained}`, 'combo');
      this.updateHUD();
      return;
    }

    const toPull = this.arenaItems.filter((a) => a.typeId === chosenType).slice(0, needFromArena);
    if (toPull.length < needFromArena) return;

    this.boosters.magnet -= 1;
    sound.playMagnet();

    for (const item of toPull) {
      const idx = this.arenaItems.indexOf(item);
      if (idx !== -1) this.arenaItems.splice(idx, 1);
      this.insertIntoTray(item);
    }

    this.spawnFloatingText(new THREE.Vector3(0, 2.2, 1.2), '🧲 Mıknatıs!', 'info');
    this.updateHUD();
  }

  useShuffle() {
    if (this.state !== 'playing' || this.boosters.shuffle <= 0 || this.arenaItems.length < 2) {
      return;
    }

    this.boosters.shuffle -= 1;
    sound.playShuffle();

    for (const item of this.arenaItems) {
      const angle = Math.random() * Math.PI * 2;
      item.vel.set(
        Math.cos(angle) * (4.5 + Math.random() * 4.5),
        7.5 + Math.random() * 4.5,
        Math.sin(angle) * (4.5 + Math.random() * 4.5)
      );
      item.angVel.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
    }

    this.spawnFloatingText(new THREE.Vector3(0, 2.0, -0.5), '🌪️ Karıştırıldı!', 'info');
    this.updateHUD();
  }

  useFreeze() {
    if (this.state !== 'playing' || this.boosters.freeze <= 0) return;

    this.boosters.freeze -= 1;
    this.freezeRemaining = 15;
    sound.playFreeze();
    this.ui.freezeOverlay.classList.remove('hidden');
    this.spawnFloatingText(new THREE.Vector3(0, 2.4, -0.8), '❄️ 15 sn Donduruldu!', 'info');
    this.updateHUD();
  }

  // Physics & animation step
  stepPhysics(dt) {
    const substeps = 2;
    const h = dt / substeps;
    const gravity = 28;

    for (let s = 0; s < substeps; s++) {
      for (const item of this.arenaItems) {
        item.vel.y -= gravity * h;
        item.pos.addScaledVector(item.vel, h);

        // Floor bounce & friction
        if (item.pos.y < item.radius) {
          item.pos.y = item.radius;
          if (item.vel.y < -0.8) {
            item.vel.y = -item.vel.y * 0.16;
          } else {
            item.vel.y = 0;
          }
          item.vel.x *= 0.84;
          item.vel.z *= 0.84;
          item.angVel.multiplyScalar(0.84);
        }

        // Wall containment
        const minX = ARENA_BOUNDS.minX + item.radius;
        const maxX = ARENA_BOUNDS.maxX - item.radius;
        const minZ = ARENA_BOUNDS.minZ + item.radius;
        const maxZ = ARENA_BOUNDS.maxZ - item.radius;

        if (item.pos.x < minX) {
          item.pos.x = minX;
          item.vel.x = Math.abs(item.vel.x) * 0.28;
        } else if (item.pos.x > maxX) {
          item.pos.x = maxX;
          item.vel.x = -Math.abs(item.vel.x) * 0.28;
        }

        if (item.pos.z < minZ) {
          item.pos.z = minZ;
          item.vel.z = Math.abs(item.vel.z) * 0.28;
        } else if (item.pos.z > maxZ) {
          item.pos.z = maxZ;
          item.vel.z = -Math.abs(item.vel.z) * 0.28;
        }
      }

      // Pairwise sphere collision for natural 3D piling
      const n = this.arenaItems.length;
      for (let i = 0; i < n; i++) {
        const a = this.arenaItems[i];
        for (let j = i + 1; j < n; j++) {
          const b = this.arenaItems[j];
          const dx = b.pos.x - a.pos.x;
          const dy = b.pos.y - a.pos.y;
          const dz = b.pos.z - a.pos.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          const minDist = (a.radius + b.radius) * 0.96;

          if (distSq < minDist * minDist) {
            let dist = Math.sqrt(distSq);
            let nx, ny, nz;
            if (dist < 0.0001) {
              nx = 0.7;
              ny = 0.5;
              nz = 0.5;
              dist = 0.0001;
            } else {
              nx = dx / dist;
              ny = dy / dist;
              nz = dz / dist;
            }

            const overlap = (minDist - dist) * 0.52;
            a.pos.x -= nx * overlap;
            a.pos.y = Math.max(a.radius, a.pos.y - ny * overlap);
            a.pos.z -= nz * overlap;

            b.pos.x += nx * overlap;
            b.pos.y = Math.max(b.radius, b.pos.y + ny * overlap);
            b.pos.z += nz * overlap;

            // Relative velocity along normal
            const rvx = b.vel.x - a.vel.x;
            const rvy = b.vel.y - a.vel.y;
            const rvz = b.vel.z - a.vel.z;
            const velAlongNormal = rvx * nx + rvy * ny + rvz * nz;

            if (velAlongNormal < 0) {
              const jImpulse = -0.58 * velAlongNormal;
              a.vel.x -= nx * jImpulse;
              a.vel.y -= ny * jImpulse;
              a.vel.z -= nz * jImpulse;
              b.vel.x += nx * jImpulse;
              b.vel.y += ny * jImpulse;
              b.vel.z += nz * jImpulse;
            }
          }
        }
      }
    }

    // Sync meshes and gentle hover lift
    for (const item of this.arenaItems) {
      item.vel.multiplyScalar(0.992);
      item.angVel.multiplyScalar(0.93);

      const speed = item.vel.length();
      if (speed < 0.04) item.vel.set(0, 0, 0);
      if (item.angVel.length() < 0.04) item.angVel.set(0, 0, 0);

      item.mesh.rotation.x += item.angVel.x * dt;
      item.mesh.rotation.y += item.angVel.y * dt;
      item.mesh.rotation.z += item.angVel.z * dt;

      const isHover = item === this.hoveredItem;
      item.hoverMix += ((isHover ? 1 : 0) - item.hoverMix) * Math.min(1, dt * 16);

      item.mesh.position.set(item.pos.x, item.pos.y + item.hoverMix * 0.24, item.pos.z);
      const s = item.baseScale * (1 + item.hoverMix * 0.14);
      item.mesh.scale.setScalar(s);
    }
  }

  stepTrayAndAnimations(dt) {
    // 1. Update tray flights & smooth slot sliding
    const readyGroups = new Set();

    for (const entry of this.trayItems) {
      if (!entry.landed) {
        entry.flyT = Math.min(1, entry.flyT + dt / entry.flyDuration);
        const eased = easeOutCubic(entry.flyT);
        entry.mesh.position.lerpVectors(entry.startPos, entry.targetPos, eased);
        // Parabolic lift arc
        entry.mesh.position.y += Math.sin(entry.flyT * Math.PI) * 2.15;
        entry.mesh.quaternion.slerpQuaternions(entry.startQuat, entry.targetQuat, eased);

        const scale = THREE.MathUtils.lerp(1.12, 0.86, eased);
        entry.mesh.scale.setScalar(scale);

        if (entry.flyT >= 1) {
          entry.landed = true;
          sound.playSlotLand();
        }
      } else {
        entry.mesh.position.lerp(entry.targetPos, Math.min(1, dt * 16));
        entry.mesh.quaternion.slerp(entry.targetQuat, Math.min(1, dt * 14));
        entry.mesh.scale.lerp(new THREE.Vector3(0.86, 0.86, 0.86), Math.min(1, dt * 14));
      }

      if (entry.matched && entry.matchGroupId) {
        readyGroups.add(entry.matchGroupId);
      }
    }

    // Trigger merge when all 3 items of a reserved match have landed
    for (const groupId of readyGroups) {
      const members = this.trayItems.filter((it) => it.matchGroupId === groupId);
      if (members.length === 3 && members.every((m) => m.landed)) {
        this.triggerMergeGroup(groupId);
      }
    }

    // 2. Update merge & burst animations
    for (let i = this.mergeGroups.length - 1; i >= 0; i--) {
      const grp = this.mergeGroups[i];
      grp.t += dt / grp.duration;
      const t = Math.min(1, grp.t);

      for (const member of grp.items) {
        member.mesh.position.lerp(grp.center, Math.min(1, dt * 18));
        member.mesh.rotation.y += dt * 12;
        const popScale = t < 0.45 ? 0.86 + t * 0.6 : Math.max(0.01, (1 - t) * 1.9);
        member.mesh.scale.setScalar(popScale);
      }

      if (grp.t >= 1) {
        this.spawnParticles(grp.center, grp.accent);
        for (const member of grp.items) {
          this.scene.remove(member.mesh);
        }
        this.mergeGroups.splice(i, 1);
      }
    }

    // 3. Update undo return flights
    for (let i = this.undoAnimations.length - 1; i >= 0; i--) {
      const u = this.undoAnimations[i];
      u.t += dt / u.duration;
      const t = Math.min(1, u.t);
      const eased = easeOutBack(t);
      u.mesh.position.lerpVectors(u.startPos, u.endPos, Math.min(1, eased));
      u.mesh.position.y += Math.sin(t * Math.PI) * 1.8;
      u.mesh.scale.setScalar(THREE.MathUtils.lerp(0.86, 1.06, t));

      if (u.t >= 1) {
        const e = u.entry;
        this.arenaItems.push({
          uid: e.uid,
          typeId: e.typeId,
          label: e.label,
          accent: e.accent,
          mesh: e.mesh,
          radius: e.radius,
          pos: e.mesh.position.clone(),
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.5, (Math.random() - 0.5) * 1.5),
          angVel: new THREE.Vector3(0.5, 1.2, 0.5),
          baseScale: 1.06,
          hoverMix: 0,
        });
        this.undoAnimations.splice(i, 1);
        this.updateHUD();
      }
    }

    // 4. Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 9;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.01, ratio));

      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 5. Slot color highlights (warn on 6/7 full)
    const activeTray = this.getActiveTrayItems();
    const danger = this.state === 'playing' && activeTray.length === MAX_TRAY_SLOTS - 1;
    const pulse = (Math.sin(performance.now() * 0.01) + 1) * 0.5;

    this.slotMeshes.forEach((pad, idx) => {
      if (danger && idx === MAX_TRAY_SLOTS - 1) {
        pad.material.color.setRGB(1, 0.38 + pulse * 0.35, 0.45 + pulse * 0.3);
      } else if (idx < activeTray.length) {
        pad.material.color.setHex(0xe0e7ff);
      } else {
        pad.material.color.setHex(0xf4f2ff);
      }
    });

    if (danger) {
      this.ui.dangerBanner.classList.remove('hidden');
    } else {
      this.ui.dangerBanner.classList.add('hidden');
    }
  }

  checkWinOrLose() {
    if (this.state !== 'playing') return;

    // Win check
    if (
      this.arenaItems.length === 0 &&
      this.trayItems.length === 0 &&
      this.mergeGroups.length === 0 &&
      this.undoAnimations.length === 0
    ) {
      this.handleWin();
      return;
    }

    // Lose check: tray full with 7 landed unmatched items
    const active = this.getActiveTrayItems();
    if (active.length >= MAX_TRAY_SLOTS && active.every((it) => it.landed)) {
      this.handleLose('tray');
    }
  }

  handleWin() {
    this.state = 'win';
    this.clearHover();
    this.ui.freezeOverlay.classList.add('hidden');
    this.ui.dangerBanner.classList.add('hidden');
    sound.playWin();

    const timeBonus = Math.round(this.timeLeft * 5);
    this.score += timeBonus;

    // 1 to 3 stars based on remaining time ratio
    const ratio = this.timeLeft / this.levelDuration;
    const stars = ratio >= 0.42 ? 3 : ratio >= 0.18 ? 2 : 1;

    // Reward +1 to all boosters
    this.boosters.undo += 1;
    this.boosters.magnet += 1;
    this.boosters.shuffle += 1;
    this.boosters.freeze += 1;

    // Save progress
    if (this.level >= this.progress.unlockedLevel) {
      this.progress.unlockedLevel = this.level + 1;
    }
    if (this.score > this.progress.bestScore) {
      this.progress.bestScore = this.score;
    }
    this.saveProgress();

    // Confetti celebration
    for (let i = 0; i < 4; i++) {
      this.spawnParticles(
        new THREE.Vector3((i - 1.5) * 2.1, 2.0, -0.5),
        ['#ff6b4a', '#ffd166', '#2ec4b6', '#a855f7'][i]
      );
    }

    this.ui.winLevel.textContent = String(this.level);
    this.ui.winScore.textContent = String(this.score);
    this.ui.winTimeBonus.textContent = `+${timeBonus}`;
    this.ui.winMaxCombo.textContent = `x${this.maxCombo}`;

    const starEls = this.ui.winStars.querySelectorAll('.star');
    starEls.forEach((el, idx) => {
      el.classList.toggle('lit', idx < stars);
    });

    this.updateHUD();
    this.ui.modalWin.classList.remove('hidden');
  }

  handleLose(reason) {
    this.state = 'lose';
    this.clearHover();
    this.ui.freezeOverlay.classList.add('hidden');
    this.ui.dangerBanner.classList.add('hidden');
    sound.playLose();

    if (this.score > this.progress.bestScore) {
      this.progress.bestScore = this.score;
      this.saveProgress();
    }

    if (reason === 'time') {
      this.ui.loseReasonBadge.textContent = 'SÜRE BİTTİ';
      this.ui.loseTitle.textContent = 'Zaman Doldu!';
      this.ui.loseSubtitle.textContent =
        'Süren bitti ama çok yakındın. Dondur ve Mıknatıs güçlendiricileriyle tekrar dene!';
    } else {
      this.ui.loseReasonBadge.textContent = 'TEPSİ DOLDU';
      this.ui.loseTitle.textContent = 'Neredeyse Başarıyordun!';
      this.ui.loseSubtitle.textContent =
        'Alt tepside boş yuva kalmadı. Tekrar deneyip bu seviyeyi geçebilirsin!';
    }

    this.ui.loseScore.textContent = String(this.score);
    this.ui.loseRemaining.textContent = String(
      this.arenaItems.length + this.getActiveTrayItems().length
    );

    this.ui.modalLose.classList.remove('hidden');
  }

  updateHUD() {
    this.ui.level.textContent = String(this.level);
    const remaining = this.arenaItems.length + this.getActiveTrayItems().length;
    this.ui.remaining.textContent = String(remaining);
    this.ui.score.textContent = String(this.score);

    const mins = Math.floor(Math.max(0, this.timeLeft) / 60);
    const secs = Math.floor(Math.max(0, this.timeLeft) % 60);
    this.ui.timer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const isFrozen = this.freezeRemaining > 0;
    this.ui.timerPill.classList.toggle('frozen', isFrozen);
    this.ui.timerPill.classList.toggle('urgent', !isFrozen && this.timeLeft <= 20 && this.state === 'playing');
    this.ui.timerIcon.textContent = isFrozen ? '❄️' : '⏱️';

    if (this.combo > 1 && this.comboTimer > 0) {
      this.ui.comboWrap.classList.remove('hidden');
      this.ui.comboText.textContent = `KOMBO x${this.combo}`;
      this.ui.comboFill.style.width = `${Math.max(0, (this.comboTimer / this.comboDuration) * 100)}%`;
    } else {
      this.ui.comboWrap.classList.add('hidden');
    }

    for (const key of ['undo', 'magnet', 'shuffle', 'freeze']) {
      const count = this.boosters[key];
      this.ui.boosterCounts[key].textContent = String(count);
      this.ui.boosterBtns[key].disabled = count <= 0 || this.state !== 'playing';
    }
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.033);

    if (this.state === 'playing' || this.state === 'menu') {
      this.stepPhysics(dt);
    }

    if (this.state !== 'paused') {
      this.stepTrayAndAnimations(dt);
    }

    if (this.state === 'playing') {
      if (this.freezeRemaining > 0) {
        this.freezeRemaining = Math.max(0, this.freezeRemaining - dt);
        if (this.freezeRemaining === 0) {
          this.ui.freezeOverlay.classList.add('hidden');
        }
      } else {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          this.updateHUD();
          this.handleLose('time');
        }
      }

      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) {
          this.combo = 0;
        }
      }

      this.updateHUD();
      this.checkWinOrLose();
    }

    this.renderer.render(this.scene, this.camera);
  }
}

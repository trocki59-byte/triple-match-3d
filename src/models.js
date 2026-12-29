import * as THREE from 'three';

export const ITEM_CATALOG = [
  { id: 'apple', label: 'Elma', accent: '#ef4444' },
  { id: 'donut', label: 'Donut', accent: '#f472b6' },
  { id: 'duck', label: 'Sarı Ördek', accent: '#facc15' },
  { id: 'star', label: 'Altın Yıldız', accent: '#fbbf24' },
  { id: 'mug', label: 'Kahve Kupası', accent: '#14b8a6' },
  { id: 'gift', label: 'Hediye Kutusu', accent: '#3b82f6' },
  { id: 'mushroom', label: 'Mantar', accent: '#e11d48' },
  { id: 'dice', label: 'Zar', accent: '#64748b' },
  { id: 'gem', label: 'Kristal', accent: '#8b5cf6' },
  { id: 'icecream', label: 'Dondurma', accent: '#fb7185' },
  { id: 'rocket', label: 'Roket', accent: '#f97316' },
  { id: 'watermelon', label: 'Karpuz', accent: '#22c55e' },
  { id: 'heart', label: 'Kalp', accent: '#ec4899' },
  { id: 'cupcake', label: 'Cupcake', accent: '#a855f7' },
  { id: 'clock', label: 'Çalar Saat', accent: '#06b6d4' },
  { id: 'cactus', label: 'Kaktüs', accent: '#16a34a' },
];

const textureCache = new Map();

function makeDiceTexture(pips) {
  const key = `dice-${pips}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#e5dccb';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  const positions = {
    1: [[64, 64]],
    2: [
      [36, 36],
      [92, 92],
    ],
    3: [
      [34, 34],
      [64, 64],
      [94, 94],
    ],
    4: [
      [36, 36],
      [92, 36],
      [36, 92],
      [92, 92],
    ],
    5: [
      [34, 34],
      [94, 34],
      [64, 64],
      [34, 94],
      [94, 94],
    ],
    6: [
      [36, 30],
      [92, 30],
      [36, 64],
      [92, 64],
      [36, 98],
      [92, 98],
    ],
  };

  ctx.fillStyle = pips === 1 ? '#e11d48' : '#1e1b2e';
  for (const [x, y] of positions[pips]) {
    ctx.beginPath();
    ctx.arc(x, y, pips === 1 ? 16 : 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

function makeClockTexture() {
  if (textureCache.has('clock')) return textureCache.get('clock');

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fffef9';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? '#1e293b' : '#94a3b8';
    ctx.lineWidth = i % 3 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
    ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
    ctx.stroke();
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64, 30);
  ctx.stroke();

  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(90, 68);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(64, 64, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set('clock', tex);
  return tex;
}

function enableShadows(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}

function mat(color, roughness = 0.32, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function buildApple() {
  const g = new THREE.Group();
  const bodyMat = mat(0xe62e3d, 0.22, 0.06);
  const left = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), bodyMat);
  left.scale.set(0.95, 1.05, 0.98);
  left.position.set(-0.11, 0, 0);
  const right = left.clone();
  right.position.set(0.11, 0, 0);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.055, 0.28, 10),
    mat(0x6b3e26, 0.7)
  );
  stem.position.set(0, 0.45, 0);
  stem.rotation.z = -0.18;

  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10),
    mat(0x34c759, 0.35)
  );
  leaf.scale.set(1.35, 0.35, 0.72);
  leaf.position.set(0.18, 0.49, 0.02);
  leaf.rotation.z = 0.42;

  g.add(left, right, stem, leaf);
  return g;
}

function buildDonut() {
  const g = new THREE.Group();
  const dough = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.19, 16, 28),
    mat(0xe8a85a, 0.55)
  );
  const icing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.165, 14, 28),
    mat(0xff6fae, 0.22)
  );
  icing.position.z = 0.06;
  g.add(dough, icing);

  const sprinkleColors = [0xfef08a, 0x38bdf8, 0x4ade80, 0xffffff, 0xfb923c];
  const sprinkleGeo = new THREE.CapsuleGeometry(0.026, 0.08, 4, 6);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.2;
    const r = 0.36 + (i % 2 === 0 ? 0.05 : -0.05);
    const sp = new THREE.Mesh(sprinkleGeo, mat(sprinkleColors[i % sprinkleColors.length], 0.3));
    sp.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0.22);
    sp.rotation.set(0.3, 0.2, angle + i);
    g.add(sp);
  }

  g.rotation.x = -0.35;
  return g;
}

function buildDuck() {
  const g = new THREE.Group();
  const yellow = mat(0xffd426, 0.28);
  const orange = mat(0xff7a1a, 0.3);
  const dark = mat(0x1f1b2e, 0.2);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 14), yellow);
  body.scale.set(1.18, 0.86, 0.94);
  body.position.set(-0.04, -0.14, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), yellow);
  head.position.set(0.24, 0.22, 0);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 12), orange);
  beak.rotation.z = -Math.PI / 2;
  beak.scale.set(0.75, 1, 1.25);
  beak.position.set(0.5, 0.19, 0);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 10), yellow);
  tail.rotation.z = 0.85;
  tail.position.set(-0.44, 0.02, 0);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), dark);
  eyeL.position.set(0.4, 0.29, 0.14);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.14;

  const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), yellow);
  wingL.scale.set(1.25, 0.65, 0.35);
  wingL.position.set(-0.05, -0.1, 0.33);
  const wingR = wingL.clone();
  wingR.position.z = -0.33;

  g.add(body, head, beak, tail, eyeL, eyeR, wingL, wingR);
  g.rotation.y = -0.4;
  return g;
}

function buildStar() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const spikes = 5;
  const outerR = 0.54;
  const innerR = 0.24;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.07,
    bevelThickness: 0.07,
  });
  geo.center();

  const starMesh = new THREE.Mesh(geo, mat(0xffc312, 0.22, 0.45));
  g.add(starMesh);
  return g;
}

function buildMug() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.3, 0.66, 20),
    mat(0x14b8a6, 0.26)
  );
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.04, 10, 22),
    mat(0x99f6e4, 0.25)
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.33;

  const coffee = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.06, 18),
    mat(0x6f4e37, 0.3)
  );
  coffee.position.y = 0.29;

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.055, 10, 18, Math.PI * 1.25),
    mat(0x0d9488, 0.26)
  );
  handle.rotation.z = -Math.PI * 0.62;
  handle.position.set(0.34, 0.0, 0);

  g.add(cup, rim, coffee, handle);
  return g;
}

function buildGift() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.58, 0.66), mat(0x2563eb, 0.32));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.72), mat(0x3b82f6, 0.28));
  lid.position.y = 0.27;

  const ribbonMat = mat(0xfacc15, 0.24, 0.28);
  const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.64, 0.14), ribbonMat);
  band1.position.y = 0.03;
  const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.74), ribbonMat);
  band2.position.y = 0.03;

  const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.042, 8, 16), ribbonMat);
  bowL.position.set(-0.12, 0.43, 0);
  bowL.rotation.set(0.3, 0.3, 0.45);
  const bowR = bowL.clone();
  bowR.position.x = 0.12;
  bowR.rotation.z = -0.45;

  g.add(box, lid, band1, band2, bowL, bowR);
  return g;
}

function buildMushroom() {
  const g = new THREE.Group();
  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 0.48, 16),
    mat(0xfff1dc, 0.6)
  );
  stalk.position.y = -0.18;

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mat(0xe11d48, 0.26)
  );
  cap.position.y = 0.02;

  const under = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.2, 0.08, 18),
    mat(0xfde6c4, 0.65)
  );
  under.position.y = 0.03;

  g.add(stalk, cap, under);

  const spotGeo = new THREE.SphereGeometry(0.085, 10, 8);
  const spotMat = mat(0xffffff, 0.3);
  const spotOffsets = [
    [0, 0.44, 0],
    [0.27, 0.26, 0.18],
    [-0.28, 0.24, 0.14],
    [0.05, 0.25, -0.32],
    [-0.22, 0.24, -0.22],
    [0.29, 0.22, -0.14],
  ];
  for (const [x, y, z] of spotOffsets) {
    const s = new THREE.Mesh(spotGeo, spotMat);
    s.position.set(x, y, z);
    g.add(s);
  }

  return g;
}

function buildDice() {
  const g = new THREE.Group();
  const mats = [1, 6, 2, 5, 3, 4].map(
    (p) =>
      new THREE.MeshStandardMaterial({
        map: makeDiceTexture(p),
        roughness: 0.22,
        metalness: 0.05,
      })
  );
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), mats);
  g.add(cube);
  return g;
}

function buildGem() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.48, 0.24, 7),
    mat(0x8b5cf6, 0.12, 0.22)
  );
  top.position.y = 0.22;

  const bottom = new THREE.Mesh(
    new THREE.ConeGeometry(0.48, 0.56, 7),
    mat(0x6d28d9, 0.14, 0.28)
  );
  bottom.rotation.x = Math.PI;
  bottom.position.y = -0.18;

  const innerGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    mat(0x38bdf8, 0.1, 0.15)
  );
  innerGlow.position.y = 0.05;

  g.add(top, bottom, innerGlow);
  return g;
}

function buildIceCream() {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.62, 16),
    mat(0xe6a15c, 0.65)
  );
  cone.rotation.x = Math.PI;
  cone.position.y = -0.22;

  const scoop1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 16, 14),
    mat(0xff8fab, 0.35)
  );
  scoop1.position.y = 0.14;

  const scoop2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 16, 14),
    mat(0xa7f3d0, 0.35)
  );
  scoop2.position.set(0.06, 0.38, 0.02);

  const cherry = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 10),
    mat(0xe11d48, 0.18)
  );
  cherry.position.set(0.05, 0.58, 0.04);

  g.add(cone, scoop1, scoop2, cherry);
  return g;
}

function buildRocket() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.24, 0.58, 16),
    mat(0xf8fafc, 0.28, 0.25)
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.34, 16),
    mat(0xf97316, 0.28)
  );
  nose.position.y = 0.46;

  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.12, 0.14, 12),
    mat(0x334155, 0.4, 0.5)
  );
  nozzle.position.y = -0.34;

  const windowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.025, 8, 16),
    mat(0x64748b, 0.3, 0.5)
  );
  windowRing.position.set(0, 0.1, 0.21);

  const windowGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.09, 14),
    mat(0x38bdf8, 0.12, 0.15)
  );
  windowGlass.position.set(0, 0.1, 0.22);

  g.add(body, nose, nozzle, windowRing, windowGlass);

  const finGeo = new THREE.BoxGeometry(0.06, 0.28, 0.22);
  const finMat = mat(0xea580c, 0.3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(Math.sin(a) * 0.26, -0.18, Math.cos(a) * 0.26);
    fin.rotation.y = a;
    g.add(fin);
  }

  g.rotation.z = -0.25;
  return g;
}

function buildWatermelon() {
  const g = new THREE.Group();
  const wedge = (radius, depth, color) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.absarc(0, 0, radius, Math.PI * 1.12, Math.PI * 1.88, false);
    shape.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
    });
    geo.center();
    return new THREE.Mesh(geo, mat(color, 0.35));
  };

  const rind = wedge(0.54, 0.22, 0x16a34a);
  const pith = wedge(0.47, 0.24, 0xecfccb);
  pith.position.y = 0.025;
  const flesh = wedge(0.42, 0.26, 0xf43f5e);
  flesh.position.y = 0.045;

  g.add(rind, pith, flesh);

  const seedGeo = new THREE.SphereGeometry(0.032, 6, 6);
  const seedMat = mat(0x1f2937, 0.3);
  const seedPos = [
    [-0.14, 0.02],
    [0, -0.02],
    [0.14, 0.02],
    [-0.07, 0.11],
    [0.07, 0.11],
  ];
  for (const [sx, sy] of seedPos) {
    const s1 = new THREE.Mesh(seedGeo, seedMat);
    s1.position.set(sx, sy, 0.14);
    const s2 = s1.clone();
    s2.position.z = -0.14;
    g.add(s1, s2);
  }

  return g;
}

function buildHeart() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.24);
  shape.bezierCurveTo(0, 0.44, -0.44, 0.44, -0.44, 0.08);
  shape.bezierCurveTo(-0.44, -0.18, -0.12, -0.34, 0, -0.48);
  shape.bezierCurveTo(0.12, -0.34, 0.44, -0.18, 0.44, 0.08);
  shape.bezierCurveTo(0.44, 0.44, 0, 0.44, 0, 0.24);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  });
  geo.center();

  const heartMesh = new THREE.Mesh(geo, mat(0xec4899, 0.18, 0.12));
  g.add(heartMesh);
  return g;
}

function buildCupcake() {
  const g = new THREE.Group();
  const wrapper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.23, 0.34, 14),
    mat(0x60a5fa, 0.55)
  );
  wrapper.position.y = -0.2;

  const cake = new THREE.Mesh(
    new THREE.SphereGeometry(0.33, 16, 12),
    mat(0x78350f, 0.6)
  );
  cake.scale.set(1, 0.6, 1);
  cake.position.y = 0.02;

  const swirl1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.11, 10, 18),
    mat(0xc084fc, 0.3)
  );
  swirl1.rotation.x = Math.PI / 2;
  swirl1.position.y = 0.14;

  const swirl2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 14, 12),
    mat(0xd8b4fe, 0.3)
  );
  swirl2.position.y = 0.28;

  const berry = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 10),
    mat(0xf43f5e, 0.2)
  );
  berry.position.y = 0.46;

  g.add(wrapper, cake, swirl1, swirl2, berry);
  return g;
}

function buildClock() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.24, 22),
    mat(0x06b6d4, 0.26, 0.18)
  );
  shell.rotation.x = Math.PI / 2;

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.33, 22),
    new THREE.MeshStandardMaterial({ map: makeClockTexture(), roughness: 0.25 })
  );
  face.position.z = 0.125;

  const faceBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.33, 22),
    mat(0x0891b2, 0.35)
  );
  faceBack.rotation.y = Math.PI;
  faceBack.position.z = -0.125;

  const brass = mat(0xfbbf24, 0.22, 0.55);
  const bellL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), brass);
  bellL.position.set(-0.3, 0.36, 0);
  const bellR = bellL.clone();
  bellR.position.x = 0.3;

  const footL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.16, 8), brass);
  footL.position.set(-0.22, -0.38, 0);
  footL.rotation.z = -0.45;
  const footR = footL.clone();
  footR.position.x = 0.22;
  footR.rotation.z = 0.45;

  g.add(shell, face, faceBack, bellL, bellR, footL, footR);
  return g;
}

function buildCactus() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.21, 0.34, 16),
    mat(0xd97706, 0.65)
  );
  pot.position.y = -0.26;

  const potRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.3, 0.09, 16),
    mat(0xb45309, 0.6)
  );
  potRim.position.y = -0.1;

  const green = mat(0x16a34a, 0.45);
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.38, 8, 12), green);
  trunk.position.y = 0.18;

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 10), green);
  armL.position.set(-0.22, 0.18, 0);
  armL.rotation.z = 0.55;

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.15, 6, 10), green);
  armR.position.set(0.21, 0.24, 0);
  armR.rotation.z = -0.55;

  const flower = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 10),
    mat(0xf472b6, 0.3)
  );
  flower.position.y = 0.52;

  g.add(pot, potRim, trunk, armL, armR, flower);
  return g;
}

const BUILDERS = {
  apple: buildApple,
  donut: buildDonut,
  duck: buildDuck,
  star: buildStar,
  mug: buildMug,
  gift: buildGift,
  mushroom: buildMushroom,
  dice: buildDice,
  gem: buildGem,
  icecream: buildIceCream,
  rocket: buildRocket,
  watermelon: buildWatermelon,
  heart: buildHeart,
  cupcake: buildCupcake,
  clock: buildClock,
  cactus: buildCactus,
};

export function createItemMesh(typeId) {
  const builder = BUILDERS[typeId] || buildStar;
  const group = enableShadows(builder());
  group.scale.setScalar(1.06);
  return group;
}

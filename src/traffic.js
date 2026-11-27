import * as T from 'three';

const bodyMaterial = (color) => new T.MeshStandardMaterial({ color, metalness: 0.27, roughness: 0.44 });
const tire = new T.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.88 });
const dark = new T.MeshStandardMaterial({ color: 0x282e37, roughness: 0.51, metalness: 0.22 });
const glass = new T.MeshStandardMaterial({ color: 0x22313b, roughness: 0.25, metalness: 0.39 });
const hub = new T.MeshStandardMaterial({ color: 0x747983, metalness: 0.52, roughness: 0.49 });
const red = new T.MeshStandardMaterial({ color: 0xd32736, emissive: 0xe41230, emissiveIntensity: 1.6 });
const headlight = new T.MeshStandardMaterial({ color: 0xe9f1ff, emissive: 0xc2e6ff, emissiveIntensity: 1.13 });
const trim = bodyMaterial(0xb2aa8f);
const sign = new T.MeshStandardMaterial({ color: 0xf8ad58, emissive: 0xf0a046, emissiveIntensity: 0.48 });
const box = new T.BoxGeometry(1, 1, 1);
const rounded = new T.SphereGeometry(1, 12, 8);
const rod = new T.CylinderGeometry(1, 1, 1, 8);
const cylinder = new T.CylinderGeometry(1, 1, 1, 14);
cylinder.rotateZ(Math.PI / 2);
const vanColors = [0xc7c3b8, 0xac5744, 0x878c93, 0x767c67, 0xc5ad82];
const carColors = [0x5c7781, 0xa35243, 0x716c7f, 0xd4d3cb, 0xad8c4c, 0x8c6254, 0x535f57];
const riderJacket = new T.MeshStandardMaterial({ color: 0x5b5865, roughness: 0.86 });
const helmet = bodyMaterial(0xa5a8ad);
const types = {
  car: { width: 1.86, length: 4.10, height: 1.32, axle: 1.28, wheel: 0.31 },
  van: { width: 2.08, length: 5.40, height: 2.37, axle: 1.62, wheel: 0.36 },
  bus: { width: 2.63, length: 9.35, height: 3.18, axle: 2.81, wheel: 0.48 },
  motorcycle: { width: 0.89, length: 2.12, height: 1.60, axle: 0.75, wheel: 0.31 },
  scooter: { width: 0.80, length: 1.89, height: 1.67, axle: 0.67, wheel: 0.251 },
};

function buildTwoWheeler(type, paint, add) {
  const { axle, wheel, width } = types[type];
  const scooter = type === 'scooter';
  const block = (material, ...args) => add(box, material, ...args);
  const round = (material, ...args) => add(rounded, material, ...args);
  const up = new T.Vector3(0, 1, 0);
  const start = new T.Vector3();
  const direction = new T.Vector3();
  const rotation = new T.Quaternion();

  function tube(material, radius, from, to) {
    start.fromArray(from);
    direction.fromArray(to).sub(start);
    const length = direction.length();
    start.addScaledVector(direction, 0.5);
    rotation.setFromUnitVectors(up, direction.normalize());
    add(rod, material, start.x, start.y, start.z, radius, length, radius, rotation);
  }

  const tireWidth = scooter ? 0.126 : 0.168;
  for (const z of [-axle, axle]) {
    add(cylinder, tire, 0, wheel, z, tireWidth, wheel, wheel);
    add(cylinder, hub, 0, wheel, z, tireWidth + 0.008, wheel * 0.63, wheel * 0.63);
    add(cylinder, dark, 0, wheel, z, tireWidth + 0.018, wheel * 0.31, wheel * 0.31);
  }

  if (scooter) {
    round(paint, 0, 0.52, 0.53, 0.252, 0.224, 0.402, 0.11);
    round(paint, 0, 0.658, -0.493, 0.244, 0.325, 0.135, -0.25);
    round(paint, 0, 0.445, -0.699, 0.145, 0.086, 0.213);
    block(dark, 0, 0.386, -0.085, 0.421, 0.072, 0.58);
    round(dark, 0, 0.733, 0.425, 0.206, 0.069, 0.352);
    round(paint, 0, 0.985, -0.509, 0.178, 0.106, 0.147);
    round(headlight, 0, 0.987, -0.611, 0.101, 0.081, 0.054);
    round(red, 0, 0.607, 0.886, 0.144, 0.056, 0.033);
  } else {
    block(dark, 0, 0.49, 0.043, 0.36, 0.307, 0.429, 0.16);
    block(hub, 0, 0.611, -0.08, 0.374, 0.092, 0.31);
    round(paint, 0, 0.792, -0.181, 0.245, 0.178, 0.324, 0.20);
    round(paint, 0, 0.642, 0.694, 0.199, 0.094, 0.31, 0.08);
    round(paint, 0, 0.525, -0.76, 0.134, 0.082, 0.227);
    round(dark, 0, 0.734, 0.450, 0.168, 0.061, 0.285);
    round(glass, 0, 0.954, -0.694, 0.160, 0.13, 0.044, -0.34);
    round(headlight, 0, 0.821, -0.745, 0.119, 0.077, 0.052);
    block(red, 0, 0.658, 0.995, 0.189, 0.065, 0.028);
    tube(hub, 0.052, [0.19, 0.33, 0.19], [0.19, 0.455, 0.883]);
  }

  const headZ = scooter ? 0.24 : -0.05;
  const headY = scooter ? 1.52 : 1.45;
  const grips = width / 2 - 0.095;
  round(riderJacket, 0, scooter ? 1.07 : 1.040, scooter ? 0.284 : 0.192, 0.244, 0.338, 0.137, scooter ? -0.1 : -0.58);
  round(helmet, 0, headY, headZ, 0.135, 0.145, 0.152, -0.08);
  round(glass, 0, headY - 0.029, headZ - 0.115, 0.124, 0.065, 0.059, -0.13);
  tube(hub, 0.025, [-grips, 1.01, -0.447], [grips, 1.01, -0.447]);
  for (const side of [-1, 1]) {
    const leg = [side * 0.222, scooter ? 0.635 : 0.649, scooter ? -0.175 : -0.076];
    tube(dark, 0.084, [side * 0.127, 0.766, 0.326], leg);
    tube(dark, 0.069, leg, [side * 0.197, scooter ? 0.430 : 0.394, scooter ? -0.14 : 0.274]);
    const elbow = [side * 0.282, 1.075, scooter ? -0.044 : -0.237];
    tube(riderJacket, 0.066, [side * 0.188, 1.235, scooter ? 0.267 : 0.075], elbow);
    tube(riderJacket, 0.053, elbow, [side * grips, 1.015, -0.447]);
    tube(hub, 0.019, [side * 0.135, 0.99, -0.487], [side * 0.091, wheel, -axle]);
    tube(hub, 0.012, [side * 0.157, 1.00, -0.484], [side * (width / 2 - 0.043), 1.145, -0.516]);
    round(dark, side * (width / 2 - 0.045), 1.146, -0.516, 0.043, 0.035, 0.031);
  }
  block(trim, 0, 0.46, scooter ? 0.879 : 0.952, 0.187, 0.092, 0.023, -0.11);
}

function createShape(type, color) {
  const { width: w, length: l, height: h, axle, wheel } = types[type];
  const shapes = new Map();
  const part = new T.Object3D();
  const groups = [];
  const paint = bodyMaterial(color);
  const busLower = bodyMaterial(0x68746c);

  function add(geometry, material, x, y, z, xScale, yScale, zScale, angle = 0) {
    const key = geometry.id + '/' + material.id;
    if (!shapes.has(key)) shapes.set(key, { geometry, material, matrices: [] });
    part.position.set(x, y, z);
    part.scale.set(xScale, yScale, zScale);
    if (typeof angle === 'number') part.rotation.set(angle, 0, 0);
    else part.quaternion.copy(angle);
    part.updateMatrix();
    shapes.get(key).matrices.push(part.matrix.clone());
  }
  const block = (material, ...args) => add(box, material, ...args);
  const twoWheeler = type === 'motorcycle' || type === 'scooter';
  if (twoWheeler) {
    buildTwoWheeler(type, paint, add);
  } else if (type === 'car') {
    block(paint, 0, 0.54, 0, w, 0.53, l - 0.14);
    block(paint, 0, 0.78, 0.38, w - 0.14, 0.12, l - 0.77);
    block(paint, 0, 1.27, 0.07, w - 0.36, 0.09, 1.55);
    block(glass, 0, 1.04, 0.11, w - 0.31, 0.39, 1.68);
    block(glass, 0, 1.04, -0.88, w - 0.33, 0.51, 0.06, 0.73);
    block(glass, 0, 1.04, 1.06, w - 0.33, 0.51, 0.06, -0.75);
    for (const s of [-1, 1]) {
      block(paint, s * 0.776, 1.045, 0.16, 0.041, 0.41, 0.085);
      block(dark, s * 0.91, 1.01, -0.63, 0.25, 0.111, 0.16);
    }
  } else {
    block(paint, 0, h / 2 + 0.16, 0, w, h - 0.35, l - 0.19);
    block(paint, 0, h - 0.08, 0, w - 0.12, 0.17, l - 0.32);
    block(glass, 0, h * 0.74, -l * 0.5 + 0.075, w - 0.27, h * 0.24, 0.065, 0.105);
    block(glass, 0, h * 0.73, l * 0.5 - 0.08, w - 0.32, h * 0.22, 0.056);
    for (const s of [-1, 1]) {
      block(dark, s * (w / 2 + 0.09), h * 0.66, -l * 0.34, 0.26, 0.19, 0.15);
      const windows = type === 'bus' ? 6 : 1;
      for (let i = 0; i < windows; i++) {
        block(glass, s * (w / 2 + 0.006), h * 0.72, -l * 0.36 + i * l * 0.142, 0.032, h * 0.24, l * 0.122);
      }
      if (type === 'bus') {
        block(busLower, s * (w / 2 + 0.01), 1.08, 0, 0.035, 0.96, l - 0.27);
        block(trim, s * (w / 2 + 0.023), 1.57, 0, 0.036, 0.085, l - 0.33);
      }
    }
    if (type === 'bus') {
      block(dark, 0, 2.80, l / 2 - 0.06, 1.34, 0.258, 0.083);
      for (let i = 0; i < 13; i++) {
        block(sign, (i - 6) * 0.069, 2.797, l / 2 - 0.013, 0.024, 0.074 + (i % 2) * 0.042, 0.016);
      }
    }
  }
  if (!twoWheeler) {
    for (const s of [-1, 1]) {
      const tall = type !== 'car';
      block(red, s * (w / 2 - 0.194), tall ? 0.87 : 0.665, l / 2 - 0.017, tall ? 0.13 : 0.29, tall ? 0.28 : 0.105, 0.063);
      block(headlight, s * (w / 2 - 0.22), tall ? 0.69 : 0.64, -l / 2 + 0.019, 0.32, 0.114, 0.07);
      for (const z of [-axle, axle]) {
        add(cylinder, tire, s * (w / 2 - 0.055), wheel, z, 0.256, wheel, wheel);
        add(cylinder, hub, s * (w / 2 + 0.071), wheel, z, 0.034, wheel * 0.55, wheel * 0.55);
      }
      block(dark, 0, 0.32, s * (l / 2 - 0.059), w - 0.095, 0.15, 0.12);
    }
    block(trim, 0, 0.42, l / 2 + 0.004, 0.38, 0.102, 0.023);
  }
  for (const { geometry, material, matrices } of shapes.values()) {
    const positions = [];
    const normals = [];
    const base = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = base.getAttribute('position');
    const n = base.getAttribute('normal');
    const vector = new T.Vector3();
    const normalMatrix = new T.Matrix3();
    for (const matrix of matrices) {
      normalMatrix.getNormalMatrix(matrix);
      for (let i = 0; i < p.count; i++) {
        positions.push(...vector.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray());
        normals.push(...vector.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix).toArray());
      }
    }
    if (base !== geometry) base.dispose();
    const combined = new T.BufferGeometry();
    combined.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    combined.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    groups.push(new T.Mesh(combined, material));
  }
  const shape = new T.Group();
  shape.add(...groups);
  return shape;
}

const positions = [-6.55, -2.23, 2.23, 6.57];

export function makeTraffic(scene) {
  const library = {
    car: carColors.map((color) => createShape('car', color)),
    van: vanColors.map((color) => createShape('van', color)),
    bus: [createShape('bus', 0x9da79f), createShape('bus', 0x8a766d)],
    motorcycle: [0xbd4d36, 0x2c657c, 0xb39b53].map((color) => createShape('motorcycle', color)),
    scooter: [0x80a89c, 0xcfbc9e, 0x9c5649].map((color) => createShape('scooter', color)),
  };
  const vehicles = [];
  const pool = new Map();
  let farthest = 0;
  let wave = 0;
  let order = 0;

  function reclaim(vehicle) {
    vehicle.mesh.visible = false;
    if (!pool.has(vehicle.key)) pool.set(vehicle.key, []);
    pool.get(vehicle.key).push(vehicle.mesh);
  }

  function place(type, x, z, speed) {
    const palette = library[type];
    const color = order++ % palette.length;
    const key = type + color;
    const mesh = pool.get(key)?.pop() ?? palette[color].clone();
    if (!mesh.parent) scene.add(mesh);
    mesh.position.set(x, 0, z);
    mesh.visible = true;
    vehicles.push({ mesh, key, speed, ...types[type] });
  }

  function addWave(distance, duration) {
    const spaces = [0, 1, 2, 3];
    const vacant = wave % 3 === 0 ? 0 : Math.floor(Math.random() * 4);
    spaces.splice(vacant, 1);
    if (wave < 3 || Math.random() > Math.min(0.88, 0.38 + duration / 110)) {
      spaces.splice(Math.floor(Math.random() * spaces.length), 1);
    }
    const speed = 7 + Math.random() * 4;
    spaces.forEach((lane, i) => {
      const draw = Math.random();
      let type = 'car';
      if (draw < 0.13) type = 'bus';
      else if (draw < 0.31) type = 'van';
      else if (draw < 0.45) type = 'motorcycle';
      else if (draw < 0.59) type = 'scooter';
      place(type, positions[lane] + (Math.random() - 0.5) * 0.74, -distance - i * (2.7 + Math.random() * 4), speed);
    });
    wave++;
  }

  return {
    vehicles,
    reset() {
      vehicles.forEach(reclaim);
      vehicles.length = 0;
      order = 0;
      wave = 0;
      place('car', 0.16, -62, 9);
      place('van', -5.62, -72, 9);
      place('bus', 4.84, -85, 9.3);
      place('motorcycle', 3.30, -38, 11.9);
      place('scooter', -2.82, -49, 8.8);
      farthest = 113;
      while (farthest < 285) {
        addWave(farthest, 0);
        farthest += 35;
      }
    },
    update(dt, speed, duration) {
      for (let i = vehicles.length - 1; i >= 0; i--) {
        const vehicle = vehicles[i];
        vehicle.mesh.position.z += (speed - vehicle.speed) * dt;
        if (vehicle.mesh.position.z > 28) {
          reclaim(vehicle);
          vehicles.splice(i, 1);
        }
      }
      farthest -= (speed - 8.5) * dt;
      if (farthest < 285) {
        addWave(farthest, duration);
        farthest += Math.max(27, 43 - duration * 0.14, (speed - 8.5) * 1.04) + Math.random() * 12;
      }
    },
  };
}

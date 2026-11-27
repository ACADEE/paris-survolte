import * as T from 'three';
import { createEiffel } from './paris.js';

const stone = new T.MeshStandardMaterial({ color: 0xb7a58c, roughness: 0.84, metalness: 0.01 });
const trim = new T.MeshStandardMaterial({ color: 0xd8c5a7, roughness: 0.76 });
const shade = new T.MeshStandardMaterial({ color: 0x8c7966, roughness: 0.9 });
const slate = new T.MeshStandardMaterial({ color: 0x39434c, roughness: 0.56, metalness: 0.22 });
const bronze = new T.MeshStandardMaterial({ color: 0x62847c, roughness: 0.62, metalness: 0.36 });
const lawn = new T.MeshStandardMaterial({ color: 0x414b37, roughness: 0.96 });
const glass = new T.MeshStandardMaterial({ color: 0x283c52, roughness: 0.24, metalness: 0.39 });
const dark = new T.MeshStandardMaterial({ color: 0x222123, roughness: 0.88 });
const gold = new T.MeshStandardMaterial({ color: 0x8a653b, roughness: 0.61, metalness: 0.31 });
const clock = new T.MeshStandardMaterial({ color: 0xdccb9a, emissive: 0xc18a48, emissiveIntensity: 0.35 });
const amber = new T.MeshStandardMaterial({ color: 0xbb8456, emissive: 0xffab66, emissiveIntensity: 0.32 });
const stained = [0x2859a1, 0x9e365c, 0x5948aa, 0xc29153].map((color) => new T.MeshStandardMaterial({
  color, emissive: color, emissiveIntensity: 0.22, roughness: 0.67, side: T.DoubleSide,
}));
const unit = new T.BoxGeometry(1, 1, 1);
const column = new T.CylinderGeometry(0.46, 0.50, 1, 14);
const cone = new T.ConeGeometry(0.5, 1, 24);
const orb = new T.SphereGeometry(0.5, 12, 8);
const disk = new T.CircleGeometry(0.5, 40);
const ring = new T.TorusGeometry(0.48, 0.023, 6, 36);
const crossBar = new T.BoxGeometry(1, 1, 1);

function outline(pointed) {
  const shape = new T.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 0.64);
  if (pointed) {
    shape.quadraticCurveTo(0.5, 0.83, 0, 1);
    shape.quadraticCurveTo(-0.5, 0.83, -0.5, 0.64);
  } else {
    shape.absellipse(0, 0.64, 0.5, 0.36, 0, Math.PI, false);
  }
  shape.lineTo(-0.5, 0);
  return new T.ShapeGeometry(shape, 18);
}

const roundedArch = outline(false);
const gothicArch = outline(true);

function masonry(name) {
  const group = new T.Group();
  group.name = name;
  const batches = new Map();
  const pose = new T.Object3D();
  const up = new T.Vector3(0, 1, 0);
  const direction = new T.Vector3();
  const start = new T.Vector3();
  const rotation = new T.Quaternion();

  function add(geometry, material, x, y, z, width, height, depth, yaw = 0, tilt = 0) {
    const key = geometry.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, { geometry, material, matrices: [] });
    pose.position.set(x, y, z);
    pose.scale.set(width, height, depth);
    pose.rotation.set(tilt, yaw, 0);
    pose.updateMatrix();
    batches.get(key).matrices.push(pose.matrix.clone());
  }

  function box(material, ...args) {
    add(unit, material, ...args);
  }

  function pillar(material, x, y, z, width, height) {
    add(column, material, x, y, z, width, height, width);
  }

  function beam(material, from, to, width, depth = width) {
    start.fromArray(from);
    direction.fromArray(to).sub(start);
    const length = direction.length();
    start.addScaledVector(direction, 0.5);
    rotation.setFromUnitVectors(up, direction.normalize());
    const key = crossBar.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, { geometry: crossBar, material, matrices: [] });
    pose.position.copy(start);
    pose.scale.set(width, length, depth);
    pose.quaternion.copy(rotation);
    pose.updateMatrix();
    batches.get(key).matrices.push(pose.matrix.clone());
  }

  function window(material, x, y, z, width, height, pointed = false) {
    const geometry = pointed ? gothicArch : roundedArch;
    add(geometry, trim, x, y - 0.15, z, width + 0.37, height + 0.32, 1);
    add(geometry, material, x, y, z + 0.04, width, height, 1);
    box(shade, x, y - 0.13, z + 0.12, width + 0.44, 0.28, 0.49);
    if (width > 0.7) {
      box(bronze, x, y + height * 0.43, z + 0.11, 0.105, height * 0.86, 0.085);
      box(bronze, x, y + height * 0.44, z + 0.12, width, 0.11, 0.085);
    }
  }

  function turnRoof(material, x, y, z, width, height, depth) {
    const roof = new T.CylinderGeometry(0.39, 0.7071, 1, 4, 1);
    roof.rotateY(Math.PI / 4);
    add(roof, material, x, y, z, width, height, depth);
  }

  function finish() {
    for (const { geometry, material, matrices } of batches.values()) {
      const batch = new T.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
      group.add(batch);
    }
    return group;
  }
  return { add, box, pillar, beam, window, turnRoof, finish };
}

function facadeClock(b, x, y, z, diameter) {
  b.add(disk, dark, x, y, z, diameter + 0.50, diameter + 0.5, 1);
  b.add(disk, clock, x, y, z + 0.04, diameter, diameter, 1);
  b.add(ring, gold, x, y, z + 0.11, diameter, diameter, diameter);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const ends = (rad) => [x + rad * Math.cos(angle), y + rad * Math.sin(angle), z + 0.09];
    b.beam(dark, ends(diameter * 0.36), ends(diameter * 0.425), diameter * 0.026);
  }
  b.beam(dark, [x, y, z + 0.13], [x + diameter * 0.10, y + diameter * 0.25, z + 0.13], diameter * 0.037);
  b.beam(dark, [x, y, z + 0.13], [x - diameter * 0.27, y + diameter * 0.06, z + 0.13], diameter * 0.031);
}

function rose(b, x, y, z, d) {
  b.add(disk, shade, x, y, z, d + 0.75, d + 0.75, 1);
  b.add(disk, glass, x, y, z + 0.035, d, d, 1);
  b.add(ring, trim, x, y, z + 0.11, d, d, d);
  b.add(ring, trim, x, y, z + 0.15, d * 0.71, d * 0.71, d * 0.7);
  b.add(ring, trim, x, y, z + 0.16, d * 0.27, d * 0.27, d * 0.3);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const make = (amount) => [x + amount * d * Math.cos(angle), y + amount * d * Math.sin(angle), z + 0.15];
    b.beam(trim, make(0.12), make(0.475), d * 0.020);
    const [cx, cy, cz] = make(0.272);
    b.add(disk, stained[i % stained.length], cx, cy, cz - 0.045, d * 0.115, d * 0.115, 1);
  }
}

function figure(b, x, y, z, size, material = trim) {
  b.box(shade, x, y + 0.10 * size, z, 0.55 * size, 0.2 * size, 0.45 * size);
  b.add(orb, material, x, y + 0.63 * size, z + 0.08 * size, 0.51 * size, 0.89 * size, 0.40 * size);
  b.add(orb, material, x, y + 1.18 * size, z + 0.10 * size, 0.26 * size, 0.28 * size, 0.24 * size);
}

function ridgeRoof(width, height, length) {
  const shape = new T.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -length / 2);
  return geometry;
}

function arcDeTriomphe() {
  const b = masonry('Arc de Triomphe');
  const silhouette = new T.Shape();
  silhouette.moveTo(-20.8, 0);
  silhouette.lineTo(-20.8, 37.6);
  silhouette.lineTo(20.8, 37.6);
  silhouette.lineTo(20.8, 0);
  silhouette.lineTo(9.35, 0);
  silhouette.lineTo(9.35, 17.8);
  silhouette.absarc(0, 17.8, 9.35, 0, Math.PI, false);
  silhouette.lineTo(-9.35, 0);
  silhouette.closePath();
  const monument = new T.ExtrudeGeometry(silhouette, {
    depth: 15.4, steps: 1, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.16, bevelSegments: 2,
  });
  monument.translate(0, 0, -7.7);
  b.add(monument, stone, 0, 0, 0, 1, 1, 1);
  for (const sign of [-1, 1]) {
    const x = sign * 15.15;
    for (const [y, height, width] of [[0.53, 1.02, 11.4], [1.29, 0.42, 11.45], [3.58, 0.40, 11.5], [16.78, 0.49, 11.7], [18.25, 0.36, 11.52]]) {
      b.box(trim, x, y, 0, width, height, 16.05);
    }
    for (let course = 0; course < 20; course++) {
      b.box(shade, x, 2 + course * 1.59, 7.89, 10.96, 0.032, 0.045);
      b.box(shade, x, 2 + course * 1.59, -7.89, 10.96, 0.032, 0.045);
    }
    for (const end of [-1, 1]) {
      b.box(shade, x, 9.62, end * 7.84, 7.1, 10.8, 0.28);
      b.box(trim, x, 4.55, end * 8.11, 7.9, 0.59, 0.68);
      for (let i = 0; i < 4; i++) {
        figure(b, x - 2.4 + i * 1.56, 4.6 + (i % 3) * 1.08, end * (8.12 + (i % 2) * 0.2), 2.25);
      }
      figure(b, x - 0.24, 8.7, end * 8.37, 3.28);
      b.box(trim, x, 21.15, end * 7.95, 9.88, 4.65, 0.25);
      for (let i = 0; i < 8; i++) figure(b, x - 4.05 + i * 1.13, 19.26, end * 8.13, 1.18, shade);
    }
  }
  for (const end of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const angle = i * Math.PI / 21;
      const next = (i + 0.92) * Math.PI / 21;
      b.beam(trim, [10.10 * Math.cos(angle), 17.8 + 10.10 * Math.sin(angle), end * 7.88],
        [10.10 * Math.cos(next), 17.8 + 10.10 * Math.sin(next), end * 7.88], 1.25, 0.42);
    }
    for (let i = -9; i <= 9; i++) {
      const x = i * 2.10;
      b.add(disk, trim, x, 33.95, end * 8.02, 1.27, 1.27, 1, end === -1 ? Math.PI : 0);
      b.box(shade, x, 37.02, end * 8.02, 1.48, 0.45, 0.12);
    }
  }
  for (const [y, height, width, depth] of [[29.6, .54, 42.4, 16.2], [30.9, .89, 43.4, 17.5],
    [32.2, .49, 43.2, 17.3], [36.3, .42, 42.7, 16.85], [38.08, 0.95, 43.5, 17.5], [38.8, .38, 42.9, 16.95]]) {
    b.box(trim, 0, y, 0, width, height, depth);
  }
  for (let i = 0; i < 18; i++) {
    const angle = i * Math.PI / 17;
    for (const z of [-5.75, -2.9, 0, 2.9, 5.75]) {
      b.beam(shade, [9.3 * Math.cos(angle), 17.8 + 9.3 * Math.sin(angle), z - 1.05],
        [9.3 * Math.cos(angle), 17.8 + 9.3 * Math.sin(angle), z + 1.05], 0.57, 0.27);
    }
  }
  return b.finish();
}

function orsay() {
  const b = masonry('Musée d’Orsay');
  b.box(stone, 0, 8.2, 0, 61, 16.4, 15);
  b.box(shade, 0, 0.48, 0, 63, 0.96, 17);
  b.box(trim, 0, 5.8, 7.52, 61.6, 0.32, 0.73);
  b.box(trim, 0, 15.83, 7.52, 62.25, 0.59, 1.01);
  b.turnRoof(slate, 0, 17.6, -0.2, 49, 3.9, 14.9);
  for (let i = -4; i <= 4; i++) {
    const x = i * 5.4;
    b.window(i % 2 ? amber : glass, x, 1, 7.75, 2.45, 3.8);
    b.window(glass, x, 6.6, 7.72, 3.82, 7.6);
    for (const side of [-1, 1]) {
      b.pillar(trim, x + side * 2.31, 10.1, 7.91, 0.52, 8.17);
      b.box(trim, x + side * 2.31, 14.35, 7.97, 0.76, 0.45, 0.64);
    }
    b.box(shade, x, 15.3, 7.99, 2.3, 0.23, 0.52);
    b.pillar(trim, x, 19.55, 6.43, 0.53, 0.78);
  }
  for (const side of [-1, 1]) {
    const x = side * 27;
    b.box(stone, x, 10.2, 6.8, 9.1, 20.4, 3.4);
    b.turnRoof(slate, x, 22.3, 5.6, 9.7, 3.8, 6.2);
    b.box(trim, x, 19.96, 8.56, 9.55, 0.55, 0.68);
    facadeClock(b, x, 15.03, 8.62, 4.9);
    b.window(amber, x, 1.15, 8.65, 3.6, 5.75);
    figure(b, x, 20.55, 8.48, 1.56);
    for (const offset of [-3.39, 3.39]) {
      b.pillar(trim, x + offset, 10.95, 8.45, 0.71, 15.25);
      b.box(trim, x + offset, 18.34, 8.51, 1.06, 0.53, 0.95);
    }
  }
  return b.finish();
}

function louvre() {
  const b = masonry('Musée du Louvre');
  b.box(shade, 0, -0.58, 4, 80, 0.70, 64);
  b.box(stone, 0, 6.8, -9, 70, 13.6, 12);
  b.turnRoof(slate, 0, 15.65, -9, 70.7, 4.35, 12.8);
  for (const y of [0.66, 5.08, 9.12, 13.45]) {
    b.box(trim, 0, y, -2.98, 70.7, 0.40, 0.78);
  }
  for (let i = -7; i <= 7; i++) {
    const x = i * 4.47;
    if (i !== 0) {
      b.window(i % 2 ? amber : glass, x, 1.05, -2.85, 2.03, 3.20);
      b.window(glass, x, 5.75, -2.83, 2.01, 2.84);
      b.window(glass, x, 9.66, -2.83, 1.54, 2.9);
      b.window(glass, x, 14.38, -3.11, 1.45, 1.86);
      b.pillar(trim, x + 1.50, 8.8, -2.83, 0.39, 8.37);
    }
    b.box(trim, x, 17.82, -8.7, .66, 1.5, .81);
  }
  for (const x of [-32, 0, 32]) {
    const height = x === 0 ? 18.3 : 16.65;
    b.box(stone, x, height * 0.5, -4.3, 10.2, height, 8.3);
    b.turnRoof(slate, x, height + 2.45, -4.1, 10.92, 5.0, 9.2);
    b.window(dark, x, 0.9, -0.09, 4.32, 5.90);
    b.window(amber, x, 8.25, -0.09, 2.6, 5.18);
    b.box(trim, x, height - .35, 0.2, 10.8, .5, .5);
    for (const side of [-1, 1]) b.pillar(trim, x + side * 3.9, 10.1, -0.1, 0.63, 13.4);
  }
  const d = 15;
  const y = 0.65;
  const z = 14;
  const points = [[-d / 2, y, z + d / 2], [d / 2, y, z + d / 2], [d / 2, y, z - d / 2], [-d / 2, y, z - d / 2]];
  const tip = [0, 10.75, z];
  const surface = new T.BufferGeometry();
  const vertices = [];
  for (let side = 0; side < 4; side++) vertices.push(...points[side], ...points[(side + 1) % 4], ...tip);
  surface.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  surface.computeVertexNormals();
  const pyramid = new T.MeshStandardMaterial({
    color: 0x69929d, metalness: 0.47, roughness: 0.19, side: T.DoubleSide,
    transparent: true, opacity: 0.50, depthWrite: false, emissive: 0x244958, emissiveIntensity: 0.15,
  });
  b.add(surface, pyramid, 0, 0, 0, 1, 1, 1);
  b.box(trim, 0, 0.34, z, d + 1.1, 0.66, d + 1.1);
  for (let side = 0; side < 4; side++) {
    const a = points[side];
    const c = points[(side + 1) % 4];
    const blend = (from, to, amount) => from.map((value, i) => T.MathUtils.lerp(value, to[i], amount));
    b.beam(bronze, a, tip, 0.10);
    for (let i = 1; i < 10; i++) {
      const ratio = i / 10;
      b.beam(bronze, blend(a, tip, ratio), blend(c, tip, ratio), 0.043);
      b.beam(bronze, blend(a, c, ratio), tip, 0.04);
    }
  }
  return b.finish();
}

function conciergerie() {
  const b = masonry('Conciergerie');
  b.box(shade, 0, -0.83, 1, 57, 1.55, 23);
  b.box(stone, 0, 7.7, -0.5, 52, 15.4, 11.4);
  b.turnRoof(slate, 0, 18.35, -0.8, 53, 6.31, 12.6);
  for (let i = -6; i <= 6; i++) {
    const x = i * 4.0;
    b.window(i % 3 === 0 ? amber : dark, x, 1.65, 5.28, 1.24, 3.0, true);
    b.window(glass, x, 7.16, 5.29, 1.55, 4.59, true);
    b.window(amber, x, 12.61, 5.27, .97, 2.23, true);
    b.box(shade, x, 8.23, 5.3, 0.28, 15.34, 0.35);
  }
  b.box(trim, 0, 6.3, 5.36, 51.3, .39, .49);
  b.box(trim, 0, 15.27, 5.37, 52.8, .41, .70);
  for (const [x, width, height, coneHeight] of [[-22.6, 6.7, 21, 5.8], [-9.43, 6.35, 20.8, 5.7], [1.92, 6.2, 20.7, 5.65], [21.7, 7.4, 25.6, 5.9]]) {
    if (x === 21.7) {
      b.box(stone, x, height / 2, 4.95, width, height, width);
      b.turnRoof(slate, x, height + 2.8, 4.95, width + 1.0, 5.75, width + 1);
      facadeClock(b, x, 16.9, 8.68, 3.60);
    } else {
      b.pillar(stone, x, height / 2, 5.03, width, height);
      b.add(cone, slate, x, height + coneHeight / 2, 5.03, width + 0.55, coneHeight, width + 0.55);
      b.pillar(trim, x, height - 0.24, 5.03, width + 0.46, .52);
      b.window(dark, x, 13.1, 5.03 + width / 2 - 0.015, .61, 3.22, true);
      b.window(glass, x, 7.8, 5.03 + width / 2 - 0.015, .78, 2.60, true);
    }
    b.pillar(bronze, x, height + coneHeight + .62, 5.03, .17, 1.2);
  }
  return b.finish();
}

function sainteChapelle() {
  const b = masonry('Sainte-Chapelle');
  b.box(shade, 0, .43, 0, 16, .86, 29.2);
  b.box(stone, 0, 6.2, 0, 13.4, 12.4, 26.4);
  for (const side of [-1, 1]) {
    b.box(stone, side * 6.44, 17.25, 0, .52, 11.9, 26.0);
    for (let i = -3; i <= 3; i++) {
      const z = i * 3.79;
      b.add(gothicArch, stained[(i + 3) % stained.length], side * 6.74, 11.85, z, 2.9, 10.45, 1, side * Math.PI / 2);
      for (const offset of [-.76, 0, .76]) b.box(trim, side * 6.80, 16.6, z + offset, 0.17, 9.55 - Math.abs(offset) * 1.53, .108);
      b.box(trim, side * 6.87, 15.26, z, .18, .16, 2.83);
      b.box(shade, side * 6.9, 11.33, z, .42, .42, 3.28);
      b.box(trim, side * 7.12, 12.0, z - 1.8, .96, 23.8, .69);
      b.add(cone, trim, side * 7.12, 25.6, z - 1.8, .88, 3.9, .88);
    }
  }
  b.add(ridgeRoof(14.6, 7.7, 28), slate, 0, 23.2, -.3, 1, 1, 1);
  b.box(stone, 0, 17.3, 13.1, 13.25, 11.45, .54);
  b.window(dark, 0, 1.0, 13.58, 3.95, 7.52, true);
  rose(b, 0, 16.2, 13.55, 7.85);
  for (const x of [-6.8, 6.8]) {
    b.pillar(trim, x, 12.6, 13.56, .78, 25.2);
    b.add(cone, trim, x, 26.15, 13.56, .92, 3.1, .92);
  }
  b.pillar(slate, 0, 31.3, 1.4, 1.98, 5.0);
  b.add(cone, slate, 0, 38.8, 1.4, 2.3, 13.3, 2.3);
  b.pillar(gold, 0, 45.5, 1.4, .17, 1.55);
  b.box(gold, 0, 45.6, 1.4, 1.10, .135, .135);
  return b.finish();
}

function notreDame() {
  const b = masonry('Notre-Dame de Paris');
  b.box(shade, 0, -.46, -6, 35, .75, 43);
  b.box(stone, 0, 10.6, -6, 24, 21.2, 36);
  b.add(ridgeRoof(24.9, 7.16, 34), slate, 0, 21.0, -6.5, 1, 1, 1);
  b.box(stone, 0, 13.16, 12, 28.2, 26.32, 4.05);
  for (const x of [-9.4, 9.4]) {
    b.box(stone, x, 26.2, 11.7, 9.1, 29.1, 8.25);
    b.box(trim, x, 40.92, 11.7, 9.95, .62, 9.08);
    b.box(shade, x, 40.54, 11.7, 8.35, .38, 7.4);
    for (const offset of [-2.15, 2.15]) {
      b.window(dark, x + offset, 28.1, 15.94, 2.6, 9.0, true);
      for (let bar = 0; bar < 8; bar++) b.box(bronze, x + offset, 29.1 + bar * .69, 16.04, 2.21, .085, .16);
    }
    for (let i = -4; i <= 4; i++) {
      b.pillar(trim, x + i, 41.53, 15.96, .22, 1.0);
      b.pillar(trim, x + i, 41.53, 7.45, .22, 1.0);
    }
    b.box(trim, x, 42.04, 15.98, 9.12, .21, .31);
    b.box(trim, x, 42.04, 7.44, 9.12, .21, .31);
  }
  for (const x of [-13.75, -4.89, 4.89, 13.75]) {
    b.box(trim, x, 13.1, 14.08, 1.19, 26.2, .85);
    b.box(trim, x, 28.32, 15.87, 1.24, .57, .95);
  }
  for (const [x, width, height] of [[-9.3, 5.2, 8], [0, 6.5, 10.4], [9.3, 5.2, 8]]) {
    b.add(gothicArch, shade, x, .22, 14.16, width + 1.63, height + 1.25, 1);
    b.add(gothicArch, trim, x, .29, 14.21, width + .88, height + .71, 1);
    b.window(dark, x, .38, 14.25, width, height, true);
  }
  b.box(trim, 0, 12.6, 14.25, 28.4, .52, 1.03);
  b.box(trim, 0, 15.5, 14.25, 28.4, .47, 1.01);
  for (let n = 0; n < 28; n++) figure(b, (n - 13.5) * .894, 13.01, 14.7, 1.36);
  rose(b, 0, 20.8, 14.23, 6.5);
  for (const x of [-8.7, 8.7]) b.window(glass, x, 16.75, 14.30, 3.8, 7.15, true);
  b.box(trim, 0, 25.42, 14.36, 28.3, .56, .78);
  for (let i = -12; i <= 12; i++) b.pillar(trim, i * 1.0, 26.9, 14.18, .29, 2.60);
  b.box(trim, 0, 28.12, 14.35, 28.4, .48, .92);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = 5.7 - i * 5.7;
      b.box(trim, side * 13.4, 8, z, 1.17, 16, 1.05);
      b.beam(trim, [side * 14.0, 11, z], [side * 11.85, 18.2, z], .59, .91);
      b.add(cone, trim, side * 13.4, 17.55, z, 1.02, 3.1, 1.02);
      b.add(gothicArch, stained[i % stained.length], side * 12.1, 11.75, z + 1.55, 2.05, 7.9, 1, side * Math.PI / 2);
    }
  }
  b.pillar(slate, 0, 27.7, -8.6, 2.5, 5.05);
  b.add(cone, slate, 0, 38.7, -8.6, 2.75, 18, 2.75);
  b.pillar(gold, 0, 48.1, -8.6, .17, 1.3);
  return b.finish();
}

const domeProfile = [[0.46, 0], [0.5, 0.15], [0.46, 0.48], [0.36, 0.72], [0.21, 0.90], [0.05, 1], [0, 1]]
  .map(([radius, y]) => new T.Vector2(radius, y));
const cupola = new T.LatheGeometry(domeProfile, 36);

function sacreCoeur() {
  const b = masonry('Sacré-Cœur');
  for (let level = 0; level < 5; level++) {
    const height = (level + 1) * 1.8;
    const front = 32.6 - level * 4.32;
    const width = 56 - 2.7 * level;
    const length = front + 31;
    b.box(shade, 0, height / 2, (front - 31) / 2, width, height, length);
    for (const side of [-1, 1]) {
      b.box(lawn, side * (width / 4 + 4.9), height + .02, front - 2.30, width / 2 - 10.40, .16, 4.26);
      b.box(stone, side * (width / 4 + 4.9), height + .12, front + .10, width / 2 - 9.95, .31, .72);
    }
  }
  for (let step = 0; step < 25; step++) {
    const height = 0.36 * (step + 1);
    const z = 36.6 - step * .88;
    const width = 21.9 - Math.floor(step / 6) * 1.25;
    b.box(step % 5 ? stone : trim, 0, height / 2, z, width, height, 1.02);
  }
  b.box(stone, 0, 12.58, 1, 39, 7.3, 30.2);
  b.box(trim, 0, 9.13, -.52, 40.8, .64, 34.4);
  b.box(stone, 0, 19.14, 1.3, 27.1, 7.1, 23.9);
  b.box(trim, 0, 16.1, 13.26, 28.6, .62, 1.06);
  b.box(trim, 0, 22.67, 1.3, 28.3, .62, 24.8);
  for (const x of [-10, 0, 10]) {
    const height = x === 0 ? 8.16 : 6.65;
    b.window(x === 0 ? amber : dark, x, 9.37, 16.11, x === 0 ? 6.08 : 4.91, height);
    for (const side of [-1, 1]) {
      b.pillar(trim, x + side * (x === 0 ? 3.81 : 3.29), 12.96, 16.36, .97, 7.0);
    }
    if (x) figure(b, x, 17.12, 14.56, 2.0, bronze);
  }
  b.window(amber, 0, 18.02, 13.53, 4.6, 4.45);
  const domes = [[0, 22.8, -1, 13.4, 13.4], [-14.15, 17.2, -3.44, 8.2, 6.9],
    [14.15, 17.2, -3.44, 8.2, 6.9], [-9.6, 21.36, -11.7, 6.0, 6.7], [9.6, 21.36, -11.7, 6.0, 6.7]];
  for (const [x, y, z, diameter, height] of domes) {
    const drum = diameter * 0.43;
    b.pillar(stone, x, y + drum / 2, z, diameter * .95, drum);
    b.pillar(trim, x, y + drum - .11, z, diameter + .30, .46);
    b.add(cupola, trim, x, y + drum, z, diameter, height, diameter);
    b.pillar(stone, x, y + drum + height + .79, z, diameter * .20, 1.77);
    b.add(cupola, trim, x, y + drum + height + 1.54, z, diameter * .24, 1.30, diameter * .24);
    b.pillar(gold, x, y + drum + height + 3.12, z, .14, .84);
    for (const offset of [-.25, 0, .25]) {
      b.window(dark, x + offset * diameter, y + .52, z + diameter * .47 - Math.abs(offset) * diameter * .22,
        diameter * .11, drum * .74);
    }
  }
  b.box(stone, 7, 20.2, -16.5, 7.6, 40.4, 7.9);
  b.window(dark, 7, 31.5, -12.51, 3.2, 6.8);
  b.box(trim, 7, 40.65, -16.5, 8.34, .68, 8.66);
  b.add(cupola, trim, 7, 40.85, -16.5, 5.5, 5.25, 5.5);
  return b.finish();
}

export const ROUTE_LENGTH = 1780;
export const ROUTE = [
  { name: 'Arc de Triomphe', district: 'Champs-Élysées · Place de l’Étoile', at: 134, x: 0, turn: 0, scale: 1, clear: 62, build: arcDeTriomphe },
  { name: 'Tour Eiffel', district: 'Trocadéro', at: 335, x: 25, depth: 72, turn: -0.26, scale: 0.53, clear: 124, build: createEiffel },
  { name: 'Musée d’Orsay', district: 'Quai Anatole-France', at: 548, x: -29.5, turn: 0.80, scale: 0.74, clear: 75, build: orsay },
  { name: 'Musée du Louvre', district: 'Carrousel du Louvre', at: 757, x: 38, turn: -0.66, scale: 0.70, clear: 76, build: louvre },
  { name: 'Conciergerie', district: 'Île de la Cité', at: 950, x: 31, turn: -0.75, scale: 0.80, clear: 67, build: conciergerie },
  { name: 'Sainte-Chapelle', district: 'Boulevard du Palais', at: 1121, x: -20.8, depth: 25, turn: 0.44, scale: 0.83, clear: 77, build: sainteChapelle },
  { name: 'Notre-Dame de Paris', district: 'Quai de Montebello', at: 1301, x: 28, depth: 23, turn: -0.52, scale: 0.84, clear: 81, build: notreDame },
  { name: 'Sacré-Cœur', district: 'Montmartre · Place Saint-Pierre', at: 1520, x: -33, depth: 34, turn: 0.24, scale: 0.83, clear: 117, build: sacreCoeur },
];

function relativePosition(at, distance) {
  let ahead = at - distance % ROUTE_LENGTH;
  if (ahead < -102) ahead += ROUTE_LENGTH;
  return ahead;
}

export function routeStage(distance) {
  const progress = distance % ROUTE_LENGTH;
  return ROUTE.find((stage) => stage.at + 18 >= progress) ?? ROUTE[0];
}

export function routeScenery(distance) {
  const progress = ((distance % ROUTE_LENGTH) + ROUTE_LENGTH) % ROUTE_LENGTH;
  const river = (progress > 441 && progress < 1060) || (progress > 1200 && progress < 1403) ? 1 : 0;
  const open = [-1, 1].map((side) => river === side || ROUTE.some((stage) =>
    Math.abs(progress - stage.at - (stage.depth ?? 0)) < stage.clear && (stage.x === 0 || Math.sign(stage.x) === side)));
  return { river, open };
}

export function createParisRoute(scene) {
  const stages = ROUTE.map((info) => {
    const mesh = info.build();
    mesh.name = info.name;
    mesh.visible = false;
    mesh.scale.setScalar(info.scale);
    mesh.position.set(info.x, 0, -info.at - (info.depth ?? 0));
    mesh.rotation.y = info.turn;
    scene.add(mesh);
    return { info, mesh };
  });
  return {
    hide() { stages.forEach(({ mesh }) => { mesh.visible = false; }); },
    update(distance) {
      const stage = routeStage(distance);
      for (const { info, mesh } of stages) {
        const ahead = relativePosition(info.at, distance);
        // Reveal each landmark in order, keeping the next silhouette beyond the fog until its approach.
        mesh.visible = ahead >= -102 && ahead < 205 && (ahead < 156 || stage === info);
        mesh.position.z = -ahead - (info.depth ?? 0);
      }
      return stage;
    },
  };
}

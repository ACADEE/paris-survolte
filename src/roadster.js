import * as T from 'three';

const standard = (color, roughness, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
const paint = new T.MeshPhysicalMaterial({
  color: 0xb0b3bb, metalness: 0.76, roughness: 0.26, clearcoat: 0.78,
  clearcoatRoughness: 0.22, envMapIntensity: 1.32, side: T.DoubleSide,
});
const paintLow = paint.clone();
paintLow.color.setHex(0x858b96);
const carbon = standard(0x11151b, 0.42, 0.26);
const grille = standard(0x06080b, 0.76);
const brightMetal = standard(0x9fa8b1, 0.29, 0.85);
const darkMetal = standard(0x343a49, 0.36, 0.71);
const rubber = standard(0x15171b, 0.88);
const glass = new T.MeshPhysicalMaterial({
  color: 0x1a202a, metalness: 0.43, roughness: 0.16,
  clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.77, side: T.DoubleSide,
});
const seat = standard(0x28242a, 0.78);
const warmTrim = standard(0x6f372a, 0.54);
const whiteLamp = new T.MeshStandardMaterial({
  color: 0xe6f1ff, emissive: 0xb9dfff, emissiveIntensity: 1.75, side: T.DoubleSide,
});
const redLamp = new T.MeshStandardMaterial({
  color: 0x620011, emissive: 0xff0829, emissiveIntensity: 3, side: T.DoubleSide, toneMapped: false,
});
const redLampCore = new T.MeshStandardMaterial({
  color: 0xa61227, emissive: 0xff3c55, emissiveIntensity: 2.6, toneMapped: false,
});
const orangeLamp = new T.MeshStandardMaterial({
  color: 0xf69647, emissive: 0xff6c23, emissiveIntensity: 0.65, side: T.DoubleSide,
});
const wheelCenters = [-1.54, 1.52];
const wheelRadius = 0.369;
const axleY = 0.365;

function mesh(group, geometry, material) {
  const part = new T.Mesh(geometry, material);
  group.add(part);
  return part;
}

function box(group, material, x, y, z, width, height, depth) {
  const part = mesh(group, new T.BoxGeometry(width, height, depth), material);
  part.position.set(x, y, z);
  return part;
}

function panel(group, material, points) {
  const positions = [];
  const a = new T.Vector3();
  const b = new T.Vector3();
  const c = new T.Vector3();
  for (let i = 1; i < points.length - 1; i++) {
    a.fromArray(points[0]);
    b.fromArray(points[i]);
    c.fromArray(points[i + 1]);
    // Keep upward and side-facing normals consistent in reflected light.
    if (b.sub(a).cross(c.sub(a)).dot(a.set(points[0][0], points[0][1] - 0.27, 0)) < 0) {
      positions.push(...points[0], ...points[i + 1], ...points[i]);
    } else {
      positions.push(...points[0], ...points[i], ...points[i + 1]);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return mesh(group, geometry, material);
}

function rod(group, material, radius, from, to) {
  const a = new T.Vector3(...from);
  const b = new T.Vector3(...to);
  const direction = b.clone().sub(a);
  const part = mesh(group, new T.CylinderGeometry(radius, radius, direction.length(), 6), material);
  part.position.copy(a.addScaledVector(direction, 0.5));
  part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
  return part;
}

// Half-width, shoulder height and rocker height, measured along the profile.
const sections = [
  [-2.39, 0.885, 0.452, 0.205], [-2.27, 0.951, 0.516, 0.200],
  [-2.03, 0.992, 0.619, 0.191], [-1.79, 1.010, 0.718, 0.178],
  [-1.54, 1.019, 0.772, 0.163], [-1.28, 1.012, 0.792, 0.159],
  [-1.03, 0.992, 0.789, 0.160], [-0.89, 0.985, 0.785, 0.161],
  [-0.45, 0.976, 0.808, 0.173], [0.05, 0.978, 0.843, 0.191],
  [0.60, 0.987, 0.878, 0.219], [1.10, 1.020, 0.903, 0.253],
  [1.53, 1.040, 0.912, 0.275], [1.95, 1.038, 0.907, 0.330],
  [2.18, 1.015, 0.885, 0.400], [2.35, 0.990, 0.840, 0.490],
];

function crossSection(z) {
  const far = sections.findIndex(([position]) => position >= z);
  if (far === 0) return sections[0].slice(1);
  if (far < 0) return sections.at(-1).slice(1);
  const a = sections[far - 1];
  const b = sections[far];
  const ratio = (z - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((value, i) => T.MathUtils.lerp(value, b[i + 1], ratio));
}

function wheelArch(z) {
  const radius = 0.414;
  const distance = Math.min(...wheelCenters.map((center) => Math.abs(z - center)));
  return distance < radius ? axleY + Math.sqrt(radius * radius - distance * distance) : 0;
}

function sidePoint(z, sign, fraction) {
  const [x, shoulder, rocker] = crossSection(z);
  return [sign * (x - fraction * 0.075), T.MathUtils.lerp(shoulder, rocker, fraction), z];
}

function bodySide(group, sign, start, end, door = false) {
  const segments = Math.ceil((end - start) / 0.037);
  const positions = [];
  const below = (z) => {
    const [x, shoulder, rocker] = crossSection(z);
    const y = Math.min(shoulder - 0.009, Math.max(rocker, wheelArch(z)));
    return [sign * (x - (shoulder - y) / (shoulder - rocker) * 0.075), y, z];
  };
  for (let i = 0; i < segments; i++) {
    const z = T.MathUtils.lerp(start, end, i / segments);
    const zNext = T.MathUtils.lerp(start, end, (i + 1) / segments);
    const top = sidePoint(z, sign, 0);
    const topNext = sidePoint(zNext, sign, 0);
    const bottom = below(z);
    const bottomNext = below(zNext);
    if (sign > 0) positions.push(...top, ...topNext, ...bottom, ...bottom, ...topNext, ...bottomNext);
    else positions.push(...top, ...bottom, ...topNext, ...bottom, ...bottomNext, ...topNext);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const part = mesh(group, geometry, paint);
  if (door) part.name = 'Panneau extérieur';
}

function makeWheel(parent, x, z) {
  const wheel = new T.Group();
  wheel.position.set(x, axleY, z);
  parent.add(wheel);
  const roll = new T.Group();
  wheel.add(roll);
  const sign = Math.sign(x);
  const tireProfile = [
    [0.254, -0.121], [0.314, -0.129], [0.348, -0.113], [0.364, -0.082],
    [wheelRadius, -0.049], [wheelRadius, 0.048], [0.363, 0.08], [0.348, 0.112],
    [0.319, 0.134], [0.257, 0.135], [0.254, -0.121],
  ].map(([r, offset]) => new T.Vector2(r, offset));
  const tire = mesh(roll, new T.LatheGeometry(tireProfile, 32), rubber);
  tire.rotation.z = Math.PI / 2;

  function cylinder(radius, depth, offset, material) {
    const part = mesh(roll, new T.CylinderGeometry(radius, radius, depth, 28), material);
    part.rotation.z = Math.PI / 2;
    part.position.x = sign * offset;
    return part;
  }

  cylinder(0.273, 0.090, 0.09, carbon);
  cylinder(0.246, 0.012, 0.110, brightMetal);
  cylinder(0.103, 0.018, 0.135, darkMetal);
  cylinder(0.054, 0.022, 0.152, carbon);
  const lip = mesh(roll, new T.TorusGeometry(0.268, 0.011, 6, 32), darkMetal);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = sign * 0.141;
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5;
    const at = (radius, delta = 0, xOffset = 0.153) =>
      [sign * xOffset, Math.cos(angle + delta) * radius, Math.sin(angle + delta) * radius];
    panel(roll, darkMetal, [at(0.072, -0.52), at(0.269, -0.143), at(0.267, 0.145), at(0.099, 0.48)]);
    panel(roll, brightMetal, [at(0.078, -0.46, 0.155), at(0.267, -0.137, 0.155), at(0.26, -0.034, 0.155), at(0.09, 0.04, 0.155)]);
    const lug = mesh(roll, new T.SphereGeometry(0.012, 6, 4), brightMetal);
    lug.position.fromArray(at(0.066, 0.62, 0.152));
  }
  return { wheel, roll };
}

export function createRoadster() {
  const root = new T.Group();
  root.name = 'Roadster gris';
  const shell = new T.Group();
  root.add(shell);
  const doors = [];
  const wheels = [];

  box(shell, carbon, 0, 0.186, 0.00, 1.79, 0.19, 4.35);
  box(shell, carbon, 0, 0.208, 0.02, 1.91, 0.11, 1.99);
  box(shell, grille, 0, 0.279, -2.34, 1.50, 0.188, 0.095);
  box(shell, darkMetal, 0, 0.40, -2.387, 1.357, 0.038, 0.038);
  for (let i = 0; i < 4; i++) {
    box(shell, carbon, 0, 0.233 + i * 0.040, -2.394, 1.36, 0.011, 0.024);
  }
  panel(shell, carbon, [[-0.935, 0.15, -2.36], [-0.79, 0.146, -2.476], [0.79, 0.146, -2.476], [0.935, 0.15, -2.36]]);
  panel(shell, paint, [[-0.687, 0.446, -2.397], [0.687, 0.446, -2.397], [0.471, 0.694, -1.607], [-0.471, 0.694, -1.607]]);
  panel(shell, paint, [[-0.471, 0.694, -1.607], [0.471, 0.694, -1.607], [0.553, 0.778, -0.924], [-0.553, 0.778, -0.924]]);
  rod(shell, brightMetal, 0.005, [-0.681, 0.450, -2.400], [0.681, 0.450, -2.400]);

  const screen = [[-0.670, 0.787, -0.963], [0.670, 0.787, -0.963], [0.590, 1.162, -0.082], [0.493, 1.218, 0.157],
    [-0.493, 1.218, 0.157], [-0.590, 1.162, -0.082]];
  panel(shell, glass, screen);
  panel(shell, paint, [[-0.493, 1.218, 0.157], [0.493, 1.218, 0.157], [0.540, 1.213, 0.572], [0.550, 1.184, 0.959],
    [-0.550, 1.184, 0.959], [-0.540, 1.213, 0.572]]);
  panel(shell, glass, [[-0.550, 1.184, 0.959], [0.550, 1.184, 0.959], [0.519, 1.115, 1.409],
    [0.371, 0.944, 1.944], [-0.371, 0.944, 1.944], [-0.519, 1.115, 1.409]]);
  panel(shell, paint, [[-0.371, 0.944, 1.944], [0.371, 0.944, 1.944], [0.990, 0.840, 2.35], [-0.990, 0.840, 2.35]]);

  panel(shell, carbon, [[-0.981, 0.842, 2.35], [0.981, 0.842, 2.35], [0.945, 0.716, 2.387], [-0.945, 0.716, 2.387]]);
  const tail = box(shell, redLamp, 0, 0.783, 2.402, 1.926, 0.039, 0.024);
  tail.name = 'Bandeau lumineux arrière';
  box(shell, redLampCore, 0, 0.786, 2.415, 1.892, 0.010, 0.003);
  panel(shell, paintLow, [[-0.946, 0.717, 2.386], [0.946, 0.717, 2.386], [0.797, 0.63, 2.401],
    [0.568, 0.546, 2.408], [-0.568, 0.546, 2.408], [-0.797, 0.63, 2.401]]);
  box(shell, brightMetal, 0, 0.589, 2.413, 0.283, 0.118, 0.025);
  box(shell, carbon, 0, 0.488, 2.257, 1.89, 0.254, 0.22);
  box(shell, grille, 0, 0.288, 2.338, 1.48, 0.255, 0.168);
  for (const x of [-0.37, -0.125, 0.125, 0.37]) {
    const ring = mesh(shell, new T.TorusGeometry(0.055, 0.009, 8, 20), brightMetal);
    ring.position.set(x, 0.398, 2.430);
    const pipe = mesh(shell, new T.CircleGeometry(0.048, 18), grille);
    pipe.position.set(x, 0.398, 2.423);
  }
  for (const x of [-0.71, -0.48, -0.24, 0.24, 0.48, 0.71]) {
    panel(shell, darkMetal, [[x, 0.145, 2.19], [x, 0.277, 2.42], [x, 0.159, 2.435]]);
  }

  const wing = new T.Group();
  wing.name = 'Aileron actif';
  shell.add(wing);
  panel(wing, paint, [[-0.976, 0.006, -0.11], [-0.864, 0.050, -0.31], [0.864, 0.050, -0.31],
    [0.976, 0.006, -0.11], [0.924, -0.035, 0.172], [-0.924, -0.035, 0.172]]);
  panel(wing, carbon, [[-0.974, -0.008, -0.11], [0.974, -0.008, -0.11],
    [0.924, -0.052, 0.176], [-0.924, -0.052, 0.176]]);
  for (const sign of [-1, 1]) {
    panel(wing, paintLow, [[sign * 0.866, 0.047, -0.31], [sign * 0.978, 0.004, -0.11],
      [sign * 0.94, -0.17, 0.152], [sign * 0.90, -0.095, 0.192]]);
    rod(wing, darkMetal, 0.044, [sign * 0.51, -0.373, -0.020], [sign * 0.53, -0.034, -0.133]);
  }
  poseWing(wing, 0);

  for (const sign of [-1, 1]) {
    const side = (x, y, z) => [x * sign, y, z];
    bodySide(shell, sign, -2.39, -0.976);
    bodySide(shell, sign, 0.629, 2.35);
    const fender = [
      sidePoint(-2.39, sign, 0), sidePoint(-2.27, sign, 0), sidePoint(-2.03, sign, 0),
      sidePoint(-1.79, sign, 0), sidePoint(-1.54, sign, 0), sidePoint(-1.28, sign, 0),
      sidePoint(-0.974, sign, 0), side(0.670, 0.787, -0.963), side(0.553, 0.778, -0.924),
      side(0.471, 0.694, -1.607), side(0.687, 0.446, -2.397),
    ];
    const crease = side(0.770, 0.750, -1.637);
    for (let i = 0; i < fender.length; i++) {
      panel(shell, paint, [crease, fender[i], fender[(i + 1) % fender.length]]);
    }
    panel(shell, paint, [side(0.687, 0.446, -2.397), side(0.885, 0.452, -2.39),
      side(0.920, 0.203, -2.385), side(0.706, 0.205, -2.397)]);
    const light = [side(0.686, 0.479, -2.325), side(0.588, 0.596, -1.972), side(0.915, 0.531, -2.215)];
    panel(shell, carbon, light.map(([x, y, z], i) => [x + sign * (i === 2 ? 0.01 : -0.005), y + 0.008, z]));
    panel(shell, whiteLamp, [side(0.698, 0.490, -2.314), side(0.657, 0.573, -2.037), side(0.852, 0.547, -2.218)]);
    box(shell, grille, sign * 1.007, 0.719, -1.164, 0.022, 0.035, 0.205);
    box(shell, orangeLamp, sign * 1.021, 0.726, -1.221, 0.012, 0.009, 0.081);

    panel(shell, paint, [side(0.549, 1.180, 0.959), side(0.519, 1.115, 1.409), side(0.371, 0.944, 1.944),
      side(0.99, 0.840, 2.35), sidePoint(1.95, sign, 0), sidePoint(1.10, sign, 0),
      sidePoint(0.626, sign, 0), side(0.632, 1.074, 1.29)]);
    panel(shell, paint, [side(0.54, 1.213, 0.572), side(0.549, 1.180, 0.959),
      side(0.632, 1.074, 1.29), sidePoint(0.626, sign, 0)]);
    panel(shell, glass, [side(0.560, 1.189, 0.607), side(0.577, 1.160, 0.955),
      side(0.637, 1.083, 1.24), side(0.790, 0.934, 0.981), side(0.849, 0.895, 0.625)]);
    panel(shell, carbon, [side(1.029, 0.833, 2.121), side(0.989, 0.830, 2.35),
      side(0.981, 0.708, 2.364), side(1.035, 0.673, 2.11)]);
    rod(shell, redLamp, 0.009, side(1.043, 0.595, 1.942), side(1.023, 0.638, 2.239));

    const hinge = new T.Group();
    const anchor = side(0.914, 0.708, -0.977);
    hinge.position.fromArray(anchor);
    hinge.name = sign < 0 ? 'Porte gauche' : 'Porte droite';
    const skin = new T.Group();
    skin.position.set(-anchor[0], -anchor[1], -anchor[2]);
    hinge.add(skin);
    shell.add(hinge);
    doors.push(hinge);
    bodySide(skin, sign, -0.970, 0.620, true);
    panel(skin, paint, [sidePoint(-0.970, sign, 0), sidePoint(0.620, sign, 0),
      side(0.849, 0.895, 0.620), side(0.722, 0.810, -0.874)]);
    panel(skin, glass, [side(0.722, 0.814, -0.874), side(0.849, 0.898, 0.620),
      side(0.555, 1.197, 0.603), side(0.518, 1.214, 0.160), side(0.607, 1.161, -0.08)]);
    rod(skin, paint, 0.015, side(0.722, 0.814, -0.874), side(0.607, 1.161, -0.08));
    rod(skin, paint, 0.013, side(0.607, 1.161, -0.08), side(0.516, 1.215, 0.16));
    rod(skin, carbon, 0.010, side(0.555, 1.197, 0.603), side(0.849, 0.898, 0.620));
    panel(skin, carbon, [side(0.867, 0.242, -0.94), side(0.892, 0.316, 0.57),
      side(0.904, 0.812, 0.59), side(0.897, 0.741, -0.92)]);
    rod(skin, warmTrim, 0.013, side(0.928, 0.706, -0.78), side(0.909, 0.772, 0.46));
    rod(skin, carbon, 0.024, side(0.845, 0.848, -0.731), side(1.044, 0.869, -0.655));
    const mirror = new T.Group();
    mirror.position.set(sign * 1.059, 0.879, -0.631);
    skin.add(mirror);
    const mirrorCase = mesh(mirror, new T.SphereGeometry(1, 12, 7), paintLow);
    mirrorCase.scale.set(0.126, 0.029, 0.088);
    box(mirror, darkMetal, sign * 0.015, 0.001, 0.058, 0.166, 0.037, 0.025);

    const seatBase = box(shell, seat, sign * 0.37, 0.354, 0.254, 0.429, 0.144, 0.548);
    seatBase.rotation.x = -0.11;
    const back = box(shell, seat, sign * 0.37, 0.641, 0.555, 0.407, 0.522, 0.161);
    back.rotation.x = -0.21;
    const headrest = box(shell, warmTrim, sign * 0.37, 0.862, 0.61, 0.205, 0.146, 0.112);
    headrest.rotation.x = -0.21;
    wheels.push(...wheelCenters.map((z) => makeWheel(root, sign * 0.876, z)));
  }
  box(shell, carbon, 0, 0.642, -0.655, 1.49, 0.139, 0.298);
  box(shell, carbon, 0, 0.443, 0.112, 0.218, 0.213, 1.019);
  const steering = mesh(shell, new T.TorusGeometry(0.143, 0.024, 8, 18), carbon);
  steering.position.set(-0.365, 0.709, -0.422);
  steering.rotation.x = -0.27;

  const nozzles = [];
  for (const x of [-0.745, 0.745]) {
    for (const z of [-1.085, 1.125]) {
      const position = new T.Vector3(x, 0.106, z);
      nozzles.push(position);
      const part = mesh(root, new T.CylinderGeometry(0.105, 0.079, 0.116, 14), darkMetal);
      part.name = 'Propulseur';
      part.position.copy(position);
      const lip = mesh(root, new T.TorusGeometry(0.073, 0.012, 6, 14), brightMetal);
      lip.rotation.x = Math.PI / 2;
      lip.position.set(x, 0.048, z);
    }
  }

  return { root, shell, doors, wheels, nozzles, wing };
}

export function poseDoors(doors, opening) {
  doors.forEach((door, index) => {
    const sign = index === 0 ? -1 : 1;
    door.rotation.set(-1.22 * opening, sign * 0.13 * opening, sign * 0.23 * opening, 'YXZ');
  });
}

export function poseWing(wing, opening) {
  wing.position.set(0, 0.803 + 0.433 * opening, 2.21 + 0.062 * opening);
  wing.rotation.x = -0.08 * opening;
}

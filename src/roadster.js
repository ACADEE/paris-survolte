import * as T from 'three';

const standard = (color, roughness, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
const paint = new T.MeshPhysicalMaterial({
  color: 0xb3b7be, metalness: 0.78, roughness: 0.235, clearcoat: 0.78,
  clearcoatRoughness: 0.16, envMapIntensity: 1.40, side: T.DoubleSide,
});
const paintLow = paint.clone();
paintLow.color.setHex(0x858b96);
const carbon = standard(0x11151b, 0.42, 0.26);
const grille = standard(0x06080b, 0.76);
const brightMetal = standard(0x9fa8b1, 0.29, 0.85);
const machined = standard(0xc9ccd0, 0.29, 0.79);
const darkMetal = standard(0x343a49, 0.36, 0.71);
const rubber = standard(0x15171b, 0.88);
const glass = new T.MeshPhysicalMaterial({
  color: 0x11161d, metalness: 0.42, roughness: 0.135,
  clearcoat: 1, clearcoatRoughness: 0.11, envMapIntensity: 0.68, side: T.DoubleSide,
});
const seat = standard(0x28242a, 0.78);
const warmTrim = standard(0x6f372a, 0.54);
const brake = standard(0x7a4d36, 0.60, 0.35);
const optic = standard(0x456273, 0.14, 0.48);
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

function sampleProfile(profile, z) {
  const far = profile.findIndex(([position]) => position >= z);
  if (far === 0) return profile[0].slice(1);
  if (far < 0) return profile.at(-1).slice(1);
  const a = profile[far - 1];
  const b = profile[far];
  const before = profile[Math.max(far - 2, 0)];
  const after = profile[Math.min(profile.length - 1, far + 1)];
  const ratio = (z - a[0]) / (b[0] - a[0]);
  const time2 = ratio * ratio;
  const time3 = time2 * ratio;
  const span = b[0] - a[0];
  return a.slice(1).map((value, i) => {
    const index = i + 1;
    const startTangent = (b[index] - before[index]) * span / (b[0] - before[0]);
    const endTangent = (after[index] - value) * span / (after[0] - a[0]);
    return (2 * time3 - 3 * time2 + 1) * value + (time3 - 2 * time2 + ratio) * startTangent
      + (-2 * time3 + 3 * time2) * b[index] + (time3 - time2) * endTangent;
  });
}

function crossSection(z) {
  return sampleProfile(sections, z);
}

function surface(group, material, start, end, rows, columns, points, reverse = false) {
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row++) {
    const z = T.MathUtils.lerp(start, end, row / rows);
    for (let column = 0; column <= columns; column++) positions.push(...points(z, column / columns));
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      if (reverse) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(group, geometry, material);
}

function wheelArch(z) {
  const radius = 0.414;
  const distance = Math.min(...wheelCenters.map((center) => Math.abs(z - center)));
  return distance < radius ? axleY + Math.sqrt(radius * radius - distance * distance) : 0;
}

function sidePoint(z, sign, fraction) {
  const [x, shoulder, rocker] = crossSection(z);
  return [sign * (x - fraction * 0.075 + 0.014 * Math.sin(fraction * Math.PI)),
    T.MathUtils.lerp(shoulder, rocker, fraction), z];
}

function bodySide(group, sign, start, end, door = false) {
  const part = surface(group, paint, start, end, Math.ceil((end - start) / 0.019), 5, (z, fraction) => {
    const [, shoulder, rocker] = crossSection(z);
    const y = Math.min(shoulder - 0.009, Math.max(rocker, wheelArch(z)));
    return sidePoint(z, sign, fraction * (shoulder - y) / (shoulder - rocker));
  }, sign > 0);
  if (door) part.name = 'Panneau extérieur';
}

const hoodProfile = [[-2.397, .687, .446], [-2.23, .625, .497], [-2.03, .549, .578],
  [-1.79, .493, .643], [-1.60, .478, .696], [-1.25, .520, .750], [-.924, .553, .778]];

function frontShoulder(z, across, sign) {
  const [width, height] = sampleProfile(hoodProfile, z);
  const [outside, shoulder] = crossSection(z);
  const bulge = 0.048 * Math.exp(-(((z + 1.58) / 0.42) ** 2));
  return [sign * T.MathUtils.lerp(width, outside, across),
    T.MathUtils.lerp(height, shoulder, across) + bulge * Math.sin(Math.PI * across), z];
}

function headlamp(group, sign) {
  const base = [[-2.298, 0.09], [-2.043, 0.09], [-2.194, 0.89]];
  const center = [-2.181, 0.36];
  const lens = (material, scale, lift) => {
    surface(group, material, 0, .997, 10, 9, (height, width) => {
      const left = base[0].map((v, j) => T.MathUtils.lerp(v, base[1][j], height));
      const right = base[2].map((v, j) => T.MathUtils.lerp(v, base[1][j], height));
      const [z, across] = left.map((v, j) => T.MathUtils.lerp(center[j], T.MathUtils.lerp(v, right[j], width), scale));
      const point = frontShoulder(z, across, sign);
      point[1] += lift;
      return point;
    }, sign > 0);
  };
  lens(carbon, 1, 0.005);
  lens(optic, 0.81, 0.008);
  lens(whiteLamp, 0.61, 0.012);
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
  cylinder(0.244, 0.010, 0.099, darkMetal);
  cylinder(0.103, 0.018, 0.135, darkMetal);
  cylinder(0.054, 0.022, 0.152, carbon);
  const lip = mesh(roll, new T.TorusGeometry(0.277, 0.009, 8, 44), brightMetal);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = sign * 0.141;
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5;
    const at = (radius, delta = 0, xOffset = 0.153) =>
      [sign * xOffset, Math.cos(angle + delta) * radius, Math.sin(angle + delta) * radius];
    const face = [at(0.084, -0.60), at(0.277, -0.26), at(0.277, 0.178), at(0.104, 0.56)];
    const inner = face.map(([x, y, z]) => [x - sign * 0.034, y, z]);
    panel(roll, darkMetal, face);
    face.forEach((point, index) => {
      const next = (index + 1) % face.length;
      panel(roll, darkMetal, [point, face[next], inner[next], inner[index]]);
    });
    panel(roll, machined, [at(0.089, -0.53, 0.156), at(0.270, -0.236, 0.156),
      at(0.271, 0.011, 0.156), at(0.105, 0.22, 0.156)]);
    const lug = mesh(roll, new T.SphereGeometry(0.012, 6, 4), brightMetal);
    lug.position.fromArray(at(0.066, 0.62, 0.152));
  }
  const caliper = box(wheel, brake, sign * 0.111, -0.086, 0.175, 0.061, 0.101, 0.159);
  caliper.rotation.x = -0.44;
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
  surface(shell, paint, -2.397, -.924, 36, 18, (z, fraction) => {
    const [width, height] = sampleProfile(hoodProfile, z);
    return [(fraction * 2 - 1) * width, height + .014 * Math.sin(Math.PI * fraction), z];
  }, true);
  rod(shell, brightMetal, 0.005, [-0.681, 0.450, -2.400], [0.681, 0.450, -2.400]);

  const canopy = [[-.958, .671, .786], [-.63, .645, .923], [-.29, .612, 1.089], [-.082, .587, 1.162],
    [.157, .508, 1.218], [.572, .540, 1.212], [.959, .550, 1.184]];
  surface(shell, glass, -.958, .959, 36, 18, (z, fraction) => {
    const [width, height] = sampleProfile(canopy, z);
    return [(fraction * 2 - 1) * width, height + .035 * Math.sin(fraction * Math.PI), z];
  }, true);
  panel(shell, paint, [[-.671, .785, -.958], [.671, .785, -.958], [.553, .778, -.924], [-.553, .778, -.924]]);
  for (const sign of [-1, 1]) {
    for (let i = 1; i < canopy.length; i++) {
      const [a, b] = [canopy[i - 1], canopy[i]];
      rod(shell, machined, 0.008, [sign * a[1], a[2], a[0]], [sign * b[1], b[2], b[0]]);
    }
  }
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
    surface(shell, paint, -2.397, -.968, 39, 12, (z, across) => frontShoulder(z, across, sign), sign > 0);
    panel(shell, paint, [side(0.687, 0.446, -2.397), side(0.885, 0.452, -2.39),
      side(0.920, 0.203, -2.385), side(0.706, 0.205, -2.397)]);
    headlamp(shell, sign);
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

    const cushion = new T.SphereGeometry(1, 18, 10);
    const seatBase = mesh(shell, cushion, seat);
    seatBase.position.set(sign * 0.37, .354, .23);
    seatBase.scale.set(.226, .095, .292);
    seatBase.rotation.x = -0.11;
    const back = mesh(shell, cushion, seat);
    back.position.set(sign * .37, .641, .531);
    back.scale.set(.212, .283, .103);
    back.rotation.x = -0.21;
    const headrest = mesh(shell, cushion, warmTrim);
    headrest.position.set(sign * .37, .876, .595);
    headrest.scale.set(.116, .097, .068);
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

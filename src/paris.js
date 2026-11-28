import * as T from 'three';

export const ROAD_EDGE = 8.8;
export const BLOCK = 34;

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

const matte = (color) => new T.MeshLambertMaterial({ color });
const lit = (color, intensity = 0.6) => new T.MeshLambertMaterial({
  color, emissive: color, emissiveIntensity: intensity,
});

const stone = [0xa38c78, 0xb09b82, 0x9e8f83, 0xc0ab8d, 0x8f8278].map(matte);
const moulding = [0xc5b29c, 0xd1bda0, 0xb8a99a, 0xd4c1a3, 0xa69683].map(matte);
const zinc = matte(0x28323f);
const steel = matte(0x241f23);
const iron = matte(0x272d32);
const recess = matte(0x1f2026);
const pane = [lit(0xc28853, 0.26), lit(0x374757, 0.035), lit(0x6b5346, 0.05), lit(0xe6a063, 0.61)];
const curb = matte(0x8c857d);
const sidewalk = matte(0x625a55);
const square = matte(0x474747);
const quayStone = matte(0x86786a);
const marking = matte(0xa8a39a);
const foliage = [0x323e32, 0x252f2b, 0x45513d].map(matte);
const wood = matte(0x54443a);
const shop = [0x4f312d, 0x294441, 0x453f34, 0x423536].map(matte);
const canvasLight = matte(0x9d8261);
for (const material of [...shop, canvasLight]) material.side = T.DoubleSide;
const bulb = lit(0xffc88a, 2.3);
const cubic = new T.BoxGeometry(1, 1, 1);
const crown = new T.IcosahedronGeometry(1, 1);
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 9);
const roofGeometry = new T.CylinderGeometry(0.58, 0.7071, 1, 4, 1);
roofGeometry.rotateY(Math.PI / 4);
const awningGeometry = new T.BufferGeometry();
awningGeometry.setAttribute('position', new T.Float32BufferAttribute([
  -0.5, 0.5, 0.5, -0.5, -0.5, -0.5, 0.5, 0.5, 0.5,
  0.5, 0.5, 0.5, -0.5, -0.5, -0.5, 0.5, -0.5, -0.5,
], 3));
awningGeometry.computeVertexNormals();
const quad = new T.PlaneGeometry(1, 1);

function textureBoard(words, background = '#2a211e', ink = '#f6ca98') {
  return canvasTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = ink;
    ctx.font = 'bold 33px Georgia';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words, w / 2, h / 2 + 2);
  });
}

function asphaltMaterial() {
  const map = canvasTexture(512, 512, (ctx, w, h) => {
    const data = ctx.createImageData(w, h);
    const sample = random(83);
    for (let i = 0; i < data.data.length; i += 4) {
      const base = 49;
      const fleck = (sample() - 0.5) * 24 + (sample() > 0.98 ? 26 : 0);
      data.data[i] = base + fleck;
      data.data[i + 1] = base + fleck + 2;
      data.data[i + 2] = base + fleck + 5;
      data.data[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(6, 11);
  map.anisotropy = 8;
  return new T.MeshLambertMaterial({ map, color: 0xa5a4ad });
}

function softShadowMap() {
  return canvasTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    glow.addColorStop(0, 'rgba(0,0,0,0.98)');
    glow.addColorStop(0.49, 'rgba(0,0,0,0.70)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  });
}

export function makeShadow(opacity = 0.8) {
  const part = new T.Mesh(quad, new T.MeshBasicMaterial({
    map: softShadowMap(), transparent: true, opacity, depthWrite: false,
  }));
  part.rotation.x = -Math.PI / 2;
  part.position.y = 0.013;
  return part;
}

function lightPoolMap() {
  return canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,218,169,0.44)');
    gradient.addColorStop(0.35, 'rgba(255,186,117,0.19)');
    gradient.addColorStop(1, 'rgba(255,161,84,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function cityAssets() {
  const labels = [['CAFÉ DE PARIS', '#3d2722'], ['BRASSERIE', '#263534'], ['LE COMPTOIR', '#40352a'], ['HÔTEL', '#3b2d2d']];
  return {
    asphalt: asphaltMaterial(),
    water: new T.ShaderMaterial({
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { travel: { value: 0 } }]),
      fog: true,
      vertexShader: `
        varying vec3 vWorld;
        #include <fog_pars_vertex>
        void main() {
          vec4 local = instanceMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * local).xyz;
          vec4 mvPosition = modelViewMatrix * local;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        varying vec3 vWorld;
        uniform float travel;
        #include <fog_pars_fragment>
        void main() {
          float z = vWorld.z - travel;
          float x = vWorld.x;
          float chop = sin(z * 2.3 + sin(x * 0.73 + z * 0.31) * 2.8);
          chop += sin(z * 5.8 - x * 0.42) * 0.39;
          float glint = pow(clamp(chop * 0.30 + 0.35, 0.0, 1.0), 3.6);
          float ripple = 0.45 + 0.55 * sin(x * 0.065 + sin(z * 0.29) * 0.27);
          vec3 color = vec3(0.012, 0.027, 0.042) + vec3(0.047, 0.074, 0.105) * glint * ripple;
          color += vec3(0.09, 0.045, 0.019) * glint * pow(max(0.0, sin(z * 0.155)), 6.0);
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    }),
    pools: new T.MeshBasicMaterial({
      map: lightPoolMap(), transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      color: 0xb0794e, opacity: 0.47,
    }),
    signs: labels.map(([label, color]) => new T.MeshBasicMaterial({ map: textureBoard(label, color), color: 0xb39b85 })),
  };
}

function buildBlock(index, assets) {
  const group = new T.Group();
  const buildings = [new T.Group(), new T.Group()];
  const river = new T.Group();
  const verge = new T.Group();
  group.add(...buildings, river, verge);
  const next = random(332 + index * 35);
  const batches = new Map();
  const object = new T.Object3D();
  let destination = group;

  function instance(geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const key = destination.id + '/' + geometry.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, { geometry, material, destination, transforms: [] });
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    object.rotation.set(rx, ry, rz);
    object.updateMatrix();
    batches.get(key).transforms.push(object.matrix.clone());
  }
  const box = (material, ...values) => instance(cubic, material, ...values);
  const post = (material, ...values) => instance(cylinder, material, ...values);

  instance(quad, assets.asphalt, 0, 0, 0, ROAD_EDGE * 2 + 0.3, BLOCK + 0.025, 1, -Math.PI / 2);
  for (let z = -14.5; z < 15; z += 5.7) {
    box(marking, 0, 0.009, z, 0.102, 0.003, 2.28);
    box(marking, -4.44, 0.009, z, 0.084, 0.003, 1.75);
    box(marking, 4.44, 0.009, z, 0.084, 0.003, 1.75);
  }
  if (index % 2 === 0) {
    for (let x = -7.8; x <= 7.9; x += 0.89) {
      box(marking, x, 0.012, -14.4, 0.39, 0.004, 2.28);
    }
  }

  destination = river;
  instance(quad, assets.water, 39.1, -1.43, 0, 50.5, BLOCK + 0.04, 1, -Math.PI / 2);
  box(quayStone, 14.18, -0.68, 0, 0.60, 1.55, BLOCK);
  box(square, 76, -0.20, 0, 25, 0.31, BLOCK);
  box(quayStone, 14.05, 0.47, 0, 0.21, 0.12, BLOCK);
  for (let z = -16.6; z < 17; z += 2.5) {
    box(quayStone, 14.05, 0.28, z, 0.37, 0.56, 0.22);
    box(iron, 14.05, 0.22, z + 0.55, 0.052, 0.37, 0.052);
    box(iron, 14.05, 0.22, z + 1.39, 0.052, 0.37, 0.052);
  }
  destination = verge;
  box(square, 37.7, -0.36, 0, 47.0, 0.30, BLOCK);

  for (const side of [-1, 1]) {
    const x = (distance) => side * distance;
    destination = group;
    box(sidewalk, x(11.5), 0.035, 0, 5.4, 0.12, BLOCK);
    box(curb, x(8.9), 0.082, 0, 0.24, 0.164, BLOCK);
    if (side < 0) box(square, -36.6, -0.36, 0, 45, 0.30, BLOCK);
    destination = buildings[(side + 1) / 2];

    for (let blockHouse = 0; blockHouse < 2; blockHouse++) {
      const origin = blockHouse * 16.5 - 8.15;
      const variant = Math.floor(next() * stone.length);
      const facade = stone[variant];
      const border = moulding[variant];
      const storefront = shop[(index + blockHouse + (side > 0 ? 1 : 0)) % shop.length];
      const floors = next() > 0.6 ? 5 : 4;
      const face = 12.6 + next() * 0.45;
      const height = 3.9 + floors * 2.56;
      const bays = blockHouse % 2 ? 4 : 5;
      const width = blockHouse % 2 ? 15.9 : 16.3;
      const bayStep = (width - 1.3) / bays;

      box(facade, x(face + 4.4), height * 0.5, origin, 8.8, height, width);
      instance(roofGeometry, zinc, x(face + 4.5), height + 1.44, origin, 9.3, 2.9, width + 0.27);
      box(border, x(face + 0.17), height + 0.04, origin, 0.66, 0.20, width + 0.09);
      box(border, x(face - 0.05), height - 0.28, origin, 0.32, 0.16, width + 0.05);
      box(border, x(face - 0.052), 3.89, origin, 0.30, 0.16, width + 0.04);
      for (const z of [-width / 2 + 0.21, width / 2 - 0.21]) {
        box(border, x(face - 0.025), 0.5 * height, origin + z, 0.16, height, 0.48);
      }
      for (let level = 0; level < floors; level++) {
        const y = 5.11 + level * 2.56;
        if (level === 1 || level === floors - 1) {
          box(border, x(face - 0.20), y - 0.86, origin, 0.53, 0.16, width + 0.02);
          box(iron, x(face - 0.45), y - 0.25, origin, 0.05, 0.063, width - 0.4);
        }
        for (let bay = 0; bay < bays; bay++) {
          const z = origin + (bay - (bays - 1) / 2) * bayStep;
          const window = pane[Math.floor(next() * pane.length)];
          box(border, x(face - 0.035), y + 0.025, z, 0.15, 1.90, 1.28);
          box(recess, x(face - 0.115), y - 0.04, z, 0.041, 1.58, 0.96);
          box(window, x(face - 0.14), y - 0.045, z, 0.014, 1.48, 0.87);
          box(iron, x(face - 0.157), y - 0.045, z, 0.035, 1.52, 0.050);
          box(iron, x(face - 0.158), y + 0.22, z, 0.038, 0.057, 0.89);
          box(border, x(face - 0.10), y + 0.94, z, 0.21, 0.14, 1.39);
          box(border, x(face - 0.127), y - 0.865, z, 0.26, 0.12, 1.34);
          for (const offset of [-0.46, -0.23, 0, 0.23, 0.46]) {
            box(iron, x(face - 0.39), y - 0.59, z + offset, 0.036, 0.50, 0.034);
          }
          box(iron, x(face - 0.4), y - 0.36, z, 0.05, 0.056, 1.0);
          if (level === floors - 1 && bay % 2 === 0) {
            box(zinc, x(face + 0.37), height + 0.88, z, 0.61, 1.37, 1.1);
            box(border, x(face + 0.033), height + 0.88, z, 0.16, 1.08, 0.78);
            box(pane[1], x(face - 0.055), height + 0.88, z, 0.025, 0.85, 0.54);
            box(facade, x(face + 3.1), height + 2.8, z + 0.74, 0.76, 1.07, 0.7);
          }
        }
        // The exposed corner façades continue the street-facing stonework.
        for (const end of [-1, 1]) {
          const faceZ = origin + end * (width / 2 + 0.044);
          box(border, x(face + 4.4), y - 0.89, faceZ, 8.93, 0.105, 0.14);
          for (const across of [1.52, 4.37, 7.17]) {
            const window = pane[Math.floor(next() * pane.length)];
            box(border, x(face + across), y, faceZ, 1.30, 1.92, 0.115);
            box(window, x(face + across), y - 0.025, faceZ + end * 0.063, 0.92, 1.48, 0.031);
            box(iron, x(face + across), y - 0.025, faceZ + end * 0.084, 0.054, 1.55, 0.04);
            box(iron, x(face + across), y + 0.21, faceZ + end * 0.084, 0.95, 0.054, 0.04);
          }
        }
      }
      box(storefront, x(face - 0.055), 1.86, origin, 0.22, 3.44, width - 0.7);
      for (let bay = 0; bay < bays; bay++) {
        const z = origin + (bay - (bays - 1) / 2) * bayStep;
        box(pane[bay % 2 === 0 ? 3 : 0], x(face - 0.187), 1.54, z, 0.045, 2.19, bayStep * 0.76);
        box(iron, x(face - 0.225), 1.55, z, 0.05, 2.19, 0.075);
        box(storefront, x(face - 0.229), 2.12, z, 0.06, 0.08, bayStep * 0.79);
        box(storefront, x(face - 0.23), 0.93, z, 0.05, 0.44, bayStep * 0.77);
      }
      instance(quad, assets.signs[(index + blockHouse) % assets.signs.length],
        x(face - 0.28), 3.15, origin, 3.8, 0.64, 1, 0, -side * Math.PI / 2);

      if ((index + blockHouse) % 3 !== 2) {
        for (let strip = -8; strip <= 8; strip++) {
          const z = origin + strip * 0.42;
          const color = strip % 3 === 0 ? canvasLight : storefront;
          instance(awningGeometry, color, x(face - 0.81), 2.77, z, 0.42, 0.51, 1.30, 0, side * Math.PI / 2);
          box(color, x(face - 1.46), 2.47, z, 0.061, 0.156, 0.42);
        }
        for (const z of [origin - 2.1, origin, origin + 2.1]) {
          post(wood, x(face - 2.10), 0.77, z, 0.81, 0.07, 0.81);
          post(iron, x(face - 2.10), 0.43, z, 0.10, 0.58, 0.10);
          for (const offset of [-0.57, 0.57]) {
            post(wood, x(face - 2.14), 0.50, z + offset, 0.48, 0.073, 0.47);
            box(iron, x(face - 2.36), 0.52, z + offset, 0.055, 0.72, 0.47);
          }
        }
      }
    }

    for (const z of [-10.5, 8.2]) {
      post(iron, x(9.37), 2.15, z, 0.17, 4.1, 0.17);
      post(iron, x(9.37), 0.37, z, 0.35, 0.65, 0.35);
      box(iron, x(9.18), 4.19, z, 0.50, 0.10, 0.093);
      post(bulb, x(8.92), 4.01, z, 0.27, 0.28, 0.27);
      const cap = 0.40;
      instance(roofGeometry, iron, x(8.92), 4.21, z, cap, 0.16, cap);
      instance(quad, assets.pools, x(7.84), 0.017, z, 10.4, 15.1, 1, -Math.PI / 2);
    }

    if (index % 3 !== 1) {
      for (const z of [-13.3, 2.9, 14.2]) {
        post(wood, x(10.66), 2.0, z, 0.34, 3.7, 0.34);
        for (let leaf = 0; leaf < 4; leaf++) {
          instance(crown, foliage[leaf % foliage.length], x(10.64 + (next() - 0.5) * 2),
            4.35 + next() * 2.5, z + (next() - 0.5) * 3, 1.2 + next(), 1.5, 1.7, next(), next(), 0);
        }
      }
    }
    for (let z = -15.6; z < 16; z += 3.9) {
      post(iron, x(9.14), 0.41, z, 0.16, 0.63, 0.16);
    }
  }

  for (const { geometry, material, destination, transforms } of batches.values()) {
    const set = new T.InstancedMesh(geometry, material, transforms.length);
    transforms.forEach((matrix, index) => set.setMatrixAt(index, matrix));
    set.instanceMatrix.needsUpdate = true;
    destination.add(set);
  }
  return { group, buildings, river, verge };
}

export function createBoulevard(scene, count = 13) {
  const assets = cityAssets();
  const blocks = Array.from({ length: count }, (_, index) => buildBlock(index, assets));
  blocks.forEach(({ group }) => scene.add(group));

  return {
    update(distance, sceneryAt) {
      assets.water.uniforms.travel.value = distance;
      blocks.forEach(({ group, buildings, river, verge }, index) => {
        const cycleLength = count * BLOCK;
        const progress = distance % cycleLength;
        let z = (1 - index) * BLOCK + progress;
        if (z > BLOCK * 1.62) z -= cycleLength;
        group.position.z = z;
        group.visible = z > -268;
        const scenery = sceneryAt(distance - z);
        buildings.forEach((side, index) => { side.visible = !scenery.open[index]; });
        river.visible = scenery.river === 1;
        verge.visible = !river.visible;
      });
    },
  };
}

export function createEiffel({ illuminated = false } = {}) {
  const tower = new T.Group();
  const main = illuminated ? lit(0xc98846, 0.96) : lit(0x95735d, 0.21);
  const bracing = illuminated ? lit(0xa46a3a, 0.65) : lit(0x806453, 0.23);
  const dazzling = illuminated ? lit(0xffc982, 1.65) : lit(0xe6b286, 0.81);
  const masonry = lit(0x83776a, 0.76);
  const lattice = new T.BoxGeometry(1, 1, 1);
  const up = new T.Vector3(0, 1, 0);
  const sets = new Map();
  const object = new T.Object3D();
  const point = (x, y, z) => new T.Vector3(x, y, z);
  const profile = [[0, 14.1], [7, 11.1], [14, 8.5], [21, 6.6], [28, 5.2], [35, 4.3],
    [44, 3.45], [55, 2.76], [66, 2.1], [77, 1.54], [87, 1.26], [92, 1.08]];

  function strut(a, b, width = 0.20, material = main) {
    const direction = b.clone().sub(a);
    object.position.copy(a).addScaledVector(direction, 0.5);
    object.scale.set(width, direction.length(), width);
    object.quaternion.setFromUnitVectors(up, direction.normalize());
    object.updateMatrix();
    if (!sets.has(material)) sets.set(material, []);
    sets.get(material).push(object.matrix.clone());
  }
  for (let i = 0; i < profile.length - 1; i++) {
    const [y, radius] = profile[i];
    const [topY, topRadius] = profile[i + 1];
    for (const sign of [-1, 1]) {
      for (const side of [-1, 1]) {
        strut(point(sign * radius, y, side * radius), point(sign * topRadius, topY, side * topRadius), i < 5 ? 0.84 - 0.08 * i : 0.43 - 0.017 * (i - 5));
      }
      if (i >= 2) {
        const a = point(-radius, y, sign * radius);
        const b = point(radius, y, sign * radius);
        const c = point(-topRadius, topY, sign * topRadius);
        const d = point(topRadius, topY, sign * topRadius);
        for (const [start, end] of [[a, d], [b, c], [c, d]]) {
          strut(start, end, 0.13, bracing);
          strut(point(start.z, start.y, start.x), point(end.z, end.y, end.x), 0.13, bracing);
        }
      }
    }
  }
  for (const [y, size] of [[20.8, 14.1], [35.1, 9.91], [86.8, 3.2], [92.1, 2.89]]) {
    const deck = new T.Mesh(lattice, main);
    deck.position.y = y;
    deck.scale.set(size, 0.8, size);
    tower.add(deck);
    for (const sign of [-1, 1]) {
      strut(point(-size / 2, y + 0.31, sign * size / 2), point(size / 2, y + 0.31, sign * size / 2), 0.075, dazzling);
      strut(point(sign * size / 2, y + 0.31, -size / 2), point(sign * size / 2, y + 0.31, size / 2), 0.075, dazzling);
      for (let bay = 0; bay <= 12; bay++) {
        const offset = (bay / 12 - 0.5) * size;
        strut(point(offset, y + 0.36, sign * size / 2), point(offset, y + 0.83, sign * size / 2), 0.09);
        strut(point(sign * size / 2, y + 0.36, offset), point(sign * size / 2, y + 0.83, offset), 0.09);
      }
      strut(point(-size / 2, y + 0.83, sign * size / 2), point(size / 2, y + 0.83, sign * size / 2), 0.12);
      strut(point(sign * size / 2, y + 0.83, -size / 2), point(sign * size / 2, y + 0.83, size / 2), 0.12);
    }
  }
  for (const side of [-1, 1]) {
    const arch = [[-13.5, 0], [-11.2, 5.7], [-8.4, 10.7], [-4.5, 14.9], [0, 16.3],
      [4.5, 14.9], [8.4, 10.7], [11.2, 5.7], [13.5, 0]];
    for (let i = 1; i < arch.length; i++) {
      const [a, ay] = arch[i - 1];
      const [b, by] = arch[i];
      const curveDepth = (h) => side * (13.8 - h * 0.26);
      strut(point(a, ay, curveDepth(ay)), point(b, by, curveDepth(by)), 0.42);
      strut(point(curveDepth(ay), ay, a), point(curveDepth(by), by, b), 0.42);
    }
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const footing = new T.Mesh(lattice, masonry);
      footing.position.set(x * 14.05, .39, z * 14.05);
      footing.scale.set(3.95, .78, 3.95);
      tower.add(footing);
      strut(point(x * 1.03, 92.42, z * 1.03), point(x * .29, 95.3, z * .29), 0.16, main);
    }
  }
  strut(point(0, 94.8, 0), point(0, 98.1, 0), 0.53, main);
  strut(point(0, 98.1, 0), point(0, 100, 0), 0.20, main);
  for (const [material, matrices] of sets) {
    const batch = new T.InstancedMesh(lattice, material, matrices.length);
    matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
    tower.add(batch);
  }
  const beacon = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), dazzling);
  beacon.position.y = 99.9;
  tower.add(beacon);
  return tower;
}

export function decorateSky(scene) {
  const sky = new T.Mesh(new T.SphereGeometry(315, 32, 18), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vLocal;
      void main() {
        vec3 dir = normalize(vLocal);
        float alt = max(dir.y, 0.0);
        vec3 deep = vec3(0.006, 0.012, 0.028);
        vec3 middle = vec3(0.022, 0.037, 0.066);
        vec3 horizon = vec3(0.090, 0.074, 0.074);
        float glow = pow(max(0.0, dot(dir, normalize(vec3(-0.26, 0.03, 0.85)))), 4.0);
        vec3 color = mix(horizon * (0.52 + 0.48 * glow), middle, smoothstep(0.0, 0.29, alt));
        color = mix(color, deep, smoothstep(0.17, 0.78, alt));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -100;
  scene.add(sky);
  scene.fog = new T.FogExp2(0x514741, 0.0061);
  return sky;
}

export function reflectionTexture() {
  const texture = canvasTexture(1024, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#91aace');
    sky.addColorStop(0.38, '#6986a7');
    sky.addColorStop(0.53, '#505768');
    sky.addColorStop(0.62, '#252736');
    sky.addColorStop(1, '#141922');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#edf4ff';
    ctx.fillRect(80, 120, 156, 25);
    ctx.fillStyle = '#c6d6f0';
    ctx.fillRect(468, 113, 154, 42);
    ctx.fillStyle = '#fcdbbd';
    ctx.fillRect(730, 191, 232, 13);
    ctx.fillStyle = '#f3e6d9';
    ctx.fillRect(255, 225, 45, 17);
    ctx.fillRect(340, 226, 29, 22);
  });
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}

import * as T from 'three';

const PICKUPS = {
  booster: { first: 27, spacing: 94, positions: [0, -4.5, 4.25, -2.15, 6.15, 1.75, -6.10, 0], reach: 1.43 },
  battery: { first: 60, spacing: 87, positions: [2.23, -2.23, 2.23, -5.58, 3.70, 6.05, -2.23, 0], reach: 1.68 },
};
const HORIZON = 168;

function pickupPosition({ first, spacing, positions }, index) {
  return { x: positions[index % positions.length], distance: first + index * spacing };
}

export function crossedPickup(kind, previous, current, lastCollected = -1) {
  const track = PICKUPS[kind];
  const from = Math.max(lastCollected + 1, Math.ceil((previous.distance - 2.15 - track.first) / track.spacing), 0);
  const end = Math.floor((current.distance + 2.15 - track.first) / track.spacing);
  for (let index = from; index <= end; index++) {
    const pickup = pickupPosition(track, index);
    const advance = current.distance - previous.distance;
    const fraction = advance > 0 ? T.MathUtils.clamp((pickup.distance - previous.distance) / advance, 0, 1) : 1;
    const x = T.MathUtils.lerp(previous.x, current.x, fraction);
    const y = T.MathUtils.lerp(previous.y, current.y, fraction);
    if (Math.abs(x - pickup.x) < track.reach && y < 2.68) return index;
  }
  return -1;
}

function hologramMaterial(tint) {
  return new T.ShaderMaterial({
    uniforms: { phase: { value: 0 }, tint: { value: new T.Color(tint) } },
    side: T.DoubleSide, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      void main(){
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vView = -view.xyz;
        vNormal = normalize(normalMatrix * normal);
        vLocal = position;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      uniform float phase;
      uniform vec3 tint;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      void main(){
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.55);
        float lines = smoothstep(0.60, 0.94, sin(vLocal.y * 69.0 - phase * 7.0));
        float scan = exp(-11.0 * abs(fract(vLocal.y * 0.31 - phase * 0.54) - 0.5));
        float opacity = (0.21 + 0.64 * fresnel + 0.15 * lines + 0.22 * scan);
        gl_FragColor = vec4(tint, opacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

function part(parent, geometry, material, x, y, z) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function lamp(color, opacity = .83) {
  return new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false });
}

function boosterHologram() {
  const model = new T.Group();
  const light = lamp(0x58e8ff);
  const bright = lamp(0xb6f7ff, .86);
  const dim = lamp(0x177a9e, .54);
  const shell = hologramMaterial(0x47d7f8);
  const smallRing = new T.TorusGeometry(0.294, 0.012, 5, 28);
  const outlines = [-1.25, -0.95, -0.50, 0.0, 0.51, 0.93, 1.15];
  part(model, new T.CylinderGeometry(0.286, 0.32, 2.39, 28, 3, true), shell, 0, -0.03, 0);
  part(model, new T.CylinderGeometry(0.231, 0.298, 0.21, 28, 1, false), shell, 0, 1.22, 0);
  part(model, new T.CylinderGeometry(0.32, 0.36, 0.16, 28, 1, false), dim, 0, -1.19, 0);
  for (const height of outlines) {
    const band = part(model, smallRing, height === 1.15 || height < -0.9 ? bright : light, 0, height, 0);
    band.rotation.x = Math.PI / 2;
    band.scale.setScalar(1 + (1.1 - height) * 0.037);
  }
  const lattice = [];
  for (let row = -3; row <= 3; row++) lattice.push(row * .048, 0, -.22, row * .048, 0, .22);
  for (let column = -4; column <= 4; column++) lattice.push(-.17, 0, column * .052, .17, 0, column * .052);
  for (const edge of [-.17, .17]) lattice.push(edge, 0, -.22, edge, 0, .22);
  const grid = new T.BufferGeometry();
  grid.setAttribute('position', new T.Float32BufferAttribute(lattice, 3));
  const wire = new T.LineBasicMaterial({ color: 0x88f2ff, transparent: true, opacity: .91, depthWrite: false });
  for (let side = 0; side < 4; side++) {
    const fins = new T.Group();
    fins.rotation.y = side * Math.PI / 2;
    model.add(fins);
    const fin = new T.Group();
    fin.position.set(0.395, 0.95, 0);
    fin.rotation.z = 0.18;
    fins.add(fin);
    fin.add(new T.LineSegments(grid, wire));
    const skirt = part(fins, new T.ConeGeometry(0.19, 0.41, 3), shell, 0.30, -1.08, 0);
    skirt.rotation.z = -0.8;
  }
  const nozzle = new T.CylinderGeometry(0.054, 0.078, 0.16, 8);
  const exhaust = new T.ConeGeometry(0.065, 0.40, 8);
  for (let index = 0; index < 7; index++) {
    const angle = index * Math.PI / 3;
    const radius = index === 6 ? 0 : 0.154;
    const x = radius * Math.cos(angle);
    const z = radius * Math.sin(angle);
    part(model, nozzle, bright, x, -1.31, z);
    part(model, exhaust, shell, x, -1.53, z).rotation.z = Math.PI;
  }
  return { model, shell, light, dim };
}

function batteryHologram() {
  const model = new T.Group();
  const light = lamp(0xff5265, .92);
  const dim = lamp(0xc32335, .58);
  const shell = hologramMaterial(0xff2437);
  const bolt = new T.Shape();
  const points = [[.21, 1.25], [-.72, -.13], [-.13, -.13], [-.36, -1.19], [.77, .22], [.16, .22], [.46, 1.25]];
  points.forEach(([x, y], index) => index === 0 ? bolt.moveTo(x, y) : bolt.lineTo(x, y));
  bolt.closePath();
  const geometry = new T.ExtrudeGeometry(bolt, { depth: .235, bevelThickness: .035, bevelSize: .055, bevelSegments: 2 });
  geometry.translate(0, 0, -.1175);
  part(model, geometry, shell, 0, 0, 0);
  for (const z of [-.155, .155]) {
    const border = new T.LineLoop(new T.BufferGeometry().setFromPoints(points.map(([x, y]) => new T.Vector3(x, y, z))),
      new T.LineBasicMaterial({ color: 0xff9da6, transparent: true, opacity: .9, depthWrite: false, toneMapped: false }));
    model.add(border);
  }
  return { model, shell, light, dim };
}

function createPickupTrack(scene, kind, { model, shell, light, dim }) {
  const track = PICKUPS[kind];
  const outer = new T.RingGeometry(1.06, 1.13, 36);
  const inner = new T.RingGeometry(.78, .82, 30);
  const slots = Array.from({ length: Math.ceil(HORIZON / track.spacing) + 2 }, () => {
    const root = new T.Group();
    const projection = model.clone();
    part(root, outer, light, 0, .039, 0).rotation.x = -Math.PI / 2;
    part(root, inner, dim, 0, .042, 0).rotation.x = -Math.PI / 2;
    root.add(projection);
    root.visible = false;
    scene.add(root);
    return { root, projection };
  });
  let collected = -1;
  return {
    reset() {
      collected = -1;
      slots.forEach(({ root }) => { root.visible = false; });
    },
    collect(previous, current) {
      const index = crossedPickup(kind, previous, current, collected);
      if (index < 0) return false;
      collected = index;
      return true;
    },
    update(distance, time) {
      const first = Math.max(0, Math.ceil((distance - track.first - 3) / track.spacing));
      shell.uniforms.phase.value = time;
      slots.forEach(({ root, projection }, slot) => {
        const index = first + slot;
        const { x, distance: pickup } = pickupPosition(track, index);
        const ahead = pickup - distance;
        root.visible = index !== collected && ahead <= HORIZON;
        if (!root.visible) return;
        root.position.set(x, 0, -ahead);
        projection.position.y = 1.82 + Math.sin(time * 2.4 + index * 2.1) * .15;
        projection.rotation.set(.13, time * 1.73 + index * 2.1, .09);
      });
    },
  };
}

export function createPickups(scene) {
  return {
    booster: createPickupTrack(scene, 'booster', boosterHologram()),
    battery: createPickupTrack(scene, 'battery', batteryHologram()),
  };
}

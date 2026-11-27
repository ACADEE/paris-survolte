import * as T from 'three';

const FIRST_PICKUP = 37;
const SPACING = 71;
const POSITIONS = [0.0, -4.5, 4.25, -2.15, 6.15, 1.75, -6.10, 0.0];
const HORIZON = 168;

function pickupPosition(index) {
  return { x: POSITIONS[index % POSITIONS.length], distance: FIRST_PICKUP + index * SPACING };
}

export function crossedBooster(previous, current, lastCollected = -1) {
  const from = Math.max(lastCollected + 1, Math.ceil((previous.distance - 2.15 - FIRST_PICKUP) / SPACING), 0);
  const end = Math.floor((current.distance + 2.15 - FIRST_PICKUP) / SPACING);
  for (let index = from; index <= end; index++) {
    const pickup = pickupPosition(index);
    const advance = current.distance - previous.distance;
    const fraction = advance > 0 ? T.MathUtils.clamp((pickup.distance - previous.distance) / advance, 0, 1) : 1;
    const x = T.MathUtils.lerp(previous.x, current.x, fraction);
    const y = T.MathUtils.lerp(previous.y, current.y, fraction);
    if (Math.abs(x - pickup.x) < 1.30 && y < 2.33) return index;
  }
  return -1;
}

function hologram() {
  const root = new T.Group();
  const model = new T.Group();
  const light = new T.MeshBasicMaterial({ color: 0x58e8ff, transparent: true, opacity: 0.83, depthWrite: false });
  const bright = new T.MeshBasicMaterial({ color: 0xb6f7ff, transparent: true, opacity: 0.86, depthWrite: false });
  const dim = new T.MeshBasicMaterial({ color: 0x177a9e, transparent: true, opacity: 0.54, depthWrite: false });
  const shell = new T.ShaderMaterial({
    uniforms: { phase: { value: 0 } }, side: T.DoubleSide, transparent: true, depthWrite: false,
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
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      void main(){
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.55);
        float lines = smoothstep(0.60, 0.94, sin(vLocal.y * 69.0 - phase * 7.0));
        float scan = exp(-11.0 * abs(fract(vLocal.y * 0.31 - phase * 0.54) - 0.5));
        float opacity = (0.21 + 0.64 * fresnel + 0.15 * lines + 0.22 * scan);
        gl_FragColor = vec4(0.055, 0.65, 0.93, opacity);
        #include <colorspace_fragment>
      }
    `,
  });

  function part(parent, geometry, material, x, y, z) {
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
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
  const base = part(root, new T.RingGeometry(0.94, 1.0, 36), light, 0, 0.039, 0);
  base.rotation.x = -Math.PI / 2;
  const second = part(root, new T.RingGeometry(0.698, 0.72, 28), dim, 0, 0.042, 0);
  second.rotation.x = -Math.PI / 2;
  root.add(model);
  return { root, model, shell };
}

export function createBoosters(scene) {
  const active = Array.from({ length: Math.ceil(HORIZON / SPACING) + 2 }, () => hologram());
  active.forEach(({ root }) => { root.visible = false; scene.add(root); });
  let collected = -1;
  return {
    reset() {
      collected = -1;
      active.forEach(({ root }) => { root.visible = false; });
    },
    collect(previous, current) {
      const index = crossedBooster(previous, current, collected);
      if (index < 0) return false;
      collected = index;
      return true;
    },
    update(distance, time) {
      const first = Math.max(0, Math.ceil((distance - FIRST_PICKUP - 3) / SPACING));
      active.forEach(({ root, model, shell }, slot) => {
        const index = first + slot;
        const { x, distance: pickup } = pickupPosition(index);
        const ahead = pickup - distance;
        root.visible = index !== collected && ahead <= HORIZON;
        if (!root.visible) return;
        root.position.set(x, 0, -ahead);
        model.position.y = 1.81 + Math.sin(time * 2.4 + index * 2.1) * 0.145;
        model.rotation.set(0.17, time * 1.75 + index * 2.1, 0.11);
        shell.uniforms.phase.value = time;
      });
    },
  };
}

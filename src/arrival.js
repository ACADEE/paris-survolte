import * as T from 'three';
import { createEiffel } from './paris.js';

function streetReflection() {
  const width = 384;
  const height = 192;
  const pixels = new Uint16Array(width * height * 4);
  const softboxes = [
    [.13, .29, .11, .033, [3.7, 4.8, 6.2]],
    [.54, .33, .085, .055, [5.6, 5.40, 4.9]],
    [.77, .43, .026, .13, [1.75, 2.43, 3.71]],
    [.39, .44, .018, .078, [4.25, 0.88, 0.62]],
    [.91, .56, .103, .024, [2.20, 2.37, 2.54]],
  ];
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const overhead = Math.exp(-(((v - .28) / .22) ** 2)) * .22;
      const values = [.027 + overhead * .72, .034 + overhead * .85, .049 + overhead];
      for (const [cx, cy, w, h, brightness] of softboxes) {
        const wrap = Math.min(Math.abs(u - cx), 1 - Math.abs(u - cx));
        const shape = Math.exp(-((wrap / w) ** 4 + ((v - cy) / h) ** 4) * 2.45);
        for (let channel = 0; channel < 3; channel++) values[channel] += shape * brightness[channel];
      }
      const pixel = (y * width + x) * 4;
      values.forEach((value, channel) => { pixels[pixel + channel] = T.DataUtils.toHalfFloat(value); });
      pixels[pixel + 3] = T.DataUtils.toHalfFloat(1);
    }
  }
  const map = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.LinearSRGBColorSpace;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const worldShader = `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export function createParisArrival(scene) {
  const group = new T.Group();
  const backdrop = new T.Mesh(new T.SphereGeometry(320, 32, 20), new T.ShaderMaterial({
    vertexShader: worldShader,
    side: T.BackSide,
    depthWrite: false,
    fragmentShader: `
      varying vec3 vWorld;
      void main() {
        vec3 d = normalize(vWorld);
        float haze = pow(max(dot(d, normalize(vec3(.035, .03, -1.0))), 0.0), 4.0);
        float elevation = smoothstep(-.028, .43, d.y);
        float cloud = .45 + .31 * sin(d.y * 36.0 + sin(d.x * 15.0) * 1.4)
          + .13 * sin(d.y * 67.0 + d.x * 16.0 + sin(d.x * 38.0));
        vec3 color = mix(vec3(.039, .028, .043), vec3(.007, .014, .032), elevation);
        color += haze * exp(-6.6 * abs(d.y - .02)) * vec3(.073, .036, .022);
        color += cloud * elevation * (1.0 - elevation) * vec3(.030, .037, .065);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  backdrop.renderOrder = -110;
  group.add(backdrop);

  const floor = new T.Mesh(new T.PlaneGeometry(17.62, 248), new T.ShaderMaterial({
    vertexShader: worldShader,
    fragmentShader: `
      varying vec3 vWorld;
      float hash(vec2 value) {
        return fract(sin(dot(value, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec2 p = vWorld.xz;
        vec2 stone = p * vec2(3.65, 4.90);
        stone.x += .5 * mod(floor(stone.y), 2.0);
        vec2 joint = abs(fract(stone) - .5);
        float tile = 1.0 - smoothstep(.420, .492, max(joint.x, joint.y));
        float fade = smoothstep(19.0, 61.0, distance(vWorld, cameraPosition));
        float grain = hash(floor(p * 64.0));
        float wet = mix(.60 + .37 * tile * hash(floor(stone)) + .16 * grain, .94, fade);
        float lane = exp(-pow((p.x - 1.8) * .25, 2.0));
        float reflection = pow(max(0.0, sin(p.y * 3.0 + grain * .23)), 4.0) * .40 + .60;
        float edge = smoothstep(2.3, 8.7, abs(p.x));
        float storefront = pow(max(0.0, cos(p.y * .35 + step(0.0, p.x) * 2.3)), 4.0);
        float lamps = max(storefront * .6, pow(max(0.0, cos(p.y * .19 - .65)), 9.0));
        vec3 color = vec3(.014, .020, .030) * wet;
        color += lane * reflection * vec3(.038, .051, .074) * wet;
        color += edge * lamps * reflection * vec3(.094, .041, .014) * wet;
        color = mix(color, vec3(.060, .045, .052), smoothstep(65.0, 172.0, -p.y));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, .006, -105);
  group.add(floor);

  const tower = createEiffel({ illuminated: true });
  tower.position.set(2.2, 0, -147);
  tower.rotation.y = -.13;
  tower.scale.setScalar(.51);
  group.add(tower);
  scene.add(group);
  return { group, tower, environment: streetReflection() };
}

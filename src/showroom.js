import * as T from 'three';

function studioReflection() {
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

export function createShowroom(scene) {
  const group = new T.Group();
  const backdrop = new T.Mesh(new T.SphereGeometry(90, 30, 16), new T.ShaderMaterial({
    vertexShader: worldShader,
    side: T.BackSide,
    depthWrite: false,
    fragmentShader: `
      varying vec3 vWorld;
      void main() {
        vec3 d = normalize(vWorld);
        float haze = pow(max(dot(d, normalize(vec3(-0.33, 0.04, 0.94))), 0.0), 7.0);
        float elevation = exp(-8.4 * abs(d.y - .02));
        vec3 color = vec3(.005, .007, .010) + haze * elevation * vec3(.050, .058, .073);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  backdrop.renderOrder = -110;
  group.add(backdrop);

  const floor = new T.Mesh(new T.PlaneGeometry(280, 280), new T.ShaderMaterial({
    vertexShader: worldShader,
    fragmentShader: `
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        vec2 cool = (p - vec2(0.7, -1.6)) / vec2(4.5, 6.4);
        vec2 rim = (p - vec2(-2.1, 1.5)) / vec2(1.6, 3.8);
        float key = exp(-1.9 * dot(cool, cool));
        float red = exp(-2.35 * dot(rim, rim));
        float grain = fract(sin(dot(floor(p * 145.0), vec2(127.1, 311.7))) * 43758.5453);
        float roughness = mix(.72, 1.21, grain);
        vec3 color = vec3(.007, .009, .012) + key * vec3(.063, .072, .095) * roughness;
        color += red * vec3(.093, .022, .015) * roughness;
        vec3 direction = normalize(vWorld - cameraPosition);
        float haze = pow(max(dot(direction, normalize(vec3(-0.33, 0.04, 0.94))), 0.0), 7.0);
        float elevation = exp(-8.4 * abs(direction.y - .02));
        vec3 horizon = vec3(.005, .007, .010) + haze * elevation * vec3(.050, .058, .073);
        color = mix(color, horizon, smoothstep(10.0, 72.0, length(p)));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.012;
  group.add(floor);
  scene.add(group);
  return { group, environment: studioReflection() };
}

import * as T from 'three';

const color = (hex) => new T.Color(hex);

export function createEffects(scene, car) {
  const rearHalo = new T.Mesh(new T.PlaneGeometry(2.44, 0.36), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec2 offset = abs(2.0 * vUv - 1.0);
        float core = exp(-5.8 * offset.y);
        float fade = (1.0 - smoothstep(0.72, 1.0, offset.x)) * (1.0 - smoothstep(0.62, 1.0, offset.y));
        gl_FragColor = vec4(1.0, 0.012, 0.08, 0.64 * core * fade);
        #include <colorspace_fragment>
      }
    `,
  }));
  rearHalo.position.set(0, 0.783, 2.423);
  car.shell.add(rearHalo);

  const jets = new T.Group();
  car.root.add(jets);
  const flameGeometry = new T.CylinderGeometry(0.065, 0.012, 1, 14, 1, true);
  const cone = new T.CylinderGeometry(0.12, 0.032, 1, 14, 1, true);
  const glow = new T.MeshBasicMaterial({
    color: 0x85c7ff, transparent: true, opacity: 0.65, depthWrite: false,
    blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
  });
  const core = glow.clone();
  core.color.set(0xe7f9ff);
  core.opacity = 0.90;
  const flames = car.nozzles.map((position) => {
    const inner = new T.Mesh(flameGeometry, core);
    const halo = new T.Mesh(cone, glow);
    inner.position.copy(position);
    halo.position.copy(position);
    jets.add(halo, inner);
    return { inner, halo, nozzle: position };
  });

  const max = 300;
  const geometry = new T.BufferGeometry();
  const positions = new Float32Array(max * 3);
  const colors = new Float32Array(max * 3);
  const sizes = new Float32Array(max);
  const alphas = new Float32Array(max);
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('aColor', new T.BufferAttribute(colors, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('aSize', new T.BufferAttribute(sizes, 1).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new T.BufferAttribute(alphas, 1).setUsage(T.DynamicDrawUsage));
  const program = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { viewHeight: { value: 600 } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 tint;
      varying float alpha;
      uniform float viewHeight;
      void main() {
        tint = aColor;
        alpha = aAlpha;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(aSize * viewHeight / max(1.0, -view.z), 2.0, 145.0);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float alpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float cloud = 1.0 - smoothstep(0.04, 0.5, length(p));
        gl_FragColor = vec4(tint, cloud * cloud * alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new T.Points(geometry, program);
  points.frustumCulled = false;
  points.renderOrder = 1;
  scene.add(points);

  const particles = [];
  const cold = color(0xc3d8ef);
  const dust = color(0xa39a98);
  const spark = color(0xff904a);
  const refillTint = color(0x75f5ff);
  const batteryTint = color(0xff5176);
  const position = new T.Vector3();
  const direction = new T.Vector3();
  const orientation = new T.Quaternion();
  let exhaustClock = 0;

  function spawn(at, vx, vy, vz, tint, radius, lifetime, opacity, rise) {
    if (particles.length === max) particles.shift();
    particles.push({ x: at.x, y: at.y, z: at.z, vx, vy, vz, tint, radius, lifetime, opacity, rise, age: 0 });
  }

  return {
    resize(viewHeight) {
      program.uniforms.viewHeight.value = viewHeight;
    },
    clear() {
      particles.length = 0;
      geometry.setDrawRange(0, 0);
      jets.visible = false;
      exhaustClock = 0;
    },
    touchdown(x, strength) {
      for (let i = 0; i < 28; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.7 + Math.random() * 2.7 * strength;
        position.set(x + Math.cos(angle) * 0.74, 0.16, Math.sin(angle) * 1.42);
        spawn(position, Math.cos(angle) * speed, 0.2 + Math.random() * 0.45, Math.sin(angle) * speed,
          dust, 0.31 + Math.random() * 0.31, 0.48 + Math.random() * 0.36, 0.45, 0.3);
      }
    },
    impact(x, y) {
      position.set(x, y + 0.52, -2.0);
      for (let i = 0; i < 39; i++) {
        spawn(position, (Math.random() - 0.5) * 13, 1.2 + Math.random() * 4, Math.random() * 8 - 3,
          spark, 0.046, 0.20 + Math.random() * 0.68, 1, -8);
      }
    },
    refill(x, y, kind) {
      const tint = kind === 'battery' ? batteryTint : refillTint;
      for (let index = 0; index < 34; index++) {
        const angle = index * Math.PI * 2 / 34;
        const sideways = Math.cos(angle);
        const along = Math.sin(angle);
        position.set(x + 0.82 * sideways, y + 0.25 + Math.random() * 0.60, 0.82 * along);
        spawn(position, sideways * 3.4, 0.85 + Math.random() * 2, along * 3.4,
          tint, 0.10 + Math.random() * 0.15, 0.42 + Math.random() * 0.28, 0.9, -1.0);
      }
    },
    update(dt, time, power, speed) {
      jets.visible = power > 0.015;
      if (jets.visible) {
        flames.forEach(({ inner, halo, nozzle }, index) => {
          const length = Math.max(0.17, power * (1.60 + Math.sin(time * 51 + index * 2.4) * 0.27));
          inner.scale.y = length * 0.78;
          halo.scale.y = length;
          inner.position.y = nozzle.y - length * 0.39;
          halo.position.y = nozzle.y - length * 0.48;
        });
        exhaustClock += dt;
        if (exhaustClock >= 0.028) {
          exhaustClock %= 0.028;
          car.root.getWorldQuaternion(orientation);
          direction.set(0, -1, 0).applyQuaternion(orientation);
          for (const nozzle of car.nozzles) {
            car.root.localToWorld(position.copy(nozzle));
            position.y = Math.max(0.1, position.y - 0.08);
            spawn(position, direction.x * 3 + (Math.random() - 0.5), direction.y * 3.5 + 0.4, direction.z * 3,
              cold, 0.25 + Math.random() * 0.16, 0.48 + Math.random() * 0.38, 0.59, 1.25);
          }
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.age += dt;
        if (particle.age >= particle.lifetime) {
          particles.splice(i, 1);
          continue;
        }
        particle.x += particle.vx * dt;
        particle.vy += particle.rise * dt;
        particle.y = Math.max(0.09, particle.y + particle.vy * dt);
        particle.z += (speed + particle.vz) * dt;
      }
      particles.forEach((particle, index) => {
        const progress = particle.age / particle.lifetime;
        positions.set([particle.x, particle.y, particle.z], index * 3);
        colors.set([particle.tint.r, particle.tint.g, particle.tint.b], index * 3);
        sizes[index] = particle.radius * (1 + 1.7 * progress);
        alphas[index] = particle.opacity * (1 - progress) ** 1.3;
      });
      geometry.setDrawRange(0, particles.length);
      Object.values(geometry.attributes).forEach((attribute) => { attribute.needsUpdate = true; });
    },
  };
}

export function createAudio() {
  let context;
  let master;
  let engine;
  let idle;
  let enabled = false;
  let nextWarning = 0;
  const warningNotes = {
    'jetpack-low': [740],
    'jetpack-empty': [650, 495],
    'battery-low': [415, 415],
  };

  function init() {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 170;
    idle = context.createGain();
    idle.gain.value = 0;
    low.connect(idle).connect(master);
    engine = context.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 47;
    engine.connect(low);
    engine.start();
  }

  function playTone(time, first, last, length, level) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(first, time);
    tone.frequency.exponentialRampToValueAtTime(last, time + length * .73);
    volume.gain.setValueAtTime(.001, time);
    volume.gain.exponentialRampToValueAtTime(level, time + .012);
    volume.gain.exponentialRampToValueAtTime(.001, time + length);
    tone.connect(volume).connect(master);
    tone.start(time);
    tone.stop(time + length + .01);
  }

  return {
    set(on) {
      enabled = on;
      if (!on) {
        if (master) master.gain.setTargetAtTime(0, context.currentTime, 0.03);
        return;
      }
      try {
        if (!context) init();
        master.gain.setTargetAtTime(0.22, context.currentTime, 0.03);
        if (context.state !== 'running') context.resume().catch(() => {});
      } catch {
        enabled = false;
      }
    },
    update(speed, active) {
      if (!enabled || context?.state !== 'running') return;
      const time = context.currentTime;
      engine.frequency.setTargetAtTime(39 + speed * 1.33, time, 0.09);
      idle.gain.setTargetAtTime(active ? 0.24 : 0, time, 0.10);
    },
    hit(kind) {
      if (!enabled || context?.state !== 'running') return;
      const notes = warningNotes[kind];
      if (notes) {
        const time = Math.max(context.currentTime, nextWarning);
        notes.forEach((note, index) => playTone(time + index * .15, note, note, .115, .27));
        nextWarning = time + notes.length * .15 + .055;
        return;
      }
      if (kind === 'boost' || kind === 'charge') {
        const battery = kind === 'charge';
        playTone(context.currentTime, battery ? 270 : 410, battery ? 620 : 940, .26, .24);
        return;
      }
      const duration = kind === 'impact' ? 0.39 : kind === 'jump' ? 0.46 : 0.16;
      const count = Math.floor(context.sampleRate * duration);
      const buffer = context.createBuffer(1, count, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / count) ** 2;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const low = context.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = kind === 'jump' ? 980 : 320;
      const volume = context.createGain();
      volume.gain.value = kind === 'landing' ? 0.26 : 0.83;
      source.connect(low).connect(volume).connect(master);
      source.start();
    },
  };
}

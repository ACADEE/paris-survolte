import * as T from 'three';
import { createRoadster, poseDoors, poseWing } from './roadster.js';
import { createBoulevard, decorateSky, makeShadow, reflectionTexture } from './paris.js';
import { createParisRoute, routeScenery } from './landmarks.js';
import { createPickups } from './boosters.js';
import { createParisArrival } from './arrival.js';
import { makeTraffic } from './traffic.js';
import { createAudio, createEffects } from './effects.js';
import {
  freshRun, advanceRun, hitsTraffic, thrustPower, refillJetpack, refillBattery,
  BATTERY_CAPACITY, BATTERY_LOW, FUEL_CAPACITY, JUMP_FUEL, EDGE,
} from './race.js';
import { createSoundtrack } from './soundtrack.js';
import { createLeaderboard } from './leaderboard.js';
import { formatScore } from './scores.js';

const element = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'game', 'world', 'loading', 'menu', 'menu-footer', 'menu-record', 'start', 'sound', 'sound-label',
  'hud', 'timer', 'hud-record', 'pause', 'speed', 'thrust-title', 'thrust-charge', 'jetpack-fuel',
  'battery', 'battery-title', 'battery-level', 'battery-charge',
  'race-notices', 'jetpack-warning', 'battery-warning', 'jump', 'jump-hint',
  'route-district', 'route-landmark', 'countdown',
  'trick', 'dialog', 'dialog-label', 'dialog-title', 'results', 'result-time', 'result-record',
  'primary', 'primary-label', 'back', 'impact', 'home-scores', 'crash-scores',
].map((id) => [id, element(id)]));
const audio = createAudio();
const soundcloudFrame = element('soundcloud-player');
const soundtrack = createSoundtrack(soundcloudFrame, element('soundcloud-api'));
new IntersectionObserver(([entry]) => {
  soundcloudFrame.inert = !entry.isIntersecting;
}).observe(soundcloudFrame.parentElement);
let soundOn = true;
document.addEventListener('click', (event) => {
  if (event.isTrusted && !ui.sound.contains(event.target)) soundtrack.retryAutoplay();
}, { capture: true });
ui.sound.addEventListener('click', () => {
  soundOn = !soundOn;
  audio.set(soundOn);
  soundtrack.set(soundOn);
  ui.sound.setAttribute('aria-pressed', String(soundOn));
  ui['sound-label'].textContent = soundOn ? 'Sound on' : 'Sound off';
});
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchControls = matchMedia('(pointer: coarse)');
const held = new Set();
const controls = new Set(['ArrowLeft', 'ArrowRight', 'Space']);
const STORAGE_KEY = 'paris-survolte-record-v1';
const COUNTDOWN = 2.95;
const STEP = 1 / 120;
const WARNING_TIME = 2.4;
const clamp = T.MathUtils.clamp;
const damp = T.MathUtils.damp;
const lerp = T.MathUtils.lerp;
const smoothstep = T.MathUtils.smoothstep;

function format(seconds) {
  return formatScore(Math.max(0, Math.floor(seconds * 100)));
}

function readBest() {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : 0;
  } catch {
    return 0;
  }
}

function jetpackCondition(fuel) {
  if (fuel < JUMP_FUEL) return 'jetpack-empty';
  if (fuel < JUMP_FUEL * 2) return 'jetpack-low';
  return '';
}

function boot() {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: ui.world, antialias: true, powerPreference: 'high-performance' });
  } catch {
    ui.loading.textContent = 'This game requires WebGL 2. Enable hardware acceleration in your browser.';
    return;
  }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  const nativeRatio = Math.min(window.devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.45);
  renderer.setPixelRatio(nativeRatio);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(41, 1, 0.12, 405);
  const sky = decorateSky(scene);
  const nightReflection = reflectionTexture();
  const arrival = createParisArrival(scene);
  scene.environmentIntensity = 0.80;
  const ambient = new T.HemisphereLight(0xb6c7eb, 0x544843, 1.74);
  scene.add(ambient);
  const moon = new T.DirectionalLight(0xb9d0ff, 2.36);
  moon.position.set(-6, 11, -5);
  scene.add(moon);
  const sun = new T.DirectionalLight(0xffb17c, 1.46);
  sun.position.set(8, 5, 7);
  scene.add(sun);
  const rim = new T.PointLight(0xe3eeff, 42, 15, 2);
  rim.position.set(4.8, 3.7, -4);
  scene.add(rim);
  const tailGlow = new T.PointLight(0xff5e3d, 12, 9);
  tailGlow.position.set(-2.4, 1.9, 3.0);
  scene.add(tailGlow);

  const boulevard = createBoulevard(scene, 13);
  const route = createParisRoute(scene);
  const pickups = createPickups(scene);
  const car = createRoadster();
  const lift = new T.Group();
  const rollPivot = new T.Group();
  rollPivot.position.y = 0.57;
  car.root.position.y = -0.57;
  rollPivot.add(car.root);
  lift.add(rollPivot);
  scene.add(lift);
  const shadow = makeShadow(0.94);
  shadow.scale.set(3.55, 5.77, 1);
  scene.add(shadow);
  const effects = createEffects(scene, car);
  const traffic = makeTraffic(scene);
  const leaderboard = createLeaderboard(ui.primary);
  let state = 'menu';
  let pausedState = 'running';
  let best = readBest();
  let race = freshRun();
  let countdown = 0;
  let menuTime = 0;
  let frameTime = 0;
  let accumulator = 0;
  let crashTime = 0;
  let collided = false;
  let trickTime = 0;
  let cameraFollow = 0;
  let airFollow = 0;
  let wingOpening = 0;
  let jumpPressed = false;
  let swipe = null;
  let swipeTarget = null;
  let lastReadout = '';
  let lastRacingFrame = 0;
  let frame = 0;
  let width = 0;
  let height = 0;
  let phone = false;
  let slowFrames = 0;
  let lastDraw = 0;
  let lastStage = null;
  const warnings = [ui['jetpack-warning'], ui['battery-warning']].map((element) => ({
    element, title: element.querySelector('strong'), hint: element.querySelector('span'), kind: '', remaining: 0,
  }));
  const [jetpackWarning, batteryWarning] = warnings;

  function resize() {
    width = ui.game.clientWidth;
    height = ui.game.clientHeight;
    phone = width / height < 0.98;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    effects.resize(height * renderer.getPixelRatio());
  }

  function syncBest() {
    ['menu-record', 'hud-record', 'result-record'].forEach((id) => { ui[id].textContent = format(best); });
  }

  function stateTo(next) {
    if (state === 'crashed' && next !== 'crashed') leaderboard.clearResult();
    state = next;
    ui.game.dataset.state = next;
    ui.menu.hidden = ui['menu-footer'].hidden = next !== 'menu';
    ui['home-scores'].hidden = next !== 'menu';
    ui['crash-scores'].hidden = next !== 'crashed';
    ui.hud.hidden = !['countdown', 'running', 'paused', 'crashed'].includes(next);
    ui.dialog.hidden = !['paused', 'crashed'].includes(next);
    ui.countdown.hidden = next !== 'countdown';
    ui['race-notices'].hidden = next !== 'running';
    ui.pause.hidden = ['paused', 'crashed'].includes(next);
    ui.menu.inert = next !== 'menu';
    ui.hud.inert = next === 'crashed' || next === 'paused';
  }

  function resetReadout() {
    lastReadout = '';
    ui.timer.innerHTML = '00:00<span>.00</span>';
    ui.speed.textContent = '000';
    updateMeters();
    ui.trick.textContent = '';
    for (const warning of warnings) {
      warning.kind = '';
      warning.remaining = 0;
      warning.element.hidden = true;
    }
    ui.impact.classList.remove('flash');
  }

  function resetInputs() {
    held.clear();
    jumpPressed = false;
    swipeTarget = null;
    const pointer = swipe?.pointer;
    swipe = null;
    if (pointer !== undefined && ui.world.hasPointerCapture(pointer)) ui.world.releasePointerCapture(pointer);
  }

  function finish(cause) {
    const newBest = race.elapsed > best;
    if (newBest) {
      best = race.elapsed;
      try { localStorage.setItem(STORAGE_KEY, String(best)); } catch { /* Keep the current session's score. */ }
    }
    crashTime = 0;
    collided = cause === 'collision';
    if (collided) {
      ui.impact.classList.remove('flash');
      void ui.impact.offsetWidth;
      ui.impact.classList.add('flash');
      effects.impact(race.x, race.y);
      audio.hit('impact');
    }
    ui['dialog-label'].textContent = newBest ? 'New personal best' : 'Race over';
    ui['dialog-title'].textContent = collided ? 'Crash' : 'Battery depleted';
    ui['primary-label'].textContent = 'Play again';
    ui['result-time'].textContent = format(race.elapsed);
    ui.results.hidden = false;
    ui.trick.textContent = '';
    resetInputs();
    race.speed = 0;
    syncBest();
    stateTo('crashed');
    leaderboard.showResult(Math.floor(race.elapsed * 100));
    ui.primary.focus();
  }

  function menu(reset = true) {
    resetInputs();
    race = freshRun();
    resetReadout();
    effects.clear();
    if (reset) menuTime = 0;
    lift.position.set(0, 0, 0);
    lift.rotation.set(0, 0, 0);
    rollPivot.rotation.set(0, 0, 0);
    car.shell.position.y = 0;
    poseWing(car.wing, 0);
    car.wheels.forEach(({ wheel, roll }) => {
      wheel.rotation.y = 0;
      roll.rotation.x = 0.19;
    });
    shadow.position.set(0, 0.014, 0);
    shadow.scale.set(3.65, 6.01, 1);
    shadow.material.opacity = 0.99;
    boulevard.update(0, (distance) => ({ river: 0, open: [distance > 142, distance > 142] }));
    route.hide();
    pickups.booster.reset();
    pickups.battery.reset();
    sky.visible = false;
    arrival.group.visible = true;
    scene.environment = arrival.environment;
    scene.environmentIntensity = 0.94;
    ambient.intensity = 1.07;
    moon.intensity = 1.52;
    sun.intensity = 0.87;
    traffic.vehicles.forEach(({ mesh }) => { mesh.visible = false; });
    scene.fog.color.setHex(0x503b49);
    scene.fog.density = 0.0047;
    syncBest();
    stateTo('menu');
    void leaderboard.refresh();
    if (reset) ui.start.focus();
  }

  function start() {
    if (soundOn) audio.set(true);
    resetInputs();
    race = freshRun();
    resetReadout();
    effects.clear();
    poseDoors(car.doors, 0);
    countdown = COUNTDOWN;
    accumulator = 0;
    cameraFollow = 0;
    airFollow = 0;
    wingOpening = 0;
    trickTime = 0;
    traffic.reset();
    pickups.booster.reset();
    pickups.battery.reset();
    sky.visible = true;
    arrival.group.visible = false;
    scene.environment = nightReflection;
    scene.environmentIntensity = 0.80;
    ambient.intensity = 1.74;
    moon.intensity = 2.36;
    sun.intensity = 1.46;
    lastStage = null;
    scene.fog.color.setHex(0x514741);
    scene.fog.density = 0.0055;
    ui.countdown.textContent = '3';
    stateTo('countdown');
    ui.pause.focus({ preventScroll: true });
    ui.pause.blur();
  }

  function pause() {
    if (!['running', 'countdown'].includes(state)) return;
    pausedState = state;
    resetInputs();
    ui['dialog-label'].textContent = 'Race paused';
    ui['dialog-title'].textContent = 'Pause';
    ui['primary-label'].textContent = 'Resume';
    ui.results.hidden = true;
    stateTo('paused');
    ui.primary.focus();
  }

  function resume() {
    resetInputs();
    accumulator = 0;
    stateTo(pausedState);
    ui.primary.blur();
  }

  function readout() {
    const text = format(race.elapsed);
    if (text !== lastReadout) {
      lastReadout = text;
      const [clock, fractional] = text.split('.');
      ui.timer.innerHTML = clock + '<span>.' + fractional + '</span>';
    }
    ui.speed.textContent = String(Math.round(race.speed * 3.6)).padStart(3, '0');
    updateMeters();
  }

  function updateMeters() {
    const fuelLevel = race.fuel / FUEL_CAPACITY;
    const batteryLevel = race.battery / BATTERY_CAPACITY;
    ui['thrust-charge'].style.transform = 'scaleX(' + fuelLevel + ')';
    ui['jetpack-fuel'].textContent = Math.round(fuelLevel * 100) + '%';
    ui['battery-charge'].style.transform = 'scaleX(' + batteryLevel + ')';
    ui['battery-level'].textContent = Math.ceil(batteryLevel * 100) + '%';
    const low = race.battery <= BATTERY_LOW;
    ui.battery.classList.toggle('low', low);
    ui['battery-title'].textContent = low ? 'Battery low' : 'Drive battery';
    const condition = jetpackCondition(race.fuel);
    const locked = condition === 'jetpack-empty';
    const status = locked ? (touchControls.matches ? 'Jump locked' : 'Space locked')
      : race.y > 0 ? 'Jetpack active' : race.cooldown > 0 ? 'Jetpack cooling'
      : condition === 'jetpack-low' ? 'Jetpack low' : 'Jetpack ready';
    if (ui['thrust-title'].textContent !== status) ui['thrust-title'].textContent = status;
    const jumpDisabled = String(locked);
    if (ui.jump.getAttribute('aria-disabled') !== jumpDisabled) {
      ui.jump.setAttribute('aria-disabled', jumpDisabled);
      ui.jump.setAttribute('aria-label', locked ? 'Jump locked. Collect a blue booster.'
        : 'Jump. Hold for a 360-degree barrel roll.');
      ui['jump-hint'].textContent = locked ? 'Find a booster' : 'Hold to roll';
    }
  }

  function updateWarning(warning, kind, dt, retry = false) {
    const changed = kind !== warning.kind;
    warning.kind = kind;
    if (!kind) {
      warning.remaining = 0;
    } else if (changed || (retry && warning.remaining <= 0)) {
      warning.remaining = WARNING_TIME;
      warning.element.dataset.kind = kind;
      if (kind === 'jetpack-empty') {
        warning.title.textContent = 'Jetpack empty';
        warning.hint.textContent = touchControls.matches
          ? 'Jump is locked until you collect a blue booster.'
          : 'Space is locked until you collect a blue booster.';
      } else if (kind === 'jetpack-low') {
        warning.title.textContent = 'Low jetpack';
        warning.hint.textContent = 'One jump left. Collect a blue booster.';
      } else {
        warning.title.textContent = 'Low battery';
        warning.hint.textContent = 'Collect a red lightning bolt.';
      }
      if (changed) audio.hit(kind);
    } else {
      warning.remaining -= dt;
    }
    const hidden = warning.remaining <= 0;
    if (warning.element.hidden !== hidden) warning.element.hidden = hidden;
  }

  function announce(message, kind) {
    ui.trick.dataset.kind = kind;
    ui.trick.textContent = message;
    trickTime = 1.45;
  }

  function stepRace(dt) {
    const steering = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'));
    const previous = { distance: race.distance, x: race.x, y: race.y };
    const attemptedJump = jumpPressed && race.y === 0;
    const events = advanceRun(race, dt, {
      steering,
      targetX: steering ? null : swipeTarget,
      jumping: held.has('Space'),
      pressed: jumpPressed,
    });
    jumpPressed = false;
    traffic.update(dt, race.speed, race.elapsed);
    for (const event of events) {
      if (event === 'jump') audio.hit('jump');
      if (event === 'landing') {
        audio.hit('landing');
        effects.touchdown(race.x, 1);
      }
      if (event === 'roll') {
        announce('360° barrel roll', 'booster');
      }
    }
    if (pickups.booster.collect(previous, race)) {
      refillJetpack(race);
      effects.refill(race.x, race.y, 'booster');
      audio.hit('boost');
      announce('Jetpack refilled', 'booster');
    }
    if (pickups.battery.collect(previous, race)) {
      const gain = Math.round(refillBattery(race));
      effects.refill(race.x, race.y, 'battery');
      audio.hit('charge');
      announce('Battery +' + gain + '%', 'battery');
    }
    if (trickTime > 0) {
      trickTime -= dt;
      if (trickTime <= 0) ui.trick.textContent = '';
    }
    if (traffic.vehicles.some((vehicle) => hitsTraffic(race, vehicle))) finish('collision');
    else if (race.battery <= 0) finish('battery');
    else {
      const condition = jetpackCondition(race.fuel);
      updateWarning(jetpackWarning, condition, dt, attemptedJump && condition === 'jetpack-empty');
      updateWarning(batteryWarning, race.battery <= BATTERY_LOW ? 'battery-low' : '', dt);
    }
  }

  function menuScene(dt) {
    menuTime += dt;
    const doorMotion = 1 - smoothstep(menuTime, 1.08, 2.4);
    poseDoors(car.doors, reduceMotion ? 0 : doorMotion);
    const angle = 2.28 + (reduceMotion ? 0 : Math.max(0, menuTime - 1.45) * 0.175);
    lift.position.x = phone ? 0.07 : 2.20;
    lift.rotation.y = angle;
    shadow.position.x = lift.position.x;
    shadow.rotation.set(-Math.PI / 2, 0, -angle);
    camera.fov = phone ? 48 : 39;
    const setback = phone ? clamp(6.12 * height / width, 8.75, 16.4) : 8.7 + Math.max(0, 1.55 - width / height) * 2;
    camera.position.set(phone ? 0 : .64, phone ? 2.24 : 1.62, setback);
    camera.lookAt(phone ? 0 : .24, phone ? 2.02 : 1.14, -13);
    camera.setViewOffset(width, height, (phone ? 0 : -0.095) * width, (phone ? -0.107 : -0.015) * height, width, height);
    arrival.tower.position.x = phone ? 6.3 : 2.2;
    arrival.tower.position.z = phone ? -114 : -147;
    rim.position.set(2.0, 4.1, 4.2);
    rim.intensity = 65;
    tailGlow.position.x = -2.4;
    tailGlow.intensity = 17;
  }

  function raceScene(dt) {
    boulevard.update(race.distance, routeScenery);
    const stage = route.update(race.distance);
    if (stage !== lastStage) {
      lastStage = stage;
      ui['route-district'].textContent = stage.district;
      ui['route-landmark'].textContent = stage.name;
    }
    const swing = state === 'crashed' && collided ? Math.exp(-crashTime * 6) * Math.sin(crashTime * 23) * 0.19 : 0;
    lift.position.set(race.x, race.y, 0);
    car.shell.position.y = -race.suspension * 0.52;
    wingOpening = damp(wingOpening, race.y > 0.16 ? 1 : 0, 7.4, dt);
    poseWing(car.wing, wingOpening);
    lift.rotation.y = -race.xSpeed * 0.022 + swing;
    rollPivot.rotation.set(race.pitch + race.suspension * 0.67, 0, race.roll + race.lean);
    car.wheels.forEach(({ wheel, roll }) => {
      if (wheel.position.z < 0) wheel.rotation.y = -race.xSpeed * 0.025;
      roll.rotation.x = -race.distance / 0.366;
    });
    shadow.position.x = race.x;
    shadow.rotation.z = 0;
    shadow.scale.set(3.6 + race.y * 0.36, 5.6 + race.y * 0.40, 1);
    shadow.material.opacity = 0.86 / (1 + race.y * 0.49);
    cameraFollow = damp(cameraFollow, race.x, phone ? 12 : 4.4, dt);
    const followX = phone ? lerp(cameraFollow, race.x, 0.45) : cameraFollow;
    airFollow = damp(airFollow, race.y, 4.2, dt);
    const launch = state === 'countdown' ? smoothstep(countdown, 0, COUNTDOWN) : 0;
    const shake = reduceMotion ? 0 : swing;
    camera.fov = phone ? 64 : 56;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.position.set(followX * (phone ? 0.98 : 0.60) + shake, 4.31 + airFollow * 0.43 + launch * 0.42, 8.65 + launch * 1.4);
    camera.lookAt(followX * (phone ? 0.91 : 0.40), 1.97 + airFollow * 0.52, -9.65);
    rim.position.set(4.8 + 0.7 * race.x, 3.7, -4);
    rim.intensity = 27;
    tailGlow.intensity = 11;
    tailGlow.position.x = race.x;
    if (state !== 'paused') {
      pickups.booster.update(race.distance, frameTime);
      pickups.battery.update(race.distance, frameTime);
      effects.update(dt, frameTime, state === 'running' ? thrustPower(race) : 0, race.speed);
    }
  }

  function animate(now) {
    if (lastRacingFrame === 0) lastRacingFrame = now;
    const sinceFrame = (now - lastRacingFrame) / 1000;
    const dt = Math.min(0.24, sinceFrame);
    lastRacingFrame = now;
    frameTime += dt;
    if (state === 'menu') menuScene(Math.min(0.65, sinceFrame));
    else {
      if (state === 'countdown') {
        countdown -= dt;
        ui.countdown.textContent = String(Math.max(1, Math.ceil(countdown)));
        if (countdown <= 0) stateTo('running');
      }
      if (state === 'running') {
        accumulator += dt;
        while (accumulator >= STEP && state === 'running') {
          stepRace(STEP);
          accumulator -= STEP;
        }
        readout();
      } else if (state === 'crashed') {
        crashTime += dt;
      }
      raceScene(state === 'paused' ? 0 : dt);
    }
    audio.update(race.speed, state === 'running' || state === 'countdown');
    if (state !== 'menu' || now - lastDraw > (menuTime < 2.45 ? 22 : 33)) {
      slowFrames = sinceFrame > 0.052 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= 11 && renderer.getPixelRatio() > 0.67) {
        slowFrames = 0;
        renderer.setPixelRatio(Math.max(0.65, renderer.getPixelRatio() * 0.79));
        resize();
      }
      renderer.render(scene, camera);
      lastDraw = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function down(code) {
    if (!['running', 'countdown'].includes(state)) return;
    if (code === 'Space' && !held.has(code)) jumpPressed = true;
    if (code !== 'Space') swipeTarget = null;
    held.add(code);
  }

  function moveSwipe(event) {
    if (!swipe || swipe.pointer !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.axis) {
      const across = Math.abs(dx);
      const vertical = Math.abs(dy);
      if (across >= 18 && across > vertical * 1.15) {
        swipe.axis = 'horizontal';
      } else if (vertical >= 18 && vertical > across * 1.15) {
        swipe.axis = 'vertical';
        if (dy < 0) jumpPressed = true;
      }
    }
    if (swipe.axis === 'horizontal') {
      swipeTarget = clamp(swipe.origin + dx * EDGE * 3.5 / width, -EDGE, EDGE);
    }
  }

  ui.world.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || swipe || !['running', 'countdown'].includes(state)) return;
    swipe = { pointer: event.pointerId, x: event.clientX, y: event.clientY, origin: race.x, axis: null };
    ui.world.setPointerCapture(event.pointerId);
  });
  ui.world.addEventListener('pointermove', moveSwipe);
  ui.world.addEventListener('pointerup', (event) => {
    if (swipe?.pointer !== event.pointerId) return;
    moveSwipe(event);
    swipe = null;
  });
  function cancelSwipe(event) {
    if (swipe?.pointer !== event.pointerId) return;
    if (swipe.axis === 'horizontal') swipeTarget = null;
    swipe = null;
  }
  ui.world.addEventListener('pointercancel', cancelSwipe);
  ui.world.addEventListener('lostpointercapture', cancelSwipe);

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && !event.repeat) {
      if (state === 'paused') resume();
      else pause();
      return;
    }
    if (!controls.has(event.code) || !['running', 'countdown'].includes(state)) return;
    if (event.target instanceof HTMLButtonElement && (event.target === ui.sound || event.target === ui.pause)) return;
    event.preventDefault();
    if (!event.repeat) down(event.code);
  });
  window.addEventListener('keyup', (event) => { held.delete(event.code); });
  window.addEventListener('blur', () => { resetInputs(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.querySelectorAll('[data-control]').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      down(button.dataset.control);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
      button.addEventListener(name, () => { held.delete(button.dataset.control); });
    });
  });

  ui.start.addEventListener('click', start);
  ui.pause.addEventListener('click', pause);
  ui.primary.addEventListener('click', () => { if (state === 'paused') resume(); else start(); });
  ui.back.addEventListener('click', () => { menu(); });
  ui.world.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    pause();
  });
  ui.world.addEventListener('webglcontextrestored', () => {
    lastRacingFrame = 0;
    frame = requestAnimationFrame(animate);
  });
  window.addEventListener('resize', resize);
  resize();
  menu(false);
  ui.loading.hidden = true;
  frame = requestAnimationFrame(animate);
}

boot();

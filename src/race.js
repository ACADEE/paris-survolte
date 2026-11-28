export const EDGE = 7.62;
export const COOLDOWN = 1.25;
export const ROLL_TRIGGER = 0.31;
export const ROLL_LENGTH = 0.79;
export const FUEL_CAPACITY = 100;
export const BATTERY_CAPACITY = 100;
export const BATTERY_REFILL = 36;
export const BATTERY_LOW = 25;
export const JUMP_FUEL = 24;
export const ROLL_FUEL = 14;
const GRAVITY = 12.85;
const JUMP_SPEED = 10.9;
const MAX_TURN_SPEED = 7.7;
const START_SPEED = 23.5;
const BATTERY_PER_METRE = 0.18;
const SPEED_INTERVAL = 10;
const SPEED_STEP = 2;
const TAU = Math.PI * 2;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const smooth = (n) => n * n * (3 - 2 * n);
const ease = (n, to, rate, dt) => to + (n - to) * Math.exp(-rate * dt);

export function freshRun() {
  return {
    elapsed: 0, distance: 0, speed: START_SPEED,
    x: 0, xSpeed: 0, y: 0, ySpeed: 0, jumpTime: 0, cooldown: 0, fuel: 0, battery: BATTERY_CAPACITY,
    turn: 0, rollFrom: null, rollDirection: -1, lean: 0, roll: 0, pitch: 0, suspension: 0,
  };
}

export function refillJetpack(race) {
  race.fuel = FUEL_CAPACITY;
  race.cooldown = 0;
}

export function refillBattery(race) {
  const previous = race.battery;
  race.battery = Math.min(BATTERY_CAPACITY, previous + BATTERY_REFILL);
  return race.battery - previous;
}

export function advanceRun(race, dt, controls) {
  const { steering, targetX = null, jumping, pressed } = controls;
  const events = [];
  race.elapsed += dt;
  const speedSteps = Math.floor((race.elapsed + 1e-8) / SPEED_INTERVAL);
  const power = clamp(0.67 + race.battery * 0.0275, 0.67, 1);
  race.speed = (START_SPEED + speedSteps * SPEED_STEP) * power;
  const travel = race.speed * dt;
  race.distance += travel;
  race.battery = Math.max(0, race.battery - travel * BATTERY_PER_METRE);
  const offset = targetX === null ? 0 : targetX - race.x;
  const turn = targetX === null ? steering : clamp(offset / 1.28, -1, 1);
  if (turn) race.turn = Math.sign(turn);
  race.xSpeed = ease(race.xSpeed, turn * MAX_TURN_SPEED, turn ? 6.7 : 9.8, dt);
  const nextX = clamp(race.x + race.xSpeed * dt, -EDGE, EDGE);
  if (targetX !== null && offset * (targetX - nextX) <= 0) {
    race.x = targetX;
    race.xSpeed = 0;
  } else {
    race.x = nextX;
  }
  if (Math.abs(race.x) === EDGE && Math.sign(race.xSpeed) === Math.sign(race.x)) race.xSpeed = 0;
  race.lean = ease(race.lean, -race.xSpeed * 0.025, 7.8, dt);
  race.cooldown = Math.max(0, race.cooldown - dt);
  race.suspension = ease(race.suspension, 0, 10.5, dt);

  if (pressed && race.y === 0 && race.cooldown === 0 && race.fuel >= JUMP_FUEL) {
    race.fuel -= JUMP_FUEL;
    race.ySpeed = JUMP_SPEED;
    race.jumpTime = 0;
    race.rollFrom = null;
    events.push('jump');
  }
  if (race.y > 0 || race.ySpeed > 0) {
    race.jumpTime += dt;
    race.ySpeed -= GRAVITY * dt;
    race.y += race.ySpeed * dt;
    if (race.rollFrom === null && jumping && race.fuel >= ROLL_FUEL && race.jumpTime >= ROLL_TRIGGER && race.jumpTime < 0.60) {
      race.fuel -= ROLL_FUEL;
      race.rollFrom = race.jumpTime;
      race.rollDirection = steering || race.turn || -1;
    }
    if (race.rollFrom !== null) {
      const previousRoll = Math.abs(race.roll);
      const phase = clamp((race.jumpTime - race.rollFrom) / ROLL_LENGTH, 0, 1);
      race.roll = -race.rollDirection * smooth(phase) * TAU;
      if (phase === 1 && previousRoll < TAU) events.push('roll');
    }
    race.pitch = ease(race.pitch, race.ySpeed * 0.014, 7.3, dt);
    if (race.y <= 0) {
      race.y = 0;
      race.ySpeed = 0;
      race.roll = 0;
      race.cooldown = COOLDOWN;
      race.suspension = 0.126;
      events.push('landing');
    }
  } else {
    race.pitch = ease(race.pitch, 0, 9.0, dt);
  }
  return events;
}

export function thrustPower(race) {
  if (race.y === 0) return 0;
  const takeoff = clamp(1 - race.jumpTime * 1.32, 0, 1);
  if (race.rollFrom === null) return takeoff;
  const spin = (race.jumpTime - race.rollFrom) / ROLL_LENGTH;
  return Math.max(takeoff, spin < 1 ? 0.86 * Math.sin(Math.PI * spin) : 0);
}

export function hitsTraffic(race, vehicle) {
  const { x, z } = vehicle.mesh.position;
  const rollAllowance = 0.47 * Math.abs(Math.sin(race.roll));
  return Math.abs(z) < (vehicle.length + 4.4) / 2
    && Math.abs(race.x - x) < vehicle.width / 2 + 0.88
    && race.y - rollAllowance < vehicle.height - 0.06;
}

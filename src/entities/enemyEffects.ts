import type Phaser from 'phaser';
import type { EnemyType } from '../core/simulation';
import { HEAL_COLOR } from './styles';
import { deathPose, type FallPose, type Tint } from './unitMotion';

// How the enemies with traits of their own look: a shaman's heal, a skeleton
// getting back up and a zombie bursting into smaller ones. Rendering only, and
// every look is a function of game ticks, so it freezes with a pause.

/**
 * A skeleton lying on the road until it rises: it falls like any killed enemy,
 * lies there fully visible, then gets up by playing the fall backwards over its
 * last ticks. `ticksSince` counts from the fall, `ticksLeft` until it stands.
 */
export function risePose(ticksSince: number, ticksLeft: number, facingLeft: boolean): FallPose {
  const fall = deathPose(Math.min(ticksSince, Math.max(0, ticksLeft)), facingLeft);
  return { ...fall, alpha: 1 };
}

/** How long a healed enemy stays green. */
export const HEAL_TINT_TICKS = 14;

export function healTint(ticksSince: number | null): Tint | null {
  if (ticksSince === null || ticksSince < 0 || ticksSince >= HEAL_TINT_TICKS) return null;
  return { fill: false, color: HEAL_COLOR };
}

/** What an enemy's view remembers to show it was healed: health last frame and its latest heal. */
export interface HealMemory {
  hp: number;
  healTick: number | null;
}

/** A rise in health is a heal. As with hits, a heal later than `tick` is forgotten (a shared game was rewound). */
export function trackHeal(memory: HealMemory, hp: number, tick: number): HealMemory {
  if (hp > memory.hp) return { hp, healTick: tick };
  const healTick = memory.healTick !== null && memory.healTick > tick ? null : memory.healTick;
  return { hp, healTick };
}

/**
 * What a shaman's view remembers to spot its heals: the simulation keeps no
 * record of them, but its cooldown starts over at `interval` on each one.
 */
export interface CooldownMemory {
  cooldown: number;
  eventTick: number | null;
}

/** A cooldown that went up started over: the heal is dated from what is left of it. */
export function trackCooldownRestart(
  memory: CooldownMemory,
  cooldown: number,
  interval: number,
  tick: number,
): CooldownMemory {
  if (cooldown > memory.cooldown) return { cooldown, eventTick: tick - (interval - cooldown) };
  const kept = memory.eventTick !== null && memory.eventTick > tick ? null : memory.eventTick;
  return { cooldown, eventTick: kept };
}

export type EnemyEffectKind = 'healPulse' | 'splitPuff' | 'rageFlare' | 'raise' | 'shieldPulse' | 'shieldBreak';

/**
 * A moment drawn on the map: a shaman's heal, a zombie bursting, a berserker
 * enraging, a necromancer raising a skeleton, a shield bearer shielding those
 * round him or a shield breaking. Drawn only.
 */
export interface EnemyEffect {
  kind: EnemyEffectKind;
  x: number;
  y: number;
  radius: number;
  startTick: number;
}

export const ENEMY_EFFECT_TICKS: Record<EnemyEffectKind, number> = {
  healPulse: 30,
  splitPuff: 36,
  rageFlare: 24,
  raise: 40,
  shieldPulse: 30,
  shieldBreak: 16,
};

/** The gold of a shield bearer's shields: the bubble, his pulse and a shield breaking. */
export const SHIELD_COLOR = 0xffd36b;
/** How far a shield's bubble stands out from the body it covers. */
export const SHIELD_BUBBLE_MARGIN = 6;
/** How far a breaking shield's shards fly out past its bubble. */
export const SHIELD_BREAK_REACH = 14;
const SHIELD_SHARDS = 6;

/** The pulse an enemy's trait plays each time it acts: a healer's heal or a shield bearer's shields. */
export interface TraitPulse {
  kind: 'healPulse' | 'shieldPulse';
  radius: number;
  /** Ticks its cooldown starts over at, to date the pulse from what is left (see `trackCooldownRestart`). */
  intervalTicks: number;
}

const traitPulses = new WeakMap<EnemyType, TraitPulse | null>();

/** The pulse enemies of `type` play, or null for none. The same object every time for a type. */
export function traitPulse(type: EnemyType): TraitPulse | null {
  let pulse = traitPulses.get(type);
  if (pulse === undefined) {
    if (type.healAura) pulse = { kind: 'healPulse', radius: type.healAura.radius, intervalTicks: type.healAura.intervalTicks };
    else if (type.shield) pulse = { kind: 'shieldPulse', radius: type.shield.radius, intervalTicks: type.shield.intervalTicks };
    else pulse = null;
    traitPulses.set(type, pulse);
  }
  return pulse;
}

/** A raised skeleton's grave light: how far it reaches, and its colours. */
export const RAISE_RADIUS = 22;
const RAISE_COLOR = 0xa070ff;
const RAISE_GLOW = 0x9dff8a;

/** A berserker's flare: how far its red ring reaches. */
export const RAGE_FLARE_RADIUS = 30;
const RAGE_COLOR = 0xff3a2a;

/** How far past the outermost small zombie a burst's dust reaches. */
export const SPLIT_PUFF_MARGIN = 26;

/** How long a small zombie takes to pop up to full size out of the burst. */
export const POP_IN_TICKS = 10;
const POP_IN_FROM = 0.3;

/**
 * How large to draw a unit `ticksSince` ticks after it popped out of a burst:
 * small at first, easing up to full size. Full size with no pop (null) or one
 * from the future, as after a shared game is rewound.
 */
export function popInScale(ticksSince: number | null): number {
  if (ticksSince === null || ticksSince < 0 || ticksSince >= POP_IN_TICKS) return 1;
  const t = ticksSince / POP_IN_TICKS;
  const eased = 1 - (1 - t) * (1 - t);
  return POP_IN_FROM + (1 - POP_IN_FROM) * eased;
}

/** Most effects on the map at once; a busy wave drops the oldest early. */
export const MAX_ENEMY_EFFECTS = 24;

export function addEnemyEffect(list: readonly EnemyEffect[], effect: EnemyEffect): EnemyEffect[] {
  return [...list, effect].slice(-MAX_ENEMY_EFFECTS);
}

/** The effects still playing at `tick`. One from a later tick belongs to a game that was rewound. */
export function activeEnemyEffects(list: readonly EnemyEffect[], tick: number): EnemyEffect[] {
  return list.filter((effect) => tick >= effect.startTick && tick - effect.startTick < ENEMY_EFFECT_TICKS[effect.kind]);
}

const SPIDER_LEG_COLOR = 0x1e1426;
// A leg's shape, as shares of how far it reaches (`span`): it rises from the
// body to a knee part of the way out, then comes down to a foot below it.
/** How wide each line of a leg is, and never thinner than the minimum, in px. */
const LEG_WIDTH = 1 / 8;
const LEG_MIN_WIDTH = 1.5;
/** How far the legs on one side fan out, from the front one to the back one, in radians. */
const LEG_FAN = 1.6;
const KNEE_REACH = 0.6;
const KNEE_RISE = 0.25;
const KNEE_SWAY = 0.35;
const FOOT_DROP_SHARE = 0.3;
const FOOT_SWAY = 0.4;

/**
 * A spider's legs, drawn under its body: `swings` (see `spiderLegs`) from
 * front to back on each side of the body centred on (`x`, `y`), reaching
 * `span` px out to either side.
 */
export function drawSpiderLegs(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  span: number,
  swings: readonly number[],
): void {
  g.lineStyle(Math.max(LEG_MIN_WIDTH, span * LEG_WIDTH), SPIDER_LEG_COLOR, 0.95);
  const count = swings.length;
  for (let side = -1; side <= 1; side += 2) {
    for (let leg = 0; leg < count; leg++) {
      // Spread from pointing forward to pointing back, then bent down at the knee.
      const rest = ((leg + 0.5) / count - 0.5) * LEG_FAN;
      const angle = rest + swings[leg] * side;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const kneeX = x + side * cos * span * KNEE_REACH;
      const kneeY = y - span * KNEE_RISE + sin * span * KNEE_SWAY;
      const footX = x + side * cos * span;
      const footY = y + span * FOOT_DROP_SHARE + sin * span * FOOT_SWAY;
      g.lineBetween(x, y, kneeX, kneeY);
      g.lineBetween(kneeX, kneeY, footX, footY);
    }
  }
}

const PUFF_COLOR = 0xd9e2c4;
const PUFF_SHADE = 0x6f7a5a;
const PUFF_BLOBS = 9;

export function drawEnemyEffect(g: Phaser.GameObjects.Graphics, effect: EnemyEffect, tick: number): void {
  const t = (tick - effect.startTick) / ENEMY_EFFECT_TICKS[effect.kind];
  if (t < 0 || t >= 1) return;
  const fade = 1 - t;
  if (effect.kind === 'healPulse') {
    // A green ring grows from the shaman out to the edge of its reach.
    const radius = effect.radius * (0.25 + 0.75 * Math.sqrt(t));
    g.fillStyle(HEAL_COLOR, 0.12 * fade);
    g.fillCircle(effect.x, effect.y, radius);
    g.lineStyle(3, HEAL_COLOR, 0.85 * fade);
    g.strokeCircle(effect.x, effect.y, radius);
    return;
  }
  if (effect.kind === 'raise') {
    // A purple ring closes in on the spot while green wisps rise out of the ground.
    const radius = effect.radius * (1.4 - 0.9 * t);
    g.fillStyle(RAISE_COLOR, 0.2 * fade);
    g.fillEllipse(effect.x, effect.y, radius * 2, radius);
    g.lineStyle(2, RAISE_COLOR, 0.9 * fade);
    g.strokeEllipse(effect.x, effect.y, radius * 2, radius);
    g.fillStyle(RAISE_GLOW, 0.85 * fade);
    for (let i = 0; i < 4; i++) {
      const x = effect.x + (i - 1.5) * effect.radius * 0.45;
      const y = effect.y - effect.radius * (0.3 + 1.6 * t) - (i % 2) * 6;
      g.fillCircle(x, y, 3 * fade + 1);
    }
    return;
  }
  if (effect.kind === 'shieldPulse') {
    // A gold ring grows from the bearer out to the edge of his reach.
    const radius = effect.radius * (0.25 + 0.75 * Math.sqrt(t));
    g.fillStyle(SHIELD_COLOR, 0.1 * fade);
    g.fillCircle(effect.x, effect.y, radius);
    g.lineStyle(2, SHIELD_COLOR, 0.8 * fade);
    g.strokeCircle(effect.x, effect.y, radius);
    return;
  }
  if (effect.kind === 'shieldBreak') {
    // The bubble flashes white and its shards fly off.
    g.lineStyle(3, 0xffffff, 0.9 * fade);
    g.strokeCircle(effect.x, effect.y, effect.radius * (1 + 0.3 * t));
    g.fillStyle(SHIELD_COLOR, 0.95 * fade);
    for (let i = 0; i < SHIELD_SHARDS; i++) {
      const angle = (i / SHIELD_SHARDS) * Math.PI * 2 + 0.4;
      const reach = effect.radius + SHIELD_BREAK_REACH * t;
      g.fillRect(effect.x + Math.cos(angle) * reach - 2, effect.y + Math.sin(angle) * reach - 2, 4, 4);
    }
    return;
  }
  if (effect.kind === 'rageFlare') {
    // A red ring bursts out of the berserker and fades as it widens.
    const radius = effect.radius * (0.3 + 0.7 * Math.sqrt(t));
    g.fillStyle(RAGE_COLOR, 0.18 * fade);
    g.fillCircle(effect.x, effect.y, radius);
    g.lineStyle(3, RAGE_COLOR, 0.9 * fade);
    g.strokeCircle(effect.x, effect.y, radius);
    return;
  }
  // A cloud of dust bursts out where the zombie fell apart and rolls outwards,
  // clearing the middle at once so the small zombies stay in sight.
  const flash = Math.max(0, 1 - t * 4);
  g.lineStyle(4, 0xffffff, 0.8 * flash);
  g.strokeCircle(effect.x, effect.y, effect.radius * (0.4 + 0.6 * t));
  for (let i = 0; i < PUFF_BLOBS; i++) {
    const angle = (i / PUFF_BLOBS) * Math.PI * 2 + 0.3;
    const reach = effect.radius * (0.55 + 0.45 * Math.sqrt(t));
    const size = 9 + 7 * Math.sin(Math.PI * Math.min(1, t * 1.5));
    const x = effect.x + Math.cos(angle) * reach;
    const y = effect.y + Math.sin(angle) * reach * 0.55;
    g.fillStyle(PUFF_SHADE, 0.55 * fade);
    g.fillCircle(x + 2, y + 2, size);
    g.fillStyle(PUFF_COLOR, 0.9 * fade);
    g.fillCircle(x, y, size);
  }
}

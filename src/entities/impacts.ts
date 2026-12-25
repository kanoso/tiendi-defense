import { enemyDeathFx, FX_SHEETS, heroAbilityFx, towerShotDrawn, towerShotLanding, type FxUse } from './heroFx';
import { BRANCH_STYLE } from './styles';

/**
 * Heavy hits that freeze the picture for a moment (hit-stop) and shake it.
 * Both are only drawn: the simulation never stops, so a shared game stays the
 * same on every machine. The freeze holds the units and effects where they are
 * for a few ticks, then they catch up; the shake moves the camera only.
 * Everything is timed in game ticks, so it holds still in a pause and runs
 * faster at double speed. The values come from pixelfx's acts (`hits`), made
 * smaller: here they come many at a time.
 */
export interface Impact {
  /** Ticks the picture holds still. */
  stopTicks: number;
  /** Ticks the shake lasts, dying out. */
  shakeTicks: number;
  /** How far the shake throws the picture at first, in px. */
  amp: number;
}

/** An impact some ticks after what causes it, when its effect shows the blow. */
export interface TimedImpact {
  delayTicks: number;
  impact: Impact;
}

/** The longest freeze, however heavy the hit: a tenth of a second. */
export const MAX_STOP_TICKS = 6;
/** After a freeze, none for this long: a meteor on a crowd freezes once. */
export const STOP_COOLDOWN_TICKS = 45;
export const MAX_SHAKE_AMP = 4;
/** A shake no stronger than the one running waits this long after it started to replace it. */
const SHAKE_GAP_TICKS = 30;

export interface ImpactState {
  /** Impacts waiting for their tick. */
  queued: readonly { tick: number; impact: Impact }[];
  /** Frozen from this tick until just before `stopUntil`. */
  stopFrom: number;
  stopUntil: number;
  /** No new freeze before this tick. */
  stopReadyAt: number;
  shake: { tick: number; ticks: number; amp: number } | null;
}

export const NO_IMPACTS: ImpactState = { queued: [], stopFrom: 0, stopUntil: 0, stopReadyAt: 0, shake: null };

export function queueImpact(state: ImpactState, impact: Impact, tick: number): ImpactState {
  return { ...state, queued: [...state.queued, { tick, impact }] };
}

/**
 * Starts the impacts due by `tick`. One whose freeze or shake would already be
 * over (a slow frame, a shared game catching up) skips it.
 */
export function advanceImpacts(state: ImpactState, tick: number): ImpactState {
  if (!state.queued.some((queued) => queued.tick <= tick)) return state;
  let next: ImpactState = { ...state, queued: state.queued.filter((queued) => queued.tick > tick) };
  const due = state.queued.filter((queued) => queued.tick <= tick).sort((a, b) => a.tick - b.tick);
  for (const { tick: at, impact } of due) next = startImpact(next, impact, at, tick);
  return next;
}

function startImpact(state: ImpactState, impact: Impact, at: number, now: number): ImpactState {
  let next = state;
  const stopUntil = at + Math.min(impact.stopTicks, MAX_STOP_TICKS);
  if (impact.stopTicks > 0 && now < stopUntil && at >= state.stopReadyAt) {
    next = { ...next, stopFrom: at, stopUntil, stopReadyAt: stopUntil + STOP_COOLDOWN_TICKS };
  }
  const amp = Math.min(impact.amp, MAX_SHAKE_AMP);
  if (impact.shakeTicks > 0 && amp > 0 && now < at + impact.shakeTicks && takesOver(next.shake, amp, at)) {
    next = { ...next, shake: { tick: at, ticks: impact.shakeTicks, amp } };
  }
  return next;
}

/** A new shake replaces the running one if it is stronger, or once that one has run a while and grown weaker. */
function takesOver(shake: ImpactState['shake'], amp: number, at: number): boolean {
  if (!shake) return true;
  if (amp > shake.amp) return true;
  return at >= shake.tick + SHAKE_GAP_TICKS && amp > shakeStrength(shake, at);
}

function shakeStrength(shake: NonNullable<ImpactState['shake']>, tick: number): number {
  const left = shake.tick + shake.ticks - tick;
  if (tick < shake.tick || left <= 0) return 0;
  return (shake.amp * left) / shake.ticks;
}

export function isFrozen(state: ImpactState, tick: number): boolean {
  return tick >= state.stopFrom && tick < state.stopUntil;
}

/**
 * How far the picture is thrown on `tick`, in whole pixels, as pixelfx shakes
 * it: back and forth, less up and down, dying out. The same tick always gives
 * the same offset.
 */
export function shakeOffset(state: ImpactState, tick: number): { x: number; y: number } {
  const shake = state.shake;
  if (!shake) return { x: 0, y: 0 };
  const k = shakeStrength(shake, tick);
  if (k <= 0) return { x: 0, y: 0 };
  const f = shake.tick + shake.ticks - tick;
  return { x: Math.round(Math.sin(f * 2.4) * k) || 0, y: Math.round(Math.cos(f * 3.7) * k * 0.7) || 0 };
}

// The heavy hits of the game. Delays put them on the frame of each effect that
// shows the blow (pixelfx's time of impact, at the speed the game plays the sheet).

/**
 * The first tick an effect shows frame `frame` of its sheet: the frozen
 * picture is the one drawn on the tick the freeze starts.
 */
export function frameTick(use: Pick<FxUse, 'name' | 'ticks'>, frame: number): number {
  return Math.ceil((frame * use.ticks) / FX_SHEETS[use.name].frames);
}

/** Meteor: the white flash of the rock hitting the floor (frame 10). */
const METEOR: TimedImpact = {
  delayTicks: frameTick(heroAbilityFx('mage', 0)[0], 10),
  impact: { stopTicks: 6, shakeTicks: 24, amp: 3 },
};
/** Seismic strike: the floor flashes and cracks (frame 1). */
const SEISMIC: TimedImpact = {
  delayTicks: frameTick(heroAbilityFx('warrior', 0)[0], 1),
  impact: { stopTicks: 5, shakeTicks: 18, amp: 3 },
};

const ABILITY_IMPACTS: Partial<Record<string, readonly (TimedImpact | null)[]>> = {
  mage: [METEOR, null],
  warrior: [SEISMIC, null],
};

export function abilityImpact(heroType: string, ability: number): TimedImpact | null {
  return ABILITY_IMPACTS[heroType]?.[ability] ?? null;
}

/** A cannonball landing: a light shake, no freeze (cannons fire all wave long). The mortar's is heavier. */
const CANNON_SHAKE: Impact = { stopTicks: 0, shakeTicks: 6, amp: 1 };
const MORTAR_SHAKE: Impact = { stopTicks: 0, shakeTicks: 10, amp: 2 };

/** A seismic tower striking the ground: slow enough to shake it a little every time. The hammer hits harder. */
const QUAKE_SHAKE: Impact = { stopTicks: 0, shakeTicks: 8, amp: 1 };
const HAMMER_SHAKE: Impact = { stopTicks: 0, shakeTicks: 12, amp: 2 };

export function towerImpact(towerType: string, branch: string | null): TimedImpact | null {
  if (towerShotDrawn(towerType) === 'quake') {
    const heavy = branch !== null && BRANCH_STYLE[branch]?.heavy === true;
    return { delayTicks: 0, impact: heavy ? HAMMER_SHAKE : QUAKE_SHAKE };
  }
  if (towerType !== 'cannon') return null;
  return {
    delayTicks: towerShotLanding(towerType, branch),
    impact: branch === 'mortero' ? MORTAR_SHAKE : CANNON_SHAKE,
  };
}

/** The boss's dark explosion: the black star across the white flash (frame 8). */
export const BOSS_DEATH_IMPACT: TimedImpact = {
  delayTicks: frameTick(enemyDeathFx('boss')[0], 8),
  impact: { stopTicks: 6, shakeTicks: 30, amp: 4 },
};
/** A boss coming onto the map: a long rumble, no freeze. */
export const BOSS_ARRIVAL_IMPACT: TimedImpact = { delayTicks: 0, impact: { stopTicks: 0, shakeTicks: 36, amp: 3 } };

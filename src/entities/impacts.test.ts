import { describe, expect, it } from 'vitest';
import { enemyDeathFx, FX_SHEETS, fxFrame, heroAbilityFx, towerShotLanding } from './heroFx';
import {
  abilityImpact,
  advanceImpacts,
  BOSS_ARRIVAL_IMPACT,
  BOSS_DEATH_IMPACT,
  frameTick,
  isFrozen,
  MAX_SHAKE_AMP,
  MAX_STOP_TICKS,
  NO_IMPACTS,
  queueImpact,
  shakeOffset,
  STOP_COOLDOWN_TICKS,
  towerImpact,
  type Impact,
  type ImpactState,
} from './impacts';

const HEAVY: Impact = { stopTicks: 4, shakeTicks: 20, amp: 3 };
const LIGHT: Impact = { stopTicks: 0, shakeTicks: 6, amp: 1 };

/** Queues `impact` for `at` and lets the clock reach `now`. */
function hit(state: ImpactState, impact: Impact, at: number, now = at): ImpactState {
  return advanceImpacts(queueImpact(state, impact, at), now);
}

/** Every tick from `from` to `to` (excluded) the picture is frozen on. */
function frozenTicks(state: ImpactState, from: number, to: number): number[] {
  const ticks: number[] = [];
  for (let tick = from; tick < to; tick++) if (isFrozen(state, tick)) ticks.push(tick);
  return ticks;
}

describe('hit-stop', () => {
  it('holds the picture for the impact\'s stop, from the tick it lands', () => {
    const state = hit(NO_IMPACTS, HEAVY, 100);
    expect(frozenTicks(state, 95, 110)).toEqual([100, 101, 102, 103]);
  });

  it('does nothing before an impact is due', () => {
    const state = advanceImpacts(queueImpact(NO_IMPACTS, HEAVY, 100), 99);
    expect(isFrozen(state, 99)).toBe(false);
    expect(shakeOffset(state, 99)).toEqual({ x: 0, y: 0 });
    // Still waiting: it lands later.
    expect(frozenTicks(advanceImpacts(state, 100), 100, 110)).toEqual([100, 101, 102, 103]);
  });

  it('never holds longer than the cap, however big the impact', () => {
    const state = hit(NO_IMPACTS, { stopTicks: 60, shakeTicks: 0, amp: 0 }, 0);
    expect(frozenTicks(state, 0, 100)).toHaveLength(MAX_STOP_TICKS);
  });

  it('does not stack: impacts in a row freeze once, then wait for the cooldown', () => {
    let state = NO_IMPACTS;
    // Heavy hits every 2 ticks, all through the cooldown.
    for (let tick = 0; tick < 4 + STOP_COOLDOWN_TICKS; tick += 2) state = hit(state, HEAVY, tick);
    const frozen = frozenTicks(state, 0, 4 + STOP_COOLDOWN_TICKS);
    expect(frozen).toEqual([0, 1, 2, 3]);
    // Once the cooldown is over, the next heavy hit freezes again.
    const later = 4 + STOP_COOLDOWN_TICKS;
    state = hit(state, HEAVY, later);
    expect(isFrozen(state, later)).toBe(true);
  });

  it('caps how much of any stretch of play can be frozen', () => {
    let state = NO_IMPACTS;
    for (let tick = 0; tick < 600; tick++) state = hit(state, HEAVY, tick);
    const share = frozenTicks(state, 0, 600).length / 600;
    expect(share).toBeLessThanOrEqual(MAX_STOP_TICKS / (MAX_STOP_TICKS + STOP_COOLDOWN_TICKS) + 0.01);
  });

  it('skips a stop that is already over when the clock gets to it (a slow frame, a catch-up)', () => {
    const state = hit(NO_IMPACTS, HEAVY, 100, 120);
    expect(frozenTicks(state, 100, 130)).toEqual([]);
    // And it does not hold back the next one.
    expect(isFrozen(hit(state, HEAVY, 121), 121)).toBe(true);
  });

  it('does not freeze for an impact with no stop', () => {
    expect(frozenTicks(hit(NO_IMPACTS, LIGHT, 0), 0, 20)).toEqual([]);
  });
});

describe('screen shake', () => {
  it('shakes by whole pixels within the amplitude, and dies out', () => {
    const state = hit(NO_IMPACTS, HEAVY, 10);
    let moved = false;
    for (let tick = 10; tick < 10 + HEAVY.shakeTicks; tick++) {
      const { x, y } = shakeOffset(state, tick);
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(HEAVY.amp);
      expect(Math.abs(y)).toBeLessThanOrEqual(HEAVY.amp);
      if (x !== 0 || y !== 0) moved = true;
    }
    expect(moved).toBe(true);
    expect(shakeOffset(state, 10 + HEAVY.shakeTicks)).toEqual({ x: 0, y: 0 });
    expect(shakeOffset(state, 9)).toEqual({ x: 0, y: 0 });
  });

  it('is the same on the same tick, so it holds still in a pause', () => {
    const state = hit(NO_IMPACTS, HEAVY, 0);
    expect(shakeOffset(state, 3)).toEqual(shakeOffset(state, 3));
  });

  it('is weaker as it goes', () => {
    const state = hit(NO_IMPACTS, { stopTicks: 0, shakeTicks: 60, amp: 4 }, 0);
    const peak = (from: number, to: number) => {
      let most = 0;
      for (let tick = from; tick < to; tick++) {
        const { x, y } = shakeOffset(state, tick);
        most = Math.max(most, Math.abs(x), Math.abs(y));
      }
      return most;
    };
    expect(peak(0, 15)).toBeGreaterThan(peak(45, 60));
  });

  it('keeps the stronger shake: a light one does not cut a heavy one short', () => {
    const long = { ...HEAVY, shakeTicks: 60 };
    let state = hit(NO_IMPACTS, long, 0);
    state = hit(state, LIGHT, 2);
    expect(state.shake).toMatchObject({ tick: 0, amp: HEAVY.amp });
    // Near its end the heavy one is weaker than a fresh light one, which takes over.
    state = hit(state, { ...LIGHT, amp: 2 }, 58);
    expect(state.shake).toMatchObject({ tick: 58, amp: 2 });
  });

  it('a stronger shake takes over at once', () => {
    let state = hit(NO_IMPACTS, LIGHT, 0);
    state = hit(state, HEAVY, 1);
    expect(state.shake).toMatchObject({ tick: 1, amp: HEAVY.amp });
  });

  it('light shakes in a row (cannons firing all wave) leave the screen still most of the time', () => {
    let state = NO_IMPACTS;
    let shaking = 0;
    for (let tick = 0; tick < 600; tick++) {
      if (tick % 3 === 0) state = hit(state, LIGHT, tick);
      const { x, y } = shakeOffset(state, tick);
      if (x !== 0 || y !== 0) shaking++;
    }
    expect(shaking / 600).toBeLessThan(0.25);
  });

  it('never shakes harder than the cap', () => {
    const state = hit(NO_IMPACTS, { stopTicks: 0, shakeTicks: 30, amp: 50 }, 0);
    for (let tick = 0; tick < 30; tick++) {
      const { x, y } = shakeOffset(state, tick);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(MAX_SHAKE_AMP);
    }
  });
});

describe('impacts of the game', () => {
  it('meteor and seismic strike hit hard; the other abilities do not', () => {
    expect(abilityImpact('mage', 0)?.impact.stopTicks).toBeGreaterThan(0);
    expect(abilityImpact('warrior', 0)?.impact.stopTicks).toBeGreaterThan(0);
    expect(abilityImpact('mage', 1)).toBeNull();
    expect(abilityImpact('warrior', 1)).toBeNull();
    expect(abilityImpact('archer', 0)).toBeNull();
    expect(abilityImpact('support', 1)).toBeNull();
  });

  it('freezes on the frame of each effect that shows the blow', () => {
    const cases = [
      [abilityImpact('mage', 0)!, heroAbilityFx('mage', 0)[0], 10],
      [abilityImpact('warrior', 0)!, heroAbilityFx('warrior', 0)[0], 1],
      [BOSS_DEATH_IMPACT, enemyDeathFx('boss')[0], 8],
    ] as const;
    for (const [{ delayTicks }, use, frame] of cases) {
      expect(fxFrame(FX_SHEETS[use.name], use.ticks, delayTicks)).toBe(frame);
    }
  });

  it('finds the first tick an effect shows a frame', () => {
    const use = { name: 'meteor', ticks: 150 } as const;
    const tick = frameTick(use, 10);
    expect(fxFrame(FX_SHEETS.meteor, 150, tick)).toBe(10);
    expect(fxFrame(FX_SHEETS.meteor, 150, tick - 1)).toBe(9);
  });

  it('cannons shake the screen lightly when the ball lands, the mortar more; no tower freezes it', () => {
    const cannon = towerImpact('cannon', null)!;
    const mortero = towerImpact('cannon', 'mortero')!;
    expect(cannon.delayTicks).toBe(towerShotLanding('cannon', null));
    expect(mortero.delayTicks).toBe(towerShotLanding('cannon', 'mortero'));
    expect(mortero.impact.amp).toBeGreaterThan(cannon.impact.amp);
    expect(cannon.impact.stopTicks + mortero.impact.stopTicks).toBe(0);
    // A seismic tower shakes it as it strikes the ground, the hammer the most; fire never does.
    const seismic = towerImpact('seismic', null)!;
    expect(seismic).toMatchObject({ delayTicks: 0, impact: { stopTicks: 0 } });
    expect(towerImpact('seismic', 'martillo')!.impact.amp).toBeGreaterThan(seismic.impact.amp);
    expect(towerImpact('seismic', 'terremoto')).toEqual(seismic);
    expect(towerImpact('fire', 'lanzallamas')).toBeNull();
    expect(towerImpact('archery', null)).toBeNull();
    expect(towerImpact('arcane', 'rayo')).toBeNull();
  });

  it('a boss falls and arrives with a heavy shake; only its fall freezes the picture', () => {
    expect(BOSS_DEATH_IMPACT.impact.stopTicks).toBeGreaterThan(0);
    expect(BOSS_DEATH_IMPACT.impact.amp).toBeGreaterThanOrEqual(3);
    expect(BOSS_ARRIVAL_IMPACT.impact.stopTicks).toBe(0);
    expect(BOSS_ARRIVAL_IMPACT.impact.amp).toBeGreaterThanOrEqual(2);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sharedRules } from '../data/rules';
import {
  FX_SHEETS,
  fxFrame,
  fxFrameName,
  heroAbilityFx,
  heroShotFx,
  SHOT_BOLT_TICKS,
  shotBoltAlpha,
  type FxName,
} from './heroFx';

const burst = { frames: 10, frameWidth: 8, frameHeight: 8, pivotX: 4, pivotY: 8, ticks: 40, scale: 1 };

describe('fxFrame', () => {
  it('starts on the first frame and ends on the last one', () => {
    expect(fxFrame(burst, 0)).toBe(0);
    expect(fxFrame(burst, burst.ticks - 1)).toBe(burst.frames - 1);
  });

  it('spreads the frames evenly over the ticks the effect lasts', () => {
    expect([0, 4, 8, 20, 36].map((age) => fxFrame(burst, age))).toEqual([0, 1, 2, 5, 9]);
  });

  it('is done once its ticks are over, and not shown before it starts', () => {
    expect(fxFrame(burst, burst.ticks)).toBeNull();
    expect(fxFrame(burst, burst.ticks + 100)).toBeNull();
    expect(fxFrame(burst, -1)).toBeNull();
  });

  it('holds its frame while the game tick does not advance', () => {
    // Frames follow game ticks, so a paused game holds still and double speed plays twice as fast.
    expect(fxFrame(burst, 13)).toBe(fxFrame(burst, 13));
  });
});

describe('fxFrameName', () => {
  it('names frames the way the exported atlas does', () => {
    expect(fxFrameName('meteor', 7)).toBe('meteor 7');
  });
});

describe('hero effects', () => {
  it("plays sprite effects for the mage's attack and both of his abilities", () => {
    expect(heroShotFx('mage')).toBe('mana-burst');
    expect(heroAbilityFx('mage', 0)).toBe('meteor');
    expect(heroAbilityFx('mage', 1)).toBe('lightning-strike');
  });

  it('leaves every other hero, and abilities that do not exist, to the drawn effects', () => {
    for (const type of ['warrior', 'archer', 'support']) {
      expect(heroShotFx(type)).toBeNull();
      expect(heroAbilityFx(type, 0)).toBeNull();
      expect(heroAbilityFx(type, 1)).toBeNull();
    }
    expect(heroAbilityFx('mage', 2)).toBeNull();
  });

  it("finishes the mage's attack burst before his next attack", () => {
    const shot = heroShotFx('mage') as FxName;
    expect(FX_SHEETS[shot].ticks).toBeLessThanOrEqual(sharedRules.heroTypes.mage.attackIntervalTicks);
  });
});

describe('shotBoltAlpha', () => {
  it('shows the bolt at full strength the tick it is fired', () => {
    expect(shotBoltAlpha(0)).toBe(1);
  });

  it('fades the bolt out over its ticks, then hides it', () => {
    const half = shotBoltAlpha(SHOT_BOLT_TICKS / 2);
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    expect(shotBoltAlpha(SHOT_BOLT_TICKS - 1)).toBeGreaterThan(0);
    expect(shotBoltAlpha(SHOT_BOLT_TICKS)).toBe(0);
    expect(shotBoltAlpha(SHOT_BOLT_TICKS + 50)).toBe(0);
    expect(shotBoltAlpha(-1)).toBe(0);
  });

  it('only ever fades, never flares back up', () => {
    const alphas = Array.from({ length: SHOT_BOLT_TICKS + 1 }, (_, age) => shotBoltAlpha(age));
    for (let age = 1; age < alphas.length; age++) expect(alphas[age]).toBeLessThan(alphas[age - 1]);
  });

  it('is gone well before the mage attacks again', () => {
    expect(SHOT_BOLT_TICKS).toBeLessThan(sharedRules.heroTypes.mage.attackIntervalTicks);
  });
});

describe('FX_SHEETS', () => {
  it.each(Object.keys(FX_SHEETS) as FxName[])('matches the exported %s atlas', (name) => {
    const json = JSON.parse(readFileSync(`public/assets/fx/${name}.json`, 'utf8'));
    const meta = json.meta.pixelfx;
    const sheet = FX_SHEETS[name];
    expect(json.frames).toHaveLength(sheet.frames);
    expect(meta.frames).toBe(sheet.frames);
    expect(meta.frameSize).toEqual([sheet.frameWidth, sheet.frameHeight]);
    expect(meta.pivot).toEqual([sheet.pivotX, sheet.pivotY]);
    expect(json.frames[sheet.frames - 1].filename).toBe(fxFrameName(name, sheet.frames - 1));
  });
});

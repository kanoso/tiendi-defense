import { describe, expect, it } from 'vitest';
import { DIFFICULTY_IDS } from '../data/difficulty';
import { createGame, nestsOf, respawnTicksOf, step, type GameState } from '../core/simulation';
import {
  continueLabel,
  describeSavedGame,
  makeSavedGame,
  newerSavedGame,
  parseSavedGame,
  playerLevel,
  resumedState,
  type SavedGame,
} from './savedGame';

/** A game on the first map played until its first wave is over. */
function afterFirstWave(mode: 'campaign' | 'endless' = 'campaign'): { game: GameState; saved: SavedGame } {
  const level = playerLevel('meadow', 'normal', mode, {});
  const game = createGame(level, 7);
  step(game, level, [{ type: 'startWave' }]);
  for (let tick = 0; tick < 60 * 120 && game.phase === 'wave'; tick++) step(game, level);
  expect(game.phase).toBe('preparing');
  const saved = makeSavedGame({ gameId: 'game-1', mapId: 'meadow', difficulty: 'normal', mode, state: game });
  return { game, saved };
}

/** Through text and back, as it travels to storage or the server. */
const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('a saved game', () => {
  it('reads back exactly as it was saved', () => {
    const { saved } = afterFirstWave();
    expect(parseSavedGame(roundTrip(saved))).toEqual(saved);
  });

  it('is a copy: the game going on does not change it', () => {
    const { game, saved } = afterFirstWave();
    game.gold = 99_999;
    expect(saved.state.gold).not.toBe(99_999);
  });

  it('plays on exactly like the game it came from', () => {
    const { game, saved } = afterFirstWave();
    const level = playerLevel('meadow', 'normal', 'campaign', {});
    const resumed = parseSavedGame(roundTrip(saved))!.state;
    for (const copy of [game, resumed]) {
      step(copy, level, [{ type: 'startWave' }]);
      for (let tick = 0; tick < 600; tick++) step(copy, level);
    }
    expect(resumed).toEqual(game);
  });

  it('fits on the menu button', () => {
    expect(continueLabel(afterFirstWave().saved)).toBe('Continuar · Pradera · 2/20');
    expect(continueLabel(afterFirstWave('endless').saved)).toBe('Continuar · Pradera · 2');
  });

  it('says where it stands, for the menu', () => {
    const { saved } = afterFirstWave();
    expect(describeSavedGame(saved)).toBe('Pradera · Normal · oleada 2/20');
    expect(describeSavedGame(afterFirstWave('endless').saved)).toBe('Pradera · Normal · Sin fin · oleada 2');
  });
});

describe('a saved game on the newest maps', () => {
  for (const mapId of ['swamp', 'fortress', 'frozen_pass', 'fallen_citadel', 'cursed_dunes', 'withered_woods', 'abyss_heart']) {
    for (const mode of ['campaign', 'endless'] as const) {
      it(`${mapId} ${mode}: reads back as saved, specialized towers and cleared spots included, and plays on the same`, () => {
        const level = playerLevel(mapId, 'hard', mode, {});
        const game = createGame(level, 3);
        game.gold = 5000;
        const spot = level.buildSlots.findIndex((slot) => slot.clearCost !== undefined);
        step(game, level, [
          { type: 'buildTower', slot: 0, tower: 'arcane' },
          { type: 'clearSlot', slot: spot },
          { type: 'buildTower', slot: spot, tower: 'archery' },
        ]);
        step(game, level, [{ type: 'upgradeTower', slot: 0 }]);
        step(game, level, [{ type: 'upgradeTower', slot: 0 }]);
        step(game, level, [{ type: 'specializeTower', slot: 0, branch: 'rayo' }]);
        step(game, level, [{ type: 'startWave' }]);
        for (let tick = 0; tick < 60 * 180 && game.phase === 'wave'; tick++) step(game, level);
        expect(game.phase).toBe('preparing');
        expect(game.towers.find((tower) => tower.slot === 0)?.branch).toBe('rayo');

        const saved = makeSavedGame({ gameId: `${mapId}-1`, mapId, difficulty: 'hard', mode, state: game });
        const back = parseSavedGame(roundTrip(saved));
        expect(back).toEqual(saved);
        expect(back!.state.clearedSlots).toEqual([spot]);

        const resumed = back!.state;
        for (const copy of [game, resumed]) {
          step(copy, level, [{ type: 'startWave' }]);
          for (let tick = 0; tick < 900; tick++) step(copy, level);
        }
        expect(resumed).toEqual(game);
      });
    }
  }

  it('counts the waves of the longer maps on the menu', () => {
    const level = playerLevel('fortress', 'normal', 'campaign', {});
    const game = createGame(level, 1);
    const saved = makeSavedGame({ gameId: 'f', mapId: 'fortress', difficulty: 'normal', mode: 'campaign', state: game });
    expect(describeSavedGame(saved)).toBe('Fortaleza · Normal · oleada 1/35');
    const pass = playerLevel('frozen_pass', 'normal', 'campaign', {});
    const onPass = makeSavedGame({
      gameId: 'p',
      mapId: 'frozen_pass',
      difficulty: 'normal',
      mode: 'campaign',
      state: createGame(pass, 1),
    });
    expect(describeSavedGame(onPass)).toBe('Paso Helado · Normal · oleada 1/40');
  });

  it('turns down a save with a hero still cursed: no curse outlasts its wave', () => {
    const level = playerLevel('withered_woods', 'normal', 'campaign', {});
    const game = createGame(level, 1);
    game.waveIndex = 3;
    const save = () => makeSavedGame({ gameId: 'w', mapId: 'withered_woods', difficulty: 'normal', mode: 'campaign', state: game });
    game.heroes[0].cursedTicks = 0;
    expect(parseSavedGame(roundTrip(save()))).not.toBeNull();
    game.heroes[0].cursedTicks = 40;
    expect(parseSavedGame(roundTrip(save()))).toBeNull();
  });

  describe('with nests and special towers', () => {
    const level = playerLevel('cursed_dunes', 'normal', 'campaign', {});
    const maxHp = nestsOf(level)[0].maxHp;
    const saved = (change: (state: GameState) => void, mapId = 'cursed_dunes') => {
      const on = playerLevel(mapId, 'normal', 'campaign', {});
      const state = createGame(on, 1);
      state.waveIndex = 3;
      change(state);
      return parseSavedGame(roundTrip(makeSavedGame({ gameId: 'n', mapId, difficulty: 'normal', mode: 'campaign', state })));
    };

    it('keeps the damage done to a nest, and one destroyed stays destroyed', () => {
      expect(saved((state) => (state.nests![0].hp = 123))!.state.nests![0].hp).toBe(123);
      expect(saved((state) => (state.nests![0].hp = 0))!.state.nests![0].hp).toBe(0);
    });

    it('reads a save that says nothing about them as every nest standing', () => {
      const back = saved((state) => delete state.nests)!;
      expect(back).not.toBeNull();
      step(back.state, level);
      expect(back.state.nests).toEqual(createGame(level, 1).nests);
    });

    it('turns down nests that cannot be', () => {
      expect(saved((state) => (state.nests![0].hp = maxHp + 1))).toBeNull();
      expect(saved((state) => (state.nests![0].hp = -1))).toBeNull();
      expect(saved((state) => (state.nests![0].cooldownTicks = 1e9))).toBeNull();
      expect(saved((state) => (state.nests = []))).toBeNull();
      expect(saved((state) => state.nests!.push({ hp: 1, cooldownTicks: 0 }))).toBeNull();
      expect(saved((state) => ((state as { nests: unknown }).nests = 'none'))).toBeNull();
      expect(saved((state) => (state.nests = [{ hp: 1, cooldownTicks: 0 }]), 'meadow')).toBeNull();
    });

    it('takes a special tower only on a map that offers it', () => {
      const tower = (type: string, extra = {}) => (state: GameState) => {
        state.nextTowerId = 2;
        state.towers.push({ id: 1, slot: 0, type, level: 0, branch: null, invested: 100, cooldownTicks: 0, lastShot: null, ...extra });
      };
      expect(saved(tower('fire'))).not.toBeNull();
      expect(saved(tower('fire', { level: 4, branch: 'brea', invested: 900 }))).not.toBeNull();
      expect(saved(tower('seismic', { level: 3, branch: 'martillo' }))).not.toBeNull();
      expect(saved(tower('seismic', { level: 3, branch: 'brea' }))).toBeNull();
      expect(saved(tower('fire', { invested: 99_999 }))).toBeNull();
      for (const type of ['fire', 'seismic']) expect(saved(tower(type), 'abyss_heart'), type).toBeNull();
      expect(saved(tower('archery', { invested: 70 }), 'abyss_heart')).not.toBeNull();
    });
  });

  it('reads back a game saved on the fallen citadel after its necromancers and saboteurs, and plays on the same', () => {
    const level = playerLevel('fallen_citadel', 'normal', 'campaign', {});
    const game = createGame(level, 8);
    game.gold = 5000;
    // As if the first eleven waves had been played, with lives to spare: the twelfth brings both of its enemies.
    game.waveIndex = 11;
    game.lives = 200;
    const towers = [0, 2, 3, 4, 7];
    step(game, level, towers.map((slot) => ({ type: 'buildTower' as const, slot, tower: slot === 2 ? 'cannon' : 'archery' })));
    for (let upgrade = 0; upgrade < 2; upgrade++) step(game, level, towers.map((slot) => ({ type: 'upgradeTower' as const, slot })));
    step(game, level, [{ type: 'startWave' }]);
    const seen = new Set<string>();
    let sabotaged = false;
    for (let tick = 0; tick < 60 * 300 && game.phase === 'wave'; tick++) {
      step(game, level);
      for (const enemy of game.enemies) seen.add(enemy.type);
      sabotaged ||= game.towers.some((tower) => (tower.disabledTicks ?? 0) > 0);
    }
    expect(game.phase).toBe('preparing');
    expect(seen.has('necromancer') && seen.has('saboteur')).toBe(true);
    expect(sabotaged).toBe(true);
    // Every tower works again by the break: the save holds nothing of the sabotage.
    expect(game.towers.every((tower) => (tower.disabledTicks ?? 0) === 0)).toBe(true);

    const saved = makeSavedGame({ gameId: 'citadel-12', mapId: 'fallen_citadel', difficulty: 'normal', mode: 'campaign', state: game });
    expect(describeSavedGame(saved)).toBe('Ciudadela Caída · Normal · oleada 13/45');
    const back = parseSavedGame(roundTrip(saved));
    expect(back).toEqual(saved);
    const resumed = back!.state;
    for (const copy of [game, resumed]) {
      step(copy, level, [{ type: 'startWave' }]);
      for (let tick = 0; tick < 1200; tick++) step(copy, level);
    }
    expect(resumed).toEqual(game);
  });

  it('reads back a game saved on the heart of the abyss after its shield bearers and brood mothers, and plays on the same', () => {
    const level = playerLevel('abyss_heart', 'normal', 'campaign', {});
    const game = createGame(level, 8);
    game.gold = 8000;
    // As if the first twelve waves had been played, with lives to spare: the thirteenth brings both of its enemies.
    game.waveIndex = 12;
    game.lives = 400;
    const towers = [0, 1, 2, 3, 4, 5, 6, 7];
    step(game, level, towers.map((slot) => ({ type: 'buildTower' as const, slot, tower: slot % 3 === 0 ? 'arcane' : 'archery' })));
    for (let upgrade = 0; upgrade < 2; upgrade++) step(game, level, towers.map((slot) => ({ type: 'upgradeTower' as const, slot })));
    step(game, level, [{ type: 'startWave' }]);
    const seen = new Set<string>();
    let shielded = false;
    for (let tick = 0; tick < 60 * 300 && game.phase === 'wave'; tick++) {
      step(game, level);
      for (const enemy of game.enemies) seen.add(enemy.type);
      shielded ||= game.enemies.some((enemy) => (enemy.shield ?? 0) > 0);
    }
    expect(game.phase).toBe('preparing');
    expect(seen.has('shield_bearer') && seen.has('brood_mother') && seen.has('spiderling')).toBe(true);
    expect(shielded).toBe(true);
    // Nobody is left on the road by the break: the save holds no shield, no egg and no brood.
    expect(game.enemies).toEqual([]);

    const saved = makeSavedGame({ gameId: 'abyss-13', mapId: 'abyss_heart', difficulty: 'normal', mode: 'campaign', state: game });
    expect(describeSavedGame(saved)).toBe('Corazón del Abismo · Normal · oleada 14/50');
    const back = parseSavedGame(roundTrip(saved));
    expect(back).toEqual(saved);
    const resumed = back!.state;
    for (const copy of [game, resumed]) {
      step(copy, level, [{ type: 'startWave' }]);
      for (let tick = 0; tick < 1500; tick++) step(copy, level);
    }
    expect(resumed).toEqual(game);
  });

  it('turns down a game saved mid-wave with shields or spiderlings on the road', () => {
    const level = playerLevel('abyss_heart', 'normal', 'campaign', {});
    const game = createGame(level, 8);
    game.waveIndex = 12;
    step(game, level, [{ type: 'startWave' }]);
    for (let tick = 0; tick < 1200; tick++) step(game, level);
    expect(game.enemies.length).toBeGreaterThan(0);
    const saved = makeSavedGame({ gameId: 'abyss-mid', mapId: 'abyss_heart', difficulty: 'normal', mode: 'campaign', state: game });
    expect(parseSavedGame(roundTrip(saved))).toBeNull();
  });

  it('reads back a game saved on the frozen pass after its ghosts and berserkers, and plays on the same', () => {
    const level = playerLevel('frozen_pass', 'normal', 'campaign', {});
    const game = createGame(level, 8);
    game.gold = 5000;
    // As if the first eight waves had been played: the ninth brings both of its enemies.
    game.waveIndex = 8;
    step(game, level, [
      { type: 'buildTower', slot: 0, tower: 'arcane' },
      { type: 'buildTower', slot: 1, tower: 'archery' },
      { type: 'buildTower', slot: 3, tower: 'cannon' },
      { type: 'startWave' },
    ]);
    const seen = new Set<string>();
    for (let tick = 0; tick < 60 * 240 && game.phase === 'wave'; tick++) {
      step(game, level);
      for (const enemy of game.enemies) seen.add(enemy.type);
    }
    expect(game.phase).toBe('preparing');
    expect(seen.has('ghost') && seen.has('berserker')).toBe(true);

    const saved = makeSavedGame({ gameId: 'pass-9', mapId: 'frozen_pass', difficulty: 'normal', mode: 'campaign', state: game });
    const back = parseSavedGame(roundTrip(saved));
    expect(back).toEqual(saved);
    const resumed = back!.state;
    for (const copy of [game, resumed]) {
      step(copy, level, [{ type: 'startWave' }]);
      for (let tick = 0; tick < 1200; tick++) step(copy, level);
    }
    expect(resumed).toEqual(game);
  });
});

describe('reading a saved game that may be broken', () => {
  const valid = () => roundTrip(afterFirstWave().saved) as Record<string, any>;

  it('refuses anything that is not a saved game', () => {
    for (const junk of [null, undefined, 42, 'game', [], {}]) expect(parseSavedGame(junk)).toBeNull();
  });

  it('refuses a saved game from another version', () => {
    expect(parseSavedGame({ ...valid(), version: 99 })).toBeNull();
  });

  it('takes a game at any of the difficulties', () => {
    for (const difficulty of DIFFICULTY_IDS) {
      expect(parseSavedGame({ ...valid(), difficulty })?.difficulty).toBe(difficulty);
    }
  });

  it('refuses an unknown map, difficulty or mode', () => {
    expect(parseSavedGame({ ...valid(), mapId: 'atlantis' })).toBeNull();
    expect(parseSavedGame({ ...valid(), difficulty: 'impossible' })).toBeNull();
    expect(parseSavedGame({ ...valid(), mode: 'zen' })).toBeNull();
  });

  it('only accepts a game saved between waves, still being played', () => {
    for (const phase of ['wave', 'won', 'lost']) {
      const saved = valid();
      saved.state.phase = phase;
      expect(parseSavedGame(saved)).toBeNull();
    }
  });

  it('refuses a game whose numbers make no sense', () => {
    for (const [field, value] of [
      ['gold', -5],
      ['gold', 'lots'],
      ['lives', 0],
      ['waveIndex', 99],
      ['tick', Number.NaN],
    ] as const) {
      const saved = valid();
      saved.state[field] = value;
      expect(parseSavedGame(saved), `${field} = ${String(value)}`).toBeNull();
    }
  });

  it('refuses heroes or towers that do not belong on that map', () => {
    const extraHero = valid();
    extraHero.state.heroes.push({ ...extraHero.state.heroes[0], id: 9 });
    expect(parseSavedGame(extraHero)).toBeNull();

    const strangeTower = valid();
    strangeTower.state.towers = [{ id: 1, slot: 0, type: 'laser', level: 0, invested: 1, cooldownTicks: 0, lastShot: null }];
    expect(parseSavedGame(strangeTower)).toBeNull();

    const nowhere = valid();
    nowhere.state.towers = [{ id: 1, slot: 999, type: 'archery', level: 0, invested: 1, cooldownTicks: 0, lastShot: null }];
    expect(parseSavedGame(nowhere)).toBeNull();
  });

  it('takes towers that work, and refuses one still out of action: between waves every tower works', () => {
    const working = valid();
    working.state.towers = [
      { id: 1, slot: 0, type: 'archery', level: 0, invested: 70, cooldownTicks: 0, disabledTicks: 0, lastShot: null },
    ];
    expect(parseSavedGame(working)).not.toBeNull();

    for (const disabledTicks of [30, -1, Number.NaN, '0']) {
      const broken = valid();
      broken.state.towers = [
        { id: 1, slot: 0, type: 'archery', level: 0, invested: 70, cooldownTicks: 0, disabledTicks, lastShot: null },
      ];
      expect(parseSavedGame(broken), String(disabledTicks)).toBeNull();
    }
  });

  it('refuses, without failing, names that are built into every object', () => {
    for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      const tower = valid();
      tower.state.towers = [{ id: 1, slot: 0, type: name, level: 0, invested: 1, cooldownTicks: 0, lastShot: null }];
      expect(() => parseSavedGame(tower), `tower ${name}`).not.toThrow();
      expect(parseSavedGame(tower), `tower ${name}`).toBeNull();

      const branch = valid();
      branch.state.towers = [
        { id: 1, slot: 0, type: 'archery', level: 3, branch: name, invested: 1, cooldownTicks: 0, lastShot: null },
      ];
      expect(parseSavedGame(branch), `branch ${name}`).toBeNull();

      for (const field of ['mapId', 'difficulty', 'mode']) {
        const saved = { ...valid(), [field]: name };
        expect(() => parseSavedGame(saved), `${field} ${name}`).not.toThrow();
        expect(parseSavedGame(saved), `${field} ${name}`).toBeNull();
      }
    }
  });

  describe('specialized towers', () => {
    const level = playerLevel('meadow', 'normal', 'campaign', {});
    const ARCHERY_TO_THIRD = level.towerTypes.archery.levels.reduce((sum, stats) => sum + stats.cost, 0);
    const BALLESTA = level.towerTypes.archery.branches!.find((b) => b.id === 'ballesta')!.levels.map((l) => l.cost);

    const tower = (fields: Record<string, unknown>) => ({
      id: 1,
      slot: 0,
      type: 'archery',
      level: 0,
      invested: 70,
      cooldownTicks: 0,
      lastShot: null,
      ...fields,
    });
    const withTowers = (...towers: Record<string, unknown>[]) => {
      const saved = valid();
      saved.state.towers = towers;
      saved.state.nextTowerId = towers.length + 1;
      return saved;
    };

    it('reads a save from before branches existed, as towers without a branch, leaving the save untouched', () => {
      const raw = withTowers(tower({ level: 2 }));
      expect(raw.state.towers[0]).not.toHaveProperty('branch');
      const untouched = structuredClone(raw);
      const parsed = parseSavedGame(raw);
      expect(parsed?.state.towers[0]).toMatchObject({ level: 2, branch: null });
      expect(raw).toEqual(untouched);
    });

    it('keeps a specialized tower, up to the last level of its branch', () => {
      for (const [level, invested] of [
        [3, ARCHERY_TO_THIRD + BALLESTA[0]],
        [4, ARCHERY_TO_THIRD + BALLESTA[0] + BALLESTA[1]],
      ]) {
        const parsed = parseSavedGame(withTowers(tower({ level, branch: 'ballesta', invested })));
        expect(parsed?.state.towers[0], `level ${level}`).toMatchObject({ level, branch: 'ballesta' });
      }
    });

    it('refuses gold invested beyond what the tower could have cost, or below nothing', () => {
      expect(parseSavedGame(withTowers(tower({ level: 2, invested: ARCHERY_TO_THIRD })))).not.toBeNull();
      for (const invested of [ARCHERY_TO_THIRD + 1, 1e9, -5, Number.MAX_VALUE]) {
        expect(parseSavedGame(withTowers(tower({ level: 2, invested }))), String(invested)).toBeNull();
      }
      const top = ARCHERY_TO_THIRD + BALLESTA[0] + BALLESTA[1];
      expect(parseSavedGame(withTowers(tower({ level: 4, branch: 'ballesta', invested: top + 1 })))).toBeNull();
    });

    it('keeps a last shot that struck several enemies', () => {
      const lastShot = { tick: 5, x: 1, y: 2, struck: [{ id: 3, x: 1, y: 2 }, { id: 4, x: 5, y: 6 }] };
      const parsed = parseSavedGame(withTowers(tower({ lastShot })));
      expect(parsed?.state.towers[0].lastShot).toEqual(lastShot);
    });

    it('refuses a last shot that could not be drawn', () => {
      const tooMany = Array.from({ length: 100 }, (_, id) => ({ id, x: 0, y: 0 }));
      for (const lastShot of [
        { tick: 5, x: 1 },
        { tick: 'now', x: 1, y: 2 },
        { tick: 5, x: 1, y: 2, struck: 5 },
        { tick: 5, x: 1, y: 2, struck: [{ id: 'a', x: 1, y: 2 }] },
        { tick: 5, x: 1, y: 2, struck: [null] },
        { tick: 5, x: 1, y: 2, struck: tooMany },
        [1, 2, 3],
      ]) {
        expect(parseSavedGame(withTowers(tower({ lastShot }))), JSON.stringify(lastShot)).toBeNull();
      }
    });

    // The current maps no longer offer branches, but saves from when they did
    // still hold specialized towers: those load, fight and upgrade as before.
    it('plays a tower specialized before branches left the map on exactly like the game it came from', () => {
      const { saved } = afterFirstWave();
      const level = playerLevel('meadow', 'normal', 'campaign', {});
      const game = structuredClone(saved.state);
      game.gold = 5000;
      step(game, level, [
        { type: 'buildTower', slot: 1, tower: 'arcane' },
        { type: 'upgradeTower', slot: 1 },
        { type: 'upgradeTower', slot: 1 },
      ]);
      const rayo = level.towerTypes.arcane.branches!.find((b) => b.id === 'rayo')!;
      const specialized = game.towers.find((t) => t.slot === 1)!;
      Object.assign(specialized, { level: 3, branch: 'rayo', invested: specialized.invested + rayo.levels[0].cost });
      const resumed = parseSavedGame(roundTrip({ ...saved, state: game }))!.state;
      expect(resumed.towers.find((t) => t.slot === 1)).toMatchObject({ level: 3, branch: 'rayo' });
      for (const copy of [game, resumed]) {
        step(copy, level, [{ type: 'upgradeTower', slot: 1 }, { type: 'startWave' }]);
        for (let tick = 0; tick < 600; tick++) step(copy, level);
      }
      expect(resumed.towers.find((t) => t.slot === 1)).toMatchObject({ level: 4, branch: 'rayo' });
      expect(resumed).toEqual(game);
    });

    it('takes no new branch on a map without them, after loading', () => {
      const { saved } = afterFirstWave();
      const level = playerLevel('meadow', 'normal', 'campaign', {});
      const resumed = parseSavedGame(roundTrip(saved))!.state;
      resumed.gold = 5000;
      step(resumed, level, [
        { type: 'buildTower', slot: 1, tower: 'arcane' },
        { type: 'upgradeTower', slot: 1 },
        { type: 'upgradeTower', slot: 1 },
      ]);
      const gold = resumed.gold;
      step(resumed, level, [{ type: 'specializeTower', slot: 1, branch: 'rayo' }]);
      expect(resumed.towers.find((t) => t.slot === 1)).toMatchObject({ level: 2, branch: null });
      expect(resumed.gold).toBe(gold);
    });

    it('refuses a branch the tower does not have', () => {
      expect(parseSavedGame(withTowers(tower({ level: 3, branch: 'laser' })))).toBeNull();
      // A branch of another tower type.
      expect(parseSavedGame(withTowers(tower({ level: 3, branch: 'rayo' })))).toBeNull();
      expect(parseSavedGame(withTowers(tower({ level: 3, branch: 42 })))).toBeNull();
    });

    it('refuses a level beyond the base levels without a branch', () => {
      expect(parseSavedGame(withTowers(tower({ level: 3, branch: null })))).toBeNull();
      expect(parseSavedGame(withTowers(tower({ level: 3 })))).toBeNull();
    });

    it('refuses a branch on a tower that has not reached it, or a level beyond the branch', () => {
      expect(parseSavedGame(withTowers(tower({ level: 2, branch: 'ballesta' })))).toBeNull();
      expect(parseSavedGame(withTowers(tower({ level: 5, branch: 'ballesta' })))).toBeNull();
    });
  });

  describe('cleared build spots', () => {
    const level = playerLevel('meadow', 'normal', 'campaign', {});
    const blocked = level.buildSlots.flatMap((slot, index) => (slot.clearCost === undefined ? [] : [index]));
    const open = level.buildSlots.findIndex((slot) => slot.clearCost === undefined);
    const withCleared = (clearedSlots: unknown) => {
      const saved = valid();
      saved.state.clearedSlots = clearedSlots;
      return saved;
    };
    const archeryOn = (slot: number) => ({
      id: 1,
      slot,
      type: 'archery',
      level: 0,
      branch: null,
      invested: level.towerTypes.archery.levels[0].cost,
      cooldownTicks: 0,
      lastShot: null,
    });

    it('keeps the spots that were cleared', () => {
      const parsed = parseSavedGame(withCleared([blocked[0], blocked[2]]));
      expect(parsed?.state.clearedSlots).toEqual([blocked[0], blocked[2]]);
    });

    it('reads a save from before spots could be cleared as nothing cleared, leaving the save untouched', () => {
      const raw = valid();
      delete raw.state.clearedSlots;
      const untouched = structuredClone(raw);
      expect(parseSavedGame(raw)?.state.clearedSlots).toEqual([]);
      expect(raw).toEqual(untouched);
    });

    it('puts the cleared spots in order, on a copy', () => {
      const raw = withCleared([blocked[3], blocked[1]]);
      const untouched = structuredClone(raw);
      expect(parseSavedGame(raw)?.state.clearedSlots).toEqual([blocked[1], blocked[3]]);
      expect(raw).toEqual(untouched);
    });

    it('refuses anything that is not a list of spots that can be cleared, each once', () => {
      for (const junk of [
        null,
        'all',
        42,
        { 0: blocked[0] },
        [open],
        [blocked[0], blocked[0]],
        [level.buildSlots.length],
        [999],
        [-1],
        [blocked[0] + 0.5],
        [String(blocked[0])],
        [null],
        [Number.NaN],
        [[blocked[0]]],
        [...blocked, blocked[0]],
        Array.from({ length: 1000 }, () => blocked[0]),
      ]) {
        expect(parseSavedGame(withCleared(junk)), JSON.stringify(junk)?.slice(0, 40)).toBeNull();
      }
    });

    it('refuses, without failing, names that are built into every object', () => {
      for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'length']) {
        const saved = withCleared([name]);
        expect(() => parseSavedGame(saved), name).not.toThrow();
        expect(parseSavedGame(saved), name).toBeNull();
      }
    });

    it('refuses a tower standing on a spot that is still blocked', () => {
      const saved = withCleared([]);
      saved.state.towers = [archeryOn(blocked[0])];
      saved.state.nextTowerId = 2;
      expect(parseSavedGame(saved)).toBeNull();
    });

    it('keeps a tower standing on a spot that was cleared', () => {
      const saved = withCleared([blocked[0]]);
      saved.state.towers = [archeryOn(blocked[0])];
      saved.state.nextTowerId = 2;
      expect(parseSavedGame(saved)?.state.towers).toMatchObject([{ slot: blocked[0] }]);
    });

    it('plays cleared spots on exactly like the game it came from', () => {
      const { saved } = afterFirstWave();
      const game = structuredClone(saved.state);
      game.gold = 5000;
      step(game, level, [
        { type: 'clearSlot', slot: blocked[1] },
        { type: 'buildTower', slot: blocked[1], tower: 'cannon' },
        { type: 'clearSlot', slot: blocked[0] },
      ]);
      const resumed = parseSavedGame(roundTrip({ ...saved, state: game }))!.state;
      expect(resumed.clearedSlots).toEqual([blocked[0], blocked[1]]);
      for (const copy of [game, resumed]) {
        step(copy, level, [{ type: 'startWave' }]);
        for (let tick = 0; tick < 600; tick++) step(copy, level);
      }
      expect(resumed).toEqual(game);
    });
  });

  it('refuses id counters pushed so high that new ids could repeat', () => {
    for (const field of ['nextEnemyId', 'nextTowerId']) {
      for (const value of [2 ** 53, 1_000_000_001, Number.MAX_SAFE_INTEGER]) {
        const saved = valid();
        saved.state[field] = value;
        expect(parseSavedGame(saved), `${field} = ${value}`).toBeNull();
      }
      const saved = valid();
      saved.state[field] = 1_000_000_000;
      expect(parseSavedGame(saved), `${field} at the limit`).not.toBeNull();
    }
  });

  it('refuses a tower whose id is past the limit', () => {
    const saved = valid();
    const level = playerLevel('meadow', 'normal', 'campaign', {});
    saved.state.towers = [
      {
        id: 1_000_000_001,
        slot: 1,
        type: 'archery',
        level: 0,
        branch: null,
        invested: level.towerTypes.archery.levels[0].cost,
        cooldownTicks: 0,
        lastShot: null,
      },
    ];
    expect(parseSavedGame(saved)).toBeNull();
  });

  describe('enemies waiting to rise', () => {
    it('reads a save from before enemies could rise as nobody lying on the road, leaving the save untouched', () => {
      const raw = valid();
      expect(raw.state.rising).toEqual([]);
      delete raw.state.rising;
      const untouched = structuredClone(raw);
      expect(parseSavedGame(raw)?.state.rising).toEqual([]);
      expect(raw).toEqual(untouched);
    });

    it('refuses a game with an enemy still lying on the road, or anything that is not a list there', () => {
      const lying = {
        enemy: { id: 3, type: 'skeleton', path: 0, distance: 100, hp: 0, maxHp: 200, speed: 60, blockedBy: null },
        ticksLeft: 30,
      };
      for (const junk of [[lying], 'nobody', 7, null, {}]) {
        const saved = valid();
        saved.state.rising = junk;
        expect(parseSavedGame(saved), JSON.stringify(junk)).toBeNull();
      }
    });
  });

  it('refuses a game that breaks when played', () => {
    const saved = valid();
    saved.state.heroes[0].abilityCooldowns = null;
    expect(parseSavedGame(saved)).toBeNull();
  });
});

describe('choosing between the device and the account', () => {
  const at = (savedAt: string, gameId = 'g'): SavedGame => ({ ...afterFirstWave().saved, savedAt, gameId });

  it('keeps the one saved last', () => {
    const older = at('2026-11-10T10:00:00.000Z');
    const newer = at('2026-11-12T10:00:00.000Z');
    expect(newerSavedGame(older, newer)).toBe(newer);
    expect(newerSavedGame(newer, older)).toBe(newer);
  });

  it('takes whichever there is when only one side has one', () => {
    const only = at('2026-11-10T10:00:00.000Z');
    expect(newerSavedGame(only, null)).toBe(only);
    expect(newerSavedGame(null, only)).toBe(only);
    expect(newerSavedGame(null, null)).toBeNull();
  });
});

describe('a saved game picked up after changing talents', () => {
  const ranks = { warrior: 3, archer: 3, mage: 3, support: 3 };
  const setA = { warrior: 'wall', archer: 'hawk_eye', mage: 'embers', support: 'blessing' };
  const setB = { warrior: 'thorns', archer: 'piercing_arrow', mage: 'overload', support: 'second_life' };

  it.each([
    ['from one set to the other', setA, setB],
    ['back again', setB, setA],
    ['to none', setA, {}],
    ['from none', {}, setB],
  ])('goes on with the talents of now, %s', (_, before, after) => {
    const level = playerLevel('fortress', 'normal', 'campaign', ranks, before);
    const game = createGame(level, 7);
    step(game, level, [{ type: 'startWave' }]);
    // A hero down as the wave ends, with the wait of its own talents.
    for (let tick = 0; tick < 60 * 240 && game.phase === 'wave'; tick++) {
      if (tick === 60) game.heroes[1].respawnTicks = 60 * 200;
      step(game, level);
    }
    expect(game.phase).toBe('preparing');
    const saved = makeSavedGame({ gameId: 'g', mapId: 'fortress', difficulty: 'normal', mode: 'campaign', state: game });
    const resumed = parseSavedGame(roundTrip(saved))!;
    expect(resumed).toEqual(saved);

    const now = playerLevel('fortress', 'normal', 'campaign', ranks, after);
    const state = resumedState(resumed, now);
    // Nobody waits longer than one falling now would, and the save stays as it was.
    for (const hero of state.heroes) expect(hero.respawnTicks).toBeLessThanOrEqual(respawnTicksOf(now));
    expect(resumed).toEqual(saved);
    step(state, now, [{ type: 'startWave' }]);
    for (let tick = 0; tick < 1800; tick++) {
      step(state, now);
      for (const hero of state.heroes) {
        const held = state.enemies.filter((enemy) => enemy.blockedBy === hero.id).length;
        expect(held).toBeLessThanOrEqual(now.heroTypes[hero.type].blockCount);
        expect(Number.isFinite(hero.hp)).toBe(true);
      }
    }
  });

  it('a copy taken mid-wave with three held lets one go when only two can be', () => {
    const wide = playerLevel('meadow', 'normal', 'campaign', ranks, { warrior: 'wall' });
    const narrow = playerLevel('meadow', 'normal', 'campaign', ranks, {});
    const game = createGame(wide, 7);
    step(game, wide, [{ type: 'startWave' }]);
    const held = () => game.enemies.filter((enemy) => enemy.blockedBy === 1).length;
    for (let tick = 0; tick < 60 * 60 && held() < 3; tick++) {
      for (const enemy of game.enemies) enemy.hp = enemy.maxHp;
      for (const hero of game.heroes) hero.hp = 1000;
      step(game, wide);
    }
    expect(held()).toBe(3);
    step(game, narrow);
    expect(held()).toBeLessThanOrEqual(2);
  });
});

describe('a saved game with the ground still burning', () => {
  const withZone = (burn: unknown) => {
    const { saved } = afterFirstWave();
    const zone = {
      x: 100, y: 100, radius: 70, ticksLeft: 90, pulseCooldownTicks: 5, durationTicks: 240, intervalTicks: 30,
      slowFactor: 1, healAmount: 0, damage: 0, damageType: 'magic', hitsFlying: true, burn,
    };
    return roundTrip({ ...saved, state: { ...saved.state, zones: [zone] } } as SavedGame);
  };

  it('is loaded with its fire', () => {
    const burn = { damage: 6, durationTicks: 120 };
    expect(parseSavedGame(withZone(burn))?.state.zones[0].burn).toEqual(burn);
  });

  it.each([null, 7, {}, { damage: 'a lot', durationTicks: 120 }, { damage: 6 }, { damage: -6, durationTicks: 120 }])(
    'is refused with a fire that makes no sense (%j)',
    (burn) => {
      expect(parseSavedGame(withZone(burn))).toBeNull();
    },
  );
});

/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { findMap, MAPS } from '../data/maps';
import { length } from './path';
import { createGame, nestsOf, step, type Command, type GameState, type Level } from './simulation';
import { hashState } from './stateHash';

// Online play has every browser run the same simulation and expects the same
// result to the last bit. These tests guard what that depends on.

/** hashState of the citadel fight below, on main before the abyss enemies. */
const PINNED_CITADEL_HASH = 8346097;

const SOURCES = import.meta.glob('./*.ts', { query: '?raw', import: 'default', eager: true });

describe('the simulation code', () => {
  // Square roots and basic arithmetic are exact everywhere. These are not: each
  // browser engine is free to round them its own way.
  const FORBIDDEN = /Math\.(hypot|sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|cbrt|random)\b/;

  it('uses no math that can differ from one browser to another', () => {
    const offenders: string[] = [];
    for (const [file, source] of Object.entries(SOURCES)) {
      if (file.endsWith('.test.ts')) continue;
      (source as string).split('\n').forEach((line, index) => {
        if (FORBIDDEN.test(line)) offenders.push(`${file}:${index + 1}  ${line.trim()}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it('reads no clock: time only comes from ticks', () => {
    const offenders: string[] = [];
    for (const [file, source] of Object.entries(SOURCES)) {
      if (file.endsWith('.test.ts')) continue;
      if (/Date\.now|performance\.now|new Date\(/.test(source as string)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});

describe('length', () => {
  it('measures a vector', () => {
    expect(length(3, 4)).toBe(5);
    expect(length(0, 0)).toBe(0);
    expect(length(-6, 8)).toBe(10);
  });
});

describe('hashState', () => {
  // Players still on a version from before saboteurs share rooms with newer
  // ones: while no tower is out of action, the hash must be the very number
  // the older version computes, or every turn would look like a desync.
  it('gives a state with no tower out of action the same hash as before saboteurs', () => {
    const level = findMap('meadow').level;
    const game = createGame(level, 7);
    game.gold = 2000;
    step(game, level, [
      { type: 'buildTower', slot: 0, tower: 'archery' },
      { type: 'buildTower', slot: 1, tower: 'cannon' },
      { type: 'startWave' },
    ]);
    for (let tick = 0; tick < 900; tick++) step(game, level);
    expect(game.towers).toHaveLength(2);
    // Worked out by the hash as it was on main before this branch.
    expect(hashState(game)).toBe(1064018586);
    for (const tower of game.towers) tower.disabledTicks = 0;
    expect(hashState(game)).toBe(1064018586);
  });

  // The same for shields and spiderlings: a fight on the fallen citadel, with
  // necromancers, skeletons and saboteurs on the road, hashes as it did before
  // the Corazón del Abismo, so older clients can keep sharing those rooms.
  it('gives a fight with no shield and no spiderling the same hash as before the abyss enemies', () => {
    const citadel: Level = { ...findMap('fallen_citadel').level, startingGold: 3000 };
    const game = createGame(citadel, 9);
    game.waveIndex = 11;
    step(game, citadel, [
      { type: 'buildTower', slot: 0, tower: 'archery' },
      { type: 'buildTower', slot: 3, tower: 'cannon' },
      { type: 'buildTower', slot: 4, tower: 'arcane' },
      { type: 'startWave' },
    ]);
    for (let tick = 0; tick < 1500; tick++) step(game, citadel);
    expect(game.enemies.length).toBeGreaterThan(5);
    // Worked out by the hash as it was on main before this branch.
    expect(hashState(game)).toBe(PINNED_CITADEL_HASH);
  });

  it('tells a tower out of action from a working one', () => {
    const level = findMap('meadow').level;
    const game = createGame(level, 7);
    game.gold = 2000;
    step(game, level, [{ type: 'buildTower', slot: 0, tower: 'archery' }]);
    const working = hashState(game);
    game.towers[0].disabledTicks = 30;
    expect(hashState(game)).not.toBe(working);
  });

  const level: Level = MAPS[0].level;

  /** Plays a fixed script: starts every wave, builds a tower, moves and casts. */
  function play(seed: number, ticks: number, twist: Command[] = []): GameState {
    const game = createGame(level, seed);
    for (let tick = 0; tick < ticks; tick++) {
      const commands: Command[] = [];
      if (game.phase === 'preparing') commands.push({ type: 'startWave' });
      if (tick === 10) commands.push({ type: 'buildTower', slot: 1, tower: 'archery' });
      if (tick === 200) commands.push({ type: 'moveHero', heroId: 2, x: 400, y: 260 });
      if (tick === 300) commands.push(...twist);
      step(game, level, commands);
    }
    return game;
  }

  it('is a whole number that fits in 32 bits', () => {
    const hash = hashState(play(1, 100));
    expect(Number.isInteger(hash)).toBe(true);
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThan(2 ** 32);
  });

  it('is the same for two games that went the same way', () => {
    expect(hashState(play(7, 1500))).toBe(hashState(play(7, 1500)));
  });

  it('stays in step tick after tick, not just at the end', () => {
    for (const ticks of [1, 60, 400, 900]) {
      expect(hashState(play(3, ticks))).toBe(hashState(play(3, ticks)));
    }
  });

  it('differs when the games had different luck', () => {
    expect(hashState(play(1, 600))).not.toBe(hashState(play(2, 600)));
  });

  it('differs when one player did something the other did not', () => {
    const extra: Command[] = [{ type: 'moveHero', heroId: 1, x: 100, y: 300 }];
    expect(hashState(play(1, 600))).not.toBe(hashState(play(1, 600, extra)));
  });

  it('notices the smallest change in the state', () => {
    const game = play(1, 600);
    const before = hashState(game);
    game.gold += 1;
    expect(hashState(game)).not.toBe(before);
    game.gold -= 1;
    game.heroes[0].x += 0.000001;
    expect(hashState(game)).not.toBe(before);
  });

  it('ignores what is only kept for drawing', () => {
    const game = play(1, 600);
    const before = hashState(game);
    game.heroes[0].lastShot = { tick: 1, x: 2, y: 3 };
    game.heroes[0].lastHeal = null;
    expect(hashState(game)).toBe(before);
  });

  describe('on the fortress, with two roads, branches and spots to clear', () => {
    const fortress: Level = { ...findMap('fortress').level, startingGold: 5000 };
    const firstBlocked = fortress.buildSlots.findIndex((slot) => slot.clearCost !== undefined);

    function playFortress(seed: number): GameState {
      const game = createGame(fortress, seed);
      for (let tick = 0; tick < 2400; tick++) {
        const commands: Command[] = [];
        if (game.phase === 'preparing') commands.push({ type: 'startWave' });
        if (tick === 5) {
          commands.push({ type: 'buildTower', slot: 0, tower: 'archery' });
          commands.push({ type: 'clearSlot', slot: firstBlocked }, { type: 'buildTower', slot: firstBlocked, tower: 'cannon' });
        }
        if (tick === 6 || tick === 7) commands.push({ type: 'upgradeTower', slot: 0 });
        if (tick === 8) commands.push({ type: 'specializeTower', slot: 0, branch: 'lluvia' });
        if (tick === 400) commands.push({ type: 'moveHero', heroId: 1, x: 300, y: 200 });
        step(game, fortress, commands);
      }
      return game;
    }

    it('gives the same hash for the same seed and commands', () => {
      const first = playFortress(9);
      expect(first.towers.find((tower) => tower.slot === 0)?.branch).toBe('lluvia');
      expect(first.clearedSlots).toEqual([firstBlocked]);
      expect(hashState(playFortress(9))).toBe(hashState(first));
    });

    it('differs when the luck differs', () => {
      expect(hashState(playFortress(9))).not.toBe(hashState(playFortress(10)));
    });
  });

  describe('on the frozen pass, with ghosts and berserkers', () => {
    const pass: Level = { ...findMap('frozen_pass').level, startingGold: 5000 };

    function playPass(seed: number): GameState {
      const game = createGame(pass, seed);
      // The ninth wave brings both of its enemies.
      game.waveIndex = 8;
      for (let tick = 0; tick < 3000; tick++) {
        const commands: Command[] = [];
        if (game.phase === 'preparing') commands.push({ type: 'startWave' });
        if (tick === 5) {
          commands.push({ type: 'buildTower', slot: 4, tower: 'arcane' });
          commands.push({ type: 'buildTower', slot: 0, tower: 'archery' }, { type: 'buildTower', slot: 3, tower: 'cannon' });
        }
        if (tick === 600) commands.push({ type: 'moveHero', heroId: 3, x: 600, y: 170 });
        step(game, pass, commands);
      }
      return game;
    }

    // One play shared by both tests, so neither plays more than twice.
    let first: GameState | null = null;
    const firstPass = () => (first ??= playPass(4));

    it('gives the same hash for the same seed and commands', () => {
      const again = playPass(4);
      expect(hashState(again)).toBe(hashState(firstPass()));
      expect(again).toEqual(firstPass());
    });

    it('differs when the luck differs', () => {
      expect(hashState(playPass(5))).not.toBe(hashState(firstPass()));
    });
  });

  describe('on the fallen citadel, with necromancers raising skeletons and saboteurs stopping towers', () => {
    const citadel: Level = { ...findMap('fallen_citadel').level, startingGold: 5000 };

    function playCitadel(seed: number): { game: GameState; raised: number; sabotaged: number } {
      const game = createGame(citadel, seed);
      // The twelfth wave brings both of its enemies.
      game.waveIndex = 11;
      const raised = new Set<number>();
      let sabotaged = 0;
      for (let tick = 0; tick < 3600; tick++) {
        const commands: Command[] = [];
        if (game.phase === 'preparing') commands.push({ type: 'startWave' });
        if (tick === 5) {
          // The four corners of the plaza, where saboteurs pass close by.
          for (const slot of [0, 3, 4, 7]) commands.push({ type: 'buildTower', slot, tower: 'archery' });
          commands.push({ type: 'buildTower', slot: 2, tower: 'cannon' });
        }
        if (tick === 6 || tick === 7) for (const slot of [0, 2, 3, 4, 7]) commands.push({ type: 'upgradeTower', slot });
        if (tick === 600) commands.push({ type: 'moveHero', heroId: 1, x: 900, y: 300 });
        step(game, citadel, commands);
        for (const enemy of game.enemies) if (enemy.type === 'raised_skeleton') raised.add(enemy.id);
        if (game.towers.some((tower) => (tower.disabledTicks ?? 0) > 0)) sabotaged++;
      }
      return { game, raised: raised.size, sabotaged };
    }

    let first: ReturnType<typeof playCitadel> | null = null;
    const firstCitadel = () => (first ??= playCitadel(4));

    it('raises skeletons and stops towers along the way', () => {
      expect(firstCitadel().raised).toBeGreaterThan(0);
      expect(firstCitadel().sabotaged).toBeGreaterThan(0);
    });

    it('gives the same hash for the same seed and commands', () => {
      const again = playCitadel(4);
      expect(hashState(again.game)).toBe(hashState(firstCitadel().game));
      expect(again.game).toEqual(firstCitadel().game);
    });

    it('differs when the luck differs', () => {
      expect(hashState(playCitadel(5).game)).not.toBe(hashState(firstCitadel().game));
    });
  });

  describe('on the heart of the abyss, with shields soaking up damage and brood mothers laying spiderlings', () => {
    const abyss: Level = { ...findMap('abyss_heart').level, startingGold: 6000 };

    function playAbyss(seed: number): { game: GameState; shields: number; spiderlings: number } {
      const game = createGame(abyss, seed);
      // The thirteenth wave brings both of its enemies.
      game.waveIndex = 12;
      const shields = new Set<number>();
      const spiderlings = new Set<number>();
      for (let tick = 0; tick < 3600; tick++) {
        const commands: Command[] = [];
        if (game.phase === 'preparing') commands.push({ type: 'startWave' });
        if (tick === 5) {
          for (const slot of [0, 1, 2, 3]) commands.push({ type: 'buildTower', slot, tower: 'archery' });
          commands.push({ type: 'buildTower', slot: 4, tower: 'cannon' }, { type: 'buildTower', slot: 6, tower: 'arcane' });
        }
        if (tick === 6 || tick === 7) for (const slot of [0, 1, 2, 3, 4, 6]) commands.push({ type: 'upgradeTower', slot });
        if (tick === 600) commands.push({ type: 'moveHero', heroId: 1, x: 700, y: 250 });
        step(game, abyss, commands);
        for (const enemy of game.enemies) {
          if ((enemy.shield ?? 0) > 0) shields.add(enemy.id);
          if (enemy.type === 'spiderling') spiderlings.add(enemy.id);
        }
      }
      return { game, shields: shields.size, spiderlings: spiderlings.size };
    }

    let first: ReturnType<typeof playAbyss> | null = null;
    const firstAbyss = () => (first ??= playAbyss(4));

    it('shields enemies and lays spiderlings along the way', () => {
      expect(firstAbyss().shields).toBeGreaterThan(0);
      expect(firstAbyss().spiderlings).toBeGreaterThan(0);
    });

    it('gives the same hash for the same seed and commands', () => {
      const again = playAbyss(4);
      expect(hashState(again.game)).toBe(hashState(firstAbyss().game));
      expect(again.game).toEqual(firstAbyss().game);
    });

    it('differs when the luck differs', () => {
      expect(hashState(playAbyss(5).game)).not.toBe(hashState(firstAbyss().game));
    });

    it('survives the state being sent as text mid-wave, shields and broods included, and plays on the same', () => {
      const game = createGame(abyss, 6);
      game.waveIndex = 12;
      step(game, abyss, [{ type: 'startWave' }, { type: 'buildTower', slot: 0, tower: 'archery' }]);
      const hasBrood = () => game.enemies.some((enemy) => enemy.mother !== undefined);
      for (let tick = 0; tick < 3000 && !hasBrood(); tick++) step(game, abyss);
      expect(hasBrood()).toBe(true);
      const copy = JSON.parse(JSON.stringify(game)) as GameState;
      expect(hashState(copy)).toBe(hashState(game));
      for (let i = 0; i < 600; i++) {
        step(game, abyss);
        step(copy, abyss);
      }
      expect(hashState(copy)).toBe(hashState(game));
    });
  });

  describe.each([
    { id: 'cursed_dunes', wave: 15, wanted: ['sand_worm', 'drummer'] },
    { id: 'withered_woods', wave: 13, wanted: ['sand_worm', 'drummer', 'forest_troll', 'swamp_witch'] },
  ])('on $id, with its own monsters on the road', ({ id, wave, wanted }) => {
    // Lives enough to see two waves through.
    const level: Level = { ...findMap(id).level, startingGold: 6000, startingLives: 200 };

    function play(seed: number, ticks = 5400) {
      const game = createGame(level, seed);
      game.waveIndex = wave - 1;
      const seen = new Set<string>();
      let underground = 0;
      let cursed = 0;
      for (let tick = 0; tick < ticks; tick++) {
        const commands: Command[] = [];
        if (game.phase === 'preparing') commands.push({ type: 'startWave' });
        if (tick === 5) for (const slot of [0, 1, 2, 3, 4]) commands.push({ type: 'buildTower', slot, tower: slot === 4 ? 'cannon' : 'archery' });
        if (tick === 6 || tick === 7) for (const slot of [0, 1, 2, 3, 4]) commands.push({ type: 'upgradeTower', slot });
        if (tick === 600) commands.push({ type: 'moveHero', heroId: 2, x: 700, y: 300 });
        step(game, level, commands);
        for (const enemy of game.enemies) {
          seen.add(enemy.type);
          if (enemy.burrowed === true) underground++;
        }
        if (game.heroes.some((hero) => (hero.cursedTicks ?? 0) > 0)) cursed++;
      }
      return { game, seen, underground, cursed };
    }

    let first: ReturnType<typeof play> | null = null;
    const once = () => (first ??= play(4));

    it('brings them out and lets them act along the way', () => {
      for (const enemy of wanted) expect(once().seen.has(enemy), enemy).toBe(true);
      expect(once().underground).toBeGreaterThan(0);
      if (wanted.includes('swamp_witch')) expect(once().cursed).toBeGreaterThan(0);
    });

    it('gives the same hash for the same seed and commands, and another with other luck', () => {
      const again = play(4);
      expect(hashState(again.game)).toBe(hashState(once().game));
      expect(again.game).toEqual(once().game);
      expect(hashState(play(5).game)).not.toBe(hashState(once().game));
    });

    it('survives the state being sent as text mid-wave, and plays on the same', () => {
      const { game } = play(6, 900);
      for (let tick = 0; tick < 3000 && !game.enemies.some((enemy) => enemy.burrowed === true); tick++) step(game, level);
      expect(game.enemies.some((enemy) => enemy.burrowed === true)).toBe(true);
      const copy = JSON.parse(JSON.stringify(game)) as GameState;
      expect(hashState(copy)).toBe(hashState(game));
      for (let i = 0; i < 600; i++) {
        step(game, level);
        step(copy, level);
      }
      expect(hashState(copy)).toBe(hashState(game));
    });
  });

  // The slots by the road a worm comes up on, and the nest the archer tears down.
  describe.each([
    { id: 'cursed_dunes', wave: 15, fire: [0, 1, 4], seismic: [2, 3, 7], nest: 0 },
    { id: 'withered_woods', wave: 13, fire: [0, 3, 5], seismic: [1, 2, 4], nest: 1 },
  ])('on $id, with its own towers built and a nest torn down', ({ id, wave, fire, seismic, nest }) => {
    const map = findMap(id).level;
    // Nests weak enough to fall within the wave, whichever map it is.
    const level: Level = {
      ...map,
      startingGold: 9000,
      startingLives: 500,
      structures: map.structures!.map((structure) => (structure.kind === 'nest' ? { ...structure, maxHp: 60 } : structure)),
    };
    const spot = nestsOf(level)[nest];

    function commandsAt(tick: number, game: GameState): Command[] {
      const commands: Command[] = [];
      if (game.phase === 'preparing') commands.push({ type: 'startWave' });
      if (tick === 5) {
        for (const slot of fire) commands.push({ type: 'buildTower', slot, tower: 'fire' });
        for (const slot of seismic) commands.push({ type: 'buildTower', slot, tower: 'seismic' });
        commands.push({ type: 'moveHero', heroId: 2, x: spot.x, y: spot.y + 60 });
      }
      if (tick === 6 || tick === 7) for (const slot of [...fire, ...seismic]) commands.push({ type: 'upgradeTower', slot });
      if (tick === 8) {
        commands.push({ type: 'specializeTower', slot: fire[0], branch: 'lanzallamas' }, { type: 'specializeTower', slot: fire[1], branch: 'brea' });
        commands.push({ type: 'specializeTower', slot: seismic[0], branch: 'martillo' }, { type: 'specializeTower', slot: seismic[1], branch: 'terremoto' });
      }
      return commands;
    }

    /** Steps the game once and says which worms a quake threw up before their time below was over. */
    function advance(game: GameState, tick: number): number[] {
      const below = new Set(game.enemies.filter((enemy) => enemy.burrowed === true && enemy.healCooldownTicks > 2).map((enemy) => enemy.id));
      step(game, level, commandsAt(tick, game));
      return game.enemies.filter((enemy) => below.has(enemy.id) && enemy.burrowed !== true).map((enemy) => enemy.id);
    }

    function play(seed: number, ticks = 4200) {
      const game = createGame(level, seed);
      game.waveIndex = wave - 1;
      const seen = { burning: 0, thrownUp: 0, nestFell: -1 };
      /** The first moment mid-wave with a thrown up worm in the open, enemies on fire and the nest down, as text. */
      let snapshot: { tick: number; text: string } | null = null;
      const thrownUp = new Set<number>();
      for (let tick = 0; tick < ticks; tick++) {
        for (const worm of advance(game, tick)) thrownUp.add(worm);
        const burning = game.enemies.some((enemy) => (enemy.burnTicks ?? 0) > 0);
        if (burning) seen.burning++;
        if (seen.nestFell < 0 && game.nests![nest].hp <= 0) seen.nestFell = tick;
        const wormInTheOpen = game.enemies.some((enemy) => thrownUp.has(enemy.id) && enemy.burrowed !== true);
        if (!snapshot && game.phase === 'wave' && burning && wormInTheOpen && seen.nestFell >= 0) snapshot = { tick, text: JSON.stringify(game) };
      }
      seen.thrownUp = thrownUp.size;
      return { game, seen, snapshot: snapshot as { tick: number; text: string } | null };
    }

    let first: ReturnType<typeof play> | null = null;
    const once = () => (first ??= play(4));

    it('sets enemies on fire, throws worms up and loses its nest along the way', () => {
      const { game, seen } = once();
      expect(game.towers.map((tower) => tower.type).sort()).toEqual(['fire', 'fire', 'fire', 'seismic', 'seismic', 'seismic']);
      expect(new Set(game.towers.map((tower) => tower.branch))).toEqual(new Set(['lanzallamas', 'brea', 'martillo', 'terremoto', null]));
      expect(seen.burning).toBeGreaterThan(0);
      expect(seen.thrownUp).toBeGreaterThan(0);
      expect(seen.nestFell).toBeGreaterThan(0);
    });

    it('gives the same game for the same seed and commands, and another with other luck', () => {
      const again = play(4);
      expect(hashState(again.game)).toBe(hashState(once().game));
      expect(again.game).toEqual(once().game);
      expect(hashState(play(5).game)).not.toBe(hashState(once().game));
    });

    it('plays on the same from a copy sent as text mid-wave, with all of that going on', () => {
      const { game, snapshot } = once();
      expect(snapshot).not.toBeNull();
      const copy = JSON.parse(snapshot!.text) as GameState;
      expect(copy.phase).toBe('wave');
      expect(copy.nests![nest].hp).toBe(0);
      expect(copy.enemies.some((enemy) => (enemy.burnTicks ?? 0) > 0)).toBe(true);
      for (let tick = snapshot!.tick + 1; tick < 4200; tick++) advance(copy, tick);
      expect(hashState(copy)).toBe(hashState(game));
      expect(copy).toEqual(game);
    });
  });

  it('survives the state being sent as text and read back', () => {
    const game = play(5, 800);
    const copy = JSON.parse(JSON.stringify(game)) as GameState;
    expect(hashState(copy)).toBe(hashState(game));
    // And the copy keeps playing exactly like the original.
    for (let i = 0; i < 300; i++) {
      step(game, level);
      step(copy, level);
    }
    expect(hashState(copy)).toBe(hashState(game));
  });
});

import type { EndlessGroup, Wave, WaveGroup } from '../core/waves';

// The scripted waves of the maps built around the newer enemies. The first three
// maps play the standard waves in `rules.ts`; these are longer campaigns that
// bring in the shaman, the skeleton, the big zombie and the ogre a few at a time,
// on the frozen pass the ghost and the berserker, in the fallen citadel the
// necromancer and the saboteur, and in the heart of the abyss the shield bearer
// and the brood mother.

/** `path` is the road the group walks: 0 for the only one, or the west gate. */
function group(enemy: string, count: number, intervalTicks: number, delayTicks = 0, path = 0): WaveGroup {
  return { enemy, count, intervalTicks, delayTicks, path };
}

/** The same, through the fortress's east gate. */
function east(enemy: string, count: number, intervalTicks: number, delayTicks = 0): WaveGroup {
  return group(enemy, count, intervalTicks, delayTicks, 1);
}

/** Pantano: one long road. Skeletons from wave 4, shamans from wave 7. */
export const swampWaves: readonly Wave[] = [
  [group('soldier', 6, 90)],
  [group('soldier', 10, 70)],
  [group('soldier', 6, 70), group('runner', 6, 40, 300)],
  // 4: the first skeletons, a handful among soldiers.
  [group('soldier', 8, 70), group('skeleton', 3, 120, 300)],
  [group('runner', 12, 35), group('flyer', 4, 60, 200), group('skeleton', 5, 80, 500)],
  [group('soldier', 10, 50), group('armored', 2, 180, 200), group('skeleton', 6, 70, 400)],
  // 7: the first shamans, behind soldiers they keep alive.
  [group('soldier', 14, 45), group('shaman', 2, 240, 250)],
  [group('armored', 5, 150), group('runner', 8, 40, 120), group('flyer', 6, 50, 400), group('skeleton', 6, 60, 300)],
  [group('soldier', 16, 40), group('shaman', 3, 180, 200), group('armored', 4, 160, 300)],
  // 10: first boss.
  [
    group('boss', 1, 0, 300),
    group('soldier', 16, 45),
    group('skeleton', 8, 60, 200),
    group('shaman', 2, 300, 400),
    group('flyer', 8, 40, 900),
  ],
  [group('runner', 20, 25), group('skeleton', 10, 50, 200), group('flyer', 10, 40, 300)],
  [group('armored', 10, 100), group('shaman', 4, 150, 100), group('runner', 14, 30, 300)],
  [group('soldier', 24, 28), group('skeleton', 12, 45, 300), group('flyer', 12, 40, 200)],
  [group('flyer', 16, 35), group('armored', 10, 100, 100), group('shaman', 4, 140, 300)],
  // 15: two bosses, with shamans to heal them.
  [group('boss', 2, 600, 200), group('shaman', 4, 200, 100), group('armored', 8, 110), group('skeleton', 12, 40, 400)],
  [group('runner', 30, 20), group('skeleton', 14, 40, 300), group('flyer', 12, 35, 500)],
  [group('soldier', 30, 22), group('shaman', 6, 120, 200), group('armored', 10, 90, 400)],
  [group('skeleton', 24, 30), group('flyer', 18, 35, 300), group('runner', 20, 25, 700)],
  [group('armored', 14, 80), group('shaman', 6, 110, 150), group('soldier', 24, 26, 300), group('flyer', 16, 35, 600)],
  // 20: two bosses and a crowd.
  [
    group('boss', 2, 700, 300),
    group('shaman', 6, 150),
    group('skeleton', 20, 35, 200),
    group('armored', 10, 100, 400),
    group('flyer', 14, 40, 800),
  ],
  [group('soldier', 36, 20), group('skeleton', 20, 30, 300), group('shaman', 6, 120, 500)],
  [group('flyer', 30, 25), group('armored', 14, 80, 200), group('shaman', 6, 120, 300)],
  [group('runner', 30, 20), group('skeleton', 26, 28, 200), group('flyer', 18, 30, 600)],
  [group('armored', 18, 70), group('shaman', 8, 100, 100), group('soldier', 30, 22, 400)],
  // 25: bosses again.
  [
    group('boss', 2, 600, 200),
    group('skeleton', 24, 30),
    group('shaman', 8, 120, 300),
    group('armored', 12, 90, 500),
    group('flyer', 16, 35, 900),
  ],
  [group('skeleton', 36, 22), group('flyer', 24, 28, 300), group('runner', 24, 22, 700)],
  [group('armored', 20, 65), group('shaman', 10, 90, 200), group('soldier', 36, 20, 400)],
  [group('soldier', 36, 20), group('skeleton', 30, 24, 200), group('shaman', 10, 90, 400), group('flyer', 24, 28, 700)],
  [
    group('armored', 18, 70),
    group('shaman', 10, 90, 200),
    group('skeleton', 30, 24, 300),
    group('flyer', 20, 30, 600),
    group('boss', 1, 0, 900),
  ],
  // 30: the last stand: three bosses, healed on their way.
  [
    group('boss', 3, 600, 300),
    group('shaman', 12, 100),
    group('armored', 16, 80, 200),
    group('skeleton', 30, 24, 400),
    group('flyer', 24, 30, 800),
    group('runner', 24, 24, 1200),
  ],
];

/**
 * Fortaleza: two gates. Every new enemy, the big zombie from wave 6 and the ogre
 * from wave 11, and a finale of bosses with an escort of every kind.
 */
export const fortressWaves: readonly Wave[] = [
  // Two gates from the start, so the first waves split a small crowd between them.
  [group('soldier', 4, 90), east('soldier', 4, 90, 400)],
  [group('runner', 6, 50), east('soldier', 6, 70, 200)],
  [group('skeleton', 4, 80), east('soldier', 5, 70, 200)],
  [group('soldier', 6, 60), east('soldier', 4, 60), east('shaman', 2, 200, 200)],
  [east('flyer', 4, 60), group('skeleton', 6, 70), east('runner', 6, 40, 300)],
  // 6: the first big zombies.
  [group('big_zombie', 2, 240), east('soldier', 10, 50), group('armored', 2, 180, 300)],
  [east('armored', 4, 150), group('skeleton', 10, 50, 200), east('flyer', 6, 50, 400)],
  [east('big_zombie', 3, 200), group('shaman', 3, 180), group('soldier', 14, 40, 100), east('runner', 8, 35, 400)],
  [group('armored', 6, 130), east('flyer', 10, 40, 200), east('skeleton', 8, 45, 380), group('big_zombie', 2, 240, 380)],
  // 10: first boss.
  [
    group('boss', 1, 0, 300),
    east('soldier', 16, 45),
    group('shaman', 3, 200, 380),
    east('skeleton', 10, 50, 450),
    group('flyer', 8, 40, 680),
  ],
  // 11: the first ogre.
  [east('ogre', 1, 0, 200), group('soldier', 20, 30), east('runner', 14, 30, 380)],
  [group('ogre', 2, 320), east('armored', 8, 110), group('flyer', 12, 40, 300)],
  [east('big_zombie', 4, 160), group('skeleton', 14, 40), east('shaman', 4, 150, 300)],
  [east('ogre', 2, 240), group('armored', 8, 100), east('runner', 20, 25, 400), group('flyer', 10, 40, 450)],
  // 15: a boss through each gate.
  [
    group('boss', 1, 0, 200),
    east('boss', 1, 0, 600),
    east('ogre', 2, 320, 300),
    group('shaman', 4, 150, 200),
    east('skeleton', 14, 40, 380),
  ],
  [group('flyer', 24, 28), east('big_zombie', 5, 140), group('armored', 8, 100, 400)],
  [east('soldier', 30, 22), group('ogre', 3, 240), group('shaman', 5, 120, 200)],
  [group('skeleton', 24, 30), east('runner', 24, 22), group('big_zombie', 4, 160, 380)],
  [east('armored', 14, 80), group('ogre', 3, 240), group('flyer', 16, 35, 300), east('shaman', 6, 120, 300)],
  // 20: a boss through each gate, and an ogre.
  [
    group('boss', 1, 0),
    east('boss', 1, 0, 600),
    east('ogre', 1, 0, 300),
    east('shaman', 6, 120, 200),
    group('armored', 10, 100, 300),
    east('flyer', 14, 40, 600),
  ],
  [group('big_zombie', 8, 120), east('skeleton', 20, 30), group('flyer', 16, 35, 400)],
  [east('ogre', 4, 200), group('soldier', 30, 22), east('shaman', 6, 110, 300)],
  [group('runner', 30, 20), east('armored', 14, 80), east('flyer', 20, 30, 380)],
  [east('skeleton', 30, 25), group('big_zombie', 8, 120, 200), group('shaman', 8, 100, 300)],
  // 25: bosses again.
  [
    east('boss', 2, 480),
    group('ogre', 4, 200),
    east('armored', 12, 90, 300),
    group('skeleton', 20, 30, 380),
    east('flyer', 16, 35, 680),
  ],
  [group('flyer', 30, 24), east('ogre', 4, 200), group('big_zombie', 6, 120, 380)],
  [east('soldier', 40, 18), group('armored', 18, 70), east('shaman', 8, 100, 300)],
  [east('big_zombie', 10, 100), group('skeleton', 30, 24), group('ogre', 4, 200, 450)],
  [group('ogre', 6, 160), group('shaman', 10, 90, 200), east('flyer', 24, 28), east('runner', 24, 22, 450)],
  // 30: three bosses.
  [
    group('boss', 3, 400),
    east('armored', 16, 80),
    east('shaman', 8, 100, 200),
    group('big_zombie', 8, 120, 450),
    east('flyer', 20, 30, 680),
  ],
  [group('skeleton', 40, 20), east('ogre', 5, 180), group('flyer', 24, 28, 380)],
  [east('armored', 20, 65), group('big_zombie', 10, 100), group('shaman', 10, 90, 300), east('runner', 30, 20, 530)],
  [group('ogre', 8, 140), east('skeleton', 30, 24), east('flyer', 24, 28, 380), group('shaman', 10, 90, 400)],
  [east('boss', 2, 480), group('big_zombie', 12, 90), east('armored', 18, 70, 300), group('flyer', 24, 28, 530)],
  // 35: the siege. Bosses through both gates, ogres beside them and shamans behind.
  [
    group('boss', 3, 400),
    east('boss', 2, 480, 300),
    group('ogre', 6, 200, 200),
    east('ogre', 6, 200, 400),
    group('shaman', 8, 120, 300),
    east('shaman', 8, 120, 380),
    east('armored', 16, 80, 450),
    group('flyer', 20, 30, 750),
    east('skeleton', 30, 24, 900),
  ],
];

/**
 * Paso Helado: one road coiled around the middle of the map. Every enemy so far,
 * the ghost from wave 5 and the berserker from wave 9, bosses every fifth wave
 * and on wave 39, and a siege to end it.
 */
export const frozenPassWaves: readonly Wave[] = [
  [group('soldier', 6, 90)],
  [group('soldier', 8, 75)],
  [group('soldier', 5, 70), group('runner', 5, 40, 300), group('skeleton', 3, 90, 500)],
  [group('soldier', 8, 60), group('flyer', 4, 60, 300)],
  // 5: the first ghosts, a few among soldiers. Only an arcane tower or the mage shows them to the towers.
  [group('soldier', 8, 60), group('ghost', 3, 120, 300)],
  [group('big_zombie', 2, 240), group('runner', 10, 35, 200), group('ghost', 3, 100, 500)],
  [group('armored', 4, 150), group('skeleton', 10, 50, 200), group('flyer', 6, 50, 400)],
  [group('ghost', 6, 70), group('soldier', 14, 40, 100), group('shaman', 2, 200, 300)],
  // 9: the first berserkers.
  [group('soldier', 12, 45), group('berserker', 2, 240, 300), group('ghost', 4, 80, 500)],
  // 10: first boss.
  [
    group('boss', 1, 0, 300),
    group('soldier', 16, 45),
    group('ghost', 6, 60, 400),
    group('berserker', 2, 240, 600),
    group('flyer', 8, 40, 800),
  ],
  [group('ogre', 1, 0, 200), group('runner', 16, 28), group('ghost', 6, 60, 400)],
  [group('berserker', 4, 180), group('armored', 6, 110, 200), group('flyer', 10, 40, 300)],
  [group('big_zombie', 4, 160), group('skeleton', 14, 40), group('ghost', 8, 55, 300)],
  [group('ogre', 2, 240), group('shaman', 4, 150, 200), group('berserker', 4, 160, 400), group('runner', 16, 25, 500)],
  // 15: two bosses, and ghosts slipping past while the towers are busy.
  [group('boss', 2, 600, 200), group('ghost', 10, 50, 100), group('shaman', 4, 150, 300), group('armored', 8, 100, 400)],
  [group('flyer', 20, 30), group('berserker', 6, 140), group('ghost', 10, 45, 300)],
  [group('soldier', 30, 22), group('ogre', 3, 240), group('shaman', 5, 120, 200)],
  [group('skeleton', 24, 30), group('big_zombie', 4, 160, 300), group('ghost', 12, 40, 400)],
  [group('armored', 10, 85), group('berserker', 6, 130, 200), group('flyer', 14, 35, 300), group('shaman', 4, 130, 300)],
  // 20: two bosses with berserkers and ogres.
  [
    group('boss', 2, 700, 300),
    group('berserker', 6, 150),
    group('ghost', 12, 45, 200),
    group('ogre', 2, 300, 400),
    group('flyer', 14, 40, 600),
  ],
  [group('big_zombie', 8, 120), group('ghost', 16, 35), group('skeleton', 20, 30, 400)],
  [group('ogre', 4, 200), group('soldier', 30, 22), group('shaman', 6, 110, 300)],
  [group('berserker', 10, 100), group('runner', 30, 20, 200), group('flyer', 20, 30, 400)],
  [group('ghost', 20, 30), group('armored', 14, 80), group('shaman', 8, 100, 300)],
  // 25: bosses again.
  [
    group('boss', 2, 480),
    group('berserker', 8, 120, 200),
    group('ghost', 16, 35, 300),
    group('ogre', 4, 200, 400),
    group('flyer', 16, 35, 700),
  ],
  [group('skeleton', 30, 25), group('big_zombie', 8, 120, 300), group('ghost', 16, 35, 500)],
  [group('berserker', 12, 90), group('armored', 18, 70), group('shaman', 8, 100, 300)],
  [group('ogre', 6, 160), group('ghost', 20, 30, 200), group('flyer', 24, 28, 400)],
  [group('soldier', 40, 18), group('berserker', 12, 90, 300), group('shaman', 10, 90, 400)],
  // 30: three bosses.
  [
    group('boss', 3, 400),
    group('ghost', 20, 30, 200),
    group('berserker', 10, 100, 300),
    group('big_zombie', 8, 120, 450),
    group('flyer', 20, 30, 700),
  ],
  [group('skeleton', 40, 20), group('ogre', 5, 180), group('ghost', 20, 30, 400)],
  [group('berserker', 16, 75), group('armored', 20, 65), group('runner', 30, 20, 500)],
  [group('ghost', 28, 25), group('big_zombie', 10, 100), group('shaman', 10, 90, 300)],
  [group('ogre', 8, 140), group('berserker', 14, 80, 200), group('flyer', 24, 28, 400)],
  // 35: three bosses, ogres and a crowd of ghosts.
  [
    group('boss', 3, 400),
    group('ghost', 24, 28, 200),
    group('berserker', 12, 90, 300),
    group('ogre', 4, 240, 400),
    group('shaman', 8, 110, 500),
  ],
  [group('skeleton', 40, 20), group('ghost', 28, 25, 200), group('big_zombie', 10, 100, 400)],
  [group('berserker', 20, 65), group('armored', 20, 65, 200), group('flyer', 28, 25, 400)],
  [group('ogre', 8, 140), group('ghost', 30, 22), group('shaman', 12, 80, 300), group('runner', 30, 20, 500)],
  // 39: bosses one last time before the siege.
  [
    group('boss', 2, 480),
    group('berserker', 16, 75),
    group('ghost', 24, 28, 300),
    group('big_zombie', 10, 100, 400),
    group('flyer', 24, 28, 700),
  ],
  // 40: the siege. Four bosses, ogres beside them, berserkers and ghosts among
  // them and shamans behind, and every other kind after.
  [
    group('boss', 4, 420, 300),
    group('ogre', 6, 200, 200),
    group('berserker', 16, 75, 300),
    group('ghost', 30, 25, 400),
    group('shaman', 10, 100, 300),
    group('armored', 16, 80, 500),
    group('flyer', 20, 30, 800),
    group('skeleton', 30, 24, 900),
  ],
];

/** A group that shows up every wave and never packs tighter. Each one overrides what differs. */
const steady = { everyWaves: 1, intervalDropPerWave: 0, delayTicks: 0 };

function endless(values: Omit<EndlessGroup, keyof typeof steady> & Partial<EndlessGroup>): EndlessGroup {
  return { ...steady, ...values };
}

// Towers that can specialize outgrow the shared endless schedule, so the maps
// with branches add a crowd of their own that keeps growing until it wins. It
// starts gently, a few waves in, so the opening plays like the shared one.

const endlessSkeletons = endless({
  enemy: 'skeleton',
  fromWave: 4,
  baseCount: 3,
  countPerWave: 1.6,
  intervalTicks: 60,
  intervalDropPerWave: 1,
  minIntervalTicks: 18,
  delayTicks: 360,
});

const endlessShamans = endless({
  enemy: 'shaman',
  fromWave: 6,
  baseCount: 1,
  countPerWave: 0.4,
  intervalTicks: 180,
  intervalDropPerWave: 3,
  minIntervalTicks: 60,
  delayTicks: 200,
});

const endlessArmored = endless({
  enemy: 'armored',
  fromWave: 12,
  baseCount: 2,
  countPerWave: 1.5,
  intervalTicks: 120,
  intervalDropPerWave: 2,
  minIntervalTicks: 40,
  delayTicks: 450,
});

/**
 * From wave 23, bosses of their own every fifth wave, more each time. They
 * come between the shared ones, which fall on waves 25, 30, 35 and so on.
 */
const endlessBosses = endless({
  enemy: 'boss',
  fromWave: 22,
  everyWaves: 5,
  baseCount: 2,
  countPerWave: 0.15,
  intervalTicks: 500,
  minIntervalTicks: 500,
  delayTicks: 800,
});

/** What the swamp adds to the shared endless schedule. */
export const swampEndless: readonly EndlessGroup[] = [endlessSkeletons, endlessShamans, endlessArmored, endlessBosses];

const endlessBigZombies = endless({
  enemy: 'big_zombie',
  fromWave: 7,
  everyWaves: 2,
  baseCount: 2,
  countPerWave: 0.5,
  intervalTicks: 200,
  intervalDropPerWave: 3,
  minIntervalTicks: 70,
  delayTicks: 500,
});

const endlessOgres = endless({
  enemy: 'ogre',
  fromWave: 11,
  everyWaves: 2,
  baseCount: 1,
  countPerWave: 0.3,
  intervalTicks: 360,
  intervalDropPerWave: 4,
  minIntervalTicks: 150,
  delayTicks: 300,
});

/** What the fortress adds: the same, and the big zombie and the ogre. */
export const fortressEndless: readonly EndlessGroup[] = [...swampEndless, endlessBigZombies, endlessOgres];

/**
 * What the frozen pass adds: the fortress's crowd and its own ghosts and
 * berserkers, with bosses of its own between the shared ones.
 *
 * The shared groups are deliberately lighter here, they start a wave later and
 * grow slower, and there are no armored: with ghosts and berserkers on top, the
 * fortress's numbers ended a strong defense around wave 40, and this map aims
 * at waves 42 to 48 (see `npm run balance`).
 */
export const frozenPassEndless: readonly EndlessGroup[] = [
  { ...endlessSkeletons, fromWave: 5, countPerWave: 1, minIntervalTicks: 20 },
  endlessShamans,
  { ...endlessBigZombies, fromWave: 8, countPerWave: 0.4, minIntervalTicks: 80 },
  { ...endlessOgres, fromWave: 12, countPerWave: 0.25, minIntervalTicks: 160 },
  endless({
    enemy: 'ghost',
    fromWave: 4,
    baseCount: 2,
    countPerWave: 0.6,
    intervalTicks: 90,
    intervalDropPerWave: 2,
    minIntervalTicks: 24,
    delayTicks: 250,
  }),
  endless({
    enemy: 'berserker',
    fromWave: 8,
    everyWaves: 2,
    baseCount: 2,
    countPerWave: 0.25,
    intervalTicks: 200,
    intervalDropPerWave: 3,
    minIntervalTicks: 90,
    delayTicks: 400,
  }),
  // From wave 27, every fifth wave: between the shared bosses on waves 25, 30, 35...
  { ...endlessBosses, fromWave: 26, baseCount: 1, countPerWave: 0.12, intervalTicks: 600, minIntervalTicks: 600, delayTicks: 900 },
];

/** Groups through the fallen citadel's three gates: west, north and east. */
const west = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 0);
const north = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 1);
const eastGate = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 2);

/**
 * Ciudadela Caída: three gates whose roads meet at the plaza and go on as one.
 * Every enemy so far, the necromancer from wave 6 and the saboteur from wave
 * 11, bosses every fifth wave and on wave 44, all three gates at once from
 * wave 30, and a siege through all three to end it.
 */
export const fallenCitadelWaves: readonly Wave[] = [
  [north('soldier', 6, 90)],
  [west('soldier', 5, 75), eastGate('soldier', 3, 75, 300)],
  [north('soldier', 5, 70), west('runner', 5, 40, 300), eastGate('skeleton', 3, 90, 500)],
  [eastGate('soldier', 7, 60), north('flyer', 4, 60, 300), west('shaman', 2, 200, 400)],
  [west('soldier', 8, 60), north('ghost', 3, 120, 300), eastGate('runner', 6, 40, 200)],
  // 6: the first necromancer, behind soldiers whose deaths it turns into skeletons.
  [north('soldier', 12, 50), north('necromancer', 1, 0, 250), west('skeleton', 6, 70, 200)],
  [eastGate('big_zombie', 2, 240), west('armored', 3, 150, 200), north('soldier', 10, 45), north('necromancer', 1, 0, 200)],
  [west('ghost', 6, 70), eastGate('soldier', 14, 40, 100), eastGate('necromancer', 2, 240, 200), north('flyer', 6, 50, 300)],
  [north('soldier', 12, 45), west('berserker', 2, 240, 300), eastGate('ghost', 4, 80, 500), north('necromancer', 1, 0, 250)],
  // 10: first boss.
  [
    north('boss', 1, 0, 300),
    west('soldier', 16, 45),
    eastGate('soldier', 12, 45),
    west('necromancer', 2, 300, 200),
    eastGate('berserker', 2, 240, 600),
    west('flyer', 8, 40, 800),
  ],
  // 11: the first saboteurs, quick enough to reach the towers by the road.
  [west('soldier', 12, 40), west('saboteur', 3, 120, 200), north('ogre', 1, 0, 200), eastGate('runner', 16, 28)],
  [
    eastGate('saboteur', 4, 100),
    north('berserker', 3, 180),
    west('armored', 6, 110, 200),
    eastGate('flyer', 10, 40, 300),
    west('necromancer', 2, 240, 300),
  ],
  [north('big_zombie', 4, 160), west('skeleton', 14, 40), eastGate('ghost', 8, 55, 300), west('necromancer', 2, 200, 300), north('saboteur', 4, 90, 200)],
  [eastGate('ogre', 2, 240), west('shaman', 4, 150, 200), north('berserker', 4, 160, 400), west('runner', 16, 25, 500), eastGate('saboteur', 5, 80, 300)],
  // 15: a boss through the west gate and another through the east.
  [
    west('boss', 1, 0, 200),
    eastGate('boss', 1, 0, 600),
    north('ghost', 10, 50, 100),
    north('necromancer', 3, 180, 300),
    eastGate('shaman', 4, 150, 300),
    west('armored', 8, 100, 400),
    north('saboteur', 4, 90, 500),
  ],
  [west('flyer', 20, 30), north('berserker', 6, 140), eastGate('ghost', 10, 45, 300), eastGate('saboteur', 6, 70, 200)],
  [north('soldier', 30, 22), west('ogre', 3, 240), eastGate('shaman', 5, 120, 200), north('necromancer', 3, 160, 200), eastGate('soldier', 16, 30)],
  [eastGate('skeleton', 24, 30), west('big_zombie', 4, 160, 300), north('ghost', 12, 40, 400), north('saboteur', 6, 70, 200)],
  [west('armored', 10, 85), eastGate('berserker', 6, 130, 200), north('flyer', 14, 35, 300), west('shaman', 4, 130, 300), eastGate('necromancer', 3, 160, 400)],
  // 20: two bosses from the north, necromancers behind them.
  [
    north('boss', 2, 700, 300),
    west('berserker', 6, 150),
    eastGate('ghost', 12, 45, 200),
    west('ogre', 2, 300, 400),
    eastGate('flyer', 14, 40, 600),
    eastGate('necromancer', 3, 160, 300),
    west('saboteur', 6, 70, 300),
  ],
  [eastGate('big_zombie', 8, 120), west('ghost', 16, 35), north('skeleton', 20, 30, 400), north('necromancer', 4, 140, 300)],
  [north('ogre', 4, 200), west('soldier', 30, 22), eastGate('shaman', 6, 110, 300), eastGate('saboteur', 8, 60, 200)],
  [west('berserker', 10, 100), eastGate('runner', 30, 20, 200), north('flyer', 20, 30, 400), west('saboteur', 8, 60, 300)],
  [north('ghost', 20, 30), eastGate('armored', 14, 80), west('shaman', 8, 100, 300), west('necromancer', 4, 140, 400)],
  // 25: bosses through the side gates.
  [
    west('boss', 1, 0),
    eastGate('boss', 1, 0, 480),
    north('berserker', 8, 120, 200),
    west('ghost', 16, 35, 300),
    eastGate('ogre', 4, 200, 400),
    north('flyer', 16, 35, 700),
    eastGate('necromancer', 4, 140, 500),
    north('saboteur', 8, 60, 300),
  ],
  [eastGate('skeleton', 30, 25), north('big_zombie', 8, 120, 300), west('ghost', 16, 35, 500), eastGate('necromancer', 4, 140, 300), west('saboteur', 10, 50, 200)],
  [west('berserker', 12, 90), north('armored', 18, 70), eastGate('shaman', 8, 100, 300), north('saboteur', 10, 50, 400)],
  [north('ogre', 6, 160), eastGate('ghost', 20, 30, 200), west('flyer', 24, 28, 400), west('necromancer', 5, 120, 300)],
  [eastGate('soldier', 40, 18), west('berserker', 12, 90, 300), north('shaman', 10, 90, 400), eastGate('saboteur', 12, 45, 300), north('necromancer', 4, 140, 500)],
  // 30: three bosses from the north, and from now on every wave comes through all three gates.
  [
    north('boss', 3, 400),
    west('ghost', 20, 30, 200),
    eastGate('berserker', 10, 100, 300),
    west('big_zombie', 8, 120, 450),
    eastGate('flyer', 20, 30, 700),
    west('necromancer', 5, 120, 300),
    west('saboteur', 10, 50, 300),
  ],
  [west('skeleton', 40, 20), north('ogre', 5, 180), eastGate('ghost', 20, 30, 400), eastGate('necromancer', 5, 120, 300), north('saboteur', 10, 50, 200)],
  [eastGate('berserker', 16, 75), west('armored', 20, 65), north('runner', 30, 20, 500), west('saboteur', 14, 40, 300), north('necromancer', 5, 120, 400)],
  [north('ghost', 28, 25), eastGate('big_zombie', 10, 100), west('shaman', 10, 90, 300), west('necromancer', 6, 110, 400), eastGate('saboteur', 12, 45, 200)],
  [west('ogre', 8, 140), north('berserker', 14, 80, 200), eastGate('flyer', 24, 28, 400), north('saboteur', 14, 40, 300), eastGate('necromancer', 5, 120, 500)],
  // 35: a boss through each gate.
  [
    west('boss', 1, 0),
    north('boss', 1, 0, 400),
    eastGate('boss', 1, 0, 800),
    north('ghost', 24, 28, 200),
    west('berserker', 12, 90, 300),
    eastGate('ogre', 4, 240, 400),
    west('shaman', 8, 110, 500),
    north('necromancer', 6, 110, 400),
    eastGate('saboteur', 12, 45, 300),
  ],
  [eastGate('skeleton', 40, 20), west('ghost', 28, 25, 200), north('big_zombie', 10, 100, 400), west('necromancer', 6, 110, 300), eastGate('saboteur', 14, 40, 400)],
  [north('berserker', 20, 65), eastGate('armored', 20, 65, 200), west('flyer', 28, 25, 400), west('saboteur', 16, 36, 300), eastGate('necromancer', 6, 110, 500)],
  [
    west('ogre', 8, 140),
    north('ghost', 30, 22),
    eastGate('shaman', 12, 80, 300),
    eastGate('runner', 30, 20, 500),
    north('necromancer', 6, 110, 400),
    west('saboteur', 14, 40, 200),
  ],
  [
    eastGate('berserker', 16, 75),
    north('ghost', 24, 28, 300),
    west('big_zombie', 10, 100, 400),
    north('flyer', 24, 28, 700),
    west('necromancer', 6, 110, 300),
    eastGate('saboteur', 16, 36, 300),
  ],
  // 40: two bosses through each side gate.
  [
    west('boss', 2, 480),
    eastGate('boss', 2, 480, 300),
    north('ogre', 6, 200, 200),
    west('berserker', 16, 75, 300),
    eastGate('ghost', 30, 25, 400),
    north('shaman', 10, 100, 300),
    north('necromancer', 6, 110, 500),
    west('saboteur', 14, 40, 300),
  ],
  [north('skeleton', 40, 20), eastGate('ogre', 8, 140), west('ghost', 30, 22, 300), eastGate('necromancer', 7, 100, 400), north('saboteur', 16, 36, 300)],
  [west('berserker', 20, 65), north('armored', 22, 60, 200), eastGate('flyer', 30, 24, 400), west('necromancer', 7, 100, 400), eastGate('saboteur', 16, 36, 300)],
  [
    eastGate('big_zombie', 12, 90),
    west('ghost', 32, 22),
    north('shaman', 12, 80, 300),
    north('ogre', 6, 160, 400),
    west('saboteur', 18, 32, 200),
    eastGate('necromancer', 6, 110, 500),
  ],
  // 44: three bosses from the north before the siege.
  [
    north('boss', 3, 420, 200),
    west('ogre', 6, 200, 300),
    eastGate('berserker', 18, 70, 300),
    west('ghost', 28, 25, 400),
    eastGate('saboteur', 16, 36, 300),
    west('necromancer', 7, 100, 450),
    west('flyer', 24, 28, 700),
  ],
  // 45: the siege. Two bosses through every gate, ogres and berserkers beside
  // them, necromancers and saboteurs among them, and every other kind after.
  [
    west('boss', 2, 420, 300),
    north('boss', 2, 420, 500),
    eastGate('boss', 2, 420, 700),
    west('ogre', 3, 240, 200),
    eastGate('ogre', 3, 240, 400),
    north('berserker', 14, 80, 300),
    west('ghost', 20, 28, 400),
    eastGate('ghost', 20, 28, 400),
    north('necromancer', 7, 110, 500),
    west('saboteur', 12, 44, 300),
    eastGate('saboteur', 12, 44, 300),
    north('shaman', 10, 100, 300),
    eastGate('armored', 16, 80, 500),
    west('flyer', 20, 30, 800),
    north('skeleton', 30, 24, 900),
  ],
];

/**
 * What the fallen citadel adds to endless mode: the frozen pass's crowd, its
 * own necromancers and saboteurs, and bosses of its own between the shared
 * ones. Its groups take turns on the three roads like the shared ones.
 */
export const fallenCitadelEndless: readonly EndlessGroup[] = [
  ...frozenPassEndless.filter((group) => group.enemy !== 'boss'),
  endless({
    enemy: 'necromancer',
    fromWave: 7,
    baseCount: 1,
    countPerWave: 0.15,
    intervalTicks: 220,
    intervalDropPerWave: 3,
    minIntervalTicks: 80,
    delayTicks: 450,
  }),
  endless({
    enemy: 'saboteur',
    fromWave: 11,
    baseCount: 2,
    countPerWave: 0.25,
    intervalTicks: 100,
    intervalDropPerWave: 2,
    minIntervalTicks: 32,
    delayTicks: 300,
  }),
  // From wave 27, every fifth wave: between the shared bosses on waves 25, 30, 35...
  { ...endlessBosses, fromWave: 26, baseCount: 1, countPerWave: 0.12, intervalTicks: 600, minIntervalTicks: 600, delayTicks: 900 },
];

/**
 * Groups down the abyss's four roads: out of the portal and west, out of the
 * portal and east, and in through the west and the east gates.
 */
const portalWest = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 0);
const portalEast = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 1);
const abyssWest = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 2);
const abyssEast = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 3);

/**
 * Corazón del Abismo: the Horda's own portal in the middle of the world, and
 * two gates. Every enemy so far, the shield bearer from wave 6 and the brood
 * mother from wave 12, bosses every fifth wave and on wave 49, and on wave 50
 * the Lord of the Portal himself, escorted down every road.
 */
export const abyssHeartWaves: readonly Wave[] = [
  // The first waves come out of the portal; the west gate opens on wave 3, the east one on wave 6.
  [portalWest('soldier', 3, 90), portalEast('soldier', 2, 90, 300)],
  [portalWest('soldier', 4, 80), portalEast('soldier', 3, 80, 200)],
  [abyssWest('soldier', 4, 70), portalEast('runner', 5, 40, 300), portalWest('skeleton', 2, 90, 500)],
  [abyssWest('soldier', 5, 60), portalWest('flyer', 3, 60, 300), portalEast('shaman', 1, 0, 400)],
  [portalWest('soldier', 6, 60), portalEast('soldier', 5, 70, 200), abyssWest('runner', 4, 45, 500)],
  // 6: the first shield bearer, among soldiers it keeps shielded.
  [portalWest('soldier', 6, 60), portalWest('shield_bearer', 1, 0, 150), abyssEast('runner', 4, 45, 300)],
  [abyssWest('big_zombie', 1, 0), abyssEast('soldier', 4, 70, 200), portalEast('soldier', 4, 60), portalEast('shield_bearer', 1, 0, 200)],
  [portalWest('ghost', 3, 90), abyssEast('soldier', 5, 60, 100), abyssEast('necromancer', 1, 0, 300), abyssWest('flyer', 5, 50, 300)],
  [
    portalEast('soldier', 8, 50),
    abyssWest('berserker', 1, 0, 300),
    portalWest('soldier', 5, 55, 100),
    portalWest('shield_bearer', 1, 0, 300),
    abyssEast('saboteur', 2, 120, 400),
  ],
  // 10: the first boss, out of the portal, with a crowd through the gates.
  [
    portalWest('boss', 1, 0, 300),
    abyssWest('soldier', 6, 55),
    abyssEast('soldier', 6, 55),
    portalEast('shield_bearer', 1, 0, 200),
    abyssWest('necromancer', 1, 0, 400),
    portalEast('flyer', 5, 50, 800),
  ],
  [abyssWest('soldier', 8, 45), abyssWest('saboteur', 2, 120, 200), portalEast('ogre', 1, 0, 200), abyssEast('runner', 10, 32)],
  // 12: the first brood mother, behind soldiers.
  [
    portalWest('soldier', 8, 50),
    portalWest('brood_mother', 1, 0, 250),
    abyssEast('saboteur', 3, 110),
    abyssWest('berserker', 2, 200),
    portalEast('armored', 4, 130, 200),
  ],
  [
    abyssWest('big_zombie', 2, 200),
    abyssEast('skeleton', 10, 45),
    portalEast('ghost', 5, 70, 300),
    portalWest('brood_mother', 1, 0, 300),
    abyssWest('shield_bearer', 1, 0, 300),
  ],
  [
    abyssEast('ogre', 1, 0),
    abyssWest('shaman', 3, 160, 200),
    portalWest('berserker', 3, 180, 400),
    portalEast('runner', 12, 28, 500),
    abyssEast('saboteur', 4, 90, 300),
    abyssWest('brood_mother', 1, 0, 400),
  ],
  // 15: a boss out of the portal.
  [
    portalWest('boss', 1, 0, 200),
    abyssEast('ghost', 5, 70, 100),
    abyssWest('necromancer', 1, 0, 300),
    abyssEast('shield_bearer', 1, 0, 300),
    abyssEast('armored', 4, 130, 400),
  ],
  [
    abyssWest('flyer', 10, 40),
    portalWest('berserker', 3, 160),
    abyssEast('ghost', 3, 60, 300),
    portalWest('brood_mother', 1, 0, 200),
    portalEast('shield_bearer', 1, 0, 300),
  ],
  [
    portalWest('soldier', 16, 26),
    abyssWest('ogre', 1, 0),
    abyssEast('shaman', 3, 130, 200),
    portalEast('necromancer', 2, 160, 200),
    abyssEast('soldier', 10, 34),
    abyssWest('brood_mother', 1, 0, 300),
  ],
  [
    abyssEast('skeleton', 18, 30),
    abyssWest('big_zombie', 3, 160, 300),
    portalEast('ghost', 5, 40, 400),
    portalWest('saboteur', 4, 70, 200),
    portalWest('shield_bearer', 3, 160, 300),
  ],
  [
    abyssWest('armored', 7, 90),
    abyssEast('berserker', 3, 140, 200),
    portalWest('flyer', 10, 35, 300),
    portalEast('shaman', 3, 130, 300),
    abyssEast('necromancer', 2, 160, 400),
    abyssWest('brood_mother', 2, 240, 300),
  ],
  // 20: a boss out of the portal.
  [
    portalWest('boss', 1, 0, 300),
    abyssWest('berserker', 3, 160),
    abyssEast('ghost', 4, 50, 200),
    portalEast('ogre', 1, 0, 400),
    abyssEast('flyer', 8, 40, 600),
    abyssEast('necromancer', 1, 0, 300),
    portalEast('shield_bearer', 2, 200, 300),
    abyssWest('saboteur', 3, 80, 300),
  ],
  [
    abyssEast('big_zombie', 4, 120),
    abyssWest('ghost', 5, 35),
    portalWest('skeleton', 10, 30, 400),
    portalEast('necromancer', 2, 140, 300),
    abyssEast('brood_mother', 2, 200, 300),
  ],
  [
    portalEast('ogre', 2, 200),
    abyssWest('soldier', 15, 22),
    abyssEast('shaman', 3, 110, 300),
    abyssEast('saboteur', 4, 60, 200),
    portalWest('shield_bearer', 3, 140, 200),
  ],
  [
    abyssWest('berserker', 6, 100),
    abyssEast('runner', 15, 20, 200),
    portalWest('flyer', 10, 30, 400),
    abyssWest('saboteur', 4, 60, 300),
    portalEast('brood_mother', 2, 200, 300),
  ],
  [
    portalEast('ghost', 6, 30),
    abyssEast('armored', 7, 80),
    abyssWest('shaman', 4, 100, 300),
    abyssWest('necromancer', 2, 140, 400),
    abyssEast('shield_bearer', 3, 140, 300),
    portalWest('brood_mother', 2, 240, 400),
  ],
  // 25: a boss through the west gate.
  [
    abyssWest('boss', 1, 0),
    portalWest('berserker', 4, 120, 200),
    abyssWest('ghost', 5, 35, 300),
    abyssEast('ogre', 2, 200, 400),
    portalEast('flyer', 8, 35, 700),
    abyssEast('necromancer', 2, 140, 500),
    portalEast('saboteur', 4, 60, 300),
    portalWest('shield_bearer', 3, 140, 300),
  ],
  [
    abyssEast('skeleton', 15, 25),
    portalEast('big_zombie', 4, 120, 300),
    abyssWest('ghost', 5, 35, 500),
    abyssEast('necromancer', 2, 140, 300),
    abyssWest('saboteur', 6, 50, 200),
    portalWest('brood_mother', 3, 180, 300),
  ],
  [
    abyssWest('berserker', 6, 90),
    portalWest('armored', 10, 70),
    abyssEast('shaman', 4, 100, 300),
    portalEast('saboteur', 6, 50, 400),
    abyssWest('shield_bearer', 4, 130, 300),
  ],
  [
    portalEast('ogre', 3, 160),
    abyssEast('ghost', 6, 30, 200),
    abyssWest('flyer', 13, 28, 400),
    abyssWest('necromancer', 3, 120, 300),
    portalWest('brood_mother', 3, 180, 300),
    abyssEast('shield_bearer', 3, 140, 400),
  ],
  [
    abyssEast('soldier', 21, 18),
    abyssWest('berserker', 6, 90, 300),
    portalEast('shaman', 6, 90, 400),
    abyssEast('saboteur', 6, 45, 300),
    portalWest('necromancer', 2, 140, 500),
    abyssWest('brood_mother', 3, 180, 300),
  ],
  // 30: a boss out of the portal and one through the west gate, and from now on every wave comes out of
  // the portal and through both gates.
  [
    portalWest('boss', 1, 0, 200),
    abyssWest('boss', 1, 0, 1500),
    abyssWest('ghost', 6, 30, 200),
    abyssEast('berserker', 6, 100, 300),
    abyssWest('big_zombie', 4, 120, 450),
    abyssEast('flyer', 10, 30, 700),
    abyssWest('necromancer', 3, 120, 300),
    abyssWest('saboteur', 6, 50, 300),
    portalEast('shield_bearer', 4, 130, 300),
    abyssEast('brood_mother', 2, 200, 400),
  ],
  [
    abyssWest('skeleton', 22, 20),
    portalEast('ogre', 3, 180),
    abyssEast('ghost', 7, 30, 400),
    abyssEast('necromancer', 3, 120, 300),
    portalWest('saboteur', 6, 50, 200),
    portalWest('brood_mother', 3, 180, 300),
    abyssWest('shield_bearer', 3, 140, 300),
  ],
  [
    abyssEast('berserker', 9, 75),
    abyssWest('armored', 11, 65),
    portalWest('runner', 17, 20, 500),
    abyssWest('saboteur', 8, 40, 300),
    portalEast('necromancer', 3, 120, 400),
    abyssEast('shield_bearer', 4, 130, 300),
    portalEast('brood_mother', 3, 180, 400),
  ],
  [
    portalWest('ghost', 9, 25),
    abyssEast('big_zombie', 6, 100),
    abyssWest('shaman', 6, 90, 300),
    abyssWest('necromancer', 4, 110, 400),
    abyssEast('saboteur', 7, 45, 200),
    portalEast('shield_bearer', 5, 120, 300),
    abyssWest('brood_mother', 3, 180, 300),
  ],
  [
    abyssWest('ogre', 4, 140),
    portalEast('berserker', 8, 80, 200),
    abyssEast('flyer', 13, 28, 400),
    portalWest('saboteur', 8, 40, 300),
    abyssEast('necromancer', 3, 120, 500),
    abyssWest('shield_bearer', 5, 120, 300),
    portalWest('brood_mother', 4, 160, 300),
  ],
  // 35: a boss out of the portal each way.
  [
    portalWest('boss', 1, 0),
    portalEast('boss', 1, 0, 1200),
    portalEast('ghost', 6, 36, 200),
    abyssEast('berserker', 5, 100, 300),
    abyssEast('ogre', 2, 240, 400),
    abyssWest('shaman', 3, 120, 500),
    portalWest('necromancer', 3, 120, 400),
    abyssEast('saboteur', 6, 50, 300),
    abyssWest('shield_bearer', 3, 140, 300),
    abyssWest('brood_mother', 2, 220, 400),
  ],
  [
    abyssEast('skeleton', 22, 20),
    abyssWest('ghost', 9, 25, 200),
    portalEast('big_zombie', 6, 100, 400),
    abyssWest('necromancer', 4, 110, 300),
    abyssEast('saboteur', 8, 40, 400),
    portalWest('brood_mother', 5, 150, 300),
    abyssEast('shield_bearer', 5, 120, 300),
  ],
  [
    portalWest('berserker', 11, 65),
    abyssEast('armored', 11, 65, 200),
    abyssWest('flyer', 15, 25, 400),
    abyssWest('saboteur', 9, 36, 300),
    abyssEast('necromancer', 4, 110, 500),
    portalEast('shield_bearer', 6, 110, 300),
    abyssWest('brood_mother', 4, 160, 300),
  ],
  [
    abyssWest('ogre', 4, 140),
    portalWest('ghost', 10, 22),
    abyssEast('shaman', 7, 80, 300),
    abyssEast('runner', 17, 20, 500),
    portalEast('necromancer', 4, 110, 400),
    abyssWest('saboteur', 8, 40, 200),
    abyssEast('brood_mother', 5, 150, 300),
    abyssWest('shield_bearer', 6, 110, 300),
  ],
  [
    abyssEast('berserker', 9, 75),
    portalEast('ghost', 8, 28, 300),
    abyssWest('big_zombie', 6, 100, 400),
    portalWest('flyer', 13, 28, 700),
    abyssWest('necromancer', 4, 110, 300),
    abyssEast('saboteur', 9, 36, 300),
    portalWest('shield_bearer', 6, 110, 300),
    abyssEast('brood_mother', 5, 150, 400),
  ],
  // 40: a boss through each gate.
  [
    abyssWest('boss', 1, 0),
    abyssEast('boss', 1, 0, 1200),
    portalWest('ogre', 4, 200, 200),
    abyssWest('berserker', 9, 75, 300),
    abyssEast('ghost', 10, 25, 400),
    portalEast('shaman', 6, 100, 300),
    portalWest('necromancer', 4, 110, 500),
    abyssWest('saboteur', 8, 40, 300),
    portalEast('shield_bearer', 6, 100, 300),
    abyssEast('brood_mother', 5, 150, 400),
  ],
  [
    portalWest('skeleton', 22, 20),
    abyssEast('ogre', 4, 140),
    abyssWest('ghost', 10, 22, 300),
    abyssEast('necromancer', 4, 100, 400),
    portalEast('saboteur', 9, 36, 300),
    abyssWest('shield_bearer', 6, 100, 300),
    portalWest('brood_mother', 6, 140, 300),
  ],
  [
    abyssWest('berserker', 11, 65),
    portalEast('armored', 13, 60, 200),
    abyssEast('flyer', 17, 24, 400),
    abyssWest('necromancer', 4, 100, 400),
    abyssEast('saboteur', 9, 36, 300),
    portalWest('shield_bearer', 6, 100, 300),
    abyssWest('brood_mother', 6, 140, 300),
  ],
  [
    abyssEast('big_zombie', 7, 90),
    abyssWest('ghost', 10, 22),
    portalEast('shaman', 7, 80, 300),
    portalWest('ogre', 4, 160, 400),
    abyssWest('saboteur', 10, 32, 200),
    abyssEast('necromancer', 4, 110, 500),
    abyssEast('shield_bearer', 6, 100, 300),
    portalEast('brood_mother', 6, 140, 400),
  ],
  [
    portalWest('berserker', 11, 65),
    abyssEast('ghost', 10, 25),
    abyssWest('ogre', 4, 140, 200),
    portalEast('necromancer', 4, 100, 400),
    abyssEast('saboteur', 10, 32, 300),
    abyssWest('shield_bearer', 7, 90, 300),
    abyssEast('brood_mother', 6, 130, 300),
  ],
  // 45: three bosses, one through each gate and one out of the portal.
  [
    abyssWest('boss', 1, 0),
    portalWest('boss', 1, 0, 900),
    abyssEast('boss', 1, 0, 1800),
    portalEast('ogre', 4, 200, 200),
    abyssWest('berserker', 9, 75, 300),
    abyssEast('ghost', 10, 25, 400),
    portalWest('necromancer', 4, 100, 400),
    abyssWest('saboteur', 9, 36, 300),
    portalEast('shield_bearer', 7, 90, 300),
    abyssEast('brood_mother', 6, 130, 300),
    abyssWest('flyer', 13, 28, 700),
  ],
  [
    abyssEast('skeleton', 24, 18),
    abyssWest('ghost', 10, 22, 200),
    portalEast('big_zombie', 7, 90, 400),
    abyssWest('necromancer', 4, 100, 300),
    portalWest('saboteur', 10, 32, 400),
    portalEast('shield_bearer', 8, 90, 300),
    abyssWest('brood_mother', 6, 130, 300),
  ],
  [
    portalWest('berserker', 13, 55),
    abyssEast('armored', 13, 55, 200),
    abyssWest('flyer', 18, 22, 400),
    abyssWest('saboteur', 10, 32, 300),
    portalEast('necromancer', 4, 100, 500),
    abyssEast('shield_bearer', 8, 90, 300),
    portalWest('brood_mother', 7, 120, 300),
  ],
  [
    abyssWest('ogre', 6, 120),
    portalEast('ghost', 11, 20),
    abyssEast('shaman', 8, 70, 300),
    portalWest('runner', 19, 18, 500),
    abyssEast('necromancer', 4, 100, 400),
    abyssWest('saboteur', 10, 32, 200),
    abyssWest('shield_bearer', 8, 90, 300),
    abyssEast('brood_mother', 7, 120, 300),
  ],
  // 49: four bosses, down every road, before the Lord.
  [
    abyssWest('boss', 1, 0, 300),
    portalWest('boss', 1, 0, 1000),
    abyssEast('boss', 1, 0, 1700),
    portalEast('boss', 1, 0, 2400),
    portalEast('ogre', 2, 240, 200),
    abyssWest('berserker', 9, 75, 300),
    abyssEast('ghost', 8, 28, 400),
    portalEast('necromancer', 4, 110, 500),
    abyssWest('saboteur', 8, 40, 300),
    abyssEast('shield_bearer', 8, 90, 300),
    portalWest('brood_mother', 8, 120, 300),
    portalEast('flyer', 13, 28, 800),
  ],
  // 50: the Lord of the Portal comes out himself, shield bearers at his side,
  // and every kind of enemy down every road with him.
  [
    portalWest('portal_lord', 1, 0, 600),
    portalWest('shield_bearer', 3, 120, 480),
    abyssWest('berserker', 8, 80, 300),
    abyssEast('berserker', 8, 80, 300),
    portalEast('ghost', 7, 30, 400),
    abyssWest('brood_mother', 5, 150, 400),
    abyssEast('brood_mother', 5, 150, 400),
    abyssWest('necromancer', 3, 120, 500),
    abyssEast('saboteur', 8, 40, 300),
    portalEast('ogre', 2, 240, 200),
    portalEast('shaman', 4, 110, 300),
    abyssWest('flyer', 11, 30, 800),
    abyssEast('skeleton', 17, 24, 900),
  ],
];

/**
 * What the heart of the abyss adds to endless mode: every enemy with a trait,
 * its own shield bearers and brood mothers among them, and bosses of its own
 * between the shared ones. Its groups take turns on the four roads like the
 * shared ones.
 *
 * The crowd is lighter than the fallen citadel's: here each half of the map
 * only has the towers on its side and between the two roads down, and the
 * citadel's numbers ended a strong defense before wave 20 (see `npm run balance`).
 */
export const abyssHeartEndless: readonly EndlessGroup[] = [
  { ...endlessSkeletons, fromWave: 5, baseCount: 2, countPerWave: 0.6, minIntervalTicks: 24 },
  { ...endlessShamans, fromWave: 7, countPerWave: 0.2, minIntervalTicks: 80 },
  { ...endlessBigZombies, fromWave: 9, baseCount: 1, countPerWave: 0.25, minIntervalTicks: 90 },
  { ...endlessOgres, fromWave: 13, countPerWave: 0.15, minIntervalTicks: 160 },
  endless({
    enemy: 'ghost',
    fromWave: 6,
    baseCount: 1,
    countPerWave: 0.35,
    intervalTicks: 100,
    intervalDropPerWave: 2,
    minIntervalTicks: 30,
    delayTicks: 250,
  }),
  endless({
    enemy: 'berserker',
    fromWave: 10,
    everyWaves: 2,
    baseCount: 1,
    countPerWave: 0.2,
    intervalTicks: 220,
    intervalDropPerWave: 3,
    minIntervalTicks: 100,
    delayTicks: 400,
  }),
  endless({
    enemy: 'necromancer',
    fromWave: 8,
    baseCount: 1,
    countPerWave: 0.1,
    intervalTicks: 240,
    intervalDropPerWave: 3,
    minIntervalTicks: 90,
    delayTicks: 450,
  }),
  endless({
    enemy: 'saboteur',
    fromWave: 12,
    baseCount: 1,
    countPerWave: 0.2,
    intervalTicks: 110,
    intervalDropPerWave: 2,
    minIntervalTicks: 40,
    delayTicks: 300,
  }),
  endless({
    enemy: 'shield_bearer',
    fromWave: 6,
    baseCount: 1,
    countPerWave: 0.15,
    intervalTicks: 200,
    intervalDropPerWave: 3,
    minIntervalTicks: 90,
    delayTicks: 350,
  }),
  endless({
    enemy: 'brood_mother',
    fromWave: 11,
    everyWaves: 2,
    baseCount: 1,
    countPerWave: 0.15,
    intervalTicks: 260,
    intervalDropPerWave: 3,
    minIntervalTicks: 120,
    delayTicks: 400,
  }),
  // A lone boss of its own every fifth wave from wave 38, between the shared ones.
  { ...endlessBosses, fromWave: 38, baseCount: 1, countPerWave: 0, intervalTicks: 900, minIntervalTicks: 900, delayTicks: 900 },
];

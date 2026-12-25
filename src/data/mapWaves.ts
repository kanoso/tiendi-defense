import type { EndlessGroup, Wave, WaveGroup } from '../core/waves';

// The scripted waves of the maps built around the newer enemies. The first three
// maps play the standard waves in `rules.ts`; these are longer campaigns that
// bring in the shaman, the skeleton, the big zombie and the ogre a few at a time,
// on the frozen pass the ghost and the berserker, in the fallen citadel the
// necromancer and the saboteur, in the cursed dunes the sand worm and the
// drummer, in the withered woods the forest troll and the swamp witch, and in the
// heart of the abyss the shield bearer and the brood mother.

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

/** Groups down the two roads of the dunes: one from the north as far as the fork, then west or east. */
const duneWest = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 0);
const duneEast = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 1);

/**
 * Dunas Malditas: one road that splits in two. Every enemy up to the fallen
 * citadel's, the sand worm from wave 6 and the drummer from wave 9, bosses
 * every fifth wave, and a siege down both roads to end it.
 */
export const cursedDunesWaves: readonly Wave[] = [
  [duneWest('soldier', 6, 90)],
  [duneEast('soldier', 5, 80), duneWest('soldier', 4, 80, 200)],
  [duneWest('soldier', 6, 64), duneEast('runner', 6, 42, 300)],
  [duneEast('soldier', 7, 60), duneWest('skeleton', 4, 80, 200), duneEast('flyer', 3, 60, 400)],
  [duneWest('runner', 10, 36), duneEast('soldier', 8, 58, 100), duneWest('ghost', 2, 120, 400)],
  // 6: the first sand worms, among soldiers in the open.
  [duneEast('soldier', 9, 52), duneWest('sand_worm', 2, 260, 200), duneWest('soldier', 5, 60, 100)],
  [
    duneWest('armored', 3, 140),
    duneEast('skeleton', 7, 60, 100),
    duneEast('flyer', 5, 50, 400),
    duneWest('sand_worm', 1, 0, 300),
  ],
  [
    duneEast('soldier', 12, 44),
    duneEast('shaman', 2, 180, 200),
    duneWest('runner', 10, 36, 300),
    duneWest('big_zombie', 1, 0, 200),
  ],
  // 9: the first drummer, in the middle of soldiers he drives on.
  [duneWest('soldier', 12, 44), duneWest('drummer', 1, 0, 200), duneEast('ghost', 5, 70, 300), duneEast('soldier', 7, 50, 100)],
  // 10: first boss.
  [
    duneWest('boss', 1, 0, 300),
    duneEast('soldier', 13, 52),
    duneWest('runner', 9, 36, 200),
    duneEast('drummer', 1, 0, 300),
    duneEast('sand_worm', 2, 190, 300),
    duneWest('flyer', 6, 50, 800),
  ],
  // 11: the first saboteurs.
  [
    duneEast('runner', 14, 36),
    duneWest('saboteur', 3, 110, 200),
    duneWest('sand_worm', 2, 188, 200),
    duneEast('skeleton', 8, 52, 400),
  ],
  [
    duneWest('armored', 5, 118),
    duneEast('drummer', 1, 0, 200),
    duneEast('soldier', 15, 50, 100),
    duneWest('necromancer', 1, 0, 300),
    duneWest('flyer', 8, 48, 400),
  ],
  [
    duneEast('berserker', 3, 168),
    duneWest('runner', 15, 34, 200),
    duneWest('drummer', 1, 0, 300),
    duneEast('saboteur', 3, 86, 300),
    duneEast('ghost', 5, 60, 400),
  ],
  [
    duneWest('ogre', 1, 0),
    duneEast('sand_worm', 4, 178, 200),
    duneWest('soldier', 17, 48, 100),
    duneEast('necromancer', 1, 0, 300),
    duneEast('flyer', 11, 46, 400),
  ],
  // 15: a boss down each road.
  [
    duneWest('boss', 1, 0, 200),
    duneEast('boss', 1, 0, 800),
    duneWest('sand_worm', 3, 176, 300),
    duneEast('skeleton', 10, 48, 100),
    duneWest('drummer', 2, 212, 300),
    duneEast('saboteur', 3, 84, 400),
    duneWest('ghost', 5, 56, 500),
  ],
  [
    duneEast('runner', 21, 34),
    duneWest('drummer', 2, 200, 100),
    duneWest('big_zombie', 3, 158, 200),
    duneEast('flyer', 12, 46, 300),
    duneWest('saboteur', 4, 82, 400),
  ],
  [
    duneWest('soldier', 24, 44),
    duneWest('shaman', 4, 142, 200),
    duneEast('sand_worm', 5, 168, 200),
    duneEast('armored', 6, 108, 300),
    duneWest('necromancer', 2, 186, 400),
  ],
  [
    duneEast('skeleton', 16, 44),
    duneWest('berserker', 4, 150, 200),
    duneEast('drummer', 2, 202, 300),
    duneWest('ghost', 7, 54, 300),
    duneEast('saboteur', 4, 78, 200),
  ],
  [
    duneWest('ogre', 1, 0),
    duneEast('runner', 20, 32, 200),
    duneEast('sand_worm', 4, 164, 300),
    duneWest('drummer', 2, 200, 200),
    duneWest('flyer', 14, 42, 400),
    duneEast('necromancer', 2, 180, 400),
  ],
  // 20: two bosses down the east road.
  [
    duneEast('boss', 2, 800, 300),
    duneWest('sand_worm', 5, 160, 200),
    duneWest('drummer', 2, 196, 300),
    duneEast('soldier', 20, 42),
    duneWest('saboteur', 4, 74, 400),
    duneEast('ghost', 6, 52, 500),
    duneWest('flyer', 11, 42, 700),
  ],
  [
    duneWest('runner', 26, 30),
    duneEast('big_zombie', 5, 146, 200),
    duneWest('drummer', 2, 192, 200),
    duneEast('shaman', 4, 132, 300),
    duneWest('saboteur', 5, 72, 400),
  ],
  [
    duneEast('armored', 9, 98),
    duneWest('sand_worm', 7, 154, 200),
    duneEast('drummer', 2, 190, 300),
    duneWest('skeleton', 16, 42, 300),
    duneEast('necromancer', 2, 170, 400),
  ],
  [
    duneWest('berserker', 6, 134),
    duneEast('ghost', 9, 48, 200),
    duneEast('flyer', 18, 40, 400),
    duneWest('saboteur', 6, 68, 300),
    duneWest('drummer', 2, 186, 200),
  ],
  [
    duneEast('ogre', 3, 182),
    duneWest('soldier', 32, 38),
    duneWest('drummer', 2, 184, 200),
    duneEast('sand_worm', 5, 148, 300),
    duneWest('necromancer', 2, 164, 400),
    duneEast('runner', 18, 28, 500),
  ],
  // 25: a boss down each road.
  [
    duneWest('boss', 1, 0, 100),
    duneEast('boss', 1, 0, 700),
    duneEast('sand_worm', 7, 144, 200),
    duneWest('skeleton', 15, 38, 300),
    duneEast('drummer', 3, 180, 300),
    duneWest('saboteur', 5, 64, 400),
    duneWest('shaman', 5, 120, 300),
    duneEast('flyer', 14, 38, 700),
  ],
  [
    duneEast('runner', 32, 28),
    duneEast('drummer', 3, 176, 150),
    duneWest('big_zombie', 6, 132, 200),
    duneWest('ghost', 10, 44, 300),
    duneEast('saboteur', 7, 64, 400),
  ],
  [
    duneWest('armored', 12, 88),
    duneWest('drummer', 3, 174, 200),
    duneEast('sand_worm', 9, 140, 200),
    duneEast('shaman', 5, 114, 300),
    duneWest('flyer', 19, 36, 400),
    duneEast('necromancer', 3, 154, 500),
  ],
  [
    duneEast('berserker', 8, 118),
    duneWest('skeleton', 23, 36, 200),
    duneWest('saboteur', 7, 60, 300),
    duneEast('drummer', 3, 170, 300),
    duneWest('ogre', 3, 172, 400),
  ],
  [
    duneWest('soldier', 39, 32),
    duneEast('sand_worm', 8, 132, 200),
    duneWest('drummer', 3, 168, 200),
    duneEast('ghost', 12, 40, 300),
    duneEast('saboteur', 8, 58, 400),
    duneWest('necromancer', 3, 148, 400),
  ],
  // 30: three bosses between the two roads.
  [
    duneWest('boss', 2, 900, 200),
    duneEast('boss', 1, 0, 600),
    duneEast('berserker', 6, 112, 300),
    duneWest('sand_worm', 8, 130, 300),
    duneEast('drummer', 3, 164, 300),
    duneWest('saboteur', 6, 56, 400),
    duneEast('flyer', 16, 34, 700),
    duneWest('skeleton', 17, 34, 200),
  ],
  [
    duneEast('runner', 39, 24),
    duneWest('ogre', 4, 164, 200),
    duneEast('drummer', 4, 160, 150),
    duneWest('ghost', 13, 38, 300),
    duneEast('necromancer', 3, 140, 400),
    duneWest('shaman', 6, 104, 300),
  ],
  [
    duneWest('sand_worm', 12, 124),
    duneEast('armored', 15, 80, 200),
    duneWest('drummer', 3, 158, 300),
    duneEast('saboteur', 9, 52, 300),
    duneWest('flyer', 23, 32, 400),
  ],
  [
    duneEast('big_zombie', 10, 114),
    duneWest('berserker', 9, 102, 200),
    duneEast('shaman', 6, 98, 300),
    duneWest('drummer', 3, 154, 300),
    duneWest('runner', 31, 24, 500),
    duneEast('necromancer', 3, 134, 400),
  ],
  [
    duneWest('skeleton', 31, 30),
    duneEast('sand_worm', 11, 118, 200),
    duneWest('saboteur', 10, 48, 300),
    duneEast('drummer', 3, 152, 300),
    duneEast('ghost', 14, 34, 400),
    duneWest('ogre', 3, 154, 400),
  ],
  // 35: three bosses between the two roads.
  [
    duneEast('boss', 2, 900, 100),
    duneWest('boss', 1, 0, 700),
    duneWest('sand_worm', 9, 116, 300),
    duneEast('drummer', 3, 148, 300),
    duneWest('berserker', 7, 94, 400),
    duneEast('saboteur', 7, 48, 400),
    duneWest('necromancer', 3, 128, 500),
    duneEast('flyer', 18, 30, 700),
  ],
  [
    duneWest('runner', 46, 22),
    duneWest('drummer', 4, 144, 150),
    duneEast('ogre', 6, 150, 200),
    duneEast('ghost', 15, 32, 300),
    duneWest('saboteur', 10, 46, 400),
    duneEast('shaman', 6, 90, 300),
  ],
  [
    duneEast('armored', 18, 70),
    duneEast('drummer', 4, 142, 200),
    duneWest('sand_worm', 14, 108, 200),
    duneWest('flyer', 30, 28, 400),
    duneEast('necromancer', 4, 122, 500),
  ],
  [
    duneWest('berserker', 13, 84),
    duneEast('skeleton', 34, 26, 200),
    duneWest('drummer', 4, 138, 300),
    duneEast('saboteur', 12, 42, 300),
    duneWest('big_zombie', 8, 102, 400),
  ],
  [
    duneEast('sand_worm', 13, 104),
    duneWest('ghost', 18, 28, 200),
    duneWest('ogre', 5, 140, 300),
    duneEast('drummer', 5, 136, 300),
    duneEast('runner', 38, 20, 500),
    duneWest('necromancer', 4, 116, 400),
  ],
  // 40: two bosses down each road.
  [
    duneWest('boss', 2, 1000, 100),
    duneEast('boss', 2, 1000, 600),
    duneEast('sand_worm', 11, 100, 300),
    duneWest('drummer', 5, 132, 300),
    duneEast('berserker', 10, 78, 400),
    duneWest('saboteur', 11, 38, 400),
    duneEast('shaman', 7, 78, 300),
    duneWest('flyer', 20, 26, 800),
  ],
  [
    duneEast('soldier', 60, 20),
    duneWest('sand_worm', 14, 96, 200),
    duneEast('drummer', 5, 128, 200),
    duneWest('necromancer', 5, 108, 300),
    duneWest('saboteur', 13, 36, 400),
    duneEast('big_zombie', 10, 94, 300),
  ],
  [
    duneWest('runner', 54, 20),
    duneEast('berserker', 15, 72, 200),
    duneWest('drummer', 5, 126, 150),
    duneEast('ghost', 20, 24, 300),
    duneWest('armored', 19, 60, 400),
  ],
  [
    duneEast('ogre', 8, 130),
    duneWest('skeleton', 43, 22, 200),
    duneWest('sand_worm', 13, 92, 300),
    duneEast('drummer', 5, 122, 300),
    duneEast('flyer', 36, 24, 400),
    duneWest('shaman', 9, 70, 300),
  ],
  [
    duneWest('sand_worm', 18, 88),
    duneEast('saboteur', 15, 34, 200),
    duneEast('berserker', 13, 64, 300),
    duneWest('drummer', 6, 120, 300),
    duneEast('necromancer', 5, 100, 400),
    duneWest('ghost', 19, 24, 500),
  ],
  // 45: five bosses between the two roads.
  [
    duneEast('boss', 3, 900, 100),
    duneWest('boss', 2, 1000, 500),
    duneWest('sand_worm', 13, 84, 300),
    duneEast('drummer', 6, 120, 300),
    duneWest('berserker', 11, 64, 400),
    duneEast('ghost', 17, 24, 400),
    duneWest('saboteur', 13, 34, 300),
    duneEast('skeleton', 25, 20, 700),
  ],
  // 46: the siege: six bosses and everything the desert hides, down both roads.
  [
    duneWest('boss', 3, 1000, 300),
    duneEast('boss', 3, 1000, 800),
    duneWest('sand_worm', 10, 82, 200),
    duneEast('sand_worm', 10, 82, 300),
    duneWest('drummer', 4, 120, 300),
    duneEast('drummer', 4, 120, 400),
    duneEast('berserker', 9, 64, 300),
    duneWest('ghost', 13, 24, 400),
    duneWest('necromancer', 4, 100, 500),
    duneEast('saboteur', 11, 34, 400),
    duneWest('ogre', 4, 122, 600),
    duneEast('shaman', 6, 70, 500),
    duneWest('flyer', 20, 24, 900),
    duneEast('runner', 26, 20, 1200),
  ],
];

/**
 * What the cursed dunes add to endless mode: every enemy with a trait up to the
 * fallen citadel's, their own worms and drummers, and bosses of their own
 * between the shared ones. The groups take turns on the two roads.
 */
export const cursedDunesEndless: readonly EndlessGroup[] = [
  { ...endlessSkeletons, countPerWave: 0.8 },
  { ...endlessShamans, countPerWave: 0.25 },
  { ...endlessArmored, countPerWave: 0.4 },
  { ...endlessBigZombies, countPerWave: 0.3 },
  { ...endlessOgres, countPerWave: 0.2 },
  endless({
    enemy: 'ghost',
    fromWave: 5,
    baseCount: 2,
    countPerWave: 0.5,
    intervalTicks: 90,
    intervalDropPerWave: 2,
    minIntervalTicks: 28,
    delayTicks: 250,
  }),
  endless({
    enemy: 'berserker',
    fromWave: 9,
    everyWaves: 2,
    baseCount: 1,
    countPerWave: 0.3,
    intervalTicks: 200,
    intervalDropPerWave: 3,
    minIntervalTicks: 90,
    delayTicks: 400,
  }),
  endless({
    enemy: 'necromancer',
    fromWave: 8,
    baseCount: 1,
    countPerWave: 0.13,
    intervalTicks: 230,
    intervalDropPerWave: 3,
    minIntervalTicks: 85,
    delayTicks: 450,
  }),
  endless({
    enemy: 'saboteur',
    fromWave: 11,
    baseCount: 1,
    countPerWave: 0.22,
    intervalTicks: 105,
    intervalDropPerWave: 2,
    minIntervalTicks: 36,
    delayTicks: 300,
  }),
  endless({
    enemy: 'sand_worm',
    fromWave: 6,
    baseCount: 1,
    countPerWave: 0.35,
    intervalTicks: 200,
    intervalDropPerWave: 3,
    minIntervalTicks: 75,
    delayTicks: 200,
  }),
  endless({
    enemy: 'drummer',
    fromWave: 8,
    baseCount: 1,
    countPerWave: 0.15,
    intervalTicks: 240,
    intervalDropPerWave: 3,
    minIntervalTicks: 110,
    delayTicks: 300,
  }),
  // From wave 27, every fifth wave: between the shared bosses on waves 25, 30, 35...
  { ...endlessBosses, fromWave: 26, baseCount: 1, countPerWave: 0.1, intervalTicks: 600, minIntervalTicks: 600, delayTicks: 900 },
];

/** Groups through the two gates of the withered woods, whose roads cross at the clearing. */
const woodsWest = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 0);
const woodsNorth = (enemy: string, count: number, intervalTicks: number, delayTicks = 0) =>
  group(enemy, count, intervalTicks, delayTicks, 1);

/**
 * Bosque Marchito: two gates whose roads cross. Every enemy of the dunes, the
 * forest troll from wave 7 and the swamp witch from wave 9, bosses every fifth
 * wave, and a siege through both gates to end it. Waves 4 to 20 are kept thin,
 * because there are two gates to hold with little gold, and so are the ghosts
 * from wave 24 on, which slip past until something that reveals them is near.
 */
export const witheredWoodsWaves: readonly Wave[] = [
  [woodsWest('soldier', 6, 90)],
  [woodsNorth('soldier', 5, 80), woodsWest('soldier', 4, 80, 200)],
  [woodsWest('soldier', 6, 64), woodsNorth('runner', 5, 44, 300)],
  [woodsNorth('soldier', 6, 76), woodsWest('skeleton', 3, 100, 200)],
  [woodsNorth('soldier', 6, 78), woodsWest('runner', 4, 58, 300), woodsWest('soldier', 2, 88, 500)],
  [
    woodsNorth('skeleton', 4, 82),
    woodsWest('soldier', 6, 68, 100),
    woodsWest('shaman', 1, 0, 300),
    woodsNorth('flyer', 2, 76, 400),
  ],
  // 7: the first forest troll, behind soldiers.
  [
    woodsWest('soldier', 8, 60),
    woodsWest('forest_troll', 1, 0, 250),
    woodsNorth('runner', 6, 50, 200),
    woodsNorth('soldier', 4, 70, 100),
  ],
  [
    woodsNorth('big_zombie', 1, 0),
    woodsWest('ghost', 2, 112, 200),
    woodsNorth('soldier', 6, 62, 100),
    woodsWest('sand_worm', 1, 0, 300),
    woodsNorth('flyer', 3, 76, 500),
  ],
  // 9: the first swamp witch, on her way to the heroes at the clearing.
  [
    woodsWest('soldier', 8, 58),
    woodsNorth('swamp_witch', 1, 0, 200),
    woodsNorth('soldier', 6, 62),
    woodsWest('berserker', 2, 220, 300),
  ],
  // 10: first boss, through the north gate.
  [
    woodsNorth('boss', 1, 0, 300),
    woodsWest('soldier', 10, 66),
    woodsWest('forest_troll', 1, 0, 200),
    woodsNorth('ghost', 3, 80, 300),
    woodsNorth('swamp_witch', 1, 0, 500),
    woodsWest('flyer', 5, 62, 800),
  ],
  [
    woodsWest('skeleton', 8, 66),
    woodsNorth('saboteur', 2, 138, 200),
    woodsNorth('forest_troll', 2, 208, 300),
    woodsWest('drummer', 1, 0, 200),
    woodsNorth('runner', 10, 46, 400),
  ],
  [
    woodsNorth('armored', 4, 148),
    woodsWest('swamp_witch', 1, 0, 200),
    woodsWest('soldier', 12, 62, 100),
    woodsNorth('necromancer', 1, 0, 300),
    woodsWest('big_zombie', 2, 168, 300),
    woodsNorth('flyer', 6, 60, 400),
  ],
  [
    woodsWest('berserker', 2, 210),
    woodsNorth('sand_worm', 2, 180, 200),
    woodsNorth('drummer', 1, 0, 300),
    woodsWest('ghost', 4, 76, 300),
    woodsNorth('saboteur', 2, 108, 400),
  ],
  [
    woodsNorth('ogre', 1, 0),
    woodsWest('forest_troll', 2, 248, 200),
    woodsNorth('soldier', 14, 60, 100),
    woodsWest('shaman', 2, 188, 300),
    woodsWest('flyer', 9, 58, 400),
    woodsNorth('swamp_witch', 1, 0, 400),
  ],
  // 15: a boss through each gate.
  [
    woodsWest('boss', 1, 0, 200),
    woodsNorth('boss', 1, 0, 800),
    woodsNorth('forest_troll', 2, 196, 300),
    woodsWest('skeleton', 8, 60, 100),
    woodsWest('swamp_witch', 2, 202, 300),
    woodsNorth('ghost', 4, 70, 400),
    woodsWest('saboteur', 2, 106, 500),
  ],
  [
    woodsNorth('big_zombie', 3, 198),
    woodsWest('runner', 14, 42, 200),
    woodsWest('drummer', 2, 208, 100),
    woodsNorth('shaman', 2, 182, 300),
    woodsWest('forest_troll', 2, 192, 300),
    woodsNorth('saboteur', 3, 102, 400),
  ],
  [
    woodsWest('soldier', 19, 56),
    woodsNorth('berserker', 2, 192, 200),
    woodsWest('necromancer', 2, 186, 300),
    woodsNorth('swamp_witch', 2, 196, 300),
    woodsWest('sand_worm', 3, 210, 400),
  ],
  [
    woodsNorth('ghost', 7, 68),
    woodsWest('forest_troll', 3, 232, 200),
    woodsNorth('skeleton', 11, 56, 300),
    woodsWest('saboteur', 3, 98, 300),
    woodsNorth('drummer', 2, 202, 400),
  ],
  [
    woodsWest('armored', 6, 130),
    woodsNorth('forest_troll', 2, 230, 200),
    woodsWest('swamp_witch', 2, 190, 300),
    woodsNorth('flyer', 12, 52, 300),
    woodsWest('ogre', 1, 0, 400),
    woodsNorth('necromancer', 2, 180, 400),
  ],
  // 20: two bosses through the north gate.
  [
    woodsNorth('boss', 2, 800, 300),
    woodsWest('forest_troll', 3, 226, 200),
    woodsWest('berserker', 3, 180, 300),
    woodsNorth('ghost', 5, 66, 100),
    woodsNorth('swamp_witch', 2, 186, 400),
    woodsWest('saboteur', 3, 92, 400),
    woodsWest('flyer', 9, 52, 700),
  ],
  [
    woodsWest('big_zombie', 5, 146),
    woodsNorth('soldier', 27, 40),
    woodsNorth('drummer', 2, 192, 200),
    woodsWest('shaman', 4, 132, 300),
    woodsNorth('forest_troll', 3, 176, 300),
    woodsWest('ghost', 7, 50, 400),
  ],
  [
    woodsNorth('sand_worm', 6, 154),
    woodsWest('skeleton', 19, 42, 200),
    woodsWest('swamp_witch', 2, 180, 300),
    woodsNorth('saboteur', 6, 70, 300),
    woodsWest('necromancer', 2, 170, 400),
  ],
  [
    woodsWest('berserker', 6, 134),
    woodsNorth('forest_troll', 4, 172, 200),
    woodsNorth('runner', 23, 30, 400),
    woodsWest('drummer', 2, 186, 200),
    woodsWest('flyer', 16, 40, 400),
    woodsNorth('swamp_witch', 2, 176, 300),
  ],
  [
    woodsNorth('ogre', 3, 182),
    woodsWest('ghost', 7, 76, 200),
    woodsWest('forest_troll', 4, 168, 300),
    woodsNorth('shaman', 5, 122, 300),
    woodsWest('saboteur', 6, 66, 400),
    woodsNorth('necromancer', 2, 164, 400),
  ],
  // 25: a boss through each gate.
  [
    woodsWest('boss', 1, 0, 100),
    woodsNorth('boss', 1, 0, 700),
    woodsWest('forest_troll', 5, 164, 300),
    woodsNorth('berserker', 5, 128, 300),
    woodsNorth('swamp_witch', 2, 170, 400),
    woodsWest('sand_worm', 5, 144, 200),
    woodsNorth('saboteur', 5, 64, 400),
    woodsWest('flyer', 14, 38, 700),
  ],
  [
    woodsNorth('skeleton', 25, 38),
    woodsWest('big_zombie', 6, 132, 200),
    woodsWest('swamp_witch', 3, 166, 300),
    woodsNorth('ghost', 6, 74, 300),
    woodsNorth('drummer', 3, 176, 400),
    woodsWest('saboteur', 7, 64, 400),
  ],
  [
    woodsWest('forest_troll', 7, 160),
    woodsNorth('armored', 12, 88, 200),
    woodsNorth('shaman', 5, 114, 300),
    woodsWest('necromancer', 3, 154, 300),
    woodsNorth('flyer', 20, 36, 400),
  ],
  [
    woodsNorth('berserker', 8, 118),
    woodsWest('sand_worm', 8, 136, 200),
    woodsWest('drummer', 3, 170, 200),
    woodsNorth('swamp_witch', 3, 160, 300),
    woodsWest('ghost', 7, 70, 400),
    woodsNorth('saboteur', 7, 60, 400),
  ],
  [
    woodsWest('soldier', 42, 32),
    woodsNorth('forest_troll', 7, 152, 200),
    woodsWest('ogre', 3, 168, 300),
    woodsNorth('necromancer', 3, 148, 400),
    woodsWest('swamp_witch', 3, 158, 400),
    woodsNorth('runner', 27, 26, 500),
  ],
  // 30: three bosses between the two gates.
  [
    woodsNorth('boss', 2, 900, 200),
    woodsWest('boss', 1, 0, 600),
    woodsWest('forest_troll', 6, 150, 300),
    woodsNorth('ghost', 7, 66, 200),
    woodsWest('berserker', 6, 112, 400),
    woodsNorth('swamp_witch', 3, 154, 400),
    woodsWest('saboteur', 6, 56, 400),
    woodsNorth('flyer', 16, 34, 700),
  ],
  [
    woodsWest('big_zombie', 9, 120),
    woodsNorth('sand_worm', 9, 128, 200),
    woodsWest('shaman', 6, 104, 300),
    woodsNorth('drummer', 4, 160, 300),
    woodsNorth('skeleton', 25, 32, 400),
    woodsWest('necromancer', 3, 140, 400),
  ],
  [
    woodsNorth('forest_troll', 9, 144),
    woodsWest('ghost', 9, 60, 200),
    woodsWest('swamp_witch', 4, 148, 300),
    woodsNorth('saboteur', 9, 52, 300),
    woodsWest('flyer', 23, 32, 400),
  ],
  [
    woodsWest('berserker', 11, 102),
    woodsNorth('armored', 15, 78, 200),
    woodsNorth('swamp_witch', 3, 144, 300),
    woodsWest('drummer', 3, 154, 200),
    woodsWest('forest_troll', 6, 140, 300),
    woodsNorth('necromancer', 3, 134, 500),
  ],
  [
    woodsNorth('ogre', 5, 154),
    woodsWest('skeleton', 31, 30, 200),
    woodsWest('sand_worm', 9, 118, 300),
    woodsNorth('shaman', 6, 94, 300),
    woodsNorth('ghost', 8, 56, 400),
    woodsWest('saboteur', 10, 48, 400),
  ],
  // 35: three bosses between the two gates.
  [
    woodsWest('boss', 2, 900, 100),
    woodsNorth('boss', 1, 0, 700),
    woodsNorth('forest_troll', 7, 136, 300),
    woodsWest('swamp_witch', 4, 138, 300),
    woodsNorth('berserker', 8, 94, 400),
    woodsWest('ghost', 6, 54, 400),
    woodsNorth('necromancer', 3, 128, 500),
    woodsWest('flyer', 18, 30, 700),
  ],
  [
    woodsNorth('runner', 43, 22),
    woodsWest('forest_troll', 9, 132, 200),
    woodsNorth('drummer', 4, 144, 150),
    woodsWest('swamp_witch', 4, 134, 300),
    woodsNorth('big_zombie', 9, 106, 400),
    woodsWest('saboteur', 10, 46, 400),
  ],
  [
    woodsWest('ghost', 12, 50),
    woodsNorth('sand_worm', 13, 108, 200),
    woodsWest('ogre', 5, 146, 300),
    woodsNorth('swamp_witch', 4, 132, 400),
    woodsWest('necromancer', 4, 122, 400),
    woodsNorth('flyer', 30, 28, 400),
  ],
  [
    woodsNorth('berserker', 13, 84),
    woodsWest('armored', 17, 68, 200),
    woodsWest('shaman', 8, 84, 300),
    woodsNorth('forest_troll', 9, 126, 300),
    woodsNorth('saboteur', 12, 42, 400),
    woodsWest('drummer', 4, 138, 200),
  ],
  [
    woodsWest('forest_troll', 12, 124),
    woodsNorth('skeleton', 37, 24, 200),
    woodsNorth('swamp_witch', 5, 126, 300),
    woodsWest('sand_worm', 10, 104, 400),
    woodsNorth('necromancer', 4, 116, 400),
  ],
  // 40: two bosses through each gate.
  [
    woodsNorth('boss', 2, 1000, 100),
    woodsWest('boss', 2, 1000, 600),
    woodsWest('forest_troll', 8, 120, 300),
    woodsNorth('ghost', 10, 46, 300),
    woodsWest('swamp_witch', 5, 122, 400),
    woodsNorth('berserker', 10, 78, 400),
    woodsWest('saboteur', 11, 38, 400),
    woodsNorth('flyer', 20, 26, 800),
  ],
  [
    woodsWest('big_zombie', 13, 94),
    woodsNorth('forest_troll', 10, 116, 200),
    woodsNorth('shaman', 9, 76, 300),
    woodsWest('drummer', 5, 128, 200),
    woodsWest('ghost', 11, 44, 400),
    woodsNorth('saboteur', 13, 36, 400),
  ],
  [
    woodsNorth('ogre', 8, 132),
    woodsWest('berserker', 13, 72, 200),
    woodsWest('swamp_witch', 5, 116, 300),
    woodsNorth('necromancer', 5, 106, 400),
    woodsWest('runner', 46, 20, 500),
    woodsNorth('sand_worm', 11, 94, 300),
  ],
  [
    woodsWest('forest_troll', 14, 112),
    woodsNorth('ghost', 13, 40, 200),
    woodsNorth('drummer', 5, 122, 200),
    woodsWest('shaman', 9, 70, 300),
    woodsNorth('flyer', 36, 24, 400),
    woodsWest('skeleton', 35, 22, 500),
  ],
  [
    woodsNorth('sand_worm', 15, 88),
    woodsWest('armored', 23, 60, 200),
    woodsNorth('swamp_witch', 6, 110, 300),
    woodsWest('saboteur', 14, 34, 300),
    woodsNorth('berserker', 12, 64, 400),
    woodsWest('necromancer', 5, 100, 500),
  ],
  // 45: five bosses between the two gates.
  [
    woodsWest('boss', 3, 900, 100),
    woodsNorth('boss', 2, 1000, 500),
    woodsNorth('forest_troll', 11, 104, 300),
    woodsWest('swamp_witch', 6, 110, 300),
    woodsWest('berserker', 12, 64, 400),
    woodsNorth('saboteur', 13, 34, 400),
    woodsWest('ghost', 10, 40, 400),
    woodsNorth('shaman', 8, 70, 500),
  ],
  [
    woodsNorth('big_zombie', 15, 90),
    woodsWest('forest_troll', 12, 102, 200),
    woodsNorth('skeleton', 43, 20, 200),
    woodsWest('swamp_witch', 6, 110, 300),
    woodsNorth('necromancer', 6, 100, 400),
    woodsWest('drummer', 6, 120, 300),
  ],
  [
    woodsWest('berserker', 18, 64),
    woodsNorth('ogre', 9, 120, 200),
    woodsWest('ghost', 14, 40, 300),
    woodsNorth('swamp_witch', 6, 110, 300),
    woodsWest('sand_worm', 13, 80, 400),
    woodsNorth('flyer', 41, 24, 500),
  ],
  // 48: the siege: six bosses and the whole forest behind them, through both gates.
  [
    woodsNorth('boss', 3, 1000, 300),
    woodsWest('boss', 3, 1000, 800),
    woodsWest('forest_troll', 9, 96, 200),
    woodsNorth('forest_troll', 9, 96, 300),
    woodsWest('swamp_witch', 5, 110, 300),
    woodsNorth('swamp_witch', 5, 110, 400),
    woodsNorth('berserker', 10, 64, 300),
    woodsWest('ghost', 9, 40, 400),
    woodsNorth('sand_worm', 8, 80, 500),
    woodsWest('drummer', 5, 120, 300),
    woodsWest('necromancer', 5, 100, 500),
    woodsNorth('saboteur', 12, 34, 400),
    woodsNorth('ogre', 4, 120, 600),
    woodsWest('shaman', 7, 70, 500),
    woodsWest('flyer', 21, 24, 900),
    woodsNorth('skeleton', 23, 20, 1200),
  ],
];

/**
 * What the withered woods add to endless mode: the crowd of the dunes, their own
 * trolls and witches, and bosses of their own between the shared ones.
 * It starts later than theirs, for with two gates the towers take longer to grow.
 */
export const witheredWoodsEndless: readonly EndlessGroup[] = [
  { ...endlessSkeletons, countPerWave: 0.8 },
  { ...endlessShamans, countPerWave: 0.25 },
  { ...endlessArmored, countPerWave: 0.4 },
  { ...endlessBigZombies, fromWave: 9, countPerWave: 0.3 },
  { ...endlessOgres, countPerWave: 0.2 },
  endless({
    enemy: 'ghost',
    fromWave: 5,
    baseCount: 2,
    countPerWave: 0.5,
    intervalTicks: 90,
    intervalDropPerWave: 2,
    minIntervalTicks: 28,
    delayTicks: 250,
  }),
  endless({
    enemy: 'berserker',
    fromWave: 11,
    everyWaves: 2,
    baseCount: 1,
    countPerWave: 0.3,
    intervalTicks: 200,
    intervalDropPerWave: 3,
    minIntervalTicks: 90,
    delayTicks: 400,
  }),
  endless({
    enemy: 'necromancer',
    fromWave: 10,
    baseCount: 1,
    countPerWave: 0.13,
    intervalTicks: 230,
    intervalDropPerWave: 3,
    minIntervalTicks: 85,
    delayTicks: 450,
  }),
  endless({
    enemy: 'saboteur',
    fromWave: 11,
    baseCount: 1,
    countPerWave: 0.22,
    intervalTicks: 105,
    intervalDropPerWave: 2,
    minIntervalTicks: 36,
    delayTicks: 300,
  }),
  endless({
    enemy: 'sand_worm',
    fromWave: 10,
    baseCount: 1,
    countPerWave: 0.2,
    intervalTicks: 200,
    intervalDropPerWave: 3,
    minIntervalTicks: 75,
    delayTicks: 200,
  }),
  endless({
    enemy: 'drummer',
    fromWave: 12,
    baseCount: 1,
    countPerWave: 0.1,
    intervalTicks: 240,
    intervalDropPerWave: 3,
    minIntervalTicks: 110,
    delayTicks: 300,
  }),
  endless({
    enemy: 'forest_troll',
    fromWave: 8,
    baseCount: 1,
    countPerWave: 0.25,
    intervalTicks: 220,
    intervalDropPerWave: 3,
    minIntervalTicks: 90,
    delayTicks: 250,
  }),
  endless({
    enemy: 'swamp_witch',
    fromWave: 10,
    baseCount: 1,
    countPerWave: 0.13,
    intervalTicks: 240,
    intervalDropPerWave: 3,
    minIntervalTicks: 100,
    delayTicks: 350,
  }),
  // From wave 27, every fifth wave: between the shared bosses on waves 25, 30, 35...
  { ...endlessBosses, fromWave: 26, baseCount: 1, countPerWave: 0.1, intervalTicks: 600, minIntervalTicks: 600, delayTicks: 900 },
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

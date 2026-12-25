import type { AbilityZone, Level } from '../core/simulation';
import { findTalent } from '../data/talents';

/** What each rank of a hero adds, as a fraction of its base values. */
export const RANK_BONUS = {
  damage: 0.1,
  health: 0.1,
  /** Shaved off every ability cooldown. */
  cooldown: 0.07,
};

/**
 * The level with the player's permanent hero upgrades applied. `ranks` maps a
 * hero type to its rank. The level passed in is left untouched.
 */
export function applyHeroRanks(level: Level, ranks: Readonly<Record<string, number>>): Level {
  const heroTypes = Object.fromEntries(
    Object.entries(level.heroTypes).map(([type, hero]) => {
      const rank = ranks[type] ?? 0;
      if (rank <= 0) return [type, hero];

      const damage = 1 + rank * RANK_BONUS.damage;
      const cooldown = 1 - rank * RANK_BONUS.cooldown;
      return [
        type,
        {
          ...hero,
          damage: hero.damage * damage,
          maxHp: Math.round(hero.maxHp * (1 + rank * RANK_BONUS.health)),
          abilities: hero.abilities.map((ability) => ({
            ...ability,
            damage: ability.damage * damage,
            cooldownTicks: Math.round(ability.cooldownTicks * cooldown),
            zone: ability.zone && strongerZone(ability.zone, damage),
          })),
        },
      ];
    }),
  );
  return { ...level, heroTypes };
}

function strongerZone(zone: AbilityZone, times: number): AbilityZone {
  const stronger = { ...zone, damage: zone.damage * times };
  return zone.burn ? { ...stronger, burn: { ...zone.burn, damage: zone.burn.damage * times } } : stronger;
}

/**
 * The level with the talents the player chose, by hero type. Goes before the
 * ranks, so they strengthen what a talent adds. One nobody has is ignored. The
 * level passed in is left untouched, and given back as it is without talents.
 */
export function applyHeroTalents(level: Level, talents: Readonly<Record<string, string>>): Level {
  const heroTypes = { ...level.heroTypes };
  let changed = false;
  for (const [type, id] of Object.entries(talents)) {
    const talent = findTalent(type, id);
    if (!talent || !Object.hasOwn(heroTypes, type)) continue;
    heroTypes[type] = talent.apply(heroTypes[type]);
    changed = true;
  }
  return changed ? { ...level, heroTypes } : level;
}

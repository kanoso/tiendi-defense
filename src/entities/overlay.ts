import type Phaser from 'phaser';
import type { Point } from '../core/path';
import {
  heroMaxHp,
  isAlive,
  isBurning,
  isCursed,
  isMoving,
  isTowerWorking,
  isUnderground,
  respawnTicksOf,
  towerStats,
  type GameState,
  type Hero,
  type Level,
  type Shot,
} from '../core/simulation';
import {
  BRANCH_STYLE,
  CURSE_COLOR,
  ENEMY_STYLE,
  HEAL_COLOR,
  HERO_RADIUS,
  HERO_SCALE,
  HERO_STYLE,
  LIGHTNING_COLOR,
  SELECTION_COLOR,
  SHOT_COLOR,
  SHOT_VISIBLE_TICKS,
  SLOW_COLOR,
  SPLASH_COLOR,
  STUN_COLOR,
  TOWER_FOOT,
} from './styles';
import { drawCastEffect, drawZone, type CastEffect } from './abilityEffects';
import { drawEnemyEffect, isGroundEffect, SHIELD_BUBBLE_MARGIN, SHIELD_COLOR, type EnemyEffect } from './enemyEffects';
import { isInView, revealRings, sabotageSparks } from './enemyLooks';
import {
  chainLineAlpha,
  heroShotBolt,
  shotBoltAlpha,
  towerFxKey,
  towerShotDrawn,
  towerShotFx,
  towerShotLine,
  towerShotRingOnly,
  towerShotShadows,
  towerSplashRing,
} from './heroFx';
import { flameTongues } from './structureLooks';
import { drawDisc } from './disc';
import { BLESSING_COLOR, drawBlessingMotes } from './talentLooks';
import { drawHealthBar } from './healthBar';
import { headRise, UNIT_SHEETS } from './units';

type Graphics = Phaser.GameObjects.Graphics;

/** Lightning stays a little longer than a shot, so its jumps can be followed. */
const ZIGZAG_KINKS = 5;

/** A hero's ability (by its index on the hero) waiting for a spot to land on. */
export interface Aim {
  heroId: number;
  ability: number;
}

export interface OverlayView {
  game: GameState;
  level: Level;
  selectedHeroId: number | null;
  /** Slot whose tower menu is open, to show that tower's range. */
  menuSlot: number | null;
  /** Targeted ability being aimed, if any. */
  aim: Aim | null;
  /** Abilities cast a moment ago, still playing their effect. */
  castEffects: readonly CastEffect[];
  /** Hero types whose attack plays as a sprite effect instead of being drawn here. */
  spriteShotTypes: ReadonlySet<string>;
  /** Towers whose shot plays as a sprite effect, by `towerFxKey`. */
  spriteTowerShots: ReadonlySet<string>;
  /** Hero types whose heal on an ally plays as a sprite effect: only a thin line to the ally is drawn here. */
  spriteHealTypes: ReadonlySet<string>;
  /** Shamans' heals a moment ago, still playing. Zombies bursting are drawn by the scene, under the units. */
  enemyEffects: readonly EnemyEffect[];
  pointer: Point;
  /** Where the middle of each enemy's body is drawn this frame, by enemy id. */
  enemyPositions: ReadonlyMap<number, Point>;
  /** The part of the world on screen: shield bubbles are only drawn there. */
  worldView: { x: number; y: number; width: number; height: number };
}

/**
 * Redraws everything that changes every frame and has no sprite of its own:
 * zones, bursts, aiming, ranges, shots, heals, status rings and health bars.
 */
export function drawOverlay(g: Graphics, view: OverlayView): void {
  g.clear();
  drawZones(g, view);
  drawAbilityCasts(g, view);
  // Bursts have their own layer, under the units (see `BURST_DEPTH`).
  for (const effect of view.enemyEffects) {
    if (!isGroundEffect(effect.kind)) drawEnemyEffect(g, effect, view.game.tick);
  }
  drawRevealRings(g, view);
  drawSabotagedTowers(g, view);
  drawTargeting(g, view);
  drawTowerMarks(g, view);
  drawBlessingMotes(g, view.game, view.level, TOWER_FOOT);
  drawHeroMarks(g, view);
  drawEnemyMarks(g, view);
}

/** How high over its slot a tower's roof is, roughly, where the sparks fly. */
const TOWER_TOP_RISE = 34;
const SPARK_COLOR = 0xffd86b;
const SMOKE_COLOR = 0x3a3836;

/** Smoke and sparks over every tower a saboteur put out of action. */
function drawSabotagedTowers(g: Graphics, { game, level }: OverlayView): void {
  for (const tower of game.towers) {
    if (isTowerWorking(tower)) continue;
    const slot = level.buildSlots[tower.slot];
    const top = slot.y - TOWER_TOP_RISE;
    const drift = (game.tick % 40) / 40;
    g.fillStyle(SMOKE_COLOR, 0.45 * (1 - drift));
    g.fillCircle(slot.x + 4, top - 6 - drift * 14, 7 + drift * 6);
    g.fillStyle(SPARK_COLOR, 1);
    for (const spark of sabotageSparks(game.tick, tower.id)) g.fillRect(slot.x + spark.dx - 1, top + spark.dy - 1, 3, 3);
  }
}

/** The color of the rings where ghosts show to the towers. */
const REVEAL_COLOR = 0xc9a6ff;

/** Faint rings where ghosts show to the towers, only while a ghost is on the road. */
function drawRevealRings(g: Graphics, { game, level }: OverlayView): void {
  for (const ring of revealRings(game, level)) {
    g.fillStyle(REVEAL_COLOR, 0.05);
    g.fillCircle(ring.x, ring.y, ring.radius);
    g.lineStyle(1, REVEAL_COLOR, 0.35);
    g.strokeCircle(ring.x, ring.y, ring.radius);
  }
}

function drawZones(g: Graphics, { game }: OverlayView): void {
  for (const zone of game.zones) drawZone(g, zone, game.tick);
}

function drawAbilityCasts(g: Graphics, { game, castEffects }: OverlayView): void {
  for (const effect of castEffects) drawCastEffect(g, effect, game.tick);
}

/** While aiming: the hero's cast range and the area under the pointer. */
function drawTargeting(g: Graphics, { game, level, aim, pointer }: OverlayView): void {
  if (!aim) return;
  const hero = game.heroes.find((candidate) => candidate.id === aim.heroId);
  const ability = hero && level.heroTypes[hero.type].abilities[aim.ability];
  if (!hero || !ability) return;

  g.lineStyle(2, 0xffffff, 0.5);
  g.strokeCircle(hero.x, hero.y, ability.castRange);

  // Same pull-back the simulation applies, so the preview matches the result.
  const dx = pointer.x - hero.x;
  const dy = pointer.y - hero.y;
  const reach = Math.hypot(dx, dy);
  const scale = reach > ability.castRange ? ability.castRange / reach : 1;
  const x = hero.x + dx * scale;
  const y = hero.y + dy * scale;
  g.fillStyle(HERO_STYLE[hero.type].color, 0.3);
  g.fillCircle(x, y, ability.radius);
  g.lineStyle(2, 0xffffff, 0.9);
  g.strokeCircle(x, y, ability.radius);
}

function drawTowerMarks(g: Graphics, { game, level, menuSlot, spriteTowerShots }: OverlayView): void {
  for (const tower of game.towers) {
    const origin = level.buildSlots[tower.slot];
    const stats = towerStats(level, tower);
    if (tower.slot === menuSlot) drawRange(g, origin, stats.range);
    // A shot played as a sprite is not drawn too, unless its line is kept under the sprites (a chain),
    // nor one shown by its ring alone (see `drawSplashRings`). The marks on what it slowed,
    // froze or stunned still are.
    if (towerShotRingOnly(tower.type, tower.branch)) continue;
    const drawn = towerShotDrawn(tower.type);
    if (drawn === 'flames') {
      drawFlames(g, game, origin, tower.lastShot, stats.splashRadius, tower.branch !== null && BRANCH_STYLE[tower.branch]?.tar === true);
      continue;
    }
    // A shake of the ground goes under the units, with the other rings (see `drawSplashRings`).
    if (drawn === 'quake') continue;
    const sprite = spriteTowerShots.has(towerFxKey(tower.type, tower.branch));
    if (!sprite || towerShotLine(tower.type, tower.branch)) drawTowerShot(g, game, origin, tower.lastShot, stats);
  }
}

/** A cannonball's shadow on the grass: it shows the lob is in the air, off the floor. */
const SHADOW_COLOR = 0x10140d;

/**
 * The faint ring of real blast area under a tower's blast sprite, or alone for a shot
 * shown only by it (Ventisca), and the shadow of a lobbed ball while it flies.
 * It goes on the burst layer, under the units and sprites.
 */
export function drawSplashRings(g: Graphics, { game, level, spriteTowerShots }: SplashRingView): void {
  for (const tower of game.towers) {
    const shot = tower.lastShot;
    if (!shot) continue;
    if (towerShotDrawn(tower.type) === 'quake') {
      drawQuake(g, game, shot, towerStats(level, tower).range);
      continue;
    }
    const ringOnly = towerShotRingOnly(tower.type, tower.branch);
    if (!ringOnly && !spriteTowerShots.has(towerFxKey(tower.type, tower.branch))) continue;
    const stats = towerStats(level, tower);
    const age = game.tick - shot.tick;
    const origin = level.buildSlots[tower.slot];
    for (const shadow of towerShotShadows(towerShotFx(tower.type, tower.branch), origin, shot, age)) {
      g.fillStyle(SHADOW_COLOR, shadow.alpha);
      g.fillEllipse(Math.round(shadow.x), Math.round(shadow.y), shadow.width, shadow.height);
    }
    const ring = towerSplashRing(tower.type, tower.branch, stats.splashRadius, age);
    if (!ring) continue;
    // Ice that slows a whole area rings it in the slow color, like its drawn shot did.
    const color = stats.slowTicks > 0 ? SLOW_COLOR : SPLASH_COLOR;
    g.fillStyle(color, ring.alpha);
    g.fillCircle(shot.x, shot.y, ring.radius);
    g.lineStyle(1, color, ring.alpha * 2);
    g.strokeCircle(shot.x, shot.y, ring.radius);
  }
}

export type SplashRingView = Pick<OverlayView, 'game' | 'level' | 'spriteTowerShots'>;

function drawTowerShot(
  g: Graphics,
  game: GameState,
  origin: Point,
  shot: Shot | null,
  stats: ReturnType<typeof towerStats>,
): void {
  if ((stats.chainJumps ?? 0) > 0) {
    drawLightning(g, game, origin, shot);
  } else if ((stats.targets ?? 1) > 1) {
    drawVolley(g, game, origin, shot, stats.splashRadius);
  } else {
    const color = stats.slowTicks > 0 ? SLOW_COLOR : SHOT_COLOR;
    // Piercing bolts and huge blasts are drawn heavier than plain shots.
    const width = stats.damage >= 300 ? 6 : (stats.armorPierce ?? 0) > 0 ? 4 : 2;
    drawShot(g, game, origin, shot, color, stats.splashRadius, width, stats.slowTicks > 0 ? SLOW_COLOR : SPLASH_COLOR);
  }
}

/** How long a jet of flame shows, from what height of its tower it comes, and its colors from the outside in. */
const FLAME_TICKS = 16;
const FLAME_LIFT = 18;
const FLAME_PUFFS = 9;
const FLAME_COLORS = [0xd8402a, 0xff8a1f, 0xffd84a] as const;
/** Burning tar: the same fire, darker and thick with smoke. */
const TAR_COLORS = [0x3a2a3e, 0xb8461f, 0xffb02e] as const;

/** A jet of fire from the tower to what it burnt, widening as it goes, and the patch it sets alight. */
function drawFlames(g: Graphics, game: GameState, origin: Point, shot: Shot | null, splashRadius: number, tar: boolean): void {
  if (!shot) return;
  const age = game.tick - shot.tick;
  if (age < 0 || age >= FLAME_TICKS) return;
  const t = age / FLAME_TICKS;
  const from = { x: origin.x, y: origin.y - FLAME_LIFT };
  const colors = tar ? TAR_COLORS : FLAME_COLORS;
  if (splashRadius > 0) {
    g.fillStyle(colors[1], 0.28 * (1 - t));
    g.fillCircle(shot.x, shot.y, splashRadius);
  }
  colors.forEach((color, layer) => {
    g.fillStyle(color, 0.85 * (1 - t));
    for (let puff = 0; puff < FLAME_PUFFS; puff++) {
      // The front of the jet reaches its target a third of the way in; its tail follows it out.
      const along = Math.min(1, (puff + 1) / FLAME_PUFFS);
      if (along > t * 3 + 0.2 || along < t * 1.4 - 0.5) continue;
      const sway = Math.sin(puff * 2.1 + shot.tick + age * 0.6) * 4 * along;
      const size = (4 + 9 * along) * (1 - layer * 0.28);
      drawDisc(g, from.x + (shot.x - from.x) * along + sway, from.y + (shot.y - from.y) * along + sway * 0.5, size);
    }
  });
}

/** How long a shake of the ground takes to roll out to the edge of a seismic tower's range. */
const QUAKE_TICKS = 30;
const QUAKE_COLOR = 0xd9b27a;
const QUAKE_CRACK_COLOR = 0x3a2a1c;
const QUAKE_CRACKS = 9;

/** Rings of dust rolling out over the ground a seismic tower shook, and cracks that close behind them. */
function drawQuake(g: Graphics, game: GameState, shot: Shot, range: number): void {
  const age = game.tick - shot.tick;
  if (age < 0 || age >= QUAKE_TICKS) return;
  const t = age / QUAKE_TICKS;
  const reach = range * Math.sqrt(t);
  g.fillStyle(QUAKE_COLOR, 0.2 * (1 - t));
  g.fillCircle(shot.x, shot.y, reach);
  g.lineStyle(6 * (1 - t) + 1, QUAKE_COLOR, 0.9 * (1 - t));
  g.strokeCircle(shot.x, shot.y, reach);
  g.strokeCircle(shot.x, shot.y, reach * 0.65);
  g.lineStyle(3, QUAKE_CRACK_COLOR, 0.7 * (1 - t));
  for (let crack = 0; crack < QUAKE_CRACKS; crack++) {
    const angle = (crack / QUAKE_CRACKS) * Math.PI * 2 + shot.tick;
    const bend = angle + (crack % 2 === 0 ? 0.16 : -0.16);
    const middle = { x: shot.x + Math.cos(bend) * reach * 0.6, y: shot.y + Math.sin(bend) * reach * 0.6 };
    g.lineBetween(shot.x + Math.cos(angle) * reach * 0.25, shot.y + Math.sin(angle) * reach * 0.25, middle.x, middle.y);
    g.lineBetween(middle.x, middle.y, shot.x + Math.cos(angle) * reach * 0.95, shot.y + Math.sin(angle) * reach * 0.95);
  }
}

/** Tongues of fire up the body of a burning enemy, `feet` px below its middle. */
function drawBurning(g: Graphics, at: Point, feet: number, radius: number, tick: number, id: number): void {
  for (const { dx, height } of flameTongues(tick, id, radius)) {
    const base = at.y + feet;
    g.fillStyle(FLAME_COLORS[1], 0.85);
    g.fillTriangle(at.x + dx - radius * 0.35, base, at.x + dx + radius * 0.35, base, at.x + dx, base - height * 1.4);
    g.fillStyle(FLAME_COLORS[2], 0.95);
    g.fillTriangle(at.x + dx - radius * 0.18, base, at.x + dx + radius * 0.18, base, at.x + dx, base - height * 0.8);
  }
}

/** A cursed hero: a violet ring turning round it, and a crossed-out spark over its head. */
function drawCurse(g: Graphics, hero: Point, above: number, tick: number): void {
  g.lineStyle(3, CURSE_COLOR, 0.9);
  for (let arc = 0; arc < 3; arc++) {
    const start = tick / 18 + (arc * Math.PI * 2) / 3;
    g.beginPath();
    g.arc(hero.x, hero.y, HERO_RADIUS + 9, start, start + 1.3);
    g.strokePath();
  }
  const y = hero.y - above - 22;
  g.fillStyle(0x1c0f2b, 0.9);
  g.fillCircle(hero.x, y, 9);
  g.lineStyle(2, CURSE_COLOR, 1);
  g.strokeCircle(hero.x, y, 9);
  g.lineStyle(3, 0xf0dcff, 1);
  g.lineBetween(hero.x - 4, y - 4, hero.x + 4, y + 4);
  g.lineBetween(hero.x + 4, y - 4, hero.x - 4, y + 4);
}

/** One arrow for every enemy the shot struck. */
function drawVolley(g: Graphics, game: GameState, origin: Point, shot: Shot | null, splashRadius: number): void {
  if (!shot) return;
  for (const hit of shot.struck ?? [shot]) {
    drawShot(g, game, origin, { tick: shot.tick, x: hit.x, y: hit.y }, SHOT_COLOR, splashRadius);
  }
}

/** A bolt that zigzags from the tower to the first enemy, then on to each one it jumped to. */
function drawLightning(g: Graphics, game: GameState, origin: Point, shot: Shot | null): void {
  if (!shot) return;
  const age = game.tick - shot.tick;
  const fade = chainLineAlpha(age);
  if (fade <= 0) return;
  const stops: Point[] = [origin, ...(shot.struck ?? [shot])];
  for (let i = 1; i < stops.length; i++) {
    const points = zigzag(stops[i - 1], stops[i], shot.tick + i);
    g.lineStyle(5, LIGHTNING_COLOR, 0.35 * fade);
    g.strokePoints(points);
    g.lineStyle(2, 0xffffff, 0.95 * fade);
    g.strokePoints(points);
    g.fillStyle(LIGHTNING_COLOR, 0.8 * fade);
    g.fillCircle(stops[i].x, stops[i].y, 5);
  }
}

/** A jagged line from `a` to `b`. The same `seed` always gives the same shape, so it holds still on pause. */
function zigzag(a: Point, b: Point, seed: number): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const span = Math.hypot(dx, dy) || 1;
  const normal = { x: -dy / span, y: dx / span };
  const points: Point[] = [a];
  for (let i = 1; i < ZIGZAG_KINKS; i++) {
    const along = i / ZIGZAG_KINKS;
    const side = Math.sin(seed * 12.9898 + i * 78.233) * 8;
    points.push({ x: a.x + dx * along + normal.x * side, y: a.y + dy * along + normal.y * side });
  }
  points.push(b);
  return points;
}

function drawHeroMarks(g: Graphics, { game, level, selectedHeroId, spriteShotTypes, spriteHealTypes }: OverlayView): void {
  for (const hero of game.heroes) {
    if (!isAlive(hero)) {
      drawRespawnProgress(g, level, hero);
      continue;
    }
    const type = level.heroTypes[hero.type];
    if (hero.id === selectedHeroId) {
      drawSelection(g, hero, type.range);
      if (type.blessing) {
        g.lineStyle(2, BLESSING_COLOR, 0.6);
        g.strokeCircle(hero.x, hero.y, type.blessing.radius);
      }
    }
    if (type.armorPierce) drawPiercingTrail(g, game, hero, hero.lastShot);
    // Its first stop is the enemy it aimed at: only the jumps are lightning.
    const struck = hero.lastShot?.struck;
    if (struck && struck.length > 1) drawLightning(g, game, struck[0], { ...hero.lastShot!, struck: struck.slice(1) });
    if (spriteShotTypes.has(hero.type)) {
      // The attack is a sprite. One that only shows where it lands gets a bolt to show who sent it.
      if (heroShotBolt(hero.type)) drawShotBolt(g, game, hero, hero.lastShot);
    } else if (type.blockCount > 0) {
      drawSlash(g, game, hero, hero.lastShot);
    } else {
      const color = type.slowTicks > 0 ? SLOW_COLOR : SHOT_COLOR;
      drawShot(g, game, hero, hero.lastShot, color, type.splashRadius);
    }

    const heal = hero.lastHeal;
    const healAge = heal ? game.tick - heal.tick : Infinity;
    if (heal && healAge < SHOT_VISIBLE_TICKS * 2) {
      if (spriteHealTypes.has(hero.type)) {
        // The burst on the ally is a sprite; a thin fading line shows who sent it.
        g.lineStyle(2, HEAL_COLOR, 0.7 * (1 - healAge / (SHOT_VISIBLE_TICKS * 2)));
        g.lineBetween(hero.x, hero.y, heal.x, heal.y);
      } else {
        g.lineStyle(3, HEAL_COLOR, 0.8);
        g.lineBetween(hero.x, hero.y, heal.x, heal.y);
        g.strokeCircle(heal.x, heal.y, HERO_RADIUS + 8);
      }
    }
    const maxHp = heroMaxHp(level, hero);
    // Above the head, which can reach higher than the hero's circle.
    const above = Math.max(HERO_RADIUS, headRise(UNIT_SHEETS[HERO_STYLE[hero.type].sprite], HERO_SCALE));
    if (isCursed(hero)) drawCurse(g, hero, above, game.tick);
    if (hero.hp < maxHp) {
      drawHealthBar(g, hero, HERO_RADIUS, above, hero.hp / maxHp, 0x4aa3ff);
    }
  }
}

function drawEnemyMarks(g: Graphics, { game, enemyPositions, worldView }: OverlayView): void {
  for (const enemy of game.enemies) {
    const position = enemyPositions.get(enemy.id);
    // Under the ground there is only its mound to see.
    if (!position || isUnderground(enemy)) continue;
    const style = ENEMY_STYLE[enemy.type];
    const radius = style.radius;
    if (isBurning(enemy) && isInView(worldView, position.x, position.y, radius * 2)) {
      drawBurning(g, position, (UNIT_SHEETS[style.sprite].bodyRows * style.scale) / 2, radius, game.tick, enemy.id);
    }
    // A faint gold bubble while a shield bearer's shield covers it.
    const bubble = radius + SHIELD_BUBBLE_MARGIN;
    if ((enemy.shield ?? 0) > 0 && isInView(worldView, position.x, position.y, bubble)) {
      g.fillStyle(SHIELD_COLOR, 0.12);
      g.fillCircle(position.x, position.y, bubble);
      g.lineStyle(1.5, SHIELD_COLOR, 0.55);
      g.strokeCircle(position.x, position.y, bubble);
    }
    if (enemy.stunTicks > 0) {
      g.lineStyle(3, STUN_COLOR, 0.95);
      g.strokeCircle(position.x, position.y, radius + 3);
    } else if (enemy.slowTicks > 0) {
      g.lineStyle(3, SLOW_COLOR, 0.9);
      g.strokeCircle(position.x, position.y, radius + 3);
    }
    if (enemy.hp < enemy.maxHp) {
      const halfBody = (UNIT_SHEETS[style.sprite].bodyRows * style.scale) / 2;
      drawHealthBar(g, position, radius, Math.max(radius, halfBody), enemy.hp / enemy.maxHp, 0x6fcf4a);
    }
  }
}

function drawRange(g: Graphics, center: Point, range: number): void {
  g.fillStyle(0xffffff, 0.07);
  g.fillCircle(center.x, center.y, range);
  g.lineStyle(1, 0xffffff, 0.35);
  g.strokeCircle(center.x, center.y, range);
}

function drawShot(
  g: Graphics,
  game: GameState,
  origin: Point,
  shot: { tick: number; x: number; y: number } | null,
  color: number,
  splashRadius: number,
  width = 2,
  splashColor = SPLASH_COLOR,
): void {
  if (!shot || game.tick - shot.tick >= SHOT_VISIBLE_TICKS) return;
  g.lineStyle(width, color, 0.9);
  g.lineBetween(origin.x, origin.y, shot.x, shot.y);
  if (splashRadius > 0) {
    g.fillStyle(splashColor, 0.35);
    g.fillCircle(shot.x, shot.y, splashRadius);
  }
}

// From the arcane ramp of the mage's sprite effects: a dark edge so the bolt
// reads on grass and on road, and a bright core.
const BOLT_EDGE_COLOR = 0x2b1252;
const BOLT_CORE_COLOR = 0xc684ff;
const PIERCING_COLOR = 0x9fe8ff;
const PIERCING_OVERSHOOT = 22;

/** A thin arcane bolt from the hero to what it hit, fading out (see `shotBoltAlpha`). */
function drawShotBolt(g: Graphics, game: GameState, origin: Point, shot: Shot | null): void {
  if (!shot) return;
  const alpha = shotBoltAlpha(game.tick - shot.tick);
  if (alpha <= 0) return;
  g.lineStyle(4, BOLT_EDGE_COLOR, 0.7 * alpha);
  g.lineBetween(origin.x, origin.y, shot.x, shot.y);
  g.lineStyle(2, BOLT_CORE_COLOR, alpha);
  g.lineBetween(origin.x, origin.y, shot.x, shot.y);
}

/** A pale streak through what an armor-piercing shot hit and a little past it. */
function drawPiercingTrail(g: Graphics, game: GameState, origin: Point, shot: Shot | null): void {
  const alpha = shot ? shotBoltAlpha(game.tick - shot.tick) : 0;
  if (!shot || alpha <= 0) return;
  const span = Math.hypot(shot.x - origin.x, shot.y - origin.y) || 1;
  const past = { x: shot.x + ((shot.x - origin.x) / span) * PIERCING_OVERSHOOT, y: shot.y + ((shot.y - origin.y) / span) * PIERCING_OVERSHOOT };
  g.lineStyle(5, PIERCING_COLOR, 0.3 * alpha);
  g.lineBetween(origin.x, origin.y, past.x, past.y);
  g.lineStyle(2, 0xffffff, 0.9 * alpha);
  g.lineBetween(origin.x, origin.y, past.x, past.y);
}

/** A melee hit: a sweep of the blade in front of the hero instead of a shot. */
function drawSlash(
  g: Graphics,
  game: GameState,
  hero: Point,
  shot: { tick: number; x: number; y: number } | null,
): void {
  if (!shot) return;
  const age = game.tick - shot.tick;
  if (age >= SHOT_VISIBLE_TICKS * 2) return;
  const t = age / (SHOT_VISIBLE_TICKS * 2);
  const facing = Math.atan2(shot.y - hero.y, shot.x - hero.x);
  const reach = Math.max(HERO_RADIUS + 8, Math.hypot(shot.x - hero.x, shot.y - hero.y));
  // The blade sweeps across in front of the hero, leaving a fading trail.
  const sweep = -0.9 + 1.8 * t;
  g.lineStyle(5, 0xffffff, 0.9 * (1 - t));
  g.beginPath();
  g.arc(hero.x, hero.y, reach, facing - 0.9, facing + sweep);
  g.strokePath();
  g.lineStyle(2, 0xffe08a, 1 - t);
  g.beginPath();
  g.arc(hero.x, hero.y, reach + 4, facing + sweep - 0.5, facing + sweep);
  g.strokePath();
}

function drawSelection(g: Graphics, hero: Hero, range: number): void {
  drawRange(g, hero, range);
  g.lineStyle(2, SELECTION_COLOR, 1);
  g.strokeCircle(hero.x, hero.y, HERO_RADIUS + 5);

  if (isMoving(hero)) {
    g.lineStyle(1, SELECTION_COLOR, 0.6);
    g.lineBetween(hero.x, hero.y, hero.targetX, hero.targetY);
    g.strokeCircle(hero.targetX, hero.targetY, 6);
  }
}

/** A ring that closes as the fallen hero gets closer to returning. */
function drawRespawnProgress(g: Graphics, level: Level, hero: Hero): void {
  const progress = 1 - hero.respawnTicks / respawnTicksOf(level);
  const start = -Math.PI / 2;
  g.lineStyle(3, 0xffffff, 0.8);
  g.beginPath();
  g.arc(hero.x, hero.y, HERO_RADIUS + 5, start, start + progress * Math.PI * 2);
  g.strokePath();
}

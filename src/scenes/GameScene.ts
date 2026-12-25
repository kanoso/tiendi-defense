import Phaser from 'phaser';
import { createFixedStepper, type FixedStepper } from '../core/fixedStep';
import { pointAt, type Path, type Point } from '../core/path';
import {
  canUseAbility,
  createGame,
  distanceToExit,
  enemyPosition,
  isAlive,
  isBurning,
  isCursed,
  isRevealed,
  isMoving,
  isOver,
  isTowerWorking,
  isUnderground,
  marchBoosts,
  marchPace,
  respawnTicksOf,
  step,
  STEP_MS,
  TICKS_PER_SECOND,
  topSpeed,
  towerStats,
  waveAt,
  type Command,
  type Enemy,
  type EnemyType,
  type GameState,
  type Hero,
  type Level,
  type Shot,
} from '../core/simulation';
import { findDifficulty, type DifficultyId } from '../data/difficulty';
import { findMap, MAPS, type GameMap } from '../data/maps';
import type { CoopLink } from '../net/CoopLink';
import { coopLevel } from '../net/coopLevel';
import { clearTicket, saveTicket, tabStore } from '../net/rejoinTicket';
import type { SignalKind } from '../net/protocol';
import { SIGNAL_STYLE, SignalMarks } from '../entities/signalMarks';
import type { GameMode } from '../data/modes';
import { CAST_EFFECT_TICKS, type CastEffect } from '../entities/abilityEffects';
import { BlockedSpots } from '../entities/blockedSpots';
import { drawBoard } from '../entities/board';
import { boardTheme } from '../entities/boardTheme';
import { fallenNestNotice, fallenNests } from '../entities/structureLooks';
import { Structures } from '../entities/structures';
import { blockedOffsets } from '../entities/crowd';
import { FxSprites, loadFxInBackground } from '../entities/fxSprites';
import { enemyStatus, statusAnchor, statusFrame, type EnemyStatus } from '../entities/statusFx';
import { StatusOverlays } from '../entities/statusOverlays';
import { CritterSprites } from '../entities/critterSprites';
import { VictoryCelebration } from '../entities/victoryCelebration';
import { arrivalDarkness, entryPoint, isBossArrival, isFreshSpawn, portalRect, type EntryPoint } from '../entities/gates';
import { HordeGates } from '../entities/hordeGates';
import {
  bossArrivalFx,
  coinHopSpawns,
  enemyDeathFx,
  fireImpactTicks,
  isShowyDeath,
  MAX_COINS,
  MAX_SHOWY_DEATHS,
  plainDeathFx,
  type DeathCause,
  fxSpawns,
  heroAbilityFx,
  heroBlockFx,
  HERO_BLOCK_GAP_TICKS,
  heroLevelUpFx,
  heroRespawnFx,
  heroHealFx,
  heroHealSpawns,
  towerUpgradeFx,
  towerUpgradeSpawns,
  heroShotFx,
  towerFxKey,
  towerShotFx,
  towerShotSpawns,
  type FxUse,
} from '../entities/heroFx';
import {
  abilityImpact,
  advanceImpacts,
  BOSS_ARRIVAL_IMPACT,
  BOSS_DEATH_IMPACT,
  isFrozen,
  NO_IMPACTS,
  queueImpact,
  shakeOffset,
  towerImpact,
  type ImpactState,
  type TimedImpact,
} from '../entities/impacts';
import { drawOverlay, drawSplashRings, type Aim } from '../entities/overlay';
import {
  disabledTint,
  drumBeat,
  enemyTint,
  ghostAlpha,
  GHOST_TINT,
  isBossLike,
  isRaisedType,
  rage,
  rageFlared,
  rageTint,
  isInView,
  spiderLegs,
  trackShield,
  wormTrail,
  type ShieldMemory,
} from '../entities/enemyLooks';
import {
  activeEnemyEffects,
  addEnemyEffect,
  drawDrum,
  drawEnemyEffect,
  drawMound,
  drawSpiderLegs,
  drawWorm,
  healTint,
  isGroundEffect,
  popInScale,
  RAGE_FLARE_RADIUS,
  RAISE_RADIUS,
  risePose,
  SHIELD_BUBBLE_MARGIN,
  SPLIT_PUFF_MARGIN,
  trackCooldownRestart,
  trackHeal,
  traitPulse,
  type CooldownMemory,
  type EnemyEffect,
  type HealMemory,
} from '../entities/enemyEffects';
import {
  activeRemains,
  addRemains,
  escapedEnemies,
  vanishedIds,
  type Remains,
  type Vanished,
} from '../entities/remains';
import { keepSpritesCrisp, loadSprites } from '../entities/sprites';
import {
  ATTACK_MOTION_TICKS,
  attackOffset,
  deathPose,
  DOWN_ALPHA,
  heroFallPose,
  hitSource,
  hitTint,
  knockbackOffset,
  LUNGE_REACH,
  RECOIL_REACH,
  startAttackMemory,
  struckAsItFell,
  trackEnemyAttack,
  type AttackMemory,
  type Strike,
  type Tint,
} from '../entities/unitMotion';
import {
  bodyCenterRise,
  BURST_DEPTH,
  FOOT_DROP,
  remainsDepth,
  tapsUnit,
  ticksSinceHit,
  towerDepths,
  trackHit,
  UNIT_SHEETS,
  unitDepth,
  unitFrame,
  type HitMemory,
  type UnitName,
} from '../entities/units';
import {
  ABILITY_KEYS,
  BRANCH_STYLE,
  ENEMY_STYLE,
  FONT,
  FROZEN_TINT,
  HERO_RADIUS,
  HERO_SCALE,
  HERO_STYLE,
  SLOT_RADIUS,
  TOWER_ART_SCALE,
  TOWER_FOOT,
  towerArt,
} from '../entities/styles';
import { drawBlessedGround } from '../entities/talentLooks';
import { HeroCards } from '../ui/HeroCards';
import { TowerMenu } from '../ui/TowerMenu';
import { chosenTalents, endlessBest, recordEndless, recordVictory, starsFor } from '../progress/progress';
import { loadMotion, loadProgress, saveMotion, saveProgress } from '../progress/storage';
import { makeSavedGame, playerLevel, resumedState, type SavedGame } from '../progress/savedGame';
import { dropSavedGame, keepSavedGame } from '../progress/savedGameSync';
import { listen, soundEventsSince, type Heard } from '../ui/soundEvents';
import { starRate, victoryTitle } from '../ui/victory';
import { loadSoundsInBackground, SoundPlayer } from '../ui/SoundPlayer';
import { BOSS_NOTICE, endingLine } from '../ui/setting';
import { shiftClear, type Rect } from '../ui/hudLayout';
import { motionLabel, motionReduced, nextMotion, type MotionChoice } from '../ui/motion';
import { fitTextToWidth, setColorIfChanged } from '../ui/text';
import { Tutorial } from '../ui/tutorial';
import {
  canScroll,
  centerViewOn,
  isDoublePress,
  keyPan,
  PointerPan,
  startView,
  type Size,
  type View,
} from '../ui/camera';
import { EdgeMarks } from '../ui/EdgeMarks';
import { MinimapView } from '../ui/MinimapView';
import { gateMarkSpots, showsGateMarks } from '../ui/edgeIndicators';
import { ViewAidRedraws } from '../ui/minimap';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import { volumeLabel } from '../ui/volume';

const HERO_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR'];

/** The screen, in game pixels: the whole map on most maps, a window over a larger world on some. */
const SCREEN: Size = { width: GAME_WIDTH, height: GAME_HEIGHT };

/** How long a first ask to leave a shared game waits for the second. */
const LEAVE_CONFIRM_MS = 3000;

/** The ring that marks an upgrade while the upgrade sheet has not arrived. */
const UPGRADE_GLOW_TICKS = 30;
/** How far a spider's legs reach out from its body, as a share of its radius. */
const SPIDER_LEG_SPAN = 1.4;
/** How far a worm's body reaches from its head at most, in px, to skip those off screen. */
const OWN_BODY_SPAN = 90;
/** How far the sand flies when a worm goes through it, in px. */
const SAND_BURST_RADIUS = 22;
const UPGRADE_GLOW_COLOR = 0xffde5e;

/** The line of story under the big title at the end of a game. */
const END_LINE_SIZE = { largest: 17, smallest: 13 };
const END_LINE_MARGIN = 40;

const KEY_SUMMARY =
  '1-4: héroe · clic: mover · Q y W: habilidades · clic en +: torre · F: velocidad · P: pausa · M: volumen';

/** Where the line under the status bar starts, and how wide it may wrap. */
const HINT_LEFT = 16;
const HINT_WIDTH = 500;
/** Space the interface keeps from the portals at the gates. */
const PORTAL_GAP = 6;

const TOUCH_SUMMARY =
  'Toca un héroe o su tarjeta para elegirlo y el mapa para moverlo. Sus habilidades están en la tarjeta. Toca un + para construir.';

/** Extra distance around a hero or a build slot that still counts as touching it. */
const TAP_MARGIN = 10;

// A shared game normally plays at the pace of its frame clock, a few ticks a
// frame at most; when it falls behind the server it catches up as much as the
// session says (see CoopSession.catchUpSteps).
const MAX_STEPS_PER_FRAME = 4;

const TUTORIAL_SEEN_KEY = 'tower-defense-heroes.tutorial-seen';

// Storage can be unavailable (private windows, blocked site data). The tutorial
// then simply shows again; the game never depends on it.
function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberTutorialSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
  } catch {
    // Nothing to do: see above.
  }
}

interface HeroView {
  body: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  /** Where it was last frame, to face the way it walks. */
  lastX: number;
  /** Health last frame and the tick it last dropped, to flash the hit frame. */
  hits: HitMemory;
  /** Where it last stood alive: a fallen hero goes down there, not at its spawn point. */
  downFrom: Point;
}

interface EnemyView {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse | null;
  /** Its enemy type. */
  type: string;
  unit: UnitName;
  flying: boolean;
  lastX: number;
  /** Shift on screen from its spot on the road, eased towards where it should be. */
  offset: Point;
  hits: HitMemory;
  attack: AttackMemory;
  /** Whether it was stunned last frame: its next blow has to wait. */
  stunned: boolean;
  /** Which way the latest hit pushed it, when it is known where the hit came from. */
  knockAway: Point | null;
  // How it was last drawn, to leave its body there if it is killed.
  ground: Point;
  lift: number;
  frame: number;
  /** How far it still had to walk, to tell a kill from an escape. */
  distanceLeft: number;
  speed: number;
  livesCost: number;
  /** Health last frame and its latest heal, to turn it green for a moment. */
  heals: HealMemory;
  /** A shaman's heal or a shield bearer's shielding cooldown last frame and its latest pulse, to draw it. Null for others. */
  pulse: CooldownMemory | null;
  /** Its shield last frame, to flash when a hit breaks it. */
  shield: ShieldMemory;
  /** Whether it was lying on the road, waiting to rise, last frame. */
  rising: boolean;
  /** Tick it popped out of a bursting zombie, growing to full size; null for any other. */
  popTick: number | null;
  /** The status overlay it was last drawn with. */
  status: EnemyStatus | null;
  /** Whether it was frozen when last drawn: killed so, it shatters (see `leaveRemains`). */
  frozen: boolean;
  /** Whether it was on fire when last drawn: killed so, it burns up. */
  burning: boolean;
  /** Whether it was under the ground when last drawn, to throw up sand as it goes in or out. */
  underground: boolean;
  /** How enraged it was when last drawn, from 0 to 1 (see `rage`): a berserker flares as it crosses the mark. */
  rage: number;
}

const NO_OFFSET: Point = { x: 0, y: 0 };

const FROZEN: Tint = { fill: false, color: FROZEN_TINT };

/** The coin sheet, to check it has arrived before a coin hops. */
const COIN_HOP = [{ name: 'coin', ticks: 1, at: 'spot' }] as const satisfies readonly FxUse[];
/** How far below the middle of the coin its point is (see the coin sheet). */
const COIN_BELOW = 18;

/** How far past its gate a boss's rift opens, in px along the road. */
const BOSS_RIFT_AHEAD = 30;

/** How close to a shot's landing spot an enemy may be and still have been hit by it. */
const STRIKE_MARGIN = 12;

interface TowerView {
  base: Phaser.GameObjects.Image;
  /** The branch banner over a specialized tower, hidden before it specializes. */
  banner: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  /** What the art shows, to tell when the tower is upgraded. */
  level: number;
  branch: string | null;
  /** Colour of the branch badge under the level number, or null before it specializes. */
  badge: number | null;
  /** Whether it was drawn out of action, dimmed, by a saboteur. */
  disabled: boolean;
}

/**
 * Runs the simulation, draws its state and turns input into commands.
 * Holds no game rules: everything the player does goes through `pendingCommands`.
 */
export class GameScene extends Phaser.Scene {
  private map: GameMap = MAPS[0];
  private difficulty: DifficultyId = 'normal';
  /** The connection to a shared game, or null when playing alone. */
  private coop: CoopLink | null = null;
  /** Time waiting to be turned into ticks of a shared game. */
  private coopClock = 0;
  private mode: GameMode = 'campaign';
  /** Whether the endless game on screen has been saved, so it is saved only once. */
  private endlessRecorded = false;
  private level: Level = MAPS[0].level;
  /** Stars earned by the victory on screen, once it has been saved. */
  private earnedStars: number | null = null;
  /** A game left between waves, to start from instead of a new one. Used once. */
  private resume: SavedGame | null = null;
  /** Tells this game apart from others, so ending it only clears its own save. */
  private gameId = '';
  /** The wave the save was last made for, so each break between waves saves once. */
  private savedWave = -1;
  private saveDropped = false;
  private game_!: GameState;
  private stepper!: FixedStepper;
  private pendingCommands: Command[] = [];

  private selectedHeroId: number | null = null;
  /** Targeted ability waiting for the player to pick a spot. */
  private aim: Aim | null = null;

  private enemyViews = new Map<number, EnemyView>();
  /** Where the middle of each enemy's body is drawn this frame, for the marks drawn around it. */
  private enemyPositions = new Map<number, Point>();
  private heroViews = new Map<number, HeroView>();
  private towerViews = new Map<number, TowerView>();
  /** Upgrades celebrated by hand while the upgrade sheet has not arrived. */
  private upgradeGlows: { x: number; y: number; tick: number }[] = [];
  /** Where each frame's spider leg swings are worked out, kept so drawing them makes nothing new. */
  private readonly legSwings: number[] = [];
  /** The spots still blocked by rocks, and those cleared. Also read by the browser tests. */
  private blockedSpots!: BlockedSpots;
  /** The map's own buildings: shrines and nests. */
  private structures!: Structures;
  /** How many nests had fallen last frame, to say so when one more does. */
  private nestsDown: number[] = [];
  /** Killed enemies still falling, drawn only. Also read by the browser tests. */
  private remains: Remains[] = [];
  /** Images reused to draw `remains`, one per body; never more than the list can hold. */
  private remainsSprites: Phaser.GameObjects.Image[] = [];
  /** Tick and lives when enemies were last drawn, to tell the ones killed from the ones that got out. */
  private lastDrawn = { tick: 0, lives: 0 };
  /** Enemies frozen by an ice tower or Congelación that have not thawed yet, drawn icy blue. Also read by the browser tests. */
  private frozenEnemies = new Set<number>();
  /** Tick up to which tower shots were already looked at for freezes. */
  private frozenSeenTick = 0;
  /** Shamans' heals and zombies bursting, still playing. Also read by the browser tests. */
  private enemyEffects: EnemyEffect[] = [];
  /** Where zombies bursting are drawn: over the bodies, under the living (see `BURST_DEPTH`). */
  private burstLayer!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;

  private heroCards!: HeroCards;
  private towerMenu!: TowerMenu;
  private hud!: Phaser.GameObjects.Text;
  private notice!: Phaser.GameObjects.Text;
  /** Abilities whose visual effect is still playing. Also read by the browser tests. */
  private castEffects: CastEffect[] = [];
  /** Tick of the last cast already shown for each hero, to spot a new one. */
  private shownCasts = new Map<number, number>();
  /** Tick of the last attack already shown for each hero whose attack is a sprite effect. */
  private shownShots = new Map<number, number>();
  /** Sprite effects on the map: the mage's attack and abilities (see `heroFx`). */
  private fx!: FxSprites;
  /** Frost and stars on the enemies while a status lasts (see `statusFx`). Also read by the browser tests. */
  private statusOverlays!: StatusOverlays;
  /** Butterflies, birds and bats crossing the map now and then. Also read by the browser tests. */
  private critters!: CritterSprites;
  /** Hero types whose attack is a sprite effect, so the overlay does not draw it too. */
  private spriteShotTypes = new Set<string>();
  /** The same for towers, by `towerFxKey`. */
  private spriteTowerShots = new Set<string>();
  /** The same for heals on allies. */
  private spriteHealTypes = new Set<string>();
  /** Tick of the last heal already shown for each hero whose heal is a sprite effect. */
  private shownHeals = new Map<number, number>();
  /** Tick of the last shot already shown for each tower that shoots sprites. */
  private shownTowerShots = new Map<number, number>();
  /** Last level seen for each hero, to notice when one goes up. */
  private knownLevels = new Map<number, number>();
  /** Whether each hero was standing last frame, to notice one coming back. */
  private knownAlive = new Map<number, boolean>();
  /** When each blocking hero last raised its shield (see `heroBlockFx`). */
  private lastBlocks = new Map<number, number>();
  /** Heavy hits freezing and shaking the picture (only drawn: see `impacts`). Also read by the browser tests. */
  private impacts: ImpactState = NO_IMPACTS;
  /** Whether the player asked for less motion here, said no, or follows their system. */
  private motion: MotionChoice = 'system';
  /** Where each road comes onto the map, by path index. */
  private entries: EntryPoint[] = [];
  /** The portals at the gates. Also read by the browser tests. */
  private gates!: HordeGates;
  /** When the latest boss arrived, to darken the map for a moment; null before any. */
  private bossArrivalTick: number | null = null;
  /** The wave whose boss was last announced: two bosses in a wave get one notice. */
  private bossNoticeWave = -1;
  /** Darkens the map, under the effects and the interface, while a boss arrives. */
  private darkness!: Phaser.GameObjects.Rectangle;
  /** The tick the units and effects were last drawn for: during a freeze, the one they hold. */
  private playfieldTick = -1;

  /** How many simulation seconds pass per real second. */
  private speed = 1;
  private paused = false;
  /**
   * Whether the player's last input was a finger rather than a key or a mouse.
   * Decides which instructions to show; guessing from the device is unreliable.
   */
  private usingTouch = false;
  /** Missing where the browser cannot go full screen. */
  private fullscreenButton: Phaser.GameObjects.Text | null = null;
  /** Title of the pause and of the end of the game. */
  private bigTitle!: Phaser.GameObjects.Text;
  /** A line of story under the big title when the game ends. */
  private endLine!: Phaser.GameObjects.Text;
  /** The stars of a won game popping in. Started once, when the end screen first shows. */
  private celebration!: VictoryCelebration;
  private celebrated = false;
  /** Every button on screen, by what it does. Also read by the browser tests. */
  private controls!: Record<
    'wave' | 'sound' | 'skip' | 'resume' | 'pauseMenu' | 'retry' | 'endMenu' | 'motion',
    Phaser.GameObjects.Text
  > &
    // Speed and pause only exist alone; the signals only in a shared game.
    Partial<Record<'speed' | 'pause' | 'help' | 'going' | 'leave', Phaser.GameObjects.Text>>;
  /** When the player last asked to leave a shared game; a second ask soon after confirms. */
  private leaveAskedAt: number | null = null;
  /** Signals other players (and this one) put on the map. */
  private signalMarks!: SignalMarks;
  /** A signal button was pressed: the next tap on the map places it. */
  private armedSignal: SignalKind | null = null;

  private tutorial!: Tutorial;
  private hint!: Phaser.GameObjects.Text;
  /** The map, difficulty and mode, under the buttons on the right. */
  private gameLabel!: Phaser.GameObjects.Text;
  /** Where the portals are drawn, for the interface to keep clear of. */
  private portalRects: Rect[] = [];
  /** What the tutorial last saw, to tell when a wave starts or a tower appears. */
  private seenPhase: GameState['phase'] = 'preparing';
  private seenTowers = 0;

  private sounds!: SoundPlayer;
  /** The game as it was last frame, to tell which sounds this frame calls for. */
  private heard!: Heard;

  // --- the camera, on maps whose world is larger than the screen -------------

  /** Whether this map's world is larger than the screen, so the view pans over it. */
  private scrolls = false;
  /** Where the view is over the world, before any shake. Always the origin on a map that does not scroll. Also read by the browser tests. */
  private view: View = { x: 0, y: 0 };
  /** A press on the map being followed, to tell a drag that pans from a tap. */
  private pan = new PointerPan();
  /** The arrow keys, only on a map that scrolls. */
  private panKeys: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key> | null = null;
  /** The last hero key or card pressed, to tell a quick second press that centers the view. */
  private lastHeroPress: { key: string; at: number } | null = null;
  /** Only on a map that scrolls. Also read by the browser tests. */
  private minimap: MinimapView | null = null;
  /** Arrows at the edge pointing off screen, only on a map that scrolls. Also read by the browser tests. */
  private edgeMarks: EdgeMarks | null = null;
  /** When the minimap and the edge marks are next drawn: not every frame. */
  private readonly viewAidRedraws = new ViewAidRedraws();
  /** The roads each wave uses, by wave index, worked out once for the arrows to the gates. */
  private gateRoads = new Map<number, number[]>();

  constructor() {
    super('game');
  }

  /** All of it comes from the menu. A restart passes nothing and keeps what it had. */
  init(data?: {
    mapId?: string;
    difficulty?: DifficultyId;
    mode?: GameMode;
    coop?: CoopLink;
    resume?: SavedGame;
  }): void {
    // A shared game: the server decided the map and the difficulty, and every
    // player has to build exactly the same level from what it sent.
    const start = data?.coop?.session.start;
    if (data?.coop && start) {
      this.coop = data.coop;
      this.map = findMap(start.mapId);
      this.difficulty = start.difficulty;
      this.mode = 'campaign';
      this.level = coopLevel(start.mapId, start.difficulty, start.playerCount);
      return;
    }
    if (data?.resume) {
      this.resume = data.resume;
      this.coop = null;
      this.map = findMap(data.resume.mapId);
      this.difficulty = data.resume.difficulty;
      this.mode = data.resume.mode;
    }
    if (data?.mapId) this.coop = null;
    if (data?.mapId) this.map = findMap(data.mapId);
    if (data?.difficulty) this.difficulty = data.difficulty;
    if (data?.mode) this.mode = data.mode;
    // The map as this player meets it: at the chosen difficulty, with their hero ranks and talents.
    const progress = loadProgress();
    this.level = playerLevel(this.map.id, this.difficulty, this.mode, progress.heroRanks, chosenTalents(progress));
  }

  preload(): void {
    loadSprites(this);
  }

  create(): void {
    keepSpritesCrisp(this);
    // Effect sheets come in the background too, ahead of the sounds (the music is the largest file).
    loadFxInBackground(this, () => this.findSpriteShots());
    // Sounds load in the background: the game must start even where audio is
    // slow, blocked or missing. Each sound simply stays quiet until it arrives.
    loadSoundsInBackground(this);
    // The scene instance is reused on restart, so every field starts over here.
    // A game picked up where it was left, or a new one. "Play again" is always new.
    const resumed = this.resume !== null;
    this.game_ = this.resume
      ? resumedState(this.resume, this.level)
      : createGame(this.level, this.coop?.session.start?.seed ?? Date.now());
    this.gameId = this.resume?.gameId ?? newGameId();
    this.resume = null;
    this.savedWave = this.game_.waveIndex;
    this.saveDropped = false;
    this.coopClock = 0;
    this.stepper = createFixedStepper(STEP_MS);
    this.pendingCommands = [];
    this.enemyViews.clear();
    this.enemyPositions.clear();
    this.heroViews.clear();
    this.towerViews.clear();
    this.upgradeGlows = [];
    // The images went with the old scene; the bodies belong to the old game.
    this.remains = [];
    this.remainsSprites = [];
    this.lastDrawn = { tick: this.game_.tick, lives: this.game_.lives };
    this.frozenEnemies.clear();
    this.frozenSeenTick = this.game_.tick;
    this.enemyEffects = [];
    this.knownLevels.clear();
    this.knownAlive.clear();
    this.lastBlocks.clear();
    this.castEffects = [];
    this.shownCasts.clear();
    this.shownShots.clear();
    this.shownTowerShots.clear();
    this.shownHeals.clear();
    this.impacts = NO_IMPACTS;
    this.motion = loadMotion();
    this.playfieldTick = -1;
    this.entries = this.level.paths.map((road) => entryPoint(road, this.level));
    this.scrolls = canScroll(this.level, SCREEN);
    this.view = this.scrolls ? startView(this.startingHeroSpots(), this.level, SCREEN) : { x: 0, y: 0 };
    this.cameras.main.setScroll(this.view.x, this.view.y);
    this.pan = new PointerPan();
    this.panKeys = null;
    this.lastHeroPress = null;
    this.gateRoads.clear();
    // On screen as the game starts, which is where the interface keeps clear of them.
    this.portalRects = this.entries.map((entry) => offsetRect(portalRect(entry), -this.view.x, -this.view.y));
    this.bossArrivalTick = null;
    this.bossNoticeWave = -1;
    this.fx = new FxSprites(this);
    this.statusOverlays = new StatusOverlays(this);
    this.critters = new CritterSprites(this, this.map.id, this.level.width, this.level.height);
    this.findSpriteShots();
    this.selectedHeroId = this.coop
      ? (this.coop.session.ownHeroes()[0] ?? null)
      : (this.game_.heroes[0]?.id ?? null);
    this.aim = null;
    this.speed = 1;
    this.paused = false;
    // A shared game is no place for a tutorial that waits on one player.
    this.tutorial = new Tutorial(this.coop !== null || resumed || hasSeenTutorial());
    this.seenPhase = this.game_.phase;
    this.seenTowers = 0;
    this.signalMarks = new SignalMarks(this);
    // Kept in case the page is reloaded: the menu then brings the player back here.
    const ticket = this.coop?.session.rejoinTicket();
    if (ticket) saveTicket(tabStore(), ticket);
    this.armedSignal = null;
    this.leaveAskedAt = null;
    this.sounds = new SoundPlayer(this);
    this.heard = listen(this.game_);
    this.earnedStars = null;
    this.endlessRecorded = false;
    this.celebration = new VictoryCelebration(this, (index) => this.sounds.play('star', starRate(index)));
    this.celebrated = false;

    drawBoard(this, this.level, boardTheme(this.map.id));
    this.blockedSpots = new BlockedSpots(this, this.level);
    this.structures = new Structures(this, this.level);
    this.nestsDown = fallenNests(this.game_, this.level);
    this.gates = new HordeGates(this, this.entries);
    this.createHeroViews();
    this.burstLayer = this.add.graphics().setDepth(BURST_DEPTH);
    this.overlay = this.add.graphics().setDepth(4);
    // Over the units, under the effects: a rift opening glows out of the dark.
    this.darkness = this.add
      .rectangle(0, 0, this.level.width, this.level.height, 0x0a0614)
      .setOrigin(0)
      .setDepth(3.4)
      .setAlpha(0)
      .setVisible(false);
    this.createInterface();
    this.minimap = this.scrolls ? new MinimapView(this, this.level, SCREEN) : null;
    this.edgeMarks = this.scrolls ? new EdgeMarks(this, SCREEN) : null;
    this.bindInput();
  }

  /** Where the heroes stand as the game starts: the view opens on them. */
  private startingHeroSpots(): Point[] {
    return this.game_.heroes.filter(isAlive).map((hero) => ({ x: hero.x, y: hero.y }));
  }

  update(_time: number, deltaMs: number): void {
    const alpha = this.coop ? this.advanceShared(this.coop, deltaMs) : this.advanceAlone(deltaMs);
    this.panWithKeys(deltaMs);

    if (this.coop) this.showSignals(this.coop);
    for (const event of soundEventsSince(this.heard, this.game_)) this.sounds.play(event);
    this.heard = listen(this.game_);
    this.recordVictoryOnce();
    this.saveBetweenWaves();
    this.dropSaveOnceOver();
    this.recordEndlessOnce();
    this.followTutorial();
    this.stopAimingIfUnavailable();
    this.trackCastEffects();
    this.trackSpriteShots();
    this.trackHeals();
    this.trackTowerShots();
    this.announceLevelUps();
    this.announceFallenNests();
    this.welcomeBackHeroes();
    this.trackFrozenEnemies();
    this.syncTowers();
    this.blockedSpots.sync(this.game_);
    this.impacts = advanceImpacts(this.impacts, this.game_.tick);
    this.shakeCamera();
    // A hit-stop: units, effects and marks hold where they are for a few
    // ticks, then catch up. The game itself goes on.
    // The held picture is the one of the tick the freeze starts: the blow itself.
    const tick = this.game_.tick;
    if (!isFrozen(this.impacts, tick) || this.playfieldTick < this.impacts.stopFrom) {
      this.syncPlayfield(alpha);
      this.playfieldTick = tick;
    }
    this.syncInterface();
    this.syncViewAids();
  }

  /** Draws the units, effects and marks where the game has them now. */
  private syncPlayfield(alpha: number): void {
    const dark = this.bossArrivalTick === null ? 0 : arrivalDarkness(this.game_.tick - this.bossArrivalTick);
    this.darkness.setAlpha(dark).setVisible(dark > 0);
    this.gates.sync(this.game_.tick);
    this.fx.sync(this.game_.tick);
    this.critters.sync(this.game_.tick, this.reducesMotion());
    this.structures.sync(this.game_);
    this.syncEnemies(this.game_.phase === 'wave' ? alpha : 0);
    this.syncRemains();
    this.drawBursts();
    this.syncHeroes();
    drawOverlay(this.overlay, {
      game: this.game_,
      level: this.level,
      selectedHeroId: this.selectedHeroId,
      menuSlot: this.towerMenu.slot,
      aim: this.aim,
      castEffects: this.castEffects,
      spriteShotTypes: this.spriteShotTypes,
      spriteTowerShots: this.spriteTowerShots,
      spriteHealTypes: this.spriteHealTypes,
      enemyEffects: this.enemyEffects,
      pointer: this.pointerInWorld(),
      enemyPositions: this.enemyPositions,
      worldView: this.cameras.main.worldView,
    });
  }

  /** Whether to leave out shakes and freezes: the player asked for less motion, here or in their system. */
  private reducesMotion(): boolean {
    return motionReduced(this.motion, prefersReducedMotion());
  }

  /** Queues a heavy hit `delayTicks` after `tick`, unless the player asked for less motion. */
  private queueImpact({ delayTicks, impact }: TimedImpact, tick: number): void {
    if (this.reducesMotion()) return;
    this.impacts = queueImpact(this.impacts, impact, tick + delayTicks);
  }

  /**
   * Points the camera at the view, moved by the shake: the whole picture, by
   * whole pixels. The interface is fixed to the screen and never shakes.
   */
  private shakeCamera(): void {
    const shake = shakeOffset(this.impacts, this.game_.tick);
    const x = Math.round(this.view.x) + shake.x;
    const y = Math.round(this.view.y) + shake.y;
    const camera = this.cameras.main;
    if (camera.scrollX !== x || camera.scrollY !== y) camera.setScroll(x, y);
  }

  /** The world point under the pointer now, wherever the camera has moved since it last moved. */
  private pointerInWorld(): Point {
    // From the view, not the camera: a shake must not move a signal or an aim.
    const pointer = this.input.activePointer;
    return { x: pointer.x + Math.round(this.view.x), y: pointer.y + Math.round(this.view.y) };
  }

  // --- the camera over a larger world ----------------------------------------

  /** The arrow keys pan the view while held, at the same speed in a pause or at double speed. */
  private panWithKeys(deltaMs: number): void {
    const keys = this.panKeys;
    if (!keys) return;
    const dirX = (keys.right.isDown ? 1 : 0) - (keys.left.isDown ? 1 : 0);
    const dirY = (keys.down.isDown ? 1 : 0) - (keys.up.isDown ? 1 : 0);
    if (dirX === 0 && dirY === 0) return;
    this.view = keyPan(this.view, dirX, dirY, deltaMs, this.level, SCREEN);
  }

  /** Moves the view so `point` is in the middle of the screen, as near as the world allows. */
  private centerOn(point: Point): void {
    if (this.scrolls) this.view = centerViewOn(point, this.level, SCREEN);
  }

  /** A hero key or card pressed twice in a row, quickly, centers the view on that hero. */
  private centerOnHeroIfPressedTwice(key: string, heroId: number): void {
    const now = this.time.now;
    const twice = isDoublePress(this.lastHeroPress, key, now);
    this.lastHeroPress = twice ? null : { key, at: now };
    const hero = this.game_.heroes.find((candidate) => candidate.id === heroId);
    if (twice && hero) this.centerOn(hero);
  }

  /** The minimap and the arrows at the edge, on a map that scrolls. */
  private syncViewAids(): void {
    const marks = this.edgeMarks;
    if (!this.minimap || !marks) return;
    const view = this.view;
    if (!this.viewAidRedraws.due(this.game_.tick, view)) return;
    this.minimap.sync(this.game_, view, this.enemyPositions);
    marks.begin(view);
    // The players' signals first: if there are more marks than room, they are kept.
    for (const mark of this.signalMarks.marks) marks.add(mark, mark.kind);
    const game = this.game_;
    // The gates the coming wave uses, before it and as it starts.
    if (showsGateMarks(game.phase, game.waveTick)) {
      for (const spot of gateMarkSpots(this.entries, this.roadsOfWave(game.waveIndex))) marks.add(spot, 'gate');
    }
    if (game.phase === 'wave') marks.addEnemies(game.enemies, this.enemyPositions, this.level.paths.length);
    marks.end();
  }

  /** The roads wave `index` sends enemies down, worked out once per wave. */
  private roadsOfWave(index: number): number[] {
    let roads = this.gateRoads.get(index);
    if (!roads) {
      roads = [...new Set(waveAt(this.level, index).map((group) => group.path ?? 0))].sort((a, b) => a - b);
      this.gateRoads.set(index, roads);
    }
    return roads;
  }

  /**
   * Where the camera is and what helps find the way on a map that scrolls, for
   * the browser tests. Reads only.
   */
  describeCameraForTests() {
    return {
      scrolls: this.scrolls,
      view: { x: Math.round(this.view.x), y: Math.round(this.view.y) },
      world: { width: this.level.width, height: this.level.height },
      screen: SCREEN,
      minimap: this.minimap ? { ...this.minimap.layout } : null,
      edgeMarks: this.edgeMarks?.describeForTests() ?? [],
    };
  }

  /** A game on this machine only: the clock here decides how fast it goes. */
  private advanceAlone(deltaMs: number): number {
    // Pausing and speeding up only change how much time the simulation is fed.
    const elapsed = this.paused ? 0 : deltaMs * this.speed;
    return this.stepper.advance(elapsed, () => {
      step(this.game_, this.level, this.pendingCommands);
      this.pendingCommands = [];
    });
  }

  /**
   * A shared game: this machine plays at its own steady pace, but never past
   * the turns the server has confirmed, and only with the orders they carry.
   */
  private advanceShared(coop: CoopLink, deltaMs: number): number {
    const session = coop.session;
    const snapshot = session.takeSnapshot();
    if (snapshot) {
      // The server sent the whole game: this copy had drifted, or just came back.
      this.game_ = snapshot;
      this.heard = listen(snapshot);
      this.castEffects = [];
      this.shownCasts.clear();
      this.shownShots.clear();
      this.shownTowerShots.clear();
      for (const tower of snapshot.towers) {
        if (tower.lastShot) this.shownTowerShots.set(tower.id, tower.lastShot.tick);
      }
      for (const hero of snapshot.heroes) {
        if (hero.lastHeal) this.shownHeals.set(hero.id, hero.lastHeal.tick);
        if (hero.lastCast) this.shownCasts.set(hero.id, hero.lastCast.tick);
        if (hero.lastShot) this.shownShots.set(hero.id, hero.lastShot.tick);
        // Health that differs from this copy's is a correction, not a hit.
        const view = this.heroViews.get(hero.id);
        if (view) {
          view.hits = { hp: hero.hp, hitTick: null };
          view.downFrom = { x: hero.x, y: hero.y };
        }
      }
      this.adoptEnemiesOf(snapshot);
      // Nests down in it are old news, not ones that just fell.
      this.nestsDown = fallenNests(snapshot, this.level);
      this.coopClock = 0;
    }

    const play = (): void => {
      step(this.game_, this.level, session.commandsFor(this.game_.tick));
      session.played(this.game_.tick, this.game_);
    };
    this.coopClock += deltaMs;
    let steps = 0;
    while (this.coopClock >= STEP_MS && steps < MAX_STEPS_PER_FRAME && session.canStep(this.game_.tick)) {
      play();
      this.coopClock -= STEP_MS;
      steps++;
    }
    // Fallen well behind (a slow frame, a tab in the background): hurry up.
    for (let extra = session.catchUpSteps(this.game_.tick); extra > 0; extra--) play();
    // Waiting for the server: do not let unspent time pile up into a later rush.
    if (!session.canStep(this.game_.tick)) this.coopClock = Math.min(this.coopClock, STEP_MS);
    return session.canStep(this.game_.tick) ? Math.min(1, this.coopClock / STEP_MS) : 0;
  }

  // --- input -------------------------------------------------------------

  private bindInput(): void {
    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        this.usingTouch = pointer.wasTouch;
        if (over.length > 0) return; // An interface element handled the click.
        if (this.scrolls) return this.pressOnScrollingMap(pointer);
        if (isOver(this.game_)) return; // Only the buttons on screen do anything now.
        this.handleMapClick(pointer.worldX, pointer.worldY);
      },
    );
    if (this.scrolls) this.bindPanning();

    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    keyboard.on('keydown', () => (this.usingTouch = false));
    keyboard.on('keydown-SPACE', () => this.startWaveOrToggleReady());
    keyboard.on('keydown-F', () => this.toggleSpeed());
    keyboard.on('keydown-P', () => this.togglePause());
    keyboard.on('keydown-M', () => this.toggleSound());
    keyboard.on('keydown-T', () => this.skipTutorial());
    // Signals go where the pointer is: H asks for help, V says "I am going".
    keyboard.on('keydown-H', () => this.signalAtPointer('help'));
    keyboard.on('keydown-V', () => this.signalAtPointer('going'));
    HERO_KEYS.forEach((key, index) => {
      keyboard.on(`keydown-${key}`, (event: KeyboardEvent) => {
        this.selectHero(index + 1);
        // Pressed twice, it also brings the hero into view on a map that scrolls.
        // A key held down repeats: that is one press, not two.
        if (!event.repeat) this.centerOnHeroIfPressedTwice(key, index + 1);
      });
    });
    ABILITY_KEYS.forEach((key, index) => {
      keyboard.on(`keydown-${key}`, () => this.useSelectedAbility(index));
    });
    keyboard.on('keydown-ESC', () => {
      this.aim = null;
      this.armedSignal = null;
      this.towerMenu.close();
    });
    // Back to the map picker: after the game ends, or from the pause screen.
    keyboard.on('keydown-ENTER', () => {
      if (isOver(this.game_) || this.paused) this.goToMenu();
      else if (this.coop) this.askToLeave('Pulsa Enter otra vez para dejar la partida. Los demás siguen jugando.');
    });
    keyboard.on('keydown-R', () => {
      if (isOver(this.game_) && !this.coop) this.scene.restart();
    });
  }

  /**
   * On a map that scrolls a press on the map may be the start of a drag that
   * pans it, so it only counts as a tap once released without travelling far
   * (see `PointerPan`). A press on the minimap jumps the view there at once.
   */
  private pressOnScrollingMap(pointer: Phaser.Input.Pointer): void {
    if (this.minimap?.contains(pointer.x, pointer.y)) {
      this.pan.cancel();
      this.centerOn(this.minimap.worldAt(pointer.x, pointer.y));
      return;
    }
    // A press left behind by a pointer that is no longer down (a touch the
    // browser cancelled, focus lost mid-drag) gives way to this one.
    const pointers = this.input.manager.pointers;
    const isDown = (id: number) => pointers.some((other) => other.id === id && other.isDown);
    this.pan.press(pointer.id, pointer.x, pointer.y, this.view, pointer.wasTouch, this.time.now, isDown);
  }

  private bindPanning(): void {
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      const next = this.pan.move(pointer.id, pointer.x, pointer.y, this.level, SCREEN);
      if (next) this.view = next;
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      const press = this.pan.release(pointer.id);
      // Released on a button, it was meant for the button.
      if (press?.kind !== 'tap' || over.length > 0 || isOver(this.game_)) return;
      // Where it came down, in the view as it was then: neither a shake nor
      // the arrow keys panning meanwhile move where a tap lands.
      this.handleMapClick(press.x, press.y);
    });
    this.input.on('pointerupoutside', (pointer: Phaser.Input.Pointer) => this.pan.release(pointer.id));
    // A press whose end may never come is dropped: the pointer left the game,
    // the browser cancelled the touch, or the page lost focus or was hidden.
    const drop = () => this.pan.cancel();
    this.input.on('gameout', drop);
    const canvas = this.game.canvas;
    canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('touchcancel', drop);
    document.addEventListener('visibilitychange', drop);
    this.game.events.on(Phaser.Core.Events.BLUR, drop);
    this.game.events.on(Phaser.Core.Events.HIDDEN, drop);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      canvas.removeEventListener('pointercancel', drop);
      canvas.removeEventListener('touchcancel', drop);
      document.removeEventListener('visibilitychange', drop);
      this.game.events.off(Phaser.Core.Events.BLUR, drop);
      this.game.events.off(Phaser.Core.Events.HIDDEN, drop);
    });
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    const { UP, DOWN, LEFT, RIGHT } = Phaser.Input.Keyboard.KeyCodes;
    this.panKeys = keyboard.addKeys({ up: UP, down: DOWN, left: LEFT, right: RIGHT }) as Record<
      'up' | 'down' | 'left' | 'right',
      Phaser.Input.Keyboard.Key
    >;
  }

  /**
   * Every order from the player goes through here. Nothing is accepted while
   * paused: the simulation is frozen, so an order would only take effect later.
   */
  private issue(command: Command): void {
    if (this.paused) {
      this.refuse('Juego en pausa: pulsa P para continuar');
      return;
    }
    if (this.coop) {
      // In a shared game the order goes to the server and comes back in a turn,
      // for everyone at once.
      this.coop.session.order(command);
      return;
    }
    this.pendingCommands.push(command);
    if (command.type === 'moveHero') this.tutorial.handle('heroMoved');
  }

  /** Alone, this starts the wave. Together, it says (or takes back) "I am ready". */
  private startWaveOrToggleReady(): void {
    if (!this.coop) return this.issue({ type: 'startWave' });
    if (this.game_.phase !== 'preparing') return;
    this.coop.session.setReady(!this.coop.session.isReady());
  }

  private toggleSound(): void {
    this.sounds.cycleVolume();
    const percent = Math.round(this.sounds.volume * 100);
    this.showNotice(this.sounds.muted ? 'Sonido desactivado' : `Volumen: ${percent} %`);
    // A sample at the new level, so the player hears what they chose.
    this.sounds.play('select');
  }

  /** Moves to the next choice of reduced motion, keeps it, and stops any shake at once if motion is now reduced. */
  private cycleMotion(): void {
    this.motion = nextMotion(this.motion);
    saveMotion(this.motion);
    if (this.reducesMotion()) this.impacts = NO_IMPACTS;
    this.controls.motion.setText(motionLabel(this.motion));
  }

  private skipTutorial(): void {
    this.tutorial.skip();
    rememberTutorialSeen();
  }

  /**
   * Leaving a shared game takes two asks in a row: a stray touch must not throw
   * a player out of a game others are counting on.
   */
  private askToLeave(confirmHint: string): void {
    const now = this.time.now;
    if (this.leaveAskedAt !== null && now - this.leaveAskedAt < LEAVE_CONFIRM_MS) {
      this.goToMenu();
      return;
    }
    this.leaveAskedAt = now;
    this.showNotice(confirmHint);
  }

  private goToMenu(): void {
    // Leaving a shared game closes the connection; the others play on.
    this.coop?.leave();
    this.coop = null;
    clearTicket(tabStore());
    this.scene.start('menu');
  }

  /**
   * An ability button on a hero card: selects that hero and uses the ability.
   * Tapping the button of an ability being aimed cancels the aim instead.
   */
  private tapAbility(heroId: number, ability: number): void {
    const wasAiming = this.aim?.heroId === heroId && this.aim.ability === ability;
    this.selectHero(heroId);
    if (!wasAiming) this.useSelectedAbility(ability);
  }

  private toggleSpeed(): void {
    if (this.coop) return this.refuse('La velocidad no se puede cambiar en cooperativo');
    this.speed = this.speed === 1 ? 2 : 1;
  }

  /** Saves the result the moment the game is won, so closing the tab cannot lose it. */
  private recordVictoryOnce(): void {
    // Stars are earned alone: a shared game does not touch personal progress.
    if (this.coop || this.game_.phase !== 'won' || this.earnedStars !== null) return;
    this.earnedStars = starsFor(this.game_.lives, this.level.startingLives);
    saveProgress(recordVictory(loadProgress(), this.map.id, this.difficulty, this.earnedStars));
  }

  /**
   * Keeps the game each time a wave is over, to be continued later. Only then:
   * leaving in the middle of a wave goes back to the start of that wave.
   * A shared game belongs to everyone in it, so it is never saved alone.
   */
  private saveBetweenWaves(): void {
    const game = this.game_;
    if (this.coop || game.phase !== 'preparing' || game.waveIndex === this.savedWave) return;
    this.savedWave = game.waveIndex;
    keepSavedGame(
      makeSavedGame({ gameId: this.gameId, mapId: this.map.id, difficulty: this.difficulty, mode: this.mode, state: game }),
    );
  }

  /** A game that ended is not offered to be continued. */
  private dropSaveOnceOver(): void {
    if (this.coop || this.saveDropped || !isOver(this.game_)) return;
    this.saveDropped = true;
    dropSavedGame(this.gameId);
  }

  /** An endless game always ends in defeat; that is when its score counts. */
  private recordEndlessOnce(): void {
    if (this.mode !== 'endless' || this.game_.phase !== 'lost' || this.endlessRecorded) return;
    this.endlessRecorded = true;
    const progress = loadProgress();
    const previous = endlessBest(progress, this.map.id, this.difficulty);
    const result = { score: this.game_.score, wave: this.game_.waveIndex + 1 };
    saveProgress(recordEndless(progress, this.map.id, this.difficulty, result));
    if (previous === null || result.score > previous.score) this.showNotice('¡Nuevo récord!');
  }

  private togglePause(): void {
    if (this.coop) return this.refuse('No hay pausa en cooperativo');
    if (isOver(this.game_)) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.aim = null;
      this.towerMenu.close();
    }
  }

  /** Feeds the tutorial what just happened, and remembers once it is over. */
  private followTutorial(): void {
    if (this.tutorial.finished) return;
    const { phase, towers } = this.game_;
    if (towers.length > this.seenTowers) this.tutorial.handle('towerBuilt');
    if (phase === 'wave' && this.seenPhase !== 'wave') this.tutorial.handle('waveStarted');
    if (phase !== 'wave' && this.seenPhase === 'wave') this.tutorial.handle('waveCleared');
    this.seenPhase = phase;
    this.seenTowers = towers.length;
    if (this.tutorial.finished) rememberTutorialSeen();
  }

  /** A click on the map means, in order: confirm an aim, dismiss a menu, open one, select, move. */
  private handleMapClick(x: number, y: number): void {
    if (this.armedSignal !== null) {
      this.sendSignal(this.armedSignal, x, y);
      return;
    }
    if (this.paused) {
      this.refuse('Juego en pausa: pulsa P para continuar');
      return;
    }
    if (this.aim !== null) {
      this.issue({ type: 'useAbility', ...this.aim, x, y });
      this.aim = null;
      return;
    }
    if (this.towerMenu.slot !== null) {
      // Clicking away only dismisses the menu, so it never moves a hero by accident.
      this.towerMenu.close();
      return;
    }
    const slot = this.level.buildSlots.findIndex(
      (point) => Math.hypot(point.x - x, point.y - y) <= SLOT_RADIUS + TAP_MARGIN,
    );
    if (slot !== -1) {
      this.towerMenu.open(this.game_, slot);
      this.sounds.play('menu');
      return;
    }
    // The drawn hero can reach higher than its circle; its head counts too.
    const clicked = this.game_.heroes.find((hero) =>
      tapsUnit({ x, y }, hero, UNIT_SHEETS[HERO_STYLE[hero.type].sprite], HERO_SCALE, HERO_RADIUS, TAP_MARGIN),
    );
    if (clicked) {
      this.selectHero(clicked.id);
    } else if (this.selectedHeroId !== null) {
      this.issue({ type: 'moveHero', heroId: this.selectedHeroId, x, y });
    }
  }

  private selectHero(heroId: number): void {
    if (!this.game_.heroes.some((hero) => hero.id === heroId)) return;
    if (this.coop && !this.coop.session.ownHeroes().includes(heroId)) {
      const owner = this.coop.session.ownerName(heroId);
      return this.refuse(owner ? `Ese héroe lo controla ${owner}` : 'Ese héroe no es tuyo');
    }
    this.selectedHeroId = heroId;
    this.aim = null;
    this.sounds.play('select');
    this.tutorial.handle('heroSelected');
  }

  /**
   * `index` is which of the selected hero's abilities. Instant abilities fire at
   * once; targeted ones wait for a click on the map.
   */
  private useSelectedAbility(index: number): void {
    const hero = this.game_.heroes.find((candidate) => candidate.id === this.selectedHeroId);
    const ability = hero && this.level.heroTypes[hero.type].abilities[index];
    if (!hero || !ability) return;
    if (!canUseAbility(this.game_, this.level, hero, index)) {
      this.refuse(this.whyAbilityIsUnavailable(hero, index));
      return;
    }
    if (ability.targeted) {
      this.towerMenu.close();
      this.aim = { heroId: hero.id, ability: index };
    } else {
      this.aim = null;
      this.issue({
        type: 'useAbility',
        heroId: hero.id,
        ability: index,
        x: hero.x,
        y: hero.y,
      });
    }
  }

  /** Tells the player what is missing, so a refused key press is never silent. */
  private whyAbilityIsUnavailable(hero: Hero, index: number): string {
    const name = HERO_STYLE[hero.type].abilities[index];
    const unlockLevel = this.level.heroTypes[hero.type].abilities[index].unlockLevel;
    if (hero.level < unlockLevel) return `${name} se desbloquea al nivel ${unlockLevel}`;
    if (!isAlive(hero)) return 'El héroe está caído';
    if (isCursed(hero)) {
      return `${HERO_STYLE[hero.type].shortName} está bajo una maldición: sin habilidades por ${Math.ceil(hero.cursedTicks! / TICKS_PER_SECOND)} s`;
    }
    if (this.game_.phase !== 'wave') return 'Las habilidades solo se usan durante una oleada';
    const seconds = Math.ceil(hero.abilityCooldowns[index] / TICKS_PER_SECOND);
    return `${name} en recarga: ${seconds} s`;
  }

  /** Turns down something the player tried, saying why. */
  // --- signals on the map ---------------------------------------------------

  /** A signal button: the next tap on the map places it. Pressed again, it is put away. */
  private armSignal(kind: SignalKind): void {
    this.armedSignal = this.armedSignal === kind ? null : kind;
    this.aim = null;
    this.towerMenu.close();
    if (this.armedSignal) this.showNotice('Toca el mapa donde va la señal');
  }

  private signalAtPointer(kind: SignalKind): void {
    if (!this.coop || isOver(this.game_)) return;
    const at = this.pointerInWorld();
    this.sendSignal(kind, at.x, at.y);
  }

  private sendSignal(kind: SignalKind, x: number, y: number): void {
    this.armedSignal = null;
    // It comes back from the server like everyone else's, so it is shown then.
    this.coop?.session.signal(kind, Math.round(x), Math.round(y));
  }

  private showSignals(coop: CoopLink): void {
    const signals = coop.session.takeSignals();
    for (const signal of signals) this.signalMarks.show(signal, this.time.now);
    if (signals.length > 0) this.sounds.play('menu');
    const before = this.signalMarks.marks.length;
    this.signalMarks.update(this.time.now);
    // Signals come and go by the clock, in a pause too: their arrows follow.
    if (signals.length > 0 || this.signalMarks.marks.length !== before) this.viewAidRedraws.invalidate();
  }

  private refuse(reason: string): void {
    this.showNotice(reason);
    this.sounds.play('refused');
  }

  /** A short message near the top that fades by itself. */
  private showNotice(message: string): void {
    this.tweens.killTweensOf(this.notice);
    this.notice.setText(message).setAlpha(1);
    this.tweens.add({ targets: this.notice, alpha: 0, delay: 1800, duration: 500 });
  }

  /** Announces level ups, and the moment a hero's ability becomes available. */
  private announceLevelUps(): void {
    for (const hero of this.game_.heroes) {
      const known = this.knownLevels.get(hero.id) ?? hero.level;
      this.knownLevels.set(hero.id, hero.level);
      if (hero.level <= known) continue;
      // Feathers burst round its body.
      const feathers = heroLevelUpFx();
      if (isAlive(hero) && this.fx.canPlay(feathers)) {
        this.fx.play(fxSpawns(feathers, { fromX: hero.x, fromY: hero.y, x: hero.x, y: hero.y, radius: 0 }), this.game_.tick);
      }
      const style = HERO_STYLE[hero.type];
      // The ability this level up unlocked, if any.
      const unlocked = this.level.heroTypes[hero.type].abilities.findIndex(
        (ability) => ability.unlockLevel > known && ability.unlockLevel <= hero.level,
      );
      this.showNotice(
        unlocked === -1
          ? `${style.shortName} sube a nivel ${hero.level}`
          : `${style.shortName} sube a nivel ${hero.level}: ${style.abilities[unlocked]} disponible ` +
              `(${hero.id}, luego ${ABILITY_KEYS[unlocked]})`,
      );
    }
  }

  /** A column of light where a fallen hero comes back, as it appears. */
  private welcomeBackHeroes(): void {
    for (const hero of this.game_.heroes) {
      const alive = isAlive(hero);
      const was = this.knownAlive.get(hero.id) ?? alive;
      this.knownAlive.set(hero.id, alive);
      const beam = heroRespawnFx();
      if (!alive || was || !this.fx.canPlay(beam)) continue;
      this.fx.play(fxSpawns(beam, { fromX: hero.x, fromY: hero.y, x: hero.x, y: hero.y, radius: 0 }), this.game_.tick);
    }
  }

  /**
   * A blow landing on a hero who holds enemies back: it raises its shield towards
   * one of them, unless the one before is still up.
   */
  private guardIfBlocking(hero: Hero, tick: number): void {
    const guard = heroBlockFx(hero.type);
    if (!isAlive(hero) || !this.fx.canPlay(guard)) return;
    const last = this.lastBlocks.get(hero.id);
    if (last !== undefined && last <= tick && tick - last < HERO_BLOCK_GAP_TICKS) return;
    const attacker = this.game_.enemies.find((enemy) => enemy.blockedBy === hero.id);
    if (!attacker) return;
    const at = enemyPosition(this.level, attacker);
    this.lastBlocks.set(hero.id, tick);
    this.fx.play(fxSpawns(guard, { fromX: hero.x, fromY: hero.y, x: at.x, y: at.y, radius: 0 }), tick);
  }

  /**
   * Starts the visual effect of every ability cast since the last frame, and
   * drops the ones that finished. Several can play at once, even from one hero.
   */
  private trackCastEffects(): void {
    const tick = this.game_.tick;
    for (const hero of this.game_.heroes) {
      const cast = hero.lastCast;
      if (!cast || this.shownCasts.get(hero.id) === cast.tick) continue;
      this.shownCasts.set(hero.id, cast.tick);
      const impact = abilityImpact(hero.type, cast.ability);
      if (impact) this.queueImpact(impact, cast.tick);
      const radius = this.level.heroTypes[hero.type].abilities[cast.ability].radius;
      if (HERO_STYLE[hero.type].effects[cast.ability] === 'freeze') this.noteFrozenBy(cast, radius);
      const fx = heroAbilityFx(hero.type, cast.ability);
      if (this.fx.canPlay(fx)) {
        this.fx.play(fxSpawns(fx, { fromX: hero.x, fromY: hero.y, x: cast.x, y: cast.y, radius }), cast.tick);
        continue;
      }
      this.castEffects.push({
        kind: HERO_STYLE[hero.type].effects[cast.ability],
        x: cast.x,
        y: cast.y,
        originX: hero.x,
        originY: hero.y,
        radius,
        startTick: cast.tick,
      });
    }
    this.castEffects = this.castEffects.filter(
      (effect) => tick - effect.startTick < CAST_EFFECT_TICKS[effect.kind],
    );
  }

  /** Says a nest fell and what it paid. A shared game set back to before it says so again when it falls again. */
  private announceFallenNests(): void {
    const notice = fallenNestNotice(this.nestsDown, this.game_, this.level);
    if (notice) this.showNotice(notice);
    this.nestsDown = fallenNests(this.game_, this.level);
  }

  /** Notes which heroes' attacks can play as sprites: those whose sheets have arrived. */
  private findSpriteShots(): void {
    if (!this.fx || !this.game_) return;
    this.spriteShotTypes = new Set(
      this.game_.heroes.map((hero) => hero.type).filter((type) => this.fx.canPlay(heroShotFx(type))),
    );
    this.spriteHealTypes = new Set(
      this.game_.heroes.map((hero) => hero.type).filter((type) => this.fx.canPlay(heroHealFx(type))),
    );
    this.spriteTowerShots = new Set(
      Object.entries(this.level.towerTypes).flatMap(([type, tower]) =>
        [null, ...(tower.branches ?? []).map((branch) => branch.id)]
          .filter((branch) => this.fx.canPlay(towerShotFx(type, branch)))
          .map((branch) => towerFxKey(type, branch)),
      ),
    );
  }

  /** Starts the sprite effect of every tower shot since the last frame, where the tower has one. */
  private trackTowerShots(): void {
    for (const tower of this.game_.towers) {
      const shot = tower.lastShot;
      if (!shot || this.shownTowerShots.get(tower.id) === shot.tick) continue;
      this.shownTowerShots.set(tower.id, shot.tick);
      const impact = towerImpact(tower.type, tower.branch);
      if (impact) this.queueImpact(impact, shot.tick);
      if (!this.spriteTowerShots.has(towerFxKey(tower.type, tower.branch))) continue;
      const origin = this.level.buildSlots[tower.slot];
      this.fx.play(towerShotSpawns(towerShotFx(tower.type, tower.branch), origin, shot), shot.tick);
    }
  }

  /** Starts the burst of every heal on an ally since the last frame, where the healer has one. */
  private trackHeals(): void {
    for (const hero of this.game_.heroes) {
      const heal = hero.lastHeal;
      if (!heal || !this.spriteHealTypes.has(hero.type) || this.shownHeals.get(hero.id) === heal.tick) continue;
      this.shownHeals.set(hero.id, heal.tick);
      this.fx.play(heroHealSpawns(hero.type, heal), heal.tick);
    }
  }

  /** Starts the sprite effect of every hero attack since the last frame, where the hero has one. */
  private trackSpriteShots(): void {
    for (const hero of this.game_.heroes) {
      const shot = hero.lastShot;
      if (!shot || !this.spriteShotTypes.has(hero.type) || this.shownShots.get(hero.id) === shot.tick) continue;
      this.shownShots.set(hero.id, shot.tick);
      const radius = this.level.heroTypes[hero.type].splashRadius;
      const action = { fromX: hero.x, fromY: hero.y, x: shot.x, y: shot.y, radius };
      this.fx.play(fxSpawns(heroShotFx(hero.type), action), shot.tick);
    }
  }

  /**
   * Notes the enemies frozen by a tower shot since the last frame, and lets go
   * of those that thawed. A stun from anything else is not ice and is not tinted.
   */
  private trackFrozenEnemies(): void {
    const { game_: game, level } = this;
    for (const tower of game.towers) {
      const shot = tower.lastShot;
      if (!shot?.struck || shot.tick <= this.frozenSeenTick || !towerStats(level, tower).stunTicks) continue;
      for (const hit of shot.struck) this.frozenEnemies.add(hit.id);
    }
    this.frozenSeenTick = game.tick;
    const stunned = new Set(game.enemies.filter((enemy) => enemy.stunTicks > 0).map((enemy) => enemy.id));
    for (const id of this.frozenEnemies) {
      if (!stunned.has(id)) this.frozenEnemies.delete(id);
    }
  }

  /** The enemies a freezing ability stunned where it landed: their stun is ice too. */
  private noteFrozenBy(at: Point, radius: number): void {
    for (const enemy of this.game_.enemies) {
      if (enemy.stunTicks <= 0) continue;
      const position = enemyPosition(this.level, enemy);
      if (Math.hypot(position.x - at.x, position.y - at.y) <= radius + STRIKE_MARGIN) this.frozenEnemies.add(enemy.id);
    }
  }

  /** Aiming ends by itself if the hero dies or the wave finishes meanwhile. */
  private stopAimingIfUnavailable(): void {
    if (!this.aim) return;
    const hero = this.game_.heroes.find((candidate) => candidate.id === this.aim?.heroId);
    if (!hero || !canUseAbility(this.game_, this.level, hero, this.aim.ability)) this.aim = null;
  }

  // --- sprites -----------------------------------------------------------
  // Heroes and enemies stand with their feet `FOOT_DROP` below their map point.
  // Their frames follow game ticks (see `unitFrame`), so they freeze with a pause,
  // and so do their attacks, hits and falls (see `unitMotion`). They are drawn
  // in order of where their feet are (see `unitDepth`).

  private createHeroViews(): void {
    for (const hero of this.game_.heroes) {
      const body = this.add
        .image(hero.x, hero.y + FOOT_DROP, HERO_STYLE[hero.type].sprite, 0)
        .setOrigin(0.5, 1)
        .setScale(HERO_SCALE)
        .setDepth(3);
      // The number matches the key that selects the hero.
      const label = this.add
        .text(hero.x, hero.y, String(hero.id), {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#10140d',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(3);
      this.heroViews.set(hero.id, {
        body,
        label,
        lastX: hero.x,
        hits: { hp: hero.hp, hitTick: null },
        downFrom: { x: hero.x, y: hero.y },
      });
    }
  }

  private syncHeroes(): void {
    const tick = this.game_.tick;
    for (const hero of this.game_.heroes) {
      const view = this.heroViews.get(hero.id);
      if (!view) continue;
      const struck = hero.hp < view.hits.hp;
      view.hits = trackHit(view.hits, hero.hp, tick);
      if (struck) this.guardIfBlocking(hero, tick);
      const sinceHit = ticksSinceHit(view.hits, tick);
      const pose = { moving: isAlive(hero) && isMoving(hero), ticksSinceHit: sinceHit };
      const frame = unitFrame(UNIT_SHEETS[HERO_STYLE[hero.type].sprite], pose, tick, hero.id);
      if (hero.x !== view.lastX) view.body.setFlipX(hero.x < view.lastX);
      view.lastX = hero.x;

      let at: Point = hero;
      let offset = NO_OFFSET;
      let angle = 0;
      let alpha = 1;
      if (isAlive(hero)) {
        view.downFrom = { x: hero.x, y: hero.y };
        const shot = hero.lastShot;
        if (shot) {
          // It turns to whatever it fights. Melee heroes step into the blow;
          // the others are pushed back a little by their own shot.
          if (tick - shot.tick < ATTACK_MOTION_TICKS && shot.x !== hero.x) view.body.setFlipX(shot.x < hero.x);
          const melee = this.level.heroTypes[hero.type].blockCount > 0;
          offset = attackOffset(tick - shot.tick, hero, shot, melee ? LUNGE_REACH : RECOIL_REACH);
        }
      } else {
        // A fallen hero goes down where it stood, then waits, faded, at its spawn point.
        const fall = heroFallPose(respawnTicksOf(this.level) - hero.respawnTicks, view.body.flipX);
        if (fall) {
          at = view.downFrom;
          angle = fall.angle;
          alpha = fall.alpha;
        } else {
          alpha = DOWN_ALPHA;
        }
      }
      view.body
        .setFrame(frame)
        .setPosition(at.x + offset.x, at.y + FOOT_DROP + offset.y)
        .setAngle(angle)
        .setAlpha(alpha);
      setDepthIfChanged(view.body, unitDepth(at.y + FOOT_DROP, false, this.level.height));
      paintTint(view.body, hitTint(sinceHit));
      view.label.setPosition(at.x + 13, at.y + 12).setAlpha(isAlive(hero) ? 1 : DOWN_ALPHA);
    }
  }

  /** Strikes that landed after `sinceTick`: where each hit on an enemy may have come from. */
  private strikesSince(sinceTick: number): Strike[] {
    const { game_: game, level } = this;
    const isNew = (shot: Shot | null): shot is Shot => shot !== null && shot.tick > sinceTick;
    const strikes: Strike[] = [];
    for (const hero of game.heroes) {
      const type = level.heroTypes[hero.type];
      if (isNew(hero.lastShot)) {
        strikes.push({ from: { x: hero.x, y: hero.y }, at: hero.lastShot, reach: STRIKE_MARGIN + type.splashRadius });
      }
      // An ability bursts from where it landed.
      const cast = hero.lastCast;
      if (cast && isNew(cast)) {
        strikes.push({ from: cast, at: cast, reach: STRIKE_MARGIN + type.abilities[cast.ability].radius });
      }
    }
    for (const tower of game.towers) {
      if (!isNew(tower.lastShot)) continue;
      const stats = towerStats(level, tower);
      const reach = stats.quake === true ? stats.range : stats.splashRadius;
      strikes.push({ from: level.buildSlots[tower.slot], at: tower.lastShot, reach: STRIKE_MARGIN + reach });
    }
    return strikes;
  }

  /**
   * A shared game was replaced by the server's copy: enemies missing from it
   * were not killed, and differences in health or cooldowns are corrections,
   * not hits or attacks. Bodies still falling belong to the old copy.
   */
  private adoptEnemiesOf(snapshot: GameState): void {
    this.remains = [];
    this.enemyEffects = [];
    const present = new Map(
      [...snapshot.enemies, ...snapshot.rising.map((fallen) => fallen.enemy)].map((enemy) => [enemy.id, enemy]),
    );
    for (const [id, view] of this.enemyViews) {
      const enemy = present.get(id);
      if (!enemy) {
        this.dropEnemyView(id, view);
        continue;
      }
      view.hits = { hp: enemy.hp, hitTick: null };
      view.heals = { hp: enemy.hp, healTick: null };
      view.attack = startAttackMemory(enemy.blockedBy, enemy.attackCooldownTicks);
      if (view.pulse) view.pulse = { cooldown: enemy.healCooldownTicks, eventTick: null };
      view.shield = { shield: enemy.shield ?? 0, ticks: enemy.shieldTicks ?? 0 };
      view.knockAway = null;
    }
    this.lastDrawn = { tick: snapshot.tick, lives: snapshot.lives };
  }

  private dropEnemyView(id: number, view: EnemyView): void {
    view.sprite.destroy();
    view.shadow?.destroy();
    this.enemyViews.delete(id);
    this.enemyPositions.delete(id);
  }

  private syncEnemies(alpha: number): void {
    const { game_: game, level } = this;
    const tick = game.tick;
    // Built on the first hit of the frame, to tell where hits came from.
    let strikes: Strike[] | null = null;
    // Enemies held by the same hero stand on one spot; spread them on screen.
    const crowd = blockedOffsets(
      this.game_.enemies
        .filter((enemy) => enemy.blockedBy !== null)
        .map((enemy) => {
          const road = this.level.paths[enemy.path];
          const here = pointAt(road, enemy.distance);
          const ahead = pointAt(road, enemy.distance + 1);
          return { id: enemy.id, heroId: enemy.blockedBy!, direction: { x: ahead.x - here.x, y: ahead.y - here.y } };
        }),
    );
    // Views made this frame: those a zombie burst into pop out of it.
    const fresh: EnemyView[] = [];
    const reduced = this.reducesMotion();
    this.statusOverlays.begin();
    // Worked out once a frame: what each enemy gains from the drums it hears.
    const boosts = marchBoosts(game, level);
    let strongestBoost = 0;
    for (const enemy of game.enemies) strongestBoost = Math.max(strongestBoost, level.enemyTypes[enemy.type].drums?.boost ?? 0);
    for (const enemy of game.enemies) {
      const style = ENEMY_STYLE[enemy.type];
      const type = level.enemyTypes[enemy.type];
      const flying = type.flying;
      let view = this.enemyViews.get(enemy.id);
      if (!view) {
        view = this.createEnemyView(enemy);
        fresh.push(view);
        const entry = this.entries[enemy.path];
        if (entry && isFreshSpawn(enemy.distance, entry)) this.gates.spawned(enemy.path, tick);
        if (entry && isBossArrival(enemy.type, enemy.distance, entry)) {
          this.announceBoss(this.level.paths[enemy.path], entry, tick, enemy.type);
        }
        // A skeleton a necromancer just raised comes up out of grave light; a
        // spiderling a brood mother lays simply scuttles out.
        if (type.summoned && isRaisedType(level, enemy.type)) {
          const at = enemyPosition(level, enemy);
          this.enemyEffects = addEnemyEffect(this.enemyEffects, { kind: 'raise', x: at.x, y: at.y, radius: RAISE_RADIUS, startTick: tick });
        }
      }
      view.sprite.setScale(style.scale * popInScale(view.popTick === null ? null : tick - view.popTick));
      if (view.rising) {
        // Back on its feet: its new health is neither a hit nor a heal.
        view.rising = false;
        view.hits = { hp: enemy.hp, hitTick: null };
        view.heals = { hp: enemy.hp, healTick: null };
        view.sprite.setAngle(0);
      }
      view.heals = trackHeal(view.heals, enemy.hp, tick);
      this.trackTraitPulse(view, enemy, type, tick);
      this.trackShieldBreak(view, enemy, style.radius, tick);
      if (enemy.hp < view.hits.hp) {
        // Pushed away from whatever hit it, when that can be told.
        strikes ??= this.strikesSince(this.lastDrawn.tick);
        const at = enemyPosition(level, enemy);
        const from = hitSource(at, strikes);
        view.knockAway = from && { x: at.x - from.x, y: at.y - from.y };
      }
      view.hits = trackHit(view.hits, enemy.hp, tick);
      const attackBefore = view.attack.attackTick;
      view.attack = trackEnemyAttack(
        view.attack,
        enemy.blockedBy,
        enemy.attackCooldownTicks,
        type.attackIntervalTicks,
        tick,
      );
      view.stunned = enemy.stunTicks > 0;
      if (view.attack.attackTick !== null && view.attack.attackTick !== attackBefore) {
        this.showThorns(view.attack.attackTick, enemy.blockedBy);
      }
      // Extrapolate the pending fraction of a step so motion stays smooth.
      const stopped = enemy.stunTicks > 0 || enemy.blockedBy !== null;
      const lookAhead = stopped ? 0 : (enemy.speed * marchPace(level, enemy, boosts) * alpha * STEP_MS) / 1000;
      const onRoad = pointAt(this.level.paths[enemy.path], enemy.distance + lookAhead);
      const target = crowd.get(enemy.id) ?? { x: 0, y: 0 };
      view.offset.x += (target.x - view.offset.x) * 0.2;
      view.offset.y += (target.y - view.offset.y) * 0.2;
      const ground = { x: onRoad.x + view.offset.x, y: onRoad.y + view.offset.y };

      // Walkers step through their run frames; flyers also hover above their shadow.
      const sheet = UNIT_SHEETS[style.sprite];
      const lift = flying ? 16 + Math.sin((tick / 6 + enemy.id) / 2) * 3 : 0;
      const sinceHit = ticksSinceHit(view.hits, tick);
      const pose = { moving: !stopped, ticksSinceHit: sinceHit };
      // Facing follows the road, not the sideways shuffle into the crowd.
      if (view.lastX !== Number.NEGATIVE_INFINITY && onRoad.x !== view.lastX) {
        view.sprite.setFlipX(onRoad.x < view.lastX);
      }
      view.lastX = onRoad.x;
      // A held enemy lunges at the hero holding it; a hit knocks it back a little.
      const blocker = enemy.blockedBy === null ? undefined : game.heroes.find((hero) => hero.id === enemy.blockedBy);
      const sinceAttack = view.attack.attackTick === null ? null : tick - view.attack.attackTick;
      const lunge = blocker ? attackOffset(sinceAttack, ground, blocker, LUNGE_REACH) : NO_OFFSET;
      const knock = knockbackOffset(sinceHit, view.knockAway);
      const drawn = { x: ground.x + lunge.x + knock.x, y: ground.y + lunge.y + knock.y };
      view.frame = unitFrame(sheet, pose, tick, enemy.id);
      view.sprite
        .setFrame(view.frame)
        .setPosition(drawn.x, drawn.y + FOOT_DROP - lift);
      setDepthIfChanged(view.sprite, unitDepth(ground.y + FOOT_DROP, flying, level.height));
      // A hit flashes over a heal and the ice; between hits a frozen enemy stays icy blue,
      // a ghost pale blue and a berserker as red as it is enraged.
      const sinceHeal = view.heals.healTick === null ? null : tick - view.heals.healTick;
      const fury = rage(level, enemy);
      if (rageFlared(view.rage, fury)) {
        this.enemyEffects = addEnemyEffect(this.enemyEffects, {
          kind: 'rageFlare',
          x: ground.x,
          y: ground.y,
          radius: RAGE_FLARE_RADIUS,
          startTick: tick,
        });
      }
      view.rage = fury;
      const own = type.hidden ? GHOST_TINT : (rageTint(fury) ?? enemyTint(enemy.type));
      paintTint(
        view.sprite,
        hitTint(sinceHit) ?? healTint(sinceHeal) ?? (this.frozenEnemies.has(enemy.id) ? FROZEN : own),
      );
      // A ghost is faint while the towers cannot see it.
      if (type.hidden) setAlphaIfChanged(view.sprite, ghostAlpha(isRevealed(game, level, enemy)));
      this.trackBurrow(view, enemy, ground, tick);
      // The shadow lies where the feet would stand.
      view.shadow?.setPosition(drawn.x, drawn.y + FOOT_DROP - 2);
      view.frozen = enemy.stunTicks > 0 && this.frozenEnemies.has(enemy.id);
      view.burning = isBurning(enemy);
      view.status = view.underground ? null : enemyStatus(enemy, this.frozenEnemies.has(enemy.id));
      if (view.status) {
        const feet = { x: drawn.x, y: drawn.y + FOOT_DROP - lift };
        const at = statusAnchor(view.status, feet, feet.y - sheet.bodyRows * style.scale);
        const frame = statusFrame(view.status, tick, enemy.id, reduced);
        this.statusOverlays.show(view.status, enemy.id, at.x, at.y, view.sprite.depth, frame);
      }
      // Rings and health bars go around the body, and keep still through its moves.
      this.enemyPositions.set(enemy.id, { x: ground.x, y: ground.y - lift - bodyCenterRise(sheet, style.scale) });
      view.ground = ground;
      view.lift = lift;
      view.distanceLeft = distanceToExit(level, enemy);
      // Its top speed: a berserker hurt between frames may walk out faster than
      // it did, and any enemy may come to hear the drums.
      view.speed = topSpeed(level, enemy, strongestBoost);
    }
    this.statusOverlays.end();
    for (const fallen of game.rising) this.syncRisingEnemy(fallen.enemy, fallen.ticksLeft);
    // Gone from the game: killed, and then it leaves a body that falls, or out
    // of the map, costing lives, and then it simply goes. One lying on the road
    // to rise again is not gone.
    const vanished: Vanished[] = vanishedIds(this.enemyViews.keys(), game).map((id) => {
      const view = this.enemyViews.get(id)!;
      return { id, distanceLeft: view.distanceLeft, livesCost: view.livesCost, speed: view.speed };
    });
    if (vanished.length > 0) {
      const escaped = escapedEnemies(vanished, {
        livesLost: this.lastDrawn.lives - game.lives,
        ticks: tick - this.lastDrawn.tick,
        outOfLives: game.lives === 0,
      });
      for (const { id } of vanished) {
        const view = this.enemyViews.get(id)!;
        if (!escaped.has(id)) {
          if (!view.stunned && struckAsItFell(view.attack, tick - this.lastDrawn.tick)) this.showThorns(tick, view.attack.blockedBy);
          this.leaveRemains(id, view, tick);
          // The smaller ones it split into pop out of a burst of dust, in front of its body.
          const split = level.enemyTypes[view.type].splitInto;
          if (split) {
            this.enemyEffects = addEnemyEffect(this.enemyEffects, {
              kind: 'splitPuff',
              x: view.ground.x,
              y: view.ground.y,
              radius: (split.spacing * (split.count - 1)) / 2 + SPLIT_PUFF_MARGIN,
              startTick: tick,
            });
            for (const piece of fresh) {
              if (piece.type !== split.type || piece.popTick !== null) continue;
              piece.popTick = tick;
              piece.sprite.setScale(ENEMY_STYLE[piece.type].scale * popInScale(0));
            }
          }
        }
        this.dropEnemyView(id, view);
      }
    }
    this.enemyEffects = activeEnemyEffects(this.enemyEffects, tick);
    this.lastDrawn = { tick, lives: game.lives };
  }

  /**
   * A boss comes onto the map: a rift tears open at its gate, the map darkens
   * and rumbles, and the first of the wave is announced. Every player sees it
   * at the same point of the game: when the boss appears in it.
   */
  private announceBoss(road: Path, entry: EntryPoint, tick: number, enemyType: string): void {
    const fx = bossArrivalFx();
    if (this.fx.canPlay(fx)) {
      // A step in front of the gate, so the whole rift is on screen.
      const at = pointAt(road, entry.distance + BOSS_RIFT_AHEAD);
      const y = at.y + FOOT_DROP;
      this.fx.play(fxSpawns(fx, { fromX: at.x, fromY: y, x: at.x, y, radius: 0 }), tick);
    }
    this.queueImpact(BOSS_ARRIVAL_IMPACT, tick);
    this.bossArrivalTick = tick;
    if (this.bossNoticeWave !== this.game_.waveIndex) {
      this.bossNoticeWave = this.game_.waveIndex;
      this.showNotice(ENEMY_STYLE[enemyType]?.notice ?? BOSS_NOTICE);
    }
  }

  /** A worm goes through the ground with a burst of sand. Its sprite is only there to measure it: it is drawn whole. */
  private trackBurrow(view: EnemyView, enemy: Enemy, ground: Point, tick: number): void {
    if (ENEMY_STYLE[enemy.type].drawn !== 'worm') return;
    view.sprite.setVisible(false);
    const underground = isUnderground(enemy);
    if (underground === view.underground) return;
    view.underground = underground;
    this.enemyEffects = addEnemyEffect(this.enemyEffects, {
      kind: 'sandBurst',
      x: ground.x,
      y: ground.y,
      radius: SAND_BURST_RADIUS,
      startTick: tick,
    });
  }

  /** A healer's heal, a shield bearer's shields or a witch's curse, spotted from its cooldown starting over, play a pulse. */
  private trackTraitPulse(view: EnemyView, enemy: Enemy, type: EnemyType, tick: number): void {
    const pulse = traitPulse(type);
    if (!view.pulse || !pulse) return;
    const before = view.pulse.eventTick;
    view.pulse = trackCooldownRestart(view.pulse, enemy.healCooldownTicks, pulse.intervalTicks, tick);
    if (view.pulse.eventTick === null || view.pulse.eventTick === before) return;
    const at = enemyPosition(this.level, enemy);
    this.enemyEffects = addEnemyEffect(this.enemyEffects, {
      kind: pulse.kind,
      x: at.x,
      y: at.y,
      radius: pulse.radius,
      startTick: view.pulse.eventTick,
    });
  }

  /** A shield a hit broke since the last frame flashes as it goes. */
  private trackShieldBreak(view: EnemyView, enemy: Enemy, radius: number, tick: number): void {
    if (!trackShield(view.shield, enemy.shield ?? 0, enemy.shieldTicks ?? 0, tick - this.lastDrawn.tick)) return;
    const at = this.enemyPositions.get(enemy.id) ?? enemyPosition(this.level, enemy);
    this.enemyEffects = addEnemyEffect(this.enemyEffects, {
      kind: 'shieldBreak',
      x: at.x,
      y: at.y,
      radius: radius + SHIELD_BUBBLE_MARGIN,
      startTick: tick,
    });
  }

  private createEnemyView(enemy: Enemy): EnemyView {
    const level = this.level;
    const style = ENEMY_STYLE[enemy.type];
    const type = level.enemyTypes[enemy.type];
    const sprite = this.add.image(0, 0, style.sprite, 0).setOrigin(0.5, 1).setScale(style.scale);
    // Flyers cast a shadow on the ground, so their height reads at a glance.
    const shadow = type.flying
      ? this.add.ellipse(0, 0, style.radius * 1.6, style.radius * 0.7, 0x000000, 0.28).setDepth(1)
      : null;
    const view: EnemyView = {
      sprite,
      shadow,
      type: enemy.type,
      unit: style.sprite,
      flying: type.flying,
      lastX: Number.NEGATIVE_INFINITY,
      offset: { x: 0, y: 0 },
      hits: { hp: enemy.hp, hitTick: null },
      attack: startAttackMemory(enemy.blockedBy, enemy.attackCooldownTicks),
      stunned: enemy.stunTicks > 0,
      knockAway: null,
      ground: { x: 0, y: 0 },
      lift: 0,
      frame: 0,
      distanceLeft: distanceToExit(level, enemy),
      speed: topSpeed(level, enemy),
      livesCost: type.livesCost,
      heals: { hp: enemy.hp, healTick: null },
      pulse: traitPulse(type) ? { cooldown: enemy.healCooldownTicks, eventTick: null } : null,
      shield: { shield: enemy.shield ?? 0, ticks: enemy.shieldTicks ?? 0 },
      rising: false,
      popTick: null,
      status: null,
      frozen: false,
      burning: isBurning(enemy),
      underground: isUnderground(enemy),
      rage: rage(level, enemy),
    };
    this.enemyViews.set(enemy.id, view);
    return view;
  }

  /**
   * An enemy lying on the road until it rises: it falls where it was killed,
   * lies there, and gets back up by playing the fall backwards. It leaves no
   * body behind: it is not dead.
   */
  private syncRisingEnemy(enemy: Enemy, ticksLeft: number): void {
    const view = this.enemyViews.get(enemy.id) ?? this.createEnemyView(enemy);
    const revive = this.level.enemyTypes[enemy.type].revive;
    const since = (revive?.delayTicks ?? ticksLeft) - ticksLeft;
    const pose = risePose(since, ticksLeft, view.sprite.flipX);
    // Where it was last drawn standing; a view made while it lies there finds its spot on the road.
    if (!view.rising && view.lastX === Number.NEGATIVE_INFINITY) {
      view.ground = pointAt(this.level.paths[enemy.path], enemy.distance);
    }
    view.rising = true;
    view.sprite
      .setFrame(view.frame)
      .setPosition(view.ground.x, view.ground.y + FOOT_DROP)
      .setAngle(pose.angle)
      .setAlpha(pose.alpha);
    setDepthIfChanged(view.sprite, unitDepth(view.ground.y + FOOT_DROP, false, this.level.height));
    paintTint(view.sprite, null);
    view.shadow?.setPosition(view.ground.x, view.ground.y + FOOT_DROP - 2);
    // No rings or health bar over it meanwhile.
    this.enemyPositions.delete(enemy.id);
  }

  /**
   * How the units are drawn right now, for the browser tests: where each one
   * stands (its map point; the feet are a fixed distance below), its depth,
   * and the bodies still falling. Reads only; the game never calls it.
   */
  describeUnitsForTests() {
    const units = [
      ...this.game_.heroes.filter(isAlive).map((hero) => ({
        kind: 'hero' as const,
        id: hero.id,
        y: hero.y,
        depth: this.heroViews.get(hero.id)?.body.depth ?? 0,
        flying: false,
      })),
      ...[...this.enemyViews].map(([id, view]) => ({
        kind: 'enemy' as const,
        id,
        y: view.ground.y,
        depth: view.sprite.depth,
        flying: view.flying,
      })),
    ];
    const bodies = this.remains.map((body, index) => {
      const sprite = this.remainsSprites[index];
      return {
        id: body.id,
        startTick: body.startTick,
        alpha: sprite?.alpha ?? 0,
        angle: sprite?.angle ?? 0,
        depth: sprite?.depth ?? 0,
        visible: sprite?.visible ?? false,
        interactive: Boolean(sprite?.input),
      };
    });
    // Each tower by the row it stands on, given like the units' (feet `FOOT_DROP` below `y`).
    const towers = this.game_.towers.flatMap((tower) => {
      const view = this.towerViews.get(tower.id);
      if (!view) return [];
      const parts = [view.base, view.banner].map((part) => part.depth);
      return [{ slot: tower.slot, y: view.base.y - FOOT_DROP, depth: Math.min(...parts), topDepth: Math.max(...parts) }];
    });
    const labels = [...this.heroViews.values(), ...this.towerViews.values()].map((view) => view.label.depth);
    return {
      tick: this.game_.tick,
      units,
      towers,
      bodies,
      lowestMarkDepth: Math.min(this.overlay.depth, ...labels),
    };
  }

  /**
   * The towers as drawn, for the browser tests: the open menu, each tower's
   * level badge, the frozen enemies with their tint, and the spots blocked by
   * rocks or cleared. Reads only.
   */
  describeTowersForTests() {
    return {
      menu: this.towerMenu.describeForTests(),
      towers: this.game_.towers.map((tower) => {
        const label = this.towerViews.get(tower.id)?.label;
        return {
          slot: tower.slot,
          level: tower.level,
          branch: tower.branch,
          badgeText: label?.text ?? null,
          badgeColor: label?.style.backgroundColor || null,
          disabled: this.towerViews.get(tower.id)?.disabled ?? false,
        };
      }),
      frozen: [...this.frozenEnemies].map((id) => ({ id, tint: this.enemyViews.get(id)?.sprite.tintTopLeft ?? null })),
      spots: this.blockedSpots.describeForTests(),
    };
  }

  /**
   * The enemies as drawn, for the browser tests: each one's type, whether it
   * lies on the road waiting to rise, its angle and tint, and the heals and
   * bursts still playing. Reads only.
   */
  describeEnemiesForTests() {
    return {
      tick: this.game_.tick,
      enemies: [...this.enemyViews].map(([id, view]) => ({
        id,
        type: view.type,
        rising: view.rising,
        angle: view.sprite.angle,
        tint: view.sprite.isTinted ? view.sprite.tintTopLeft : null,
        healTick: view.heals.healTick,
        popTick: view.popTick,
        depth: view.sprite.depth,
        underground: view.underground,
        burning: view.burning,
      })),
      structures: this.structures.describeForTests(this.game_),
      effects: this.enemyEffects.map(({ kind, startTick }) => ({ kind, startTick })),
      statuses: this.statusOverlays.describeForTests(),
    };
  }

  private leaveRemains(id: number, view: EnemyView, tick: number): void {
    // Its death where it fell, at its feet (a flyer's are up in the air): a puff, or
    // whatever its kind or what killed it shows (see `enemyDeathFx`).
    if (isBossLike(view.type)) this.queueImpact(BOSS_DEATH_IMPACT, tick);
    const feet = { x: view.ground.x, y: view.ground.y + FOOT_DROP - view.lift };
    const fireDelay = view.frozen ? null : view.burning ? 0 : this.fireDelayAt(view.ground, tick);
    const cause: DeathCause = view.frozen ? 'frozen' : fireDelay !== null ? 'burn' : null;
    let death = enemyDeathFx(view.type, cause);
    const showy = this.fx.playingNames().filter(isShowyDeath).length;
    if (death.some((use) => isShowyDeath(use.name)) && (showy >= MAX_SHOWY_DEATHS || !this.fx.canPlay(death))) {
      death = plainDeathFx();
    }
    if (this.fx.canPlay(death)) {
      // A death by fire waits for the fire to land: the meteor's rock, the cannon's ball.
      const delay = cause === 'burn' ? (fireDelay ?? 0) : 0;
      const spawns = fxSpawns(death, { fromX: feet.x, fromY: feet.y, x: feet.x, y: feet.y, radius: 0 });
      this.fx.play(spawns.map((spawn) => ({ ...spawn, delayTicks: spawn.delayTicks + delay })), tick);
    }
    this.hopCoin(feet, tick);
    // A worm goes back to the sand.
    if (ENEMY_STYLE[view.type].drawn === 'worm') {
      const { x, y } = view.ground;
      this.enemyEffects = addEnemyEffect(this.enemyEffects, { kind: 'sandBurst', x, y, radius: SAND_BURST_RADIUS * 1.5, startTick: tick });
      return;
    }
    // A ghost leaves no body behind: it rose away.
    if (this.level.enemyTypes[view.type].hidden) return;
    this.remains = addRemains(this.remains, {
      id,
      sprite: view.unit,
      frame: view.frame,
      // Full size, even for a small zombie killed before it finished popping out.
      scale: ENEMY_STYLE[view.type].scale,
      x: view.ground.x,
      y: view.ground.y + FOOT_DROP,
      lift: view.lift,
      flipX: view.sprite.flipX,
      flying: view.flying,
      startTick: tick,
    });
  }

  /**
   * Ticks from now until fire lands on `at`, if a shot or ability with fire
   * (see `fireImpactTicks`) fired since the enemies were last drawn reaches it;
   * null when none does. The damage comes when it is fired, the fire a little later.
   */
  private fireDelayAt(at: Point, tick: number): number | null {
    const { game_: game, level } = this;
    const since = this.lastDrawn.tick;
    const delays: number[] = [];
    const reaches = (spot: Point, reach: number) => Math.hypot(at.x - spot.x, at.y - spot.y) <= reach + STRIKE_MARGIN;
    for (const hero of game.heroes) {
      const cast = hero.lastCast;
      if (!cast || cast.tick <= since) continue;
      const impact = fireImpactTicks(heroAbilityFx(hero.type, cast.ability));
      const radius = level.heroTypes[hero.type].abilities[cast.ability].radius;
      if (impact !== null && reaches(cast, radius)) delays.push(cast.tick + impact - tick);
    }
    for (const tower of game.towers) {
      const shot = tower.lastShot;
      if (!shot || shot.tick <= since) continue;
      const impact = fireImpactTicks(towerShotFx(tower.type, tower.branch));
      if (impact !== null && reaches(shot, towerStats(level, tower).splashRadius)) delays.push(shot.tick + impact - tick);
    }
    return delays.length === 0 ? null : Math.max(0, Math.min(...delays));
  }

  /**
   * A coin hopping from a killed enemy's feet to the gold in the status bar, as
   * its bounty is counted. Only drawn: the number in the bar is the game's. A few
   * at a time; none with reduced motion, where the number alone says it.
   */
  private hopCoin(feet: Point, tick: number): void {
    if (this.reducesMotion() || !this.fx.canPlay(COIN_HOP)) return;
    if (this.fx.playingNames().filter((name) => name === 'coin').length >= MAX_COINS) return;
    this.fx.play(coinHopSpawns(feet, this.goldCounterPoint()), tick);
  }

  /**
   * Where a coin ends its hop: on the gold in the status bar, just after «Oro:».
   * The coin's point is under it, so the point goes that far below the line's middle.
   */
  private goldCounterPoint(): Point {
    const hud = this.hud;
    const text = hud.text;
    const label = 'Oro: ';
    const at = text.indexOf(label);
    // The bar is fixed to the screen and the coin flies over the world: where the bar is now, in the world.
    const { x: viewX, y: viewY } = this.view;
    if (at < 0) return { x: viewX + hud.x + 40, y: viewY + hud.y + hud.height / 2 + COIN_BELOW };
    hud.style.syncFont(hud.canvas, hud.context);
    const before = hud.context.measureText(text.slice(0, at + label.length)).width;
    return {
      x: Math.round(viewX + hud.x + (hud.padding.left ?? 0) + before + 10),
      y: Math.round(viewY + hud.y + hud.height / 2) + COIN_BELOW,
    };
  }

  /**
   * Draws the bodies of killed enemies as they fall and fade, timed by game
   * ticks. The images are kept and reused: a busy wave makes no new ones once
   * the list is full. They are never interactive, so taps go through them.
   */
  private syncRemains(): void {
    const tick = this.game_.tick;
    this.remains = activeRemains(this.remains, tick);
    this.remains.forEach((body, index) => {
      const sprite = (this.remainsSprites[index] ??= this.add.image(0, 0, body.sprite).setOrigin(0.5, 1));
      const since = tick - body.startTick;
      const pose = deathPose(since, body.flipX);
      // A flyer drops to the ground as it falls.
      const flying = body.flying && pose.drop < 1;
      sprite
        .setTexture(body.sprite, body.frame)
        .setScale(body.scale)
        .setFlipX(body.flipX)
        .setPosition(body.x, body.y - body.lift * (1 - pose.drop))
        .setAngle(pose.angle)
        .setAlpha(pose.alpha)
        .setVisible(true);
      // On the ground a body lies under every living unit; a flyer is only there once it lands.
      setDepthIfChanged(
        sprite,
        flying ? unitDepth(body.y, true, this.level.height) : remainsDepth(body.y, this.level.height),
      );
      paintTint(sprite, hitTint(since));
    });
    for (let index = this.remains.length; index < this.remainsSprites.length; index++) {
      this.remainsSprites[index].setVisible(false);
    }
  }

  /** Spikes out of the hero an enemy has just hit, if it has thorns. One the blow brought down had them where it stood. */
  private showThorns(tick: number, heroId: number | null): void {
    const hero = this.game_.heroes.find((candidate) => candidate.id === heroId);
    if (!hero || !this.level.heroTypes[hero.type].thorns) return;
    const { x, y } = isAlive(hero) ? hero : (this.heroViews.get(hero.id)?.downFrom ?? hero);
    this.enemyEffects = addEnemyEffect(this.enemyEffects, { kind: 'thorns', x, y, radius: HERO_RADIUS, startTick: tick });
  }

  private drawBursts(): void {
    this.burstLayer.clear();
    drawSplashRings(this.burstLayer, {
      game: this.game_,
      level: this.level,
      spriteTowerShots: this.spriteTowerShots,
    });
    drawBlessedGround(this.burstLayer, this.game_, this.level, TOWER_FOOT);
    for (const effect of this.enemyEffects) {
      if (isGroundEffect(effect.kind)) drawEnemyEffect(this.burstLayer, effect, this.game_.tick);
    }
    // Brood mothers and their spiderlings walk on spider's legs, under their
    // bodies; only those on screen, give or take their reach.
    const seen = this.cameras.main.worldView;
    for (const enemy of this.game_.enemies) {
      const style = ENEMY_STYLE[enemy.type];
      if (style?.legs !== 'spider') continue;
      const at = this.enemyPositions.get(enemy.id);
      const span = style.radius * SPIDER_LEG_SPAN;
      if (!at || !isInView(seen, at.x, at.y, span)) continue;
      const moving = enemy.stunTicks === 0 && enemy.blockedBy === null;
      drawSpiderLegs(this.burstLayer, at.x, at.y, span, spiderLegs(this.game_.tick, enemy.id, moving, this.legSwings));
    }
    this.drawOwnBodies(seen);
    this.upgradeGlows = this.upgradeGlows.filter((glow) => this.game_.tick - glow.tick < UPGRADE_GLOW_TICKS);
    for (const glow of this.upgradeGlows) {
      const t = (this.game_.tick - glow.tick) / UPGRADE_GLOW_TICKS;
      this.burstLayer.lineStyle(3, UPGRADE_GLOW_COLOR, 1 - t);
      this.burstLayer.strokeEllipse(glow.x, glow.y - 4, 20 + 24 * t, 8 + 10 * t);
    }
  }

  /** What no sprite shows, under the units: a worm or its mound, and a drummer's drum. Only what is on screen. */
  private drawOwnBodies(seen: Phaser.Geom.Rectangle): void {
    const tick = this.game_.tick;
    for (const enemy of this.game_.enemies) {
      const style = ENEMY_STYLE[enemy.type];
      const drums = this.level.enemyTypes[enemy.type].drums;
      if (style.drawn !== 'worm' && !drums) continue;
      const at = this.enemyPositions.get(enemy.id);
      const view = this.enemyViews.get(enemy.id);
      if (!at || !view || !isInView(seen, at.x, at.y, drums ? drums.radius : OWN_BODY_SPAN)) continue;
      if (drums) {
        drawDrum(this.burstLayer, at.x, at.y + 8, drums.radius, drumBeat(tick, enemy.id), enemy.stunTicks === 0);
        continue;
      }
      const road = this.level.paths[enemy.path];
      const body = wormTrail(enemy.distance, tick, enemy.id).map(({ distance, side }) => {
        const point = pointAt(road, distance);
        const next = pointAt(road, distance + 1);
        return { x: point.x - (next.y - point.y) * side, y: point.y + (next.x - point.x) * side };
      });
      if (view.underground) {
        drawMound(this.burstLayer, view.ground, body, style.radius);
        continue;
      }
      const here = pointAt(road, enemy.distance);
      const ahead = pointAt(road, enemy.distance + 1);
      const flash = hitTint(ticksSinceHit(view.hits, tick)) !== null;
      drawWorm(this.burstLayer, view.ground, body, style.radius, Math.atan2(ahead.y - here.y, ahead.x - here.x), flash);
    }
  }

  /**
   * A pillar of gold light at an upgraded tower. Until its sheet arrives, a gold ring
   * drawn with the bursts stands in for it.
   */
  private celebrateUpgrade(slot: number): void {
    const point = this.level.buildSlots[slot];
    const tick = this.game_.tick;
    if (this.fx.canPlay(towerUpgradeFx())) this.fx.play(towerUpgradeSpawns(point), tick);
    else this.upgradeGlows.push({ x: point.x, y: point.y + TOWER_FOOT, tick });
  }

  private syncTowers(): void {
    const standing = new Set<number>();
    for (const tower of this.game_.towers) {
      standing.add(tower.id);
      let view = this.towerViews.get(tower.id);
      if (!view) {
        const point = this.level.buildSlots[tower.slot];
        // The tower stands on the bottom row of its art, a little below the middle of its spot,
        // and is drawn among the units by that row: in front of those behind it, behind those in front.
        const depth = towerDepths(point.y + TOWER_FOOT, this.level.height);
        // Its kind's first level until the art is set below.
        const first = towerArt(tower.type, 0, null).body;
        const base = this.add
          .image(point.x, point.y + TOWER_FOOT, first)
          .setOrigin(0.5, 1)
          .setScale(TOWER_ART_SCALE)
          .setDepth(depth.base);
        const banner = this.add
          .image(point.x, point.y + TOWER_FOOT, first)
          .setOrigin(0.5, 1)
          .setScale(TOWER_ART_SCALE)
          .setDepth(depth.banner)
          .setVisible(false);
        const label = this.add
          .text(point.x + 15, point.y + 14, '', {
            fontFamily: FONT,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#10140d',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          // Over the units, like the heroes' numbers: a unit in front never hides the level.
          .setDepth(3);
        view = { base, banner, label, level: -1, branch: null, badge: null, disabled: false };
        this.towerViews.set(tower.id, view);
      }
      if (tower.level !== view.level || tower.branch !== view.branch) {
        // A tower that was already standing has just been upgraded: celebrate it.
        if (view.level >= 0) this.celebrateUpgrade(tower.slot);
        view.level = tower.level;
        view.branch = tower.branch;
        const art = towerArt(tower.type, tower.level, tower.branch);
        view.base.setTexture(art.body);
        view.banner.setVisible(art.banner !== null);
        if (art.banner !== null) view.banner.setTexture(art.banner);
      }
      // Dimmed while a saboteur keeps it out of action; the overlay adds smoke and sparks.
      const disabled = !isTowerWorking(tower);
      if (disabled !== view.disabled) {
        view.disabled = disabled;
        paintTint(view.base, disabledTint(disabled));
        paintTint(view.banner, disabledTint(disabled));
      }
      // The number is the tower's level; a specialized tower's sits on a badge
      // in the colour of its branch, the colour of its banner.
      view.label.setText(String(tower.level + 1));
      const badge = tower.branch === null ? null : (BRANCH_STYLE[tower.branch]?.color ?? null);
      if (badge !== view.badge) {
        view.badge = badge;
        if (badge === null) {
          view.label.setBackgroundColor('').setPadding(0).setColor('#ffffff').setStroke('#10140d', 3);
        } else {
          view.label.setBackgroundColor(cssColor(badge)).setPadding(4, 1).setColor('#10140d').setStroke('#10140d', 0);
        }
      }
    }
    for (const [id, view] of this.towerViews) {
      if (!standing.has(id)) {
        view.base.destroy();
        view.banner.destroy();
        view.label.destroy();
        this.towerViews.delete(id);
      }
    }
  }

  // --- interface ---------------------------------------------------------

  private createInterface(): void {
    const { width, height } = SCREEN;
    // On a map that scrolls, everything made here stays fixed to the screen
    // while the view pans (see `pinToScreen`). On one the size of the screen it
    // is left as it always was, shaking with the board.
    const before = new Set(this.children.list);

    this.hud = this.add
      .text(16, 12, '', {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b1f17',
        strokeThickness: 4,
      })
      .setDepth(10);

    // Shows the tutorial step during a first game, and the controls afterwards.
    this.hint = this.add
      .text(HINT_LEFT, 44, '', {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b1f17',
        strokeThickness: 3,
        wordWrap: { width: HINT_WIDTH },
      })
      .setDepth(10);

    // Top right, from the edge inwards. Everything a key does has a button here
    // or on the hero cards, so the game can be played by touch alone.
    let right = width - 16;
    const topButton = (
      label: string,
      buttonWidth: number,
      onClick: () => void,
      primary = false,
      on: 'pointerdown' | 'pointerup' = 'pointerdown',
    ) => {
      const button = this.button(right, 12, label, onClick, { width: buttonWidth, primary, on });
      button.setOrigin(1, 0);
      right -= buttonWidth + 6;
      return button;
    };
    const sound = topButton('', 76, () => this.toggleSound());
    // A shared game cannot be paused or sped up by one player; it has the
    // signals in their place.
    const pause = this.coop ? undefined : topButton('Pausa', 70, () => this.togglePause());
    const speed = this.coop ? undefined : topButton('', 48, () => this.toggleSpeed());
    const going = this.coop ? topButton(SIGNAL_STYLE.going.label, 76, () => this.armSignal('going')) : undefined;
    const help = this.coop ? topButton(SIGNAL_STYLE.help.label, 76, () => this.armSignal('help')) : undefined;
    const leave = this.coop
      ? topButton('Salir', 56, () =>
          this.askToLeave('Toca «Salir» otra vez para dejar la partida. Los demás siguen jugando.'),
        )
      : undefined;
    // Some browsers, the iPhone's among them, do not let a page go full screen.
    this.fullscreenButton = this.scale.fullscreen.available
      ? topButton('', 84, () => this.scale.toggleFullscreen(), false, 'pointerup')
      : null;
    const wave = topButton('Iniciar oleada', 132, () => this.startWaveOrToggleReady(), true);

    this.gameLabel = this.add
      .text(width - 16, 50, this.describeGame(), {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b1f17',
        strokeThickness: 3,
      })
      .setOrigin(1, 0)
      .setDepth(10);
    const skip = this.button(width - 16, 72, 'Saltar tutorial', () => this.skipTutorial(), {
      width: 124,
    }).setOrigin(1, 0);
    // The label and the button under it move left together, clear of a portal at the right edge.
    const column = [this.gameLabel, skip];
    const shift = shiftClear(unionRect(column.map(rectOf)), this.portalRects, 'right', PORTAL_GAP);
    for (const text of column) text.setX(text.x + shift);

    this.heroCards = new HeroCards(
      this,
      this.level,
      this.game_.heroes,
      (heroId) => {
        this.selectHero(heroId);
        this.centerOnHeroIfPressedTwice(`card-${heroId}`, heroId);
      },
      (heroId, ability) => this.tapAbility(heroId, ability),
    );
    // The menu stands beside its slot, in the world, and opens inside the part of it on screen.
    this.towerMenu = new TowerMenu(this, this.level, (command) => this.issue(command), () => ({
      x: Math.round(this.view.x),
      y: Math.round(this.view.y),
      width: SCREEN.width,
      height: SCREEN.height,
    }));

    this.notice = this.add
      .text(width / 2, 100, '', {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffe066',
        backgroundColor: '#22281d',
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(18)
      .setAlpha(0);

    // One big title shared by the pause and the end of the game, with the two
    // choices that make sense in each case right under it.
    this.bigTitle = this.add
      .text(width / 2, height / 2 - 56, '', {
        fontFamily: FONT,
        fontSize: '60px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b1f17',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.endLine = this.add
      .text(width / 2, height / 2 - 8, '', {
        fontFamily: FONT,
        fontSize: `${END_LINE_SIZE.largest}px`,
        fontStyle: 'italic',
        color: '#e9e2c8',
        stroke: '#1b1f17',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);
    const choice = (offset: number, label: string, onClick: () => void, primary = false) =>
      this.button(width / 2 + offset, height / 2 + 26, label, onClick, { width: 170, primary })
        .setOrigin(0.5)
        .setDepth(21);
    const resume = choice(-92, 'Continuar', () => this.togglePause(), true);
    const pauseMenu = choice(92, 'Elegir mapa', () => this.goToMenu());
    const retry = choice(-92, 'Jugar de nuevo', () => this.scene.restart(), true);
    const endMenu = choice(92, 'Elegir mapa', () => this.goToMenu());
    // Under the pause choices: shakes and freezes off, on, or as the system asks.
    const motion = this.button(width / 2, height / 2 + 72, motionLabel(this.motion), () => this.cycleMotion(), {
      width: 354,
    })
      .setOrigin(0.5)
      .setDepth(21);

    this.controls = {
      wave,
      speed,
      pause,
      help,
      going,
      leave,
      sound,
      skip,
      resume,
      pauseMenu,
      retry,
      endMenu,
      motion,
    };
    if (this.scrolls) pinToScreen(this.children.list.filter((child) => !before.has(child)));
  }

  /**
   * Writes the line under the big title, sized to fit the screen, and stacks
   * it and the choices under the title as tall as the machine's fonts draw it.
   */
  private placeEndLine(ending: string): void {
    const { width, height } = SCREEN;
    const line = this.endLine.setText(ending);
    fitTextToWidth(line, width - 2 * END_LINE_MARGIN, END_LINE_SIZE.largest, END_LINE_SIZE.smallest);
    const titleBottom = this.bigTitle.y + this.bigTitle.height / 2;
    // The title's outline may reach a little into the line, never its letters.
    line.setY(Math.max(height / 2 - 8, titleBottom - 2 + line.height / 2));
    const lineBottom = line.y + line.height / 2;
    for (const button of [this.controls.retry, this.controls.endMenu]) {
      button.setY(Math.max(height / 2 + 26, lineBottom + 6 + button.height / 2));
    }
  }

  /**
   * Writes the line under the status bar, moved right and wrapped narrower
   * where it would cover a portal at the left edge. Its right end stays put.
   */
  private placeHint(text: string): void {
    const hint = this.hint.setText(text);
    let shift = 0;
    // A narrower line can wrap onto one more row and reach a portal lower down.
    for (let pass = 0; pass < 3; pass++) {
      hint.setX(HINT_LEFT + shift).setWordWrapWidth(HINT_WIDTH - shift);
      const atLeft = { left: HINT_LEFT, top: hint.y, right: HINT_LEFT + hint.width, bottom: hint.y + hint.height };
      const next = shiftClear(atLeft, this.portalRects, 'left', PORTAL_GAP);
      if (next === shift) return;
      shift = next;
    }
    hint.setX(HINT_LEFT + shift).setWordWrapWidth(HINT_WIDTH - shift);
  }

  /**
   * The interface on screen and the portals, for the browser tests to check
   * that nothing covers another. Reads only.
   */
  describeHudForTests(): { portals: Rect[]; hud: (Rect & { name: string })[] } {
    const named: [string, Phaser.GameObjects.Text | null | undefined][] = [
      ['status', this.hud],
      ['hint', this.hint],
      ['gameLabel', this.gameLabel],
      ['fullscreen', this.fullscreenButton],
      ...Object.entries(this.controls),
    ];
    const hud = named
      .filter((entry): entry is [string, Phaser.GameObjects.Text] => Boolean(entry[1]?.visible))
      .map(([name, text]) => ({ name, ...rectOf(text) }));
    return { portals: this.portalRects, hud };
  }

  /** Who is in the shared game and who is still needed for the next wave. */
  private describePlayers(coop: CoopLink): string {
    if (coop.status === 'reconnecting') return 'Se perdió la conexión. Reconectando…';
    if (coop.status === 'closed') return 'Sin conexión con el servidor. Toca «Salir» dos veces para volver al menú.';
    const waiting = this.game_.phase === 'preparing';
    const players = (coop.session.room?.players ?? []).map((player) => {
      if (!player.connected) return `${player.name} (desconectado)`;
      return waiting ? `${player.name} ${player.ready ? '✓' : '…'}` : player.name;
    });
    const lead = waiting ? 'La oleada empieza cuando todos están listos' : 'Jugadores';
    return `${lead}:  ${players.join('   ')}`;
  }

  /** The map, difficulty and mode being played, for the corner of the screen. */
  private describeGame(): string {
    const parts = [this.map.name, findDifficulty(this.difficulty).name];
    if (this.coop) parts.push(`Sala ${this.coop.session.room?.code ?? ''}`);
    if (this.mode === 'endless') parts.push('Sin fin');
    return parts.join(' · ');
  }

  /** A text button. `primary` marks the one the player most likely wants. */
  private button(
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    options: { width: number; primary?: boolean; on?: 'pointerdown' | 'pointerup' },
  ): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, label, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: options.primary ? '#1b1f17' : '#f4f1e8',
        backgroundColor: options.primary ? '#ffe066' : '#22281d',
        padding: { x: 6, y: 8 },
        fixedWidth: options.width,
        align: 'center',
      })
      .setDepth(10)
      .setInteractive({ useHandCursor: true })
      // Browsers only allow going full screen from the release of a press.
      .on(options.on ?? 'pointerdown', onClick);
  }

  private syncInterface(): void {
    const game = this.game_;
    const over = isOver(game);
    const endless = this.mode === 'endless';
    const wave = endless ? `${game.waveIndex + 1}` : `${game.waveIndex + 1}/${this.level.waves.length}`;
    const points = endless ? `    Puntos: ${game.score}` : '';
    this.hud.setText(`Vidas: ${game.lives}    Oro: ${game.gold}    Oleada: ${wave}${points}`);

    const lesson = this.tutorial.text;
    const controls = this.usingTouch ? TOUCH_SUMMARY : KEY_SUMMARY;
    const hint = lesson ?? (this.coop ? this.describePlayers(this.coop) : controls);
    if (hint !== this.hint.text) this.placeHint(hint);
    setColorIfChanged(this.hint, lesson ? '#ffe066' : '#ffffff');

    this.controls.wave.setVisible(game.phase === 'preparing');
    if (this.coop) {
      this.controls.wave.setText(this.coop.session.isReady() ? 'Esperando…' : 'Estoy listo');
    }
    this.controls.speed?.setText(`x${this.speed}`);
    for (const kind of ['help', 'going'] as const) {
      // The armed one is lit, so the player knows the next tap places it.
      this.controls[kind]?.setVisible(!over).setBackgroundColor(this.armedSignal === kind ? '#5a4a1d' : '#22281d');
    }
    this.controls.sound.setText(volumeLabel(this.sounds.volume));
    this.fullscreenButton?.setText(this.scale.isFullscreen ? 'Ventana' : 'Completa');
    this.controls.pause?.setVisible(!over);
    this.controls.leave?.setVisible(!over);
    this.controls.skip.setVisible(lesson !== null);

    const defeat = endless ? `${game.score} puntos` : 'Derrota';
    const title = over ? (game.phase === 'won' ? victoryTitle(this.earnedStars ?? 0) : defeat) : 'Pausa';
    this.bigTitle.setText(title).setVisible(over || this.paused);
    if (game.phase === 'won' && !this.celebrated) {
      this.celebrated = true;
      this.celebration.start(this.bigTitle, this.reducesMotion(), this.time.now);
    }
    this.celebration.update(this.time.now);
    const ending = endingLine(game.phase === 'won' ? 'won' : 'lost', endless, this.map.endingLine);
    if (over && this.endLine.text !== ending) this.placeEndLine(ending);
    this.endLine.setVisible(over);
    this.controls.resume.setVisible(this.paused && !over);
    this.controls.pauseMenu.setVisible(this.paused && !over);
    this.controls.motion.setVisible(this.paused && !over);
    this.controls.retry.setVisible(over && !this.coop);
    this.controls.endMenu.setVisible(over);

    const session = this.coop?.session;
    this.heroCards.sync(
      game,
      this.selectedHeroId,
      this.aim,
      session && { own: session.ownHeroes(), nameOf: (heroId) => session.ownerName(heroId) },
    );
    this.towerMenu.sync(game);
  }
}

/**
 * Every new depth, even an equal one, makes Phaser sort the whole scene before
 * the next frame; units are drawn every frame, so they only set it when it moves.
 */
function setDepthIfChanged(sprite: Phaser.GameObjects.Image, depth: number): void {
  if (sprite.depth !== depth) sprite.setDepth(depth);
}

/** Like the depth: a ghost's alpha only changes when it is revealed or hidden again. */
function setAlphaIfChanged(sprite: Phaser.GameObjects.Image, alpha: number): void {
  if (sprite.alpha !== alpha) sprite.setAlpha(alpha);
}

/** Keeps every object given fixed to the screen however the camera moves: the interface. */
function pinToScreen(objects: readonly Phaser.GameObjects.GameObject[]): void {
  for (const object of objects) {
    const pinnable = object as Phaser.GameObjects.GameObject & Partial<Phaser.GameObjects.Components.ScrollFactor>;
    pinnable.setScrollFactor?.(0);
  }
}

/** A box moved by (`dx`, `dy`). */
function offsetRect(rect: Rect, dx: number, dy: number): Rect {
  return { left: rect.left + dx, top: rect.top + dy, right: rect.right + dx, bottom: rect.bottom + dy };
}

/** Where a text is drawn on screen. */
function rectOf(text: Phaser.GameObjects.Text): Rect {
  const bounds = text.getBounds();
  return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom };
}

/** The smallest box round all of `rects`. */
function unionRect(rects: Rect[]): Rect {
  return {
    left: Math.min(...rects.map((rect) => rect.left)),
    top: Math.min(...rects.map((rect) => rect.top)),
    right: Math.max(...rects.map((rect) => rect.right)),
    bottom: Math.max(...rects.map((rect) => rect.bottom)),
  };
}

/** Colours a unit for a hit, or puts its own colours back. */
function paintTint(sprite: Phaser.GameObjects.Image, tint: Tint | null): void {
  if (!tint) sprite.clearTint();
  else if (tint.fill) sprite.setTintFill(tint.color);
  else sprite.setTint(tint.color);
}

/** `0xrrggbb` as the `#rrggbb` text styles take. */
function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** Whether the player asked their system for less motion (see `reducesMotion` for the game's own choice). */
function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** An id for a new game: unique enough to tell one player's games apart. */
function newGameId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

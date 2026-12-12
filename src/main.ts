import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './data/rules';
import { GameScene } from './scenes/GameScene';
import { watchForServer } from './net/online';
import { MenuScene } from './scenes/MenuScene';
import { loadGameFont } from './ui/gameFont';

function startGame(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#4f7a3a',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // The first scene listed is the one shown on load.
    scene: [MenuScene, GameScene],
  });

  // Handle for inspecting the running game from the browser console.
  (globalThis as { __game?: Phaser.Game }).__game = game;
}

// Co-op and saved progress, when a server offers them. Asked right away, so a
// game opened straight from a link also keeps its progress there, and again in
// the background while a slow server has not answered yet.
watchForServer();

// No text may be drawn before the font is there; without it (offline, or too
// slow) the game starts anyway with the system fonts.
void loadGameFont().then(startGame);

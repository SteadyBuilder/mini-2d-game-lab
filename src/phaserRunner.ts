import Phaser from 'phaser';
import { SandboxScene } from './scenes/SandboxScene';
import { NeonDodgerScene } from './scenes/NeonDodgerScene';
import { GravityOrbitScene } from './scenes/GravityOrbitScene';
import { NeonBreakerScene } from './scenes/NeonBreakerScene';
import { ChronoRunnerScene } from './scenes/ChronoRunnerScene';
import { ShadowCrawlerScene } from './scenes/ShadowCrawlerScene';
import { CyberDaggerScene } from './scenes/CyberDaggerScene';
import { NeonStackScene } from './scenes/NeonStackScene';
import { BladeSlicerScene } from './scenes/BladeSlicerScene';
import { GravityHookScene } from './scenes/GravityHookScene';
import { ColorShiftScene } from './scenes/ColorShiftScene';
import { PinballNeonScene } from './scenes/PinballNeonScene';
import { BeatPulseScene } from './scenes/BeatPulseScene';
import { MagneticMergeScene } from './scenes/MagneticMergeScene';
import { NeonCarSandboxScene } from './scenes/NeonCarSandboxScene';

let gameInstance: Phaser.Game | null = null;

function ensureGame(): Phaser.Game {
  if (gameInstance) return gameInstance;

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#07090e',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 450,
      height: 800,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    input: {
      activePointers: 3,
    },
    scene: [
      SandboxScene,
      NeonCarSandboxScene,
      NeonDodgerScene,
      GravityOrbitScene,
      NeonBreakerScene,
      ChronoRunnerScene,
      ShadowCrawlerScene,
      CyberDaggerScene,
      NeonStackScene,
      BladeSlicerScene,
      GravityHookScene,
      ColorShiftScene,
      PinballNeonScene,
      BeatPulseScene,
      MagneticMergeScene,
    ],
  };

  gameInstance = new Phaser.Game(config);
  return gameInstance;
}

export function startPhaserScene(sceneKey: string): void {
  const game = ensureGame();
  game.scene.scenes.forEach((s) => {
    if (s.scene.isActive()) {
      s.scene.stop();
    }
  });
  game.scene.start(sceneKey);
}

export function stopPhaserScene(sceneKey: string): void {
  if (!gameInstance) return;
  const activeScene = gameInstance.scene.getScene(sceneKey);
  if (activeScene && activeScene.scene.isActive()) {
    activeScene.scene.stop();
  }
}

export function restartPhaserScene(sceneKey: string): void {
  if (!gameInstance) return;
  const activeScene = gameInstance.scene.getScene(sceneKey);
  if (activeScene) {
    activeScene.scene.restart();
  }
}

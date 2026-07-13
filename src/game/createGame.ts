import Phaser from "phaser";
import { RocketScene } from "./RocketScene";
import type { LaunchOutcome, Mission, RocketBuild } from "./types";

export interface RocketGameController {
  destroy: () => void;
  setPreview: (build: RocketBuild, mission: Mission) => void;
  launch: (
    build: RocketBuild,
    mission: Mission,
    outcome: LaunchOutcome,
    onDone: () => void,
  ) => void;
}

export function createRocketGame(parent: HTMLElement): RocketGameController {
  const scene = new RocketScene();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#8bd8ff",
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: parent.clientWidth,
      height: parent.clientHeight,
    },
    render: {
      antialias: true,
      pixelArt: false,
    },
    scene,
  });

  return {
    destroy: () => game.destroy(true),
    setPreview: (build, mission) => scene.setPreview(build, mission),
    launch: (build, mission, outcome, onDone) => scene.launch(build, mission, outcome, onDone),
  };
}

import Phaser from "phaser";
import { getPart } from "./data";
import type { EnvironmentTheme, LaunchOutcome, Mission, RocketBuild } from "./types";

type LaunchDone = () => void;
type SheetKey = "rocketParts" | "payloadGadgets" | "environment" | "labProps";

const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`.replace(/\/{2,}/g, "/");

interface SheetFrame {
  sheet: SheetKey;
  frame: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Spark {
  dot: Phaser.GameObjects.Image;
  vy: number;
  vx: number;
  life: number;
}

interface FrameBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const partCell = (frame: string, col: number, row: number): SheetFrame => ({
  sheet: "rocketParts",
  frame,
  x: col * 384,
  y: row * 256,
  width: 384,
  height: 256,
});

const gadgetCell = (frame: string, col: number, row: number): SheetFrame => ({
  sheet: "payloadGadgets",
  frame,
  x: col * 384,
  y: row * 341,
  width: 384,
  height: row === 2 ? 342 : 341,
});

const labPropCell = (frame: string, col: number, row: number): SheetFrame => ({
  sheet: "labProps",
  frame,
  x: col * 384,
  y: row * 341,
  width: 384,
  height: row === 2 ? 342 : 341,
});

const envFrame = (
  frame: string,
  x: number,
  y: number,
  width: number,
  height: number,
): SheetFrame => ({
  sheet: "environment",
  frame,
  x,
  y,
  width,
  height,
});

const ROCKET_PART_FRAMES: Record<string, SheetFrame> = {
  "pointy-cap": partCell("pointy-cap", 0, 0),
  "cheese-wedge": partCell("cheese-wedge", 1, 0),
  "suction-cup": partCell("suction-cup", 2, 0),
  "cardboard-tube": partCell("cardboard-tube", 0, 1),
  "lunchbox-body": partCell("lunchbox-body", 1, 1),
  "mega-barrel": partCell("mega-barrel", 2, 1),
  "juice-box": partCell("juice-box", 3, 1),
  "glitter-tank": partCell("glitter-tank", 3, 2),
  "sloshy-tank": partCell("sloshy-tank", 2, 1),
  "tiny-poot": partCell("tiny-poot", 0, 2),
  "extra-loud": partCell("extra-loud", 1, 2),
  "banana-booster": partCell("banana-booster", 2, 2),
  "mega-zoom": partCell("mega-zoom", 3, 2),
  "paper-fins": partCell("paper-fins", 0, 3),
  "disco-fins": partCell("disco-fins", 1, 3),
  "soup-stabilizer": partCell("soup-stabilizer", 2, 3),
  "noodle-fins": partCell("noodle-fins", 3, 3),
};

const GADGET_FRAMES: Record<string, SheetFrame> = {
  "rubber-duck": gadgetCell("rubber-duck", 0, 0),
  "sandwich-pod": gadgetCell("sandwich-pod", 1, 0),
  "hamster-cab": gadgetCell("hamster-cab", 2, 0),
  "soup-pot": gadgetCell("soup-pot", 3, 0),
  "bell-mallet": gadgetCell("bell-mallet", 0, 1),
  "bubble-shield": gadgetCell("bubble-shield", 1, 1),
  "wobble-detector": gadgetCell("wobble-detector", 2, 1),
  "snack-compartment": gadgetCell("snack-compartment", 3, 1),
  "parachute-ish": gadgetCell("parachute-ish", 0, 2),
  "confetti-cannon": gadgetCell("confetti-cannon", 1, 2),
  "tiny-umbrella": gadgetCell("tiny-umbrella", 2, 2),
  "pickle-antenna": gadgetCell("pickle-antenna", 3, 2),
};

const LAB_PROP_FRAMES = {
  blueprintBoard: labPropCell("blueprint-board", 0, 0),
  toolbox: labPropCell("toolbox", 1, 0),
  fuelCells: labPropCell("fuel-cells", 2, 0),
  cautionCone: labPropCell("caution-cone", 3, 0),
  clipboard: labPropCell("clipboard", 0, 1),
  lunchTray: labPropCell("lunch-tray", 1, 1),
  radarDish: labPropCell("radar-dish", 2, 1),
  windSock: labPropCell("wind-sock", 3, 1),
  springCoil: labPropCell("spring-coil", 0, 2),
  pressureGauge: labPropCell("pressure-gauge", 1, 2),
  ductTape: labPropCell("duct-tape", 2, 2),
  rocketTrophy: labPropCell("rocket-trophy", 3, 2),
} as const;

const PART_BOUNDS: Record<string, FrameBounds> = {
  "pointy-cap": { x: 170, y: 20, width: 169, height: 236 },
  "cheese-wedge": { x: 109, y: 20, width: 199, height: 236 },
  "suction-cup": { x: 52, y: 36, width: 218, height: 220 },
  "cardboard-tube": { x: 163, y: 0, width: 182, height: 256 },
  "lunchbox-body": { x: 82, y: 0, width: 245, height: 256 },
  "mega-barrel": { x: 49, y: 0, width: 211, height: 256 },
  "juice-box": { x: 18, y: 0, width: 181, height: 256 },
  "glitter-tank": { x: 7, y: 0, width: 181, height: 256 },
  "sloshy-tank": { x: 49, y: 0, width: 211, height: 256 },
  "tiny-poot": { x: 164, y: 0, width: 181, height: 256 },
  "extra-loud": { x: 83, y: 0, width: 241, height: 256 },
  "banana-booster": { x: 12, y: 0, width: 246, height: 256 },
  "mega-zoom": { x: 7, y: 0, width: 181, height: 256 },
  "paper-fins": { x: 94, y: 0, width: 290, height: 223 },
  "disco-fins": { x: 35, y: 0, width: 349, height: 227 },
  "soup-stabilizer": { x: 0, y: 0, width: 384, height: 230 },
  "noodle-fins": { x: 0, y: 0, width: 256, height: 230 },
  "rubber-duck": { x: 83, y: 38, width: 271, height: 280 },
  "sandwich-pod": { x: 53, y: 46, width: 265, height: 280 },
  "hamster-cab": { x: 24, y: 34, width: 360, height: 288 },
  "soup-pot": { x: 0, y: 65, width: 317, height: 257 },
  "bell-mallet": { x: 77, y: 7, width: 232, height: 334 },
  "bubble-shield": { x: 43, y: 13, width: 267, height: 328 },
  "wobble-detector": { x: 32, y: 3, width: 235, height: 338 },
  "snack-compartment": { x: 1, y: 34, width: 271, height: 307 },
  "parachute-ish": { x: 66, y: 0, width: 279, height: 270 },
  "confetti-cannon": { x: 27, y: 0, width: 297, height: 286 },
  "tiny-umbrella": { x: 20, y: 0, width: 239, height: 282 },
  "pickle-antenna": { x: 14, y: 0, width: 230, height: 287 },
};

const ENV_FRAMES: Record<string, SheetFrame> = {
  cloudBig: envFrame("cloud-big", 32, 20, 496, 286),
  cloudSmall: envFrame("cloud-small", 560, 80, 288, 184),
  sun: envFrame("sun", 900, 0, 390, 320),
  launchPad: envFrame("launch-pad", 1288, 36, 380, 286),
  grass: envFrame("grass", 32, 446, 592, 118),
  lunchFlag: envFrame("lunch-flag", 678, 322, 246, 268),
  bell: envFrame("bell", 960, 320, 240, 300),
  glitterCloud: envFrame("glitter-cloud", 1292, 350, 348, 240),
  soupMarker: envFrame("soup-marker", 0, 590, 350, 320),
  moonFlag: envFrame("moon-flag", 340, 600, 330, 310),
  flamePuff: envFrame("flame-puff", 700, 650, 230, 240),
  confetti: envFrame("confetti", 1000, 618, 300, 276),
  sparkles: envFrame("sparkles", 1364, 640, 300, 236),
};

export class RocketScene extends Phaser.Scene {
  private build?: RocketBuild;
  private mission?: Mission;
  private outcome?: LaunchOutcome;
  private onLaunchDone?: LaunchDone;
  private rocket?: Phaser.GameObjects.Container;
  private sparks: Spark[] = [];
  private launchStart = 0;
  private launching = false;
  private finished = false;
  private ready = false;

  constructor() {
    super("RocketScene");
  }

  preload(): void {
    this.load.image("rocketParts", assetUrl("assets/rocket-parts.png"));
    this.load.image("payloadGadgets", assetUrl("assets/payload-gadgets.png"));
    this.load.image("environment", assetUrl("assets/environment.png"));
    this.load.image("labProps", assetUrl("assets/lab-props.png"));
  }

  create(): void {
    this.registerFrames();
    this.ready = true;
    this.scale.on("resize", () => this.redraw());
    this.redraw();
  }

  setPreview(build: RocketBuild, mission: Mission): void {
    this.build = build;
    this.mission = mission;
    this.outcome = undefined;
    this.launching = false;
    this.finished = false;

    if (this.ready) {
      this.redraw();
    }
  }

  launch(build: RocketBuild, mission: Mission, outcome: LaunchOutcome, onDone: LaunchDone): void {
    this.build = build;
    this.mission = mission;
    this.outcome = outcome;
    this.onLaunchDone = onDone;
    this.launchStart = this.time.now;
    this.launching = true;
    this.finished = false;

    if (this.ready) {
      this.redraw();
    }
  }

  update(time: number, delta: number): void {
    this.updateSparks(delta);

    if (!this.launching || !this.rocket || !this.outcome) {
      return;
    }

    const width = this.scale.width;
    const height = this.scale.height;
    const elapsed = time - this.launchStart;
    const progress = Phaser.Math.Clamp(elapsed / this.outcome.flightTimeMs, 0, 1);
    const lift =
      Phaser.Math.Easing.Cubic.Out(progress) * (height * (0.35 + this.outcome.maxAltitude / 190));
    const wobbleAmp = 4 + this.outcome.wobble * 0.35;
    const weirdAmp = this.outcome.weirdness * 0.12;
    const drift =
      Math.sin(progress * Math.PI * 5) * wobbleAmp + Math.cos(progress * Math.PI * 9) * weirdAmp;
    const finalFall = this.outcome.success ? 0 : Phaser.Math.Easing.Quadratic.In(progress) * 54;

    this.rocket.x = width * 0.5 + drift;
    this.rocket.y = height - 92 - lift + finalFall;
    this.rocket.rotation =
      Math.sin(progress * Math.PI * 7) * Phaser.Math.DegToRad(this.outcome.wobble * 0.18);

    if (!this.outcome.success && progress > 0.72) {
      this.rocket.rotation += Phaser.Math.DegToRad((progress - 0.72) * this.outcome.wobble * 8);
    }

    if (progress < 0.86) {
      this.emitRocketSparks(this.rocket.x, this.rocket.y + 76, this.outcome.weirdness);
    }

    if (progress >= 1 && !this.finished) {
      this.finished = true;
      this.launching = false;
      this.cameras.main.shake(this.outcome.success ? 160 : 260, this.outcome.success ? 0.004 : 0.009);
      this.showMissionReaction(width, height, this.outcome);
      this.time.delayedCall(450, () => this.onLaunchDone?.());
    }
  }

  private redraw(): void {
    this.children.removeAll();
    this.sparks = [];

    const width = this.scale.width;
    const height = this.scale.height;

    this.drawSky(width, height);
    this.drawMissionTarget(width, height);
    this.drawPad(width, height);
    this.drawLabProps(width, height);

    if (this.build) {
      this.rocket = this.drawRocket(width * 0.5, height - 108, this.build, width < 560 ? 0.9 : 1);
    }

    this.drawForeground(width, height);
  }

  private drawSky(width: number, height: number): void {
    const theme = this.getEnvironmentTheme();
    const sky = this.add.graphics();
    const palette = this.getEnvironmentPalette(theme);
    sky.fillGradientStyle(palette.top, palette.top, palette.bottom, palette.bottom, 1);
    sky.fillRect(0, 0, width, height);

    this.drawEnvironmentDetails(width, height, theme);

    if (theme !== "glitter-night" && theme !== "pickle-orbit") {
      this.addFramedImage(width - 72, 76, ENV_FRAMES.sun, 118, 116, theme === "storm-school" ? 0.42 : 0.94);
    }

    const cloudData = [
      [90, 88, ENV_FRAMES.cloudSmall, 114, 66],
      [width * 0.3, 136, ENV_FRAMES.cloudSmall, 96, 56],
      [width * 0.73, 132, ENV_FRAMES.cloudBig, 152, 72],
      [width - 100, 198, ENV_FRAMES.cloudSmall, 82, 48],
    ] as const;

    cloudData.forEach(([x, y, frame, displayWidth, displayHeight]) => {
      this.addFramedImage(x, y, frame, displayWidth, displayHeight, theme === "glitter-night" ? 0.38 : 0.78);
    });
  }

  private getEnvironmentTheme(): EnvironmentTheme {
    return this.mission?.environment ?? "blue-sky";
  }

  private getEnvironmentPalette(theme: EnvironmentTheme): { top: number; bottom: number; ground: number } {
    const palettes: Record<EnvironmentTheme, { top: number; bottom: number; ground: number }> = {
      "blue-sky": { top: 0x5dc1ff, bottom: 0xd8f6ff, ground: 0x9fd356 },
      "storm-school": { top: 0x6f9fbd, bottom: 0xd6edf2, ground: 0x7cc66a },
      "candy-space": { top: 0x79c7ff, bottom: 0xffd6e8, ground: 0x91d75e },
      "soup-fog": { top: 0xf2c66b, bottom: 0xd7f5d0, ground: 0x93bd57 },
      "glitter-night": { top: 0x19396d, bottom: 0x71d2f4, ground: 0x5fa85a },
      "pickle-orbit": { top: 0x41b89d, bottom: 0xd4f8ba, ground: 0x82bd3f },
    };

    return palettes[theme];
  }

  private drawEnvironmentDetails(width: number, height: number, theme: EnvironmentTheme): void {
    const details = this.add.graphics();

    if (theme === "storm-school") {
      details.lineStyle(4, 0xffd166, 0.9);
      details.beginPath();
      details.moveTo(width * 0.22, 58);
      details.lineTo(width * 0.18, 104);
      details.lineTo(width * 0.23, 98);
      details.lineTo(width * 0.2, 150);
      details.strokePath();
      details.fillStyle(0x315b72, 0.12);
      for (let index = 0; index < 5; index += 1) {
        details.fillEllipse(60 + index * 116, 218 + (index % 2) * 36, 110, 34);
      }
    }

    if (theme === "candy-space") {
      for (let index = 0; index < 16; index += 1) {
        const x = (index * 73) % Math.max(width, 1);
        const y = 54 + ((index * 47) % Math.max(height * 0.48, 1));
        details.fillStyle(index % 3 === 0 ? 0xffd166 : index % 3 === 1 ? 0xef476f : 0x06d6a0, 0.72);
        details.fillCircle(x, y, 3 + (index % 3));
      }
      this.addFramedImage(width * 0.18, 120, ENV_FRAMES.confetti, 72, 60, 0.55);
    }

    if (theme === "soup-fog") {
      details.lineStyle(5, 0xffffff, 0.24);
      for (let index = 0; index < 6; index += 1) {
        const x = 40 + index * (width / 5);
        details.beginPath();
        details.moveTo(x, height - 236);
        details.lineTo(x + 18, height - 270);
        details.lineTo(x - 22, height - 300);
        details.lineTo(x + 12, height - 334);
        details.strokePath();
      }
    }

    if (theme === "glitter-night") {
      details.fillStyle(0xfff0a8, 0.92);
      details.fillCircle(width - 88, 74, 34);
      details.fillStyle(0x19396d, 1);
      details.fillCircle(width - 74, 66, 34);
      for (let index = 0; index < 28; index += 1) {
        const x = (index * 61 + 17) % Math.max(width, 1);
        const y = 32 + ((index * 37) % Math.max(height * 0.56, 1));
        details.fillStyle(index % 2 === 0 ? 0xffd166 : 0x9ef01a, 0.82);
        details.fillRect(x, y, 4, 4);
      }
      this.addFramedImage(width * 0.82, 172, ENV_FRAMES.sparkles, 90, 70, 0.65);
    }

    if (theme === "pickle-orbit") {
      details.lineStyle(3, 0xffffff, 0.34);
      details.strokeEllipse(width * 0.5, 152, width * 0.74, 138);
      details.strokeEllipse(width * 0.5, 152, width * 0.48, 78);
      details.fillStyle(0x31572c, 0.42);
      for (let index = 0; index < 12; index += 1) {
        details.fillCircle(34 + ((index * 97) % Math.max(width - 68, 1)), 64 + ((index * 31) % 220), 5);
      }
      this.addFramedImage(width - 88, 98, ENV_FRAMES.sparkles, 80, 66, 0.4);
    }
  }

  private drawMissionTarget(width: number, height: number): void {
    if (!this.mission) {
      return;
    }

    const targetY = Phaser.Math.Linear(height - 136, 84, this.mission.targetAltitude / 100);
    const target = this.add.container(width * 0.72, targetY);

    if (this.mission.id === "bonk-bell") {
      target.add(this.addFramedImage(0, -8, ENV_FRAMES.bell, 118, 132));
    } else if (this.mission.id === "glitter-cloud") {
      target.add(this.addFramedImage(0, -4, ENV_FRAMES.glitterCloud, 160, 112));
    } else if (this.mission.id === "soup-calm") {
      target.add(this.addFramedImage(0, -2, ENV_FRAMES.soupMarker, 126, 112));
    } else if (this.mission.id === "banana-orbit" || this.mission.id === "confetti-comet") {
      target.add(this.addFramedImage(0, -4, ENV_FRAMES.confetti, 126, 104));
    } else if (this.mission.id === "pickle-signal") {
      target.add(this.addFramedImage(0, -4, ENV_FRAMES.sparkles, 118, 92));
    } else if (this.mission.id === "parachute-return" || this.mission.id === "noodle-weather") {
      target.add(this.addFramedImage(0, -4, ENV_FRAMES.cloudBig, 146, 74));
    } else if (this.mission.id === "sandwich-moonish") {
      target.add(this.addFramedImage(0, -4, ENV_FRAMES.moonFlag, 132, 116));
    } else {
      target.add(this.addFramedImage(0, -4, ENV_FRAMES.lunchFlag, 118, 126));
    }

    const label = this.add
      .text(0, 62, this.mission.targetLabel, {
        color: "#17324d",
        fontFamily: "Arial, sans-serif",
        fontSize: "13px",
        fontStyle: "700",
      })
      .setOrigin(0.5);
    target.add(label);
  }

  private showMissionReaction(width: number, height: number, outcome: LaunchOutcome): void {
    if (!this.mission) {
      return;
    }

    const targetY = Phaser.Math.Linear(height - 136, 84, this.mission.targetAltitude / 100);
    const x = width * 0.72;
    const message = outcome.success ? this.getSuccessReactionText(this.mission.id) : this.getFailReactionText(outcome);
    const color = outcome.success ? "#058767" : "#b4234c";
    const burst = this.add.container(x, targetY - 6);
    const halo = this.add.circle(0, 0, outcome.success ? 70 : 54, outcome.success ? 0x06d6a0 : 0xef476f, 0.16);

    burst.add(halo);
    burst.add(
      this.add
        .text(0, -78, message, {
          align: "center",
          backgroundColor: "rgba(255, 255, 255, 0.84)",
          color,
          fontFamily: "Arial, sans-serif",
          fontSize: "17px",
          fontStyle: "800",
          padding: { x: 10, y: 6 },
        })
        .setOrigin(0.5),
    );

    const sparkleCount = outcome.success ? 10 : 5;
    const frames = outcome.success
      ? [ENV_FRAMES.sparkles, ENV_FRAMES.confetti, ENV_FRAMES.flamePuff]
      : [ENV_FRAMES.flamePuff, ENV_FRAMES.sparkles];

    for (let index = 0; index < sparkleCount; index += 1) {
      const angle = (Math.PI * 2 * index) / sparkleCount;
      const radius = Phaser.Math.Between(28, 66);
      const particle = this.addFramedImage(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.65,
        frames[index % frames.length],
        Phaser.Math.Between(20, 34),
        Phaser.Math.Between(20, 34),
        outcome.success ? 0.9 : 0.65,
      );
      burst.add(particle);
    }

    this.tweens.add({
      targets: burst,
      y: burst.y - 12,
      alpha: { from: 1, to: 0.88 },
      duration: 420,
      ease: "Sine.easeOut",
      yoyo: true,
    });
  }

  private getSuccessReactionText(missionId: string): string {
    if (missionId === "bonk-bell") {
      return "DONG!";
    }

    if (missionId === "glitter-cloud") {
      return "Sparkle sneeze!";
    }

    if (missionId === "soup-calm") {
      return "Soup still soup.";
    }

    if (missionId === "hamster-safe") {
      return "Tiny thumbs-up.";
    }

    if (missionId === "banana-orbit") {
      return "Peel achieved!";
    }

    if (missionId === "pickle-signal") {
      return "Crunchy beep!";
    }

    if (missionId === "parachute-return") {
      return "Floaty enough.";
    }

    if (missionId === "confetti-comet") {
      return "Party comet!";
    }

    if (missionId === "duck-tour") {
      return "Scenic quack.";
    }

    return "Lunch delivered!";
  }

  private getFailReactionText(outcome: LaunchOutcome): string {
    if (outcome.failedChecks.includes("height")) {
      return "Too low!";
    }

    if (outcome.failedChecks.includes("wobble")) {
      return "Wobble alert!";
    }

    if (outcome.failedChecks.includes("missing")) {
      return "Wrong gear!";
    }

    if (outcome.failedChecks.includes("weird")) {
      return "Needs weird!";
    }

    return "Try again!";
  }

  private drawPad(width: number, height: number): void {
    this.addFramedImage(width * 0.5, height - 72, ENV_FRAMES.launchPad, 222, 112);
  }

  private drawLabProps(width: number, height: number): void {
    const groundY = height - 44;
    const propAlpha = 0.58;

    this.addFramedImage(60, groundY - 64, LAB_PROP_FRAMES.blueprintBoard, 74, 62, propAlpha);
    this.addFramedImage(118, groundY - 24, LAB_PROP_FRAMES.toolbox, 58, 42, propAlpha);
    this.addFramedImage(width - 66, groundY - 32, LAB_PROP_FRAMES.cautionCone, 50, 54, propAlpha);

    if (width < 620) {
      return;
    }

    this.addFramedImage(width - 164, groundY - 74, LAB_PROP_FRAMES.windSock, 46, 64, propAlpha);

    if (width < 840) {
      return;
    }

    this.addFramedImage(194, groundY - 28, LAB_PROP_FRAMES.ductTape, 42, 30, 0.48);
    this.addFramedImage(width - 236, groundY - 34, LAB_PROP_FRAMES.radarDish, 52, 42, 0.5);
  }

  private drawForeground(width: number, height: number): void {
    const palette = this.getEnvironmentPalette(this.getEnvironmentTheme());
    const ground = this.add.graphics();
    ground.fillStyle(palette.ground, 1);
    ground.fillRect(0, height - 42, width, 42);

    for (let index = 0; index < Math.ceil(width / 260) + 1; index += 1) {
      this.addFramedImage(index * 260 + 108, height - 39, ENV_FRAMES.grass, 280, 56);
    }
  }

  private drawRocket(x: number, y: number, build: RocketBuild, scale: number): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);
    container.setScale(scale);

    const engine = getPart(build.engine);
    const gadgetA = getPart(build.gadgetA);
    const gadgetB = getPart(build.gadgetB);

    container.add(this.add.ellipse(0, 86, 70, 14, 0x17324d, 0.16));

    container.add(this.addPartImage(0, 62, build.fins, 112, 54));
    container.add(this.addPartImage(0, 58, build.engine, 54, 42));
    container.add(this.addPartImage(0, 18, build.tank, 54, 52));
    container.add(this.addPartImage(0, -25, build.body, 56, 62));
    container.add(this.addPartImage(0, -73, build.nose, 52, 54));
    this.drawCargoRail(container, build.payload, gadgetA, gadgetB);

    if (engine.id === "banana-booster") {
      container.add(this.addFramedImage(0, 86, ENV_FRAMES.flamePuff, 54, 58));
    }

    return container;
  }

  private drawCargoRail(
    container: Phaser.GameObjects.Container,
    payloadId: string,
    gadgetA: ReturnType<typeof getPart>,
    gadgetB: ReturnType<typeof getPart>,
  ): void {
    const slots = [
      { partId: payloadId, x: -48, y: -8, size: 22, alpha: 0.96 },
      { partId: gadgetA.id, x: -50, y: 20, size: 20, alpha: 0.9 },
      { partId: gadgetB.id, x: -50, y: 46, size: 20, alpha: 0.9 },
    ];
    const activeSlots = slots.filter((slot, index) => index === 0 || slot.partId !== "no-gadget");

    if (activeSlots.length === 0) {
      return;
    }

    const railTop = activeSlots[0].y - 14;
    const railBottom = activeSlots[activeSlots.length - 1].y + 14;

    container.add(this.add.rectangle(-36, (railTop + railBottom) * 0.5, 17, 5, 0x17324d, 0.16));
    container.add(this.add.rectangle(-47, (railTop + railBottom) * 0.5, 5, railBottom - railTop, 0x17324d, 0.18));

    activeSlots.forEach((slot) => {
      container.add(this.add.ellipse(slot.x, slot.y, 27, 22, 0xf6fbff, 0.74));
      container.add(this.add.ellipse(slot.x, slot.y, 29, 24, 0x17324d, 0.12));
      container.add(this.addPartImage(slot.x, slot.y, slot.partId, slot.size, slot.size, slot.alpha));
    });
  }

  private emitRocketSparks(x: number, y: number, weirdness: number): void {
    const count = 1 + Math.round(weirdness / 45);
    const frames = [ENV_FRAMES.flamePuff, ENV_FRAMES.confetti, ENV_FRAMES.sparkles];

    for (let index = 0; index < count; index += 1) {
      const frame = frames[Phaser.Math.Between(0, frames.length - 1)];
      const dot = this.addFramedImage(
        x + Phaser.Math.Between(-13, 13),
        y + Phaser.Math.Between(0, 12),
        frame,
        Phaser.Math.Between(18, 34),
        Phaser.Math.Between(18, 34),
        0.9,
      );

      this.sparks.push({
        dot,
        vx: Phaser.Math.FloatBetween(-0.08, 0.08),
        vy: Phaser.Math.FloatBetween(0.18, 0.38),
        life: Phaser.Math.Between(360, 760),
      });
    }
  }

  private updateSparks(delta: number): void {
    this.sparks = this.sparks.filter((spark) => {
      spark.life -= delta;
      spark.dot.x += spark.vx * delta;
      spark.dot.y += spark.vy * delta;
      spark.dot.alpha = Phaser.Math.Clamp(spark.life / 760, 0, 1);

      if (spark.life <= 0) {
        spark.dot.destroy();
        return false;
      }

      return true;
    });
  }

  private registerFrames(): void {
    [
      ...Object.values(ROCKET_PART_FRAMES),
      ...Object.values(GADGET_FRAMES),
      ...Object.values(ENV_FRAMES),
      ...Object.values(LAB_PROP_FRAMES),
    ].forEach((frame) => {
      const texture = this.textures.get(frame.sheet);

      if (!texture.has(frame.frame)) {
        texture.add(frame.frame, 0, frame.x, frame.y, frame.width, frame.height);
      }
    });
  }

  private addPartImage(
    x: number,
    y: number,
    partId: string,
    maxVisibleWidth: number,
    maxVisibleHeight: number,
    alpha = 1,
  ): Phaser.GameObjects.Image {
    const frame = ROCKET_PART_FRAMES[partId] ?? GADGET_FRAMES[partId];

    if (!frame) {
      return this.add
        .image(x, y, "environment", ENV_FRAMES.sparkles.frame)
        .setDisplaySize(maxVisibleWidth, maxVisibleHeight)
        .setAlpha(alpha);
    }

    const bounds = PART_BOUNDS[partId];

    if (!bounds) {
      return this.addFramedImage(x, y, frame, maxVisibleWidth, maxVisibleHeight, alpha);
    }

    const scale = Math.min(maxVisibleWidth / bounds.width, maxVisibleHeight / bounds.height);
    const boundsCenterX = bounds.x + bounds.width * 0.5;
    const boundsCenterY = bounds.y + bounds.height * 0.5;
    const imageX = x - (boundsCenterX - frame.width * 0.5) * scale;
    const imageY = y - (boundsCenterY - frame.height * 0.5) * scale;

    return this.addFramedImage(imageX, imageY, frame, frame.width * scale, frame.height * scale, alpha);
  }

  private addFramedImage(
    x: number,
    y: number,
    frame: SheetFrame,
    displayWidth: number,
    displayHeight: number,
    alpha = 1,
  ): Phaser.GameObjects.Image {
    return this.add
      .image(x, y, frame.sheet, frame.frame)
      .setDisplaySize(displayWidth, displayHeight)
      .setAlpha(alpha);
  }
}

export type RocketSlot =
  | "nose"
  | "body"
  | "tank"
  | "engine"
  | "fins"
  | "payload"
  | "gadgetA"
  | "gadgetB";

export type PartKind = Exclude<RocketSlot, "gadgetA" | "gadgetB"> | "gadget";

export type Prediction =
  | "it-will-zoom"
  | "it-will-wobble"
  | "needs-more-fuel"
  | "probably-fine";

export type EnvironmentTheme =
  | "blue-sky"
  | "storm-school"
  | "candy-space"
  | "soup-fog"
  | "glitter-night"
  | "pickle-orbit";

export interface PartStats {
  zoom: number;
  fuel: number;
  weight: number;
  steady: number;
  weird: number;
}

export interface Part {
  id: string;
  kind: PartKind;
  name: string;
  shortName: string;
  flavor: string;
  color: string;
  accent: string;
  stats: PartStats;
  tags: string[];
}

export interface Mission {
  id: string;
  worldId: string;
  level: number;
  title: string;
  shortTitle: string;
  setup: string;
  targetLabel: string;
  environment: EnvironmentTheme;
  badgeId: string;
  targetAltitude: number;
  maxWobble: number;
  minWeird?: number;
  requiredAllTags?: string[];
  requiredAnyTags?: string[];
  successLine: string;
  failLine: string;
}

export interface World {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  environment: EnvironmentTheme;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  frame: number;
  kind: "mission" | "feat";
}

export type RocketBuild = Record<RocketSlot, string>;

export interface BuildTotals {
  zoom: number;
  fuel: number;
  weight: number;
  steady: number;
  weird: number;
  wobble: number;
  altitude: number;
}

export interface LaunchOutcome {
  success: boolean;
  title: string;
  clue: string;
  diagnosis: string;
  suggestedSlot: RocketSlot;
  funnyLine: string;
  maxAltitude: number;
  wobble: number;
  weirdness: number;
  flightTimeMs: number;
  prediction: Prediction;
  predictionLine: string;
  failedChecks: string[];
}

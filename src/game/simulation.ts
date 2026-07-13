import { getPart, predictions } from "./data";
import type {
  BuildTotals,
  LaunchOutcome,
  Mission,
  Part,
  Prediction,
  RocketBuild,
  RocketSlot,
} from "./types";

const funnyFailures = [
  "The rocket briefly considered becoming a pancake.",
  "Mission Control writes down: maybe less wiggle.",
  "The payload asks to speak with a manager.",
  "A nearby cloud applauds the effort.",
  "The rocket made a bold choice and then regretted it.",
];

const funnySuccess = [
  "Mission Control throws invisible confetti.",
  "The rocket did the thing and looked weird doing it.",
  "A scientist somewhere drops their clipboard.",
  "That launch gets a gold star and a tiny kazoo solo.",
  "Nobody understands why it worked, which is perfect.",
];

export function partsForBuild(build: RocketBuild): Part[] {
  return Object.values(build).map(getPart);
}

export function buildTags(build: RocketBuild): Set<string> {
  return new Set(partsForBuild(build).flatMap((part) => part.tags));
}

export function calculateTotals(build: RocketBuild): BuildTotals {
  const totals = partsForBuild(build).reduce(
    (sum, part) => ({
      zoom: sum.zoom + part.stats.zoom,
      fuel: sum.fuel + part.stats.fuel,
      weight: sum.weight + part.stats.weight,
      steady: sum.steady + part.stats.steady,
      weird: sum.weird + part.stats.weird,
    }),
    { zoom: 0, fuel: 0, weight: 0, steady: 0, weird: 0 },
  );

  const rawWobble =
    45 +
    totals.weight * 1.5 -
    totals.steady * 8 +
    totals.zoom * 1.7 +
    totals.weird * 1.2;
  const wobble = clamp(Math.round(rawWobble), 0, 100);
  const wobblePenalty = Math.max(0, wobble - 58) * 0.55;
  const rawAltitude =
    totals.zoom * 7 + totals.fuel * 4 + totals.weird * 0.8 - totals.weight * 4 - wobblePenalty;
  const altitude = clamp(Math.round(rawAltitude), 4, 100);

  return {
    ...totals,
    wobble,
    altitude,
  };
}

export function simulateLaunch(
  mission: Mission,
  build: RocketBuild,
  prediction: Prediction,
): LaunchOutcome {
  const totals = calculateTotals(build);
  const tags = buildTags(build);
  const failedChecks: string[] = [];

  if (totals.altitude < mission.targetAltitude) {
    failedChecks.push("height");
  }

  if (totals.wobble > mission.maxWobble) {
    failedChecks.push("wobble");
  }

  if (mission.minWeird !== undefined && totals.weird < mission.minWeird) {
    failedChecks.push("weird");
  }

  if (mission.requiredAllTags?.some((tag) => !tags.has(tag))) {
    failedChecks.push("missing");
  }

  if (mission.requiredAnyTags && !mission.requiredAnyTags.some((tag) => tags.has(tag))) {
    failedChecks.push("missing");
  }

  const success = failedChecks.length === 0;
  const title = success ? "Mission weirdly complete!" : "Almost. Change one thing.";
  const funnyLine = pickLine(success ? funnySuccess : funnyFailures, mission.id.length + totals.weird);
  const clue = success ? mission.successLine : getClue(failedChecks, mission, totals);
  const suggestedSlot = getSuggestedSlot(failedChecks, mission, totals);
  const diagnosis = getDiagnosis(success, failedChecks, mission, totals, suggestedSlot);

  return {
    success,
    title,
    clue,
    diagnosis,
    suggestedSlot,
    funnyLine: success ? `${mission.successLine} ${funnyLine}` : `${mission.failLine} ${funnyLine}`,
    maxAltitude: totals.altitude,
    wobble: totals.wobble,
    weirdness: clamp(totals.weird * 4, 0, 100),
    flightTimeMs: 3600 + Math.min(900, totals.fuel * 50 + totals.weird * 12),
    prediction,
    predictionLine: predictions[prediction],
    failedChecks,
  };
}

export function meterPercent(value: number, kind: keyof BuildTotals): number {
  if (kind === "wobble" || kind === "altitude") {
    return clamp(value, 0, 100);
  }

  const maxes: Record<keyof Omit<BuildTotals, "wobble" | "altitude">, number> = {
    zoom: 18,
    fuel: 14,
    weight: 35,
    steady: 25,
    weird: 55,
  };

  return clamp(Math.round((value / maxes[kind]) * 100), 0, 100);
}

function getClue(failedChecks: string[], mission: Mission, totals: BuildTotals): string {
  if (failedChecks.includes("missing")) {
    return "This mission needs a special silly part. Check the mission clue and swap one part.";
  }

  if (failedChecks.includes("height")) {
    if (totals.weight > 28) {
      return "Too chunky. Try making it lighter or giving it more blast.";
    }

    if (totals.fuel < 8) {
      return "It ran out of go-juice early. Add more fuel or use a punchier engine.";
    }

    return "Not enough zoom. The rocket needs more upward nonsense.";
  }

  if (failedChecks.includes("wobble")) {
    return `Too wobbly for ${mission.shortTitle}. Add steady parts so it stops doing the noodle dance.`;
  }

  if (failedChecks.includes("weird")) {
    return "The cloud demands more weird. Add glitter, confetti, pickles, or other questionable choices.";
  }

  return "Try changing one part and launch again.";
}

function getSuggestedSlot(failedChecks: string[], mission: Mission, totals: BuildTotals): RocketSlot {
  if (failedChecks.includes("missing")) {
    const missionTags = [...(mission.requiredAllTags ?? []), ...(mission.requiredAnyTags ?? [])];

    if (missionTags.some((tag) => ["sandwich", "hamster", "soup", "bell"].includes(tag))) {
      return "payload";
    }

    return "gadgetA";
  }

  if (failedChecks.includes("wobble")) {
    return totals.steady < 8 ? "fins" : "gadgetA";
  }

  if (failedChecks.includes("height")) {
    if (totals.fuel < 8) {
      return "tank";
    }

    if (totals.weight > 28) {
      return "body";
    }

    return "engine";
  }

  if (failedChecks.includes("weird")) {
    return "gadgetA";
  }

  return "engine";
}

function getDiagnosis(
  success: boolean,
  failedChecks: string[],
  mission: Mission,
  totals: BuildTotals,
  suggestedSlot: RocketSlot,
): string {
  if (success) {
    return `Good enough for ${mission.shortTitle}: height ${totals.altitude}, wobble ${totals.wobble}, weird ${totals.weird}.`;
  }

  const slotLabel: Record<RocketSlot, string> = {
    nose: "Top Thing",
    body: "Middle Bit",
    tank: "Fuel Snack",
    engine: "Blast Maker",
    fins: "Anti-Noodle",
    payload: "Important Cargo",
    gadgetA: "Goofy Add-On",
    gadgetB: "Bonus Weird",
  };

  if (failedChecks.includes("missing")) {
    return `Mission gear is missing. Try changing ${slotLabel[suggestedSlot]}.`;
  }

  if (failedChecks.includes("height")) {
    return `Peak height was ${totals.altitude}, but ${mission.shortTitle} needs ${mission.targetAltitude}. Try changing ${slotLabel[suggestedSlot]}.`;
  }

  if (failedChecks.includes("wobble")) {
    return `Wobble hit ${totals.wobble}, and this mission wants ${mission.maxWobble} or less. Try changing ${slotLabel[suggestedSlot]}.`;
  }

  if (failedChecks.includes("weird")) {
    return `Weird only reached ${totals.weird}. Try changing ${slotLabel[suggestedSlot]}.`;
  }

  return `Try changing ${slotLabel[suggestedSlot]}.`;
}

function pickLine(lines: string[], seed: number): string {
  return lines[Math.abs(seed) % lines.length];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

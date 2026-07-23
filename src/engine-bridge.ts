// engine-bridge.ts — goofy-rocket-lab's one point of contact with clint-engine. A module-level
// singleton (no React context provider needed — see clint-engine/docs/CONTRACTS.md's "ctx"
// contract): `ctx` is built once, the moment this module is first imported, and every helper
// below just reads/writes through it.
//
// Scope is deliberately narrow: this game only ever touches `ctx.save`. It has no audio system,
// so ctx.audio/ctx.settings are never wired to anything (createGameContext() still constructs
// them internally — that's unavoidable and harmless: audio.js never touches a browser global
// until unlock()/sfx() are called, and neither is ever called here). ctx.progress stays disabled
// (the `progress` option is never passed) because this game's badges/missions already have their
// own schema — CONTRACTS.md's "reserved key" rule means enabling it would let the engine's own
// progress subtree collide with the fields below.
import { createGameContext } from "../engine/core/context.js";
import type { RocketBuild, RocketSlot } from "./game/types";

const GAME_ID = "goofy-rocket-lab";

// Launch history is UI-capped at 5 entries today (App.tsx's setLaunchHistory `.slice(0, 5)`),
// but that cap lives in the component, not the schema. Capping again here, independently, means
// a future UI change that keeps more history on screen can never grow the saved blob unbounded.
const MAX_PERSISTED_LAUNCH_HISTORY = 50;

/** One row of the "launch notebook" — moved here (not game/types.ts) because its shape only
 *  matters to the save schema; App.tsx imports it from here instead of declaring its own. */
export interface LaunchRecord {
  id: number;
  mission: string;
  success: boolean;
  changedSlot: RocketSlot | "fresh";
  changedPart: string;
  diagnosis: string;
}

/** What actually lives in storage. Sets aren't JSON-serializable, so both badge/mission id sets
 *  travel as plain string arrays — App.tsx converts them back to Set at the load boundary via
 *  loadSavedState(), and back to arrays on the way out via persistLaunch(). */
export interface SavedState {
  earnedBadgeIds: string[];
  completedMissionIds: string[];
  launchHistory: LaunchRecord[];
  lastLaunchBuild: RocketBuild | null;
}

const saveDefaults: SavedState = {
  earnedBadgeIds: [],
  completedMissionIds: [],
  launchHistory: [],
  lastLaunchBuild: null,
};

// No legacySaveKeys: badge/mission progress has never persisted anywhere before this (React
// state only, wiped on every refresh — MIGRATION_PLAN.md §3.2) — there is nothing to adopt.
export const ctx = createGameContext<SavedState>({
  gameId: GAME_ID,
  saveDefaults,
});

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

/** React's initial-state shape for the four persisted hooks, id lists rehydrated into Sets. Call
 *  once per hook, inside each `useState(() => ...)` lazy initializer (App.tsx) — cheap and
 *  side-effect-free, so calling it more than once is harmless. */
export function loadSavedState(): {
  earnedBadgeIds: Set<string>;
  completedMissionIds: Set<string>;
  launchHistory: LaunchRecord[];
  lastLaunchBuild: RocketBuild | null;
} {
  const saved = ctx.save.get();
  return {
    earnedBadgeIds: new Set(toStringArray(saved.earnedBadgeIds)),
    completedMissionIds: new Set(toStringArray(saved.completedMissionIds)),
    launchHistory: Array.isArray(saved.launchHistory) ? saved.launchHistory : [],
    lastLaunchBuild: saved.lastLaunchBuild ?? null,
  };
}

/** Called from launch() with the SAME "next" values handed to their matching setState calls, so
 *  storage and on-screen state can never disagree. */
export function persistLaunch(next: {
  earnedBadgeIds: Set<string>;
  completedMissionIds: Set<string>;
  launchHistory: LaunchRecord[];
  lastLaunchBuild: RocketBuild | null;
}): void {
  ctx.save.patch({
    earnedBadgeIds: [...next.earnedBadgeIds],
    completedMissionIds: [...next.completedMissionIds],
    launchHistory: next.launchHistory.slice(0, MAX_PERSISTED_LAUNCH_HISTORY),
    lastLaunchBuild: next.lastLaunchBuild,
  });
}

/** Called from resetBuild() — a rebuild only clears the "what changed since last launch"
 *  diffing baseline, matching resetBuild()'s existing in-memory behavior. Badges, missions, and
 *  history are untouched on purpose. */
export function persistBuildReset(): void {
  ctx.save.patch({ lastLaunchBuild: null });
}

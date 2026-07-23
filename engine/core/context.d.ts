// context.d.ts — hand-written type shim for context.js (clint-engine is plain, untyped JS by
// design; see clint-engine/README.md). Declares only the createGameContext() surface this game
// touches — ctx.save — not the full contract (settings/audio/speech/feedback/progress/random/
// events also exist on the real returned object; see clint-engine/docs/CONTRACTS.md).
//
// REGENERATE AFTER EVERY RE-SYNC: tools/sync-engine.mjs delete-and-replaces this whole engine/
// directory from clint-engine's own (declaration-free) source, so this file does not survive a
// re-sync. Plain top-level exports here (no `declare module` wrapper) is deliberate: TypeScript
// treats a same-directory, same-basename .d.ts as the type source for its .js sibling directly,
// the same way a published package ships index.js + index.d.ts side by side. A `declare module
// "../engine/core/context.js"` ambient block placed in src/ was tried first and does NOT work —
// TS resolves a relative specifier to the real on-disk file before it ever consults the
// ambient-module table, so once context.js genuinely exists at that path, only this same-folder
// context.d.ts is seen.
export interface EngineSaveApi<T extends object> {
  readonly persistent: boolean;
  /** Live, already defaults-merged state — never partial. */
  get(): T;
  /** Shallow-merges `partial` into the saved state; debounced write. */
  patch(partial: Partial<T>): T;
  save(): void;
  flush(): void;
  reset(): T;
}

export interface EngineGameContext<T extends object> {
  save: EngineSaveApi<T>;
}

export interface CreateGameContextOptions<T extends object> {
  gameId: string;
  saveVersion?: number;
  saveDefaults?: T;
  legacySaveKeys?: string[];
}

export function createGameContext<T extends object>(
  options: CreateGameContextOptions<T>,
): EngineGameContext<T>;

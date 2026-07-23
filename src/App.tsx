import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Flame,
  Gauge,
  HelpCircle,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  Wrench,
  XCircle,
  Zap,
} from "lucide-react";
import { createRocketGame, type RocketGameController } from "./game/createGame";
import {
  badges,
  defaultBuild,
  getOptionsForSlot,
  getPart,
  missions,
  predictions,
  slotLabels,
  slotOrder,
  worlds,
} from "./game/data";
import { buildTags, calculateTotals, meterPercent, simulateLaunch } from "./game/simulation";
import type { Badge, BuildTotals, LaunchOutcome, Mission, Prediction, RocketBuild, RocketSlot } from "./game/types";
import { loadSavedState, persistBuildReset, persistLaunch, type LaunchRecord } from "./engine-bridge";

type View = "missions" | "build" | "launch" | "result";

const missionHints: Record<string, string> = {
  "sandwich-moonish": "Bring sandwich parts. Too much wobble makes crumb weather.",
  "hamster-safe": "Pick the hamster cab and something safe or steady.",
  "bonk-bell": "A loud engine or bell tool helps with polite bonking.",
  "glitter-cloud": "The cloud ignores boring rockets. Make it sparkle.",
  "soup-calm": "Soup likes steady parts and dislikes noodle dancing.",
  "banana-orbit": "Banana power loves weirdness, but it still has to reach orbit.",
  "pickle-signal": "Attach the pickle antenna and send a very strange signal.",
  "parachute-return": "Safety gear and low wobble make the landing look planned.",
  "noodle-weather": "Steady or noodly parts help the rocket thread bendy skies.",
  "mega-zoom-trial": "Loud, zoomy builds can pass even when they are ridiculous.",
  "cardboard-cup": "Keep it light and prove the cardboard was load-bearing.",
  "confetti-comet": "Confetti or sparkle parts make the comet pay attention.",
  "duck-tour": "The duck wants views and a little weirdness.",
};

const missionBadgeIds = new Set(missions.map((mission) => mission.badgeId));
const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`.replace(/\/{2,}/g, "/");

const metricIcons = {
  zoom: Zap,
  fuel: Flame,
  weight: Gauge,
  wobble: Activity,
  weird: Sparkles,
};

const unlockLevels = [
  {
    name: "Shelf 1",
    parts: [
      "pointy-cap",
      "cardboard-tube",
      "juice-box",
      "tiny-poot",
      "paper-fins",
      "rubber-duck",
      "sandwich-pod",
      "hamster-cab",
      "soup-pot",
      "bell-mallet",
      "no-gadget",
      "bubble-shield",
    ],
  },
  {
    name: "Shelf 2",
    parts: ["cheese-wedge", "lunchbox-body", "glitter-tank", "extra-loud", "disco-fins", "tiny-umbrella"],
  },
  {
    name: "Shelf 3",
    parts: ["suction-cup", "sloshy-tank", "banana-booster", "noodle-fins", "wobble-detector", "confetti-cannon"],
  },
  {
    name: "Shelf 4",
    parts: ["mega-barrel", "mega-zoom", "soup-stabilizer", "snack-compartment", "parachute-ish", "pickle-antenna"],
  },
] as const;

const partPreviewFrames: Record<string, { sheet: "rocket" | "gadget"; col: number; row: number }> = {
  "pointy-cap": { sheet: "rocket", col: 0, row: 0 },
  "cheese-wedge": { sheet: "rocket", col: 1, row: 0 },
  "suction-cup": { sheet: "rocket", col: 2, row: 0 },
  "cardboard-tube": { sheet: "rocket", col: 0, row: 1 },
  "lunchbox-body": { sheet: "rocket", col: 1, row: 1 },
  "mega-barrel": { sheet: "rocket", col: 2, row: 1 },
  "juice-box": { sheet: "rocket", col: 3, row: 1 },
  "glitter-tank": { sheet: "rocket", col: 3, row: 2 },
  "sloshy-tank": { sheet: "rocket", col: 2, row: 1 },
  "tiny-poot": { sheet: "rocket", col: 0, row: 2 },
  "extra-loud": { sheet: "rocket", col: 1, row: 2 },
  "banana-booster": { sheet: "rocket", col: 2, row: 2 },
  "mega-zoom": { sheet: "rocket", col: 3, row: 2 },
  "paper-fins": { sheet: "rocket", col: 0, row: 3 },
  "disco-fins": { sheet: "rocket", col: 1, row: 3 },
  "soup-stabilizer": { sheet: "rocket", col: 2, row: 3 },
  "noodle-fins": { sheet: "rocket", col: 3, row: 3 },
  "rubber-duck": { sheet: "gadget", col: 0, row: 0 },
  "sandwich-pod": { sheet: "gadget", col: 1, row: 0 },
  "hamster-cab": { sheet: "gadget", col: 2, row: 0 },
  "soup-pot": { sheet: "gadget", col: 3, row: 0 },
  "bell-mallet": { sheet: "gadget", col: 0, row: 1 },
  "bubble-shield": { sheet: "gadget", col: 1, row: 1 },
  "wobble-detector": { sheet: "gadget", col: 2, row: 1 },
  "snack-compartment": { sheet: "gadget", col: 3, row: 1 },
  "parachute-ish": { sheet: "gadget", col: 0, row: 2 },
  "confetti-cannon": { sheet: "gadget", col: 1, row: 2 },
  "tiny-umbrella": { sheet: "gadget", col: 2, row: 2 },
  "pickle-antenna": { sheet: "gadget", col: 3, row: 2 },
};

export default function App() {
  const gameHost = useRef<HTMLDivElement | null>(null);
  const game = useRef<RocketGameController | null>(null);
  const [view, setView] = useState<View>("missions");
  const [selectedMission, setSelectedMission] = useState<Mission>(missions[0]);
  const [selectedWorldId, setSelectedWorldId] = useState<string>(missions[0].worldId);
  const [build, setBuild] = useState<RocketBuild>(defaultBuild);
  const [prediction, setPrediction] = useState<Prediction>("probably-fine");
  const [outcome, setOutcome] = useState<LaunchOutcome | null>(null);
  const [launchHistory, setLaunchHistory] = useState<LaunchRecord[]>(() => loadSavedState().launchHistory);
  const [lastLaunchBuild, setLastLaunchBuild] = useState<RocketBuild | null>(() => loadSavedState().lastLaunchBuild);
  const [earnedBadgeIds, setEarnedBadgeIds] = useState<Set<string>>(() => loadSavedState().earnedBadgeIds);
  const [completedMissionIds, setCompletedMissionIds] = useState<Set<string>>(
    () => loadSavedState().completedMissionIds,
  );
  const [newBadgeIds, setNewBadgeIds] = useState<string[]>([]);
  const totals = useMemo(() => calculateTotals(build), [build]);
  const labLevel = Math.min(3, Math.floor(launchHistory.length / 2) + (launchHistory.some((record) => record.success) ? 1 : 0));
  const unlockedPartIds = useMemo(
    () => new Set<string>(unlockLevels.slice(0, labLevel + 1).flatMap((level) => [...level.parts])),
    [labLevel],
  );

  useEffect(() => {
    if (!gameHost.current) {
      return;
    }

    game.current = createRocketGame(gameHost.current);
    game.current.setPreview(build, selectedMission);

    return () => {
      game.current?.destroy();
      game.current = null;
    };
  }, []);

  useEffect(() => {
    if (view !== "launch") {
      game.current?.setPreview(build, selectedMission);
    }
  }, [build, selectedMission, view]);

  function chooseMission(mission: Mission) {
    setSelectedMission(mission);
    setSelectedWorldId(mission.worldId);
    setView("build");
    setOutcome(null);
    setLastLaunchBuild(null);
  }

  function updatePart(slot: RocketSlot, partId: string) {
    if (!unlockedPartIds.has(partId)) {
      return;
    }

    setBuild((current) => ({
      ...current,
      [slot]: partId,
    }));
  }

  function resetBuild() {
    setBuild(defaultBuild);
    setPrediction("probably-fine");
    setOutcome(null);
    setLastLaunchBuild(null);
    persistBuildReset();
    setView("build");
  }

  function launch() {
    const nextOutcome = simulateLaunch(selectedMission, build, prediction);
    const changedSlot = getChangedSlot(lastLaunchBuild, build);
    const changedPart = changedSlot === "fresh" ? "First build" : getPart(build[changedSlot]).name;
    const nextBadgeIds = getNewBadgeIds(selectedMission, build, totals, nextOutcome, earnedBadgeIds);
    // Computed once (not a functional setState updater) so the exact same "next" value can be
    // handed to both setEarnedBadgeIds/setCompletedMissionIds below AND persistLaunch() — storage
    // and on-screen state are built from one source, never two separate reads of "current".
    const nextEarnedBadgeIds =
      nextBadgeIds.length > 0 ? new Set([...earnedBadgeIds, ...nextBadgeIds]) : earnedBadgeIds;
    const nextCompletedMissionIds = nextOutcome.success
      ? new Set([...completedMissionIds, selectedMission.id])
      : completedMissionIds;
    const nextLaunchHistory = [
      {
        id: Date.now(),
        mission: selectedMission.shortTitle,
        success: nextOutcome.success,
        changedSlot,
        changedPart,
        diagnosis: nextOutcome.diagnosis,
      },
      ...launchHistory,
    ].slice(0, 5);

    setOutcome(nextOutcome);
    setNewBadgeIds(nextBadgeIds);
    if (nextBadgeIds.length > 0) {
      setEarnedBadgeIds(nextEarnedBadgeIds);
    }
    if (nextOutcome.success) {
      setCompletedMissionIds(nextCompletedMissionIds);
    }
    setLastLaunchBuild(build);
    setLaunchHistory(nextLaunchHistory);
    setView("launch");
    persistLaunch({
      earnedBadgeIds: nextEarnedBadgeIds,
      completedMissionIds: nextCompletedMissionIds,
      launchHistory: nextLaunchHistory,
      lastLaunchBuild: build,
    });
    window.setTimeout(() => {
      setView((current) => (current === "launch" ? "result" : current));
    }, nextOutcome.flightTimeMs + 650);
    game.current?.launch(build, selectedMission, nextOutcome, () => {
      setView("result");
    });
  }

  return (
    <main className="shell">
      <section className="stage" aria-label="Rocket launch stage">
        <div ref={gameHost} className="game-host" />
        <div className="mission-chip">
          <Target aria-hidden size={18} />
          <span>{selectedMission.shortTitle}</span>
        </div>
        {view === "launch" && (
          <div className="launch-banner">
            <Rocket aria-hidden size={20} />
            <span>{predictionLabel(prediction)}</span>
          </div>
        )}
      </section>

      <aside className="panel" aria-label="Rocket lab controls">
        <header className="panel-header">
          <div>
            <p className="eyebrow">Goofy Rocket Lab</p>
            <h1>Build. Launch. Change one thing.</h1>
          </div>
          <Rocket aria-hidden className="header-icon" size={34} />
        </header>

        {view === "missions" && (
          <MissionBoard
            selected={selectedMission}
            selectedWorldId={selectedWorldId}
            earnedBadgeIds={earnedBadgeIds}
            completedMissionIds={completedMissionIds}
            onWorldChange={setSelectedWorldId}
            onChoose={chooseMission}
          />
        )}

        {view === "build" && (
          <Builder
            mission={selectedMission}
            build={build}
            totals={totals}
            prediction={prediction}
            labLevel={labLevel}
            unlockedPartIds={unlockedPartIds}
            history={launchHistory}
            earnedBadgeIds={earnedBadgeIds}
            suggestedSlot={outcome?.success ? undefined : outcome?.suggestedSlot}
            onPrediction={setPrediction}
            onPartChange={updatePart}
            onBack={() => setView("missions")}
            onReset={resetBuild}
            onLaunch={launch}
          />
        )}

        {view === "launch" && <LaunchReadout mission={selectedMission} outcome={outcome} />}

        {view === "result" && outcome && (
          <ResultView
            mission={selectedMission}
            outcome={outcome}
            history={launchHistory}
            earnedBadgeIds={earnedBadgeIds}
            newBadgeIds={newBadgeIds}
            onRetry={() => setView("build")}
            onMissions={() => setView("missions")}
            onReset={resetBuild}
          />
        )}
      </aside>
    </main>
  );
}

function MissionBoard({
  selected,
  selectedWorldId,
  earnedBadgeIds,
  completedMissionIds,
  onWorldChange,
  onChoose,
}: {
  selected: Mission;
  selectedWorldId: string;
  earnedBadgeIds: Set<string>;
  completedMissionIds: Set<string>;
  onWorldChange: (worldId: string) => void;
  onChoose: (mission: Mission) => void;
}) {
  const selectedWorld = worlds.find((world) => world.id === selectedWorldId) ?? worlds[0];
  const worldMissions = missions.filter((mission) => mission.worldId === selectedWorld.id);
  const completedInWorld = worldMissions.filter((mission) => completedMissionIds.has(mission.id)).length;

  return (
    <div className="mission-board">
      <div className="section-title">
        <Trophy aria-hidden size={18} />
        <span>Pick a ridiculous level</span>
      </div>
      <div className="world-tabs" role="tablist" aria-label="Worlds">
        {worlds.map((world) => {
          const worldLevels = missions.filter((mission) => mission.worldId === world.id);
          const completedLevels = worldLevels.filter((mission) => completedMissionIds.has(mission.id)).length;

          return (
            <button
              key={world.id}
              className={`world-tab ${selectedWorld.id === world.id ? "is-selected" : ""}`}
              type="button"
              role="tab"
              aria-selected={selectedWorld.id === world.id}
              onClick={() => onWorldChange(world.id)}
            >
              <strong>{world.shortName}</strong>
              <span>
                {completedLevels}/{worldLevels.length}
              </span>
            </button>
          );
        })}
      </div>
      <section className="world-brief">
        <div>
          <p className="eyebrow">World {worlds.findIndex((world) => world.id === selectedWorld.id) + 1}</p>
          <h2>{selectedWorld.name}</h2>
          <p>{selectedWorld.tagline}</p>
        </div>
        <strong>
          {completedInWorld}/{worldMissions.length}
        </strong>
      </section>
      <div className="mission-list">
        {worldMissions.map((mission) => (
          <button
            key={mission.id}
            className={`mission-card ${selected.id === mission.id ? "is-selected" : ""}`}
            onClick={() => onChoose(mission)}
            type="button"
          >
            <span className="mission-level">Level {mission.level}</span>
            <span className="mission-card-title">{mission.title}</span>
            <span className="mission-card-copy">{mission.setup}</span>
            <span className="mission-card-hint">
              <HelpCircle aria-hidden size={15} />
              {missionHints[mission.id] ?? getMissionHint(mission)}
            </span>
            <span className={`mission-badge-pill ${completedMissionIds.has(mission.id) ? "is-earned" : ""}`}>
              {completedMissionIds.has(mission.id)
                ? "Level complete"
                : earnedBadgeIds.has(mission.badgeId)
                  ? "Bonus badge ready"
                  : "New challenge"}
            </span>
          </button>
        ))}
      </div>
      <BadgeShelf earnedBadgeIds={earnedBadgeIds} compact />
    </div>
  );
}

function Builder({
  mission,
  build,
  totals,
  prediction,
  labLevel,
  unlockedPartIds,
  history,
  earnedBadgeIds,
  suggestedSlot,
  onPrediction,
  onPartChange,
  onBack,
  onReset,
  onLaunch,
}: {
  mission: Mission;
  build: RocketBuild;
  totals: ReturnType<typeof calculateTotals>;
  prediction: Prediction;
  labLevel: number;
  unlockedPartIds: Set<string>;
  history: LaunchRecord[];
  earnedBadgeIds: Set<string>;
  suggestedSlot?: RocketSlot;
  onPrediction: (prediction: Prediction) => void;
  onPartChange: (slot: RocketSlot, partId: string) => void;
  onBack: () => void;
  onReset: () => void;
  onLaunch: () => void;
}) {
  return (
    <div className="builder">
      <section className="mission-brief">
        <div>
          <p className="eyebrow">Current mission</p>
          <h2>{mission.title}</h2>
          <p>{mission.setup}</p>
        </div>
        <button className="icon-button" type="button" onClick={onBack} aria-label="Change mission">
          <Target aria-hidden size={18} />
        </button>
      </section>

      <MeterGrid totals={totals} />

      <LabProgress labLevel={labLevel} history={history} />

      <BadgeShelf earnedBadgeIds={earnedBadgeIds} compact />

      <section className="parts-section">
        <div className="section-title">
          <Wrench aria-hidden size={18} />
          <span>{suggestedSlot ? `Try changing ${slotLabels[suggestedSlot]}` : "Swap one silly part"}</span>
        </div>

        <div className="slot-list">
          {slotOrder.map((slot) => (
            <PartSlot
              key={slot}
              slot={slot}
              build={build}
              unlockedPartIds={unlockedPartIds}
              suggested={suggestedSlot === slot}
              onPartChange={onPartChange}
            />
          ))}
        </div>
      </section>

      <section className="prediction-section">
        <div className="section-title">
          <HelpCircle aria-hidden size={18} />
          <span>Quick guess</span>
        </div>
        <div className="prediction-grid">
          {(Object.keys(predictions) as Prediction[]).map((key) => (
            <button
              key={key}
              className={`prediction-button ${prediction === key ? "is-selected" : ""}`}
              type="button"
              onClick={() => onPrediction(key)}
            >
              {predictions[key]}
            </button>
          ))}
        </div>
      </section>

      <div className="action-row">
        <button className="secondary-button" type="button" onClick={onReset}>
          <RotateCcw aria-hidden size={18} />
          Reset
        </button>
        <button className="primary-button" type="button" onClick={onLaunch}>
          <Play aria-hidden size={19} />
          Launch
        </button>
      </div>

      <BuildNotebook history={history} />
    </div>
  );
}

function LabProgress({ labLevel, history }: { labLevel: number; history: LaunchRecord[] }) {
  const nextLevel = unlockLevels[labLevel + 1];

  return (
    <section className="lab-progress">
      <div>
        <span>Lab level {labLevel + 1}</span>
        <strong>{unlockLevels[labLevel].name}</strong>
      </div>
      <small>
        {nextLevel
          ? `${Math.max(0, (labLevel + 1) * 2 - history.length)} launch checks until ${nextLevel.name}`
          : "All weird shelves unlocked"}
      </small>
    </section>
  );
}

function MeterGrid({ totals }: { totals: ReturnType<typeof calculateTotals> }) {
  const meters = [
    { key: "zoom", label: "Zoom", value: totals.zoom, help: "Upward nonsense" },
    { key: "fuel", label: "Fuel", value: totals.fuel, help: "How long it blasts" },
    { key: "weight", label: "Chunk", value: totals.weight, help: "Heavy stuff" },
    { key: "wobble", label: "Wobble", value: totals.wobble, help: "Lower is calmer" },
    { key: "weird", label: "Weird", value: totals.weird, help: "Silly power" },
  ] as const;

  return (
    <section className="meter-grid" aria-label="Rocket meters">
      {meters.map((meter) => {
        const Icon = metricIcons[meter.key];
        const percent = meterPercent(meter.value, meter.key);
        return (
          <div className="meter" key={meter.key}>
            <div className="meter-top">
              <Icon aria-hidden size={17} />
              <span>{meter.label}</span>
              <strong>{meter.value}</strong>
            </div>
            <div className="meter-track" aria-hidden>
              <span style={{ width: `${percent}%` }} />
            </div>
            <small>{meter.help}</small>
          </div>
        );
      })}
    </section>
  );
}

function PartSlot({
  slot,
  build,
  unlockedPartIds,
  suggested,
  onPartChange,
}: {
  slot: RocketSlot;
  build: RocketBuild;
  unlockedPartIds: Set<string>;
  suggested: boolean;
  onPartChange: (slot: RocketSlot, partId: string) => void;
}) {
  const options = getOptionsForSlot(slot);
  const currentPart = getPart(build[slot]);

  return (
    <div className={`part-slot ${suggested ? "is-suggested" : ""}`}>
      <div className="slot-heading">
        <span>{slotLabels[slot]}</span>
        <strong>{currentPart.name}</strong>
      </div>
      <div className="part-options">
        {options.map((part) => {
          const selected = build[slot] === part.id;
          const duplicateGadget =
            part.id !== "no-gadget" &&
            (slot === "gadgetA" || slot === "gadgetB") &&
            (build.gadgetA === part.id || build.gadgetB === part.id) &&
            !selected;
          const locked = !unlockedPartIds.has(part.id);

          return (
            <button
              key={part.id}
              className={`part-button ${selected ? "is-selected" : ""} ${locked ? "is-locked" : ""}`}
              type="button"
              disabled={duplicateGadget || locked}
              onClick={() => onPartChange(slot, part.id)}
              title={locked ? "Unlock this by testing more launches." : part.flavor}
            >
              <PartThumb partId={part.id} color={part.color} accent={part.accent} />
              <span>{locked ? "Locked" : part.shortName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PartThumb({ partId, color, accent }: { partId: string; color: string; accent: string }) {
  const frame = partPreviewFrames[partId];

  if (!frame || partId === "no-gadget") {
    return <span className="part-swatch" style={{ background: color, borderColor: accent }} />;
  }

  const sheetUrl =
    frame.sheet === "rocket" ? assetUrl("assets/rocket-parts.png") : assetUrl("assets/payload-gadgets.png");
  const sheetSize = frame.sheet === "rocket" ? "400% 400%" : "400% 300%";

  return (
    <span
      className="part-thumb"
      style={{
        backgroundImage: `url(${sheetUrl})`,
        backgroundPosition: `${(frame.col / 3) * 100}% ${(frame.row / (frame.sheet === "rocket" ? 3 : 2)) * 100}%`,
        backgroundSize: sheetSize,
      }}
    />
  );
}

function BadgeShelf({ earnedBadgeIds, compact = false }: { earnedBadgeIds: Set<string>; compact?: boolean }) {
  const earnedCount = badges.filter((badge) => earnedBadgeIds.has(badge.id)).length;

  return (
    <section className={`badge-shelf ${compact ? "is-compact" : ""}`}>
      <div className="section-title">
        <Trophy aria-hidden size={18} />
        <span>Badge shelf</span>
        <small>
          {earnedCount}/{badges.length}
        </small>
      </div>
      <div className="badge-grid">
        {badges.map((badge) => (
          <BadgeTile key={badge.id} badge={badge} earned={earnedBadgeIds.has(badge.id)} />
        ))}
      </div>
    </section>
  );
}

function BadgeTile({
  badge,
  earned,
  featured = false,
}: {
  badge: Badge;
  earned: boolean;
  featured?: boolean;
}) {
  const col = badge.frame % 4;
  const row = Math.floor(badge.frame / 4);

  return (
    <div className={`badge-tile ${earned ? "is-earned" : "is-locked"} ${featured ? "is-featured" : ""}`}>
      <span
        className="badge-icon"
        title={`${badge.name}: ${badge.description}`}
        aria-hidden
        style={{
          backgroundImage: `url(${assetUrl("assets/badges.png")})`,
          backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
        }}
      />
      <span>
        <strong>{earned ? badge.name : "Mystery badge"}</strong>
        <small>{earned ? badge.description : badge.kind === "mission" ? "Finish its mission." : "Discover a stunt."}</small>
      </span>
    </div>
  );
}

function LaunchReadout({
  mission,
  outcome,
}: {
  mission: Mission;
  outcome: LaunchOutcome | null;
}) {
  return (
    <div className="launch-readout">
      <div className="section-title">
        <Rocket aria-hidden size={19} />
        <span>Launch in progress</span>
      </div>
      <h2>{mission.shortTitle}</h2>
      <p>{outcome?.predictionLine ?? "This is probably fine."}</p>
      <div className="countdown-card">
        <Flame aria-hidden size={24} />
        <span>{outcome?.diagnosis ?? "Watch what happens."}</span>
      </div>
      {outcome && (
        <div className="flight-bars" aria-label="Flight readout">
          <ReadoutBar label="Altitude" value={outcome.maxAltitude} />
          <ReadoutBar label="Wobble" value={outcome.wobble} />
          <ReadoutBar label="Weird" value={outcome.weirdness} />
        </div>
      )}
    </div>
  );
}

function ReadoutBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="readout-bar">
      <span>{label}</span>
      <div aria-hidden>
        <i style={{ width: `${Math.max(4, Math.min(100, value))}%` }} />
      </div>
      <strong>{value}</strong>
    </div>
  );
}

function ResultView({
  mission,
  outcome,
  history,
  earnedBadgeIds,
  newBadgeIds,
  onRetry,
  onMissions,
  onReset,
}: {
  mission: Mission;
  outcome: LaunchOutcome;
  history: LaunchRecord[];
  earnedBadgeIds: Set<string>;
  newBadgeIds: string[];
  onRetry: () => void;
  onMissions: () => void;
  onReset: () => void;
}) {
  const StatusIcon = outcome.success ? CheckCircle2 : XCircle;
  const freshBadges = badges.filter((badge) => newBadgeIds.includes(badge.id));

  return (
    <div className="result-view">
      <div className={`result-card ${outcome.success ? "success" : "try-again"}`}>
        <StatusIcon aria-hidden size={34} />
        <div>
          <p className="eyebrow">{mission.shortTitle}</p>
          <h2>{outcome.title}</h2>
        </div>
      </div>

      <p className="result-line">{outcome.funnyLine}</p>
      <div className="clue-box">
        <Sparkles aria-hidden size={20} />
        <span>
          {outcome.clue} Next best test: change {slotLabels[outcome.suggestedSlot]}.
        </span>
      </div>

      <div className="result-stats">
        <span>Height {outcome.maxAltitude}</span>
        <span>Wobble {outcome.wobble}</span>
        <span>Weird {outcome.weirdness}</span>
      </div>

      {freshBadges.length > 0 && (
        <section className="new-badges">
          <div className="section-title">
            <Trophy aria-hidden size={18} />
            <span>New badge{freshBadges.length > 1 ? "s" : ""}</span>
          </div>
          <div className="earned-badge-row">
            {freshBadges.map((badge) => (
              <BadgeTile key={badge.id} badge={badge} earned featured />
            ))}
          </div>
        </section>
      )}

      <BadgeShelf earnedBadgeIds={earnedBadgeIds} />

      <div className="action-row stacked">
        <button className="primary-button" type="button" onClick={onRetry}>
          <RefreshCw aria-hidden size={18} />
          Change one thing
        </button>
        <button className="secondary-button" type="button" onClick={onMissions}>
          <Target aria-hidden size={18} />
          Missions
        </button>
        <button className="secondary-button" type="button" onClick={onReset}>
          <RotateCcw aria-hidden size={18} />
          Reset
        </button>
      </div>

      <BuildNotebook history={history} />
    </div>
  );
}

function BuildNotebook({ history }: { history: LaunchRecord[] }) {
  if (history.length === 0) {
    return null;
  }

  return (
    <section className="build-notebook">
      <div className="section-title">
        <Activity aria-hidden size={18} />
        <span>Launch notebook</span>
      </div>
      {history.slice(0, 3).map((record) => (
        <div className="notebook-row" key={record.id}>
          <strong>{record.success ? "Success" : "Test"}</strong>
          <span>{record.mission}</span>
          <small>
            {record.changedSlot === "fresh" ? "First build" : `${slotLabels[record.changedSlot]}: ${record.changedPart}`}
          </small>
        </div>
      ))}
    </section>
  );
}

function predictionLabel(prediction: Prediction): string {
  return `Guess: ${predictions[prediction]}`;
}

function getMissionHint(mission: Mission): string {
  const needs = [
    ...(mission.requiredAllTags ?? []),
    ...(mission.requiredAnyTags ?? []),
    mission.minWeird ? "weird" : "",
  ].filter(Boolean);

  if (needs.length > 0) {
    return `Aim for ${needs.slice(0, 3).join(", ")} and keep wobble under ${mission.maxWobble}.`;
  }

  return `Reach height ${mission.targetAltitude} and keep wobble under ${mission.maxWobble}.`;
}

function getChangedSlot(previous: RocketBuild | null, next: RocketBuild): RocketSlot | "fresh" {
  if (!previous) {
    return "fresh";
  }

  return slotOrder.find((slot) => previous[slot] !== next[slot]) ?? "fresh";
}

function getNewBadgeIds(
  mission: Mission,
  build: RocketBuild,
  totals: BuildTotals,
  outcome: LaunchOutcome,
  earnedBadgeIds: Set<string>,
): string[] {
  const tags = buildTags(build);
  const candidates = new Set<string>();

  if (outcome.success) {
    candidates.add(mission.badgeId);
  }

  if (tags.has("banana") && outcome.maxAltitude >= 50) {
    candidates.add("banana-launch");
  }

  if (tags.has("pickle") && totals.weird >= 34) {
    candidates.add("pickle-signal");
  }

  if (tags.has("parachute") && outcome.wobble <= 65) {
    candidates.add("parachute-save");
  }

  if ((tags.has("noodle") || tags.has("steady")) && outcome.wobble <= 42) {
    candidates.add("noodle-stabilizer");
  }

  if (tags.has("confetti") || tags.has("sparkle")) {
    candidates.add("confetti-burst");
  }

  if (build.payload === "duck-payload" && outcome.maxAltitude >= 40) {
    candidates.add("duck-payload");
  }

  if (build.body === "cardboard-tube" && outcome.success) {
    candidates.add("cardboard-engineer");
  }

  if (totals.zoom >= 24 || outcome.maxAltitude >= 78) {
    candidates.add("mega-zoom");
  }

  if (outcome.wobble >= 88) {
    candidates.add("wobble-watcher");
  }

  if (totals.weird >= 48) {
    candidates.add("weird-scientist");
  }

  const afterThisLaunch = new Set([...earnedBadgeIds, ...candidates]);
  const allMissionBadgesEarned = [...missionBadgeIds].every((badgeId) => afterThisLaunch.has(badgeId));

  if (allMissionBadgesEarned) {
    candidates.add("mission-sweep");
  }

  return badges.filter((badge) => candidates.has(badge.id) && !earnedBadgeIds.has(badge.id)).map((badge) => badge.id);
}

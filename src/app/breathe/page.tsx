"use client";

import {
  AudioLines,
  Check,
  Coffee,
  Ear,
  Eye,
  Hand,
  Leaf,
  MoonStar,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

type BreathPhaseName = "Inhale" | "Hold" | "Exhale" | "Rest";
type BreathPhase = { name: BreathPhaseName; duration: number };
type BreathModeId = "box" | "sleep" | "sigh";

const BREATH_MODES: {
  id: BreathModeId;
  name: string;
  purpose: string;
  cadence: string;
  phases: BreathPhase[];
}[] = [
  {
    id: "box",
    name: "Box Breathing",
    purpose: "A steady rhythm for focus",
    cadence: "4 · 4 · 4 · 4",
    phases: [
      { name: "Inhale", duration: 4 },
      { name: "Hold", duration: 4 },
      { name: "Exhale", duration: 4 },
      { name: "Rest", duration: 4 },
    ],
  },
  {
    id: "sleep",
    name: "4-7-8 Sleep Calm",
    purpose: "A slower rhythm for rest",
    cadence: "4 · 7 · 8",
    phases: [
      { name: "Inhale", duration: 4 },
      { name: "Hold", duration: 7 },
      { name: "Exhale", duration: 8 },
    ],
  },
  {
    id: "sigh",
    name: "Physiological Sigh",
    purpose: "A gentle reset for stress",
    cadence: "4 · 2 · 6",
    phases: [
      { name: "Inhale", duration: 4 },
      { name: "Hold", duration: 2 },
      { name: "Exhale", duration: 6 },
    ],
  },
];

const GROUNDING_STEPS = [
  {
    id: "see",
    label: "Things you can see",
    prompt: "Notice five things you can see around you.",
    action: "can see",
    count: 5,
    icon: Eye,
  },
  {
    id: "feel",
    label: "Things you can feel",
    prompt: "Notice four things you can feel, like the chair beneath you.",
    action: "can feel",
    count: 4,
    icon: Hand,
  },
  {
    id: "hear",
    label: "Things you can hear",
    prompt: "Notice three sounds, near or far.",
    action: "can hear",
    count: 3,
    icon: Ear,
  },
  {
    id: "smell",
    label: "Things you can smell",
    prompt: "Notice two things you can smell, or a scent you remember.",
    action: "can smell",
    count: 2,
    icon: Wind,
  },
  {
    id: "taste",
    label: "Thing you can taste",
    prompt: "Notice one thing you can taste, even if it is just a neutral taste.",
    action: "can taste",
    count: 1,
    icon: Coffee,
  },
] as const;

type GroundingStepId = (typeof GROUNDING_STEPS)[number]["id"];

interface GroundingItem {
  note: string;
  checked: boolean;
}

type GroundingEntries = Record<GroundingStepId, GroundingItem[]>;

interface BreathVisualStyle extends CSSProperties {
  "--phase-duration": string;
}

function createGroundingItems(): GroundingEntries {
  return Object.fromEntries(
    GROUNDING_STEPS.map((step) => [
      step.id,
      Array.from({ length: step.count }, () => ({ note: "", checked: false })),
    ]),
  ) as GroundingEntries;
}

function playSingingBowl(context: AudioContext) {
  const now = context.currentTime;
  const masterGain = context.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.exponentialRampToValueAtTime(0.12, now + 0.08);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
  masterGain.connect(context.destination);

  [432, 648, 864].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const partialGain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    partialGain.gain.setValueAtTime([1, 0.28, 0.12][index], now);
    oscillator.connect(partialGain);
    partialGain.connect(masterGain);
    oscillator.start(now);
    oscillator.stop(now + 2.5);
  });
}

function isGroundingItemComplete(item: GroundingItem): boolean {
  return item.checked || item.note.trim().length > 0;
}

export default function BreathePage() {
  const [modeId, setModeId] = useState<BreathModeId>("box");
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(
    BREATH_MODES[0].phases[0].duration,
  );
  const [cyclesCompleted, setCyclesCompleted] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [chimesEnabled, setChimesEnabled] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audioContextRef = useRef<AudioContext | null>(null);

  const [groundingItems, setGroundingItems] =
    useState<GroundingEntries>(createGroundingItems);
  const [groundingStepIndex, setGroundingStepIndex] = useState(0);
  const [groundingComplete, setGroundingComplete] = useState(false);

  const activeMode =
    BREATH_MODES.find((mode) => mode.id === modeId) ?? BREATH_MODES[0];
  const activePhase = activeMode.phases[phaseIndex];
  const activeGroundingStep = GROUNDING_STEPS[groundingStepIndex];
  const activeGroundingItems = groundingItems[activeGroundingStep.id];
  const completedObservations = GROUNDING_STEPS.reduce(
    (total, step) =>
      total +
      groundingItems[step.id].filter(isGroundingItemComplete).length,
    0,
  );
  const activeStepComplete = activeGroundingItems.every(
    isGroundingItemComplete,
  );
  const BreathingModeIcon =
    modeId === "box" ? AudioLines : modeId === "sleep" ? MoonStar : Wind;

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (secondsRemaining > 1) {
        setSecondsRemaining((currentSeconds) => currentSeconds - 1);
        return;
      }

      const nextPhaseIndex = (phaseIndex + 1) % activeMode.phases.length;
      if (nextPhaseIndex === 0) {
        setCyclesCompleted((currentCycles) => currentCycles + 1);
      }
      if (chimesEnabled && audioContextRef.current) {
        try {
          playSingingBowl(audioContextRef.current);
        } catch {
          setAudioError(
            "The chime couldn’t play. You can continue with the visual breathing guide.",
          );
          setChimesEnabled(false);
        }
      }
      setPhaseIndex(nextPhaseIndex);
      setSecondsRemaining(activeMode.phases[nextPhaseIndex].duration);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    activeMode,
    chimesEnabled,
    isRunning,
    phaseIndex,
    secondsRemaining,
  ]);

  useEffect(
    () => () => {
      if (audioContextRef.current?.state !== "closed") {
        void audioContextRef.current?.close();
      }
    },
    [],
  );

  function chooseMode(nextModeId: BreathModeId) {
    const nextMode =
      BREATH_MODES.find((mode) => mode.id === nextModeId) ?? BREATH_MODES[0];
    setIsRunning(false);
    setHasStarted(false);
    setModeId(nextModeId);
    setPhaseIndex(0);
    setSecondsRemaining(nextMode.phases[0].duration);
    setCyclesCompleted(0);
  }

  function resetBreathing() {
    setIsRunning(false);
    setHasStarted(false);
    setPhaseIndex(0);
    setSecondsRemaining(activeMode.phases[0].duration);
    setCyclesCompleted(0);
  }

  async function toggleChimes(enabled: boolean) {
    if (!enabled) {
      setChimesEnabled(false);
      setAudioError("");
      return;
    }

    try {
      const context =
        audioContextRef.current ?? new window.AudioContext();
      audioContextRef.current = context;
      if (context.state === "suspended") {
        await context.resume();
      }
      setAudioError("");
      setChimesEnabled(true);
    } catch {
      setChimesEnabled(false);
      setAudioError(
        "Gentle chimes aren’t available right now. The breathing guide still works without sound.",
      );
    }
  }

  function updateGroundingItem(
    itemIndex: number,
    update: Partial<GroundingItem>,
  ) {
    const stepId = activeGroundingStep.id;
    setGroundingItems((currentItems) => ({
      ...currentItems,
      [stepId]: currentItems[stepId].map((item, index) =>
        index === itemIndex ? { ...item, ...update } : item,
      ),
    }));
  }

  function advanceGrounding() {
    if (!activeStepComplete) {
      return;
    }
    if (groundingStepIndex === GROUNDING_STEPS.length - 1) {
      setGroundingComplete(true);
      return;
    }
    setGroundingStepIndex((currentStep) => currentStep + 1);
  }

  function restartGrounding() {
    setGroundingItems(createGroundingItems());
    setGroundingStepIndex(0);
    setGroundingComplete(false);
  }

  return (
    <main className="breathe-page page-content">
      <section className="breathe-intro" aria-labelledby="breathe-heading">
        <p className="eyebrow">
          <Wind size={15} strokeWidth={1.8} aria-hidden="true" />
          A SPACE TO RESET
        </p>
        <h1 id="breathe-heading">Find your way back to now</h1>
        <p>
          Follow a gentle rhythm, then let your senses bring you back to the
          present moment.
        </p>
      </section>

      <section className="breathe-card" aria-labelledby="pacer-heading">
        <div className="breathe-card-header">
          <div>
            <p className="card-kicker">GUIDED PRACTICE</p>
            <h2 id="pacer-heading">Guided breathing</h2>
            <p className="breathe-card-subtitle">
              Choose a pace that feels comfortable for you.
            </p>
          </div>
          <span className="breathe-header-icon" aria-hidden="true">
            <Wind size={21} strokeWidth={1.7} />
          </span>
        </div>

        <div className="breathing-modes" role="group" aria-label="Breathing mode">
          {BREATH_MODES.map((mode) => (
            <button
              aria-pressed={mode.id === modeId}
              className={`breathing-mode${mode.id === modeId ? " breathing-mode-active" : ""}`}
              key={mode.id}
              onClick={() => chooseMode(mode.id)}
              type="button"
            >
              <span className="breathing-mode-name">{mode.name}</span>
              <span className="breathing-mode-purpose">{mode.purpose}</span>
              <span className="breathing-mode-cadence">{mode.cadence}</span>
            </button>
          ))}
        </div>

        <div className="breathing-practice">
          <div
            aria-label={`${activePhase.name}, ${secondsRemaining} seconds remaining`}
            className={`breath-visual phase-${activePhase.name.toLowerCase()}${isRunning ? " is-running" : ""}${hasStarted ? " has-started" : ""}`}
            role="img"
            style={
              {
                "--phase-duration": `${activePhase.duration}s`,
              } as BreathVisualStyle
            }
          >
            <span className="breath-ring breath-ring-outer" />
            <span className="breath-ring breath-ring-middle" />
            <span className="breath-ring breath-ring-inner" />
            <span className="breath-orb">
              <span className="breath-phase-label">{activePhase.name}</span>
              <span aria-live="off" className="breath-countdown">
                {secondsRemaining}
              </span>
              <span className="breath-seconds">SECONDS</span>
            </span>
          </div>

          <div className="breathing-controls">
            <div className="active-breath-mode">
              <span className="active-breath-icon" aria-hidden="true">
                <BreathingModeIcon size={17} strokeWidth={1.8} />
              </span>
              <div>
                <p className="active-breath-title">{activeMode.name}</p>
                <p className="active-breath-cadence">
                  {activeMode.cadence.split(" · ").join(" – ")} seconds
                </p>
              </div>
            </div>

            <p aria-live="polite" className="breath-live-phase" role="status">
              {isRunning
                ? `${activePhase.name} for ${secondsRemaining} seconds`
                : hasStarted
                  ? `Paused on ${activePhase.name.toLowerCase()}`
                  : "Ready when you are"}
            </p>

            <div className="breath-control-buttons">
              {!isRunning ? (
                <button
                  className="breath-start-button"
                  onClick={() => {
                    setHasStarted(true);
                    setIsRunning(true);
                  }}
                  type="button"
                >
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                  {hasStarted ? "Resume" : "Start"}
                </button>
              ) : (
                <button
                  className="breath-start-button"
                  onClick={() => setIsRunning(false)}
                  type="button"
                >
                  <Pause size={16} fill="currentColor" aria-hidden="true" />
                  Pause
                </button>
              )}
              <button
                className="breath-reset-button"
                onClick={resetBreathing}
                type="button"
              >
                <RotateCcw size={15} aria-hidden="true" />
                Reset
              </button>
            </div>

            <div className="breath-session-info">
              <span>
                <span className="session-dot" aria-hidden="true" />
                {cyclesCompleted}{" "}
                {cyclesCompleted === 1 ? "cycle" : "cycles"} complete
              </span>
              <label className="chime-toggle">
                <input
                  checked={chimesEnabled}
                  onChange={(event) => {
                    void toggleChimes(event.target.checked);
                  }}
                  type="checkbox"
                />
                <span className="chime-toggle-track" aria-hidden="true">
                  <span className="chime-toggle-thumb" />
                </span>
                {chimesEnabled ? (
                  <Volume2 size={15} aria-hidden="true" />
                ) : (
                  <VolumeX size={15} aria-hidden="true" />
                )}
                Gentle chimes
              </label>
            </div>
            {audioError && (
              <p className="audio-error" role="status">
                {audioError}
              </p>
            )}
          </div>
        </div>

        <p className="breathing-note">
          Let each breath stay easy. If a hold feels uncomfortable or you feel
          lightheaded, return to your natural breathing.
        </p>
      </section>

      <section
        aria-labelledby="grounding-heading"
        className="grounding-card"
      >
        <div className="grounding-header">
          <div className="grounding-header-icon" aria-hidden="true">
            <Leaf size={21} strokeWidth={1.7} />
          </div>
          <div>
            <p className="card-kicker">A GENTLE SENSORY PRACTICE</p>
            <h2 id="grounding-heading">Come back to your senses</h2>
            <p className="grounding-intro">
              A simple 5-4-3-2-1 guide to help you notice what is here, right
              now.
            </p>
          </div>
        </div>

        <div className="grounding-progress">
          <div className="grounding-progress-topline">
            <span>
              {groundingComplete
                ? "Practice complete"
                : `Step ${groundingStepIndex + 1} of ${GROUNDING_STEPS.length}`}
            </span>
            <span>{completedObservations} of 15 noticed</span>
          </div>
          <div
            aria-label="Grounding observations completed"
            aria-valuemax={15}
            aria-valuemin={0}
            aria-valuenow={completedObservations}
            className="grounding-progress-track"
            role="progressbar"
          >
            <span
              className="grounding-progress-fill"
              style={{ width: `${(completedObservations / 15) * 100}%` }}
            />
          </div>
          <div aria-label="Grounding steps" className="grounding-step-dots">
            {GROUNDING_STEPS.map((step, index) => (
              <span
                aria-current={
                  index === groundingStepIndex && !groundingComplete
                    ? "step"
                    : undefined
                }
                aria-label={`Step ${index + 1}: ${step.label}`}
                className={`grounding-step-dot${index < groundingStepIndex || groundingComplete ? " grounding-step-dot-done" : ""}${index === groundingStepIndex && !groundingComplete ? " grounding-step-dot-current" : ""}`}
                key={step.id}
              />
            ))}
          </div>
        </div>

        {groundingComplete ? (
          <div className="grounding-completion" role="status">
            <span className="grounding-completion-icon" aria-hidden="true">
              <Sparkles size={22} strokeWidth={1.7} />
            </span>
            <h3>You made space for this moment.</h3>
            <p>
              You noticed what is around you, one small detail at a time. Take
              that steadiness with you.
            </p>
            <button
              className="grounding-restart-button"
              onClick={restartGrounding}
              type="button"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Begin again
            </button>
          </div>
        ) : (
          <div aria-live="polite" className="grounding-step-content">
            <div className="grounding-step-title">
              <span className="grounding-sense-icon" aria-hidden="true">
                <activeGroundingStep.icon size={20} strokeWidth={1.8} />
              </span>
              <div>
                <p className="grounding-step-count">
                  {activeGroundingStep.count}{" "}
                  {activeGroundingStep.count === 1 ? "THING" : "THINGS"}
                </p>
                <h3>{activeGroundingStep.label}</h3>
              </div>
            </div>
            <p className="grounding-prompt">{activeGroundingStep.prompt}</p>
            <p className="grounding-helper">
              Add a brief note or check each one as you notice it.
            </p>

            <div className="grounding-observations">
              {activeGroundingItems.map((item, index) => (
                <div className="grounding-observation" key={index}>
                  <span aria-hidden="true" className="observation-number">
                    {index + 1}
                  </span>
                  <input
                    aria-label={`Observation ${index + 1}: something you ${activeGroundingStep.action}`}
                    autoComplete="off"
                    maxLength={90}
                    onChange={(event) =>
                      updateGroundingItem(index, { note: event.target.value })
                    }
                    placeholder={`Something you ${activeGroundingStep.action}`}
                    type="text"
                    value={item.note}
                  />
                  <label className="observation-check">
                    <input
                      aria-label={`Mark observation ${index + 1} complete`}
                      checked={item.checked}
                      onChange={(event) =>
                        updateGroundingItem(index, {
                          checked: event.target.checked,
                        })
                      }
                      type="checkbox"
                    />
                    <span aria-hidden="true">
                      <Check size={14} strokeWidth={2.2} />
                    </span>
                  </label>
                </div>
              ))}
            </div>

            <div className="grounding-navigation">
              <button
                className="grounding-back-button"
                disabled={groundingStepIndex === 0}
                onClick={() =>
                  setGroundingStepIndex((currentStep) => currentStep - 1)
                }
                type="button"
              >
                Back
              </button>
              <button
                className="grounding-next-button"
                disabled={!activeStepComplete}
                onClick={advanceGrounding}
                type="button"
              >
                {groundingStepIndex === GROUNDING_STEPS.length - 1
                  ? "Finish grounding"
                  : "Continue"}
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

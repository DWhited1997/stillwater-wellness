export const REFLECTION_STORAGE_KEY = "stillwater_entries";

export const MOOD_LEVELS = [
  "Overwhelmed",
  "Restless",
  "Steady",
  "Calm",
  "Deeply Peaceful",
] as const;

export const REFLECTION_TAGS = [
  "Racing Thoughts",
  "Sleep Debt",
  "Work Stress",
  "Grateful",
  "Grounded",
  "Tired",
];

export type Mood = (typeof MOOD_LEVELS)[number];

export interface ReframerAnswers {
  stressfulThought: string;
  objectiveFact: string;
  release: string;
}

export interface ReflectionEntry {
  id: string;
  timestamp: string;
  mood: Mood;
  tags: string[];
  brainDump: string;
  reframer: ReframerAnswers | null;
}

export interface ReflectionSnapshot {
  entries: ReflectionEntry[];
  ready: boolean;
  error: string | null;
  canSave: boolean;
}

const SERVER_SNAPSHOT: ReflectionSnapshot = {
  entries: [],
  ready: false,
  error: null,
  canSave: false,
};

let cachedSnapshot: ReflectionSnapshot | null = null;
const listeners = new Set<() => void>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMood(value: unknown): value is Mood {
  return MOOD_LEVELS.some((mood) => mood === value);
}

function isReframerAnswers(value: unknown): value is ReframerAnswers {
  return (
    isRecord(value) &&
    typeof value.stressfulThought === "string" &&
    typeof value.objectiveFact === "string" &&
    typeof value.release === "string"
  );
}

function isReflectionEntry(value: unknown): value is ReflectionEntry {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.timestamp === "string" &&
    !Number.isNaN(Date.parse(value.timestamp)) &&
    isMood(value.mood) &&
    Array.isArray(value.tags) &&
    value.tags.every(
      (tag) => typeof tag === "string" && REFLECTION_TAGS.includes(tag),
    ) &&
    typeof value.brainDump === "string" &&
    (value.reframer === null || isReframerAnswers(value.reframer))
  );
}

export function parseReflectionEntries(
  storedValue: string | null,
): ReflectionEntry[] {
  if (storedValue === null) {
    return [];
  }

  const parsed: unknown = JSON.parse(storedValue);
  if (!Array.isArray(parsed) || !parsed.every(isReflectionEntry)) {
    throw new Error("Saved reflections have an unexpected format.");
  }
  return parsed;
}

export function getReflectionSnapshot(): ReflectionSnapshot {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }
  if (cachedSnapshot) {
    return cachedSnapshot;
  }

  try {
    cachedSnapshot = {
      entries: parseReflectionEntries(
        window.localStorage.getItem(REFLECTION_STORAGE_KEY),
      ),
      ready: true,
      error: null,
      canSave: true,
    };
  } catch {
    cachedSnapshot = {
      entries: [],
      ready: true,
      error:
        "Saved reflections couldn’t be read. They have been left untouched; check your browser’s local storage settings.",
      canSave: false,
    };
  }
  return cachedSnapshot;
}

export function getServerReflectionSnapshot(): ReflectionSnapshot {
  return SERVER_SNAPSHOT;
}

function publishSnapshot(snapshot: ReflectionSnapshot) {
  cachedSnapshot = snapshot;
  listeners.forEach((listener) => listener());
}

export function subscribeToReflections(listener: () => void) {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === REFLECTION_STORAGE_KEY || event.key === null) {
      cachedSnapshot = null;
      listeners.forEach((subscribedListener) => subscribedListener());
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function updateReflectionEntries(entries: ReflectionEntry[]) {
  window.localStorage.setItem(
    REFLECTION_STORAGE_KEY,
    JSON.stringify(entries),
  );
  publishSnapshot({ entries, ready: true, error: null, canSave: true });
}

export function clearReflectionEntries() {
  window.localStorage.removeItem(REFLECTION_STORAGE_KEY);
  publishSnapshot({ entries: [], ready: true, error: null, canSave: true });
}

export function showReflectionStorageError(message: string) {
  const currentSnapshot = getReflectionSnapshot();
  publishSnapshot({ ...currentSnapshot, error: message });
}

export function getMoodScore(mood: Mood): number {
  return MOOD_LEVELS.indexOf(mood) + 1;
}

export function getMoodForScore(score: number): Mood {
  const index = Math.max(0, Math.min(MOOD_LEVELS.length - 1, Math.round(score) - 1));
  return MOOD_LEVELS[index];
}

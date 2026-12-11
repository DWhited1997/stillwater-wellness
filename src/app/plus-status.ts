"use client";

import { useSyncExternalStore } from "react";

export const PLUS_STORAGE_KEY = "stillwater_plus_unlocked";

interface PlusStatusSnapshot {
  unlocked: boolean;
  error: string | null;
}

const SERVER_SNAPSHOT: PlusStatusSnapshot = {
  unlocked: false,
  error: null,
};
const listeners = new Set<() => void>();
let cachedSnapshot: PlusStatusSnapshot | null = null;

function getSnapshot(): PlusStatusSnapshot {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }
  if (cachedSnapshot) {
    return cachedSnapshot;
  }

  try {
    cachedSnapshot = {
      unlocked: window.localStorage.getItem(PLUS_STORAGE_KEY) === "true",
      error: null,
    };
  } catch (error) {
    console.error("Could not read Stillwater Plus status from local storage.", error);
    cachedSnapshot = {
      unlocked: false,
      error: "Plus preview couldn’t be read from this browser’s storage.",
    };
  }
  return cachedSnapshot;
}

function getServerSnapshot(): PlusStatusSnapshot {
  return SERVER_SNAPSHOT;
}

function publishSnapshot(snapshot: PlusStatusSnapshot) {
  cachedSnapshot = snapshot;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === PLUS_STORAGE_KEY || event.key === null) {
      cachedSnapshot = null;
      listeners.forEach((subscribedListener) => subscribedListener());
    }
  };
  const handlePlusChange = () => {
    cachedSnapshot = null;
    listeners.forEach((subscribedListener) => subscribedListener());
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener("stillwater-plus-change", handlePlusChange);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("stillwater-plus-change", handlePlusChange);
  };
}

export function usePlusStatus(): PlusStatusSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setPlusUnlocked(unlocked: boolean): boolean {
  try {
    window.localStorage.setItem(PLUS_STORAGE_KEY, String(unlocked));
    publishSnapshot({ unlocked, error: null });
    window.dispatchEvent(new Event("stillwater-plus-change"));
    return true;
  } catch (error) {
    console.error("Could not save Stillwater Plus status to local storage.", error);
    publishSnapshot({
      unlocked: getSnapshot().unlocked,
      error: "Plus preview couldn’t be saved. Check this browser’s storage settings.",
    });
    return false;
  }
}

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mygh:sound-settings";

export type SoundSettings = {
  playSuccessSound: boolean;
  playFailureSound: boolean;
  /** Playback gain, 0–1. */
  volume: number;
};

const DEFAULTS: SoundSettings = {
  playSuccessSound: true,
  playFailureSound: true,
  volume: 1,
};

function clampVolume(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULTS.volume;
  return Math.min(1, Math.max(0, n));
}

const listeners = new Set<() => void>();
let state: SoundSettings = load();

function load(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULTS };
    }
    const parsed = JSON.parse(raw);
    return {
      playSuccessSound: parsed.playSuccessSound !== false,
      playFailureSound: parsed.playFailureSound !== false,
      volume: clampVolume(parsed.volume),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function persist(next: SoundSettings) {
  state = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((fn) => fn());
}

export function getSoundSettings(): SoundSettings {
  return state;
}

export function useSoundSettings() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const setPlaySuccessSound = useCallback((playSuccessSound: boolean) => {
    persist({ ...state, playSuccessSound });
  }, []);

  const setPlayFailureSound = useCallback((playFailureSound: boolean) => {
    persist({ ...state, playFailureSound });
  }, []);

  const setVolume = useCallback((volume: number) => {
    persist({ ...state, volume: clampVolume(volume) });
  }, []);

  return {
    playSuccessSound: state.playSuccessSound,
    playFailureSound: state.playFailureSound,
    volume: state.volume,
    setPlaySuccessSound,
    setPlayFailureSound,
    setVolume,
  };
}

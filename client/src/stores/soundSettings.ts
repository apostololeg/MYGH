import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mygh:sound-settings";

export type SoundSettings = {
  playSuccessSound: boolean;
  playFailureSound: boolean;
};

const listeners = new Set<() => void>();
let state: SoundSettings = load();

function load(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { playSuccessSound: true, playFailureSound: true };
    }
    const parsed = JSON.parse(raw);
    return {
      playSuccessSound: parsed.playSuccessSound !== false,
      playFailureSound: parsed.playFailureSound !== false,
    };
  } catch {
    return { playSuccessSound: true, playFailureSound: true };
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

  return {
    playSuccessSound: state.playSuccessSound,
    playFailureSound: state.playFailureSound,
    setPlaySuccessSound,
    setPlayFailureSound,
  };
}

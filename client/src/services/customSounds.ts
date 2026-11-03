import { useEffect, useState } from "react";

/** Mirrors BuildSoundKind in buildSounds.ts (kept here to avoid a circular import). */
export type CustomSoundKind = "start" | "success" | "failure";

export const MAX_CUSTOM_SOUND_BYTES = 5 * 1024 * 1024;

const DB_NAME = "mygh-sounds";
const DB_VERSION = 1;
const STORE = "custom";

type StoredSound = { name: string; blob: Blob };
type LoadedSound = { name: string; url: string };

const sounds = new Map<CustomSoundKind, LoadedSound>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB is not available"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function run<T>(
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = op(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error ?? req.error);
        tx.onabort = () => reject(tx.error ?? req.error);
      }),
  );
}

function setLoaded(kind: CustomSoundKind, sound: StoredSound | null) {
  const prev = sounds.get(kind);
  if (prev) URL.revokeObjectURL(prev.url);
  if (sound) {
    sounds.set(kind, { name: sound.name, url: URL.createObjectURL(sound.blob) });
  } else {
    sounds.delete(kind);
  }
  notify();
}

const KINDS: CustomSoundKind[] = ["start", "success", "failure"];

async function loadAll() {
  try {
    await Promise.all(
      KINDS.map(async (kind) => {
        const stored = await run<StoredSound | undefined>("readonly", (s) =>
          s.get(kind),
        );
        if (stored?.blob) setLoaded(kind, stored);
      }),
    );
  } catch {
    // IndexedDB unavailable (private mode etc.): fall back to default sounds
  }
}

void loadAll();

/** Object URL of the user's custom sound for this event, or null for the default. */
export function getCustomSoundUrl(kind: CustomSoundKind): string | null {
  return sounds.get(kind)?.url ?? null;
}

/** Throws with a user-facing message if the file can't be used. */
export function validateSoundFile(file: File): Promise<void> {
  if (file.type && !file.type.startsWith("audio/")) {
    return Promise.reject(new Error("Pick an audio file (mp3, wav, ogg…)."));
  }
  if (file.size > MAX_CUSTOM_SOUND_BYTES) {
    return Promise.reject(new Error("Sound files must be 5 MB or smaller."));
  }
  // Make sure the browser can actually decode it before we save it.
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (err?: Error) => {
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
      if (err) reject(err);
      else resolve();
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => done();
    audio.onerror = () =>
      done(new Error("This browser can't play that file. Try mp3, wav, ogg or m4a."));
    audio.src = url;
  });
}

export async function setCustomSound(kind: CustomSoundKind, file: File) {
  await validateSoundFile(file);
  const stored: StoredSound = { name: file.name, blob: file };
  await run("readwrite", (s) => s.put(stored, kind));
  setLoaded(kind, stored);
}

export async function resetCustomSound(kind: CustomSoundKind) {
  await run("readwrite", (s) => s.delete(kind));
  setLoaded(kind, null);
}

/** File names of the custom sounds, keyed by event; missing means default. */
export function useCustomSounds(): Partial<Record<CustomSoundKind, string>> {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const names: Partial<Record<CustomSoundKind, string>> = {};
  sounds.forEach((sound, kind) => {
    names[kind] = sound.name;
  });
  return names;
}

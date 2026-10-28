import failedUrl from "../assets/sounds/failed.mp3";
import succeedUrl from "../assets/sounds/succeed.mp3";
import { getSoundSettings } from "../stores/soundSettings";
import { statusTone } from "../utils/runStatus";

const STORAGE_KEY = "mygh:played-build-sounds";
const MAX_PLAYED = 200;
const MAX_SOUND_AGE_MS = 4 * 60 * 60 * 1000;

type OutcomeInput = {
  id?: number | string;
  runId?: number | string;
  run_attempt?: number;
  runAttempt?: number;
  event?: string;
  status?: string;
  conclusion?: string | null;
  updated_at?: string;
  updatedAt?: number | string;
  completed_at?: string;
  completedAt?: number | string;
  created_at?: string;
  createdAt?: number | string;
};

let liveSounds = false;

/** After first load/hydrate, allow sounds for freshly finished runs. */
export function enableLiveBuildSounds() {
  liveSounds = true;
}

function loadPlayed(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((key): key is string => typeof key === "string");
  } catch {
    return [];
  }
}

const playedOrder = loadPlayed();
const played = new Set(playedOrder);

function persistPlayed() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(playedOrder));
  } catch {
    // quota / private mode
  }
}

function markPlayed(key: string): boolean {
  if (played.has(key)) return false;
  played.add(key);
  playedOrder.push(key);
  if (playedOrder.length > MAX_PLAYED) {
    const drop = playedOrder.splice(0, playedOrder.length - MAX_PLAYED);
    for (const old of drop) played.delete(old);
  }
  persistPlayed();
  return true;
}

function playUrl(url: string) {
  const audio = new Audio(url);
  audio.volume = getSoundSettings().volume;
  void audio.play().catch(() => {
    // autoplay blocked until a user gesture
  });
}

export function previewBuildSound(outcome: "success" | "failure") {
  playUrl(outcome === "success" ? succeedUrl : failedUrl);
}

function outcomeTimestampMs(input: OutcomeInput): number | null {
  const raw =
    input.completed_at ??
    input.completedAt ??
    input.updated_at ??
    input.updatedAt ??
    input.created_at ??
    input.createdAt;
  if (raw == null || raw === "") return null;
  const ms = typeof raw === "number" ? raw : Date.parse(String(raw));
  return Number.isFinite(ms) ? ms : null;
}

function outcomeKey(input: OutcomeInput): string | null {
  const runId = input.runId ?? input.id;
  if (runId == null) return null;

  const outcome =
    input.event === "completed"
      ? "success"
      : input.event === "failed"
        ? "failure"
        : input.status
          ? statusTone({
              status: input.status,
              conclusion: input.conclusion ?? null,
            })
          : null;

  if (outcome !== "success" && outcome !== "failure") return null;
  const attempt = input.runAttempt ?? input.run_attempt;
  return attempt != null && attempt > 1
    ? `${runId}:${attempt}:${outcome}`
    : `${runId}:${outcome}`;
}

/** Mark a completed/failed run as already seen so reload/hydrate cannot replay it. */
export function rememberBuildOutcome(input: OutcomeInput) {
  const key = outcomeKey(input);
  if (key) markPlayed(key);
}

export function playBuildOutcome(input: OutcomeInput) {
  const key = outcomeKey(input);
  if (!key) return;
  if (!markPlayed(key)) return;

  const completedAt = outcomeTimestampMs(input);
  if (completedAt != null && Date.now() - completedAt > MAX_SOUND_AGE_MS) {
    return;
  }
  if (completedAt == null && !liveSounds) {
    return;
  }

  const settings = getSoundSettings();
  const outcome = key.endsWith(":failure") ? "failure" : "success";
  if (outcome === "success" && settings.playSuccessSound) {
    playUrl(succeedUrl);
  }
  if (outcome === "failure" && settings.playFailureSound) {
    playUrl(failedUrl);
  }
}

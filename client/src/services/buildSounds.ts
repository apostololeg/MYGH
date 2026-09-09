import failedUrl from "../assets/sounds/failed.mp3";
import succeedUrl from "../assets/sounds/succeed.mp3";
import { getSoundSettings } from "../stores/soundSettings";
import { statusTone } from "../utils/runStatus";

const played = new Set<string>();
const MAX_SOUND_AGE_MS = 2 * 60 * 1000;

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

function outcomeTimestampMs(input: {
  updated_at?: string;
  updatedAt?: number | string;
  completed_at?: string;
  completedAt?: number | string;
}): number | null {
  const raw =
    input.updated_at ??
    input.updatedAt ??
    input.completed_at ??
    input.completedAt;
  if (raw == null || raw === "") return null;
  const ms = typeof raw === "number" ? raw : Date.parse(String(raw));
  return Number.isFinite(ms) ? ms : null;
}

export function playBuildOutcome(input: {
  id?: number | string;
  runId?: number | string;
  event?: string;
  status?: string;
  conclusion?: string | null;
  updated_at?: string;
  updatedAt?: number | string;
  completed_at?: string;
  completedAt?: number | string;
}) {
  const runId = input.runId ?? input.id;
  if (runId == null) return;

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

  if (outcome !== "success" && outcome !== "failure") return;

  const key = `${runId}:${outcome}`;
  if (played.has(key)) return;
  played.add(key);

  const completedAt = outcomeTimestampMs(input);
  if (completedAt != null && Date.now() - completedAt > MAX_SOUND_AGE_MS) {
    return;
  }

  const settings = getSoundSettings();
  if (outcome === "success" && settings.playSuccessSound) {
    playUrl(succeedUrl);
  }
  if (outcome === "failure" && settings.playFailureSound) {
    playUrl(failedUrl);
  }
}

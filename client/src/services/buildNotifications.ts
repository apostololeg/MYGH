import { pushNotificationService } from "./pushNotifications";
import type { BuildSoundKind } from "./buildSounds";

export type BuildNotificationInput = {
  id?: number | string;
  runId?: number | string;
  owner?: string;
  repo?: string;
  name?: string;
  workflowName?: string;
  conclusion?: string | null;
  url?: string;
  html_url?: string;
  [key: string]: unknown;
};

const EVENT_BY_KIND: Record<BuildSoundKind, string> = {
  start: "started",
  success: "completed",
  failure: "failed",
};

function repoLabel(input: BuildNotificationInput): string {
  const repo = typeof input.repo === "string" ? input.repo : "";
  if (input.owner && repo && !repo.includes("/")) return `${input.owner}/${repo}`;
  return repo;
}

/** Same wording as the server push (server/services/pushNotification.js). */
function title(input: BuildNotificationInput): string {
  const workflow = input.workflowName || input.name || "Workflow";
  const repo = repoLabel(input);
  return repo ? `${repo} - ${workflow}` : workflow;
}

function body(kind: BuildSoundKind, input: BuildNotificationInput): string {
  if (kind === "start") return "Build started";
  if (kind === "success") return "Build completed successfully";
  return `Build failed: ${input.conclusion || "error"}`;
}

/**
 * Show the build notification from the open tab, in the same tick as the
 * sound. The server skips Web Push while this tab holds the WebSocket, so
 * without this the user hears the sound but never sees a notification.
 */
export function showBuildNotification(
  kind: BuildSoundKind,
  input: BuildNotificationInput,
) {
  if (!pushNotificationService.isSupported()) return;
  if (Notification.permission !== "granted") return;
  // Respect the "Push notifications" toggle in Settings.
  if (!pushNotificationService.getSubscription()) return;

  const runId = input.runId ?? input.id;
  const data = {
    type: "workflow_run",
    ...input,
    runId,
    event: EVENT_BY_KIND[kind],
    url: input.url ?? input.html_url,
  };

  void navigator.serviceWorker.ready
    .then((reg) =>
      reg.showNotification(title(input), {
        body: body(kind, input),
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        data,
        tag: `workflow-${runId ?? Date.now()}`,
        // Replace the run's "started" notification but still alert for its finish.
        renotify: true,
      } as NotificationOptions),
    )
    .catch((error) => {
      console.error("Failed to show build notification:", error);
    });
}

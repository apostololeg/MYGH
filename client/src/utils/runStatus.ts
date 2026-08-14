export type RunStatusFields = {
  status: string;
  conclusion: string | null;
};

export type StatusTone = "success" | "failure" | "pending" | "muted";

const FAILURE_CONCLUSIONS = new Set([
  "failure",
  "timed_out",
  "startup_failure",
]);
const PENDING_STATUSES = new Set([
  "in_progress",
  "queued",
  "waiting",
  "pending",
  "requested",
]);

export function isPendingRun(run: RunStatusFields) {
  return PENDING_STATUSES.has(run.status);
}

export function statusLabel(run: RunStatusFields) {
  const conclusion = run.conclusion?.replace(/_/g, " ");
  if (run.status === "completed" && conclusion) {
    return conclusion;
  }
  if (run.status) {
    return run.status.replace(/_/g, " ");
  }
  return conclusion || "unknown";
}

export function statusTone(run: RunStatusFields): StatusTone {
  if (run.status === "completed" && run.conclusion) {
    if (run.conclusion === "success") return "success";
    if (FAILURE_CONCLUSIONS.has(run.conclusion)) return "failure";
    if (run.conclusion === "action_required") return "pending";
    return "muted";
  }

  if (PENDING_STATUSES.has(run.status)) return "pending";
  if (run.status === "completed") return "success";
  return "muted";
}

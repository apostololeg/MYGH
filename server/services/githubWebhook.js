import { getSubscribersForRepo } from "./subscriptionService.js";
import { notifyUsers } from "./notificationRouter.js";

export function handleWebhookEvent(event, payload) {
  if (event === "workflow_run") {
    handleWorkflowRunEvent(payload);
  }
}

function handleWorkflowRunEvent(payload) {
  const workflow_run = payload?.workflow_run;
  const repository = payload?.repository;
  if (!workflow_run || !repository?.owner) {
    return;
  }

  const { status, conclusion, name, id } = workflow_run;
  const { owner, name: repo } = repository;

  const eventType =
    status === "completed"
      ? conclusion === "success"
        ? "completed"
        : "failed"
      : status === "in_progress" || status === "queued"
        ? "started"
        : null;

  if (!eventType) {
    return;
  }

  const workflowId = workflow_run.workflow_id;
  const subscribers = getSubscribersForRepo(owner.login, repo, workflowId);

  if (subscribers.length === 0) {
    return;
  }

  const notification = {
    type: "workflow_run",
    event: eventType,
    owner: owner.login,
    repo,
    workflowId,
    workflowName: name,
    runId: id,
    runAttempt: workflow_run.run_attempt,
    runStartedAt: workflow_run.run_started_at,
    status,
    conclusion,
    url: workflow_run.html_url,
    createdAt: new Date(workflow_run.created_at).getTime(),
    updatedAt: Number.isFinite(new Date(workflow_run.updated_at).getTime())
      ? new Date(workflow_run.updated_at).getTime()
      : undefined,
  };

  notifyUsers(subscribers, notification);
}

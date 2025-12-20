import { getSubscribersForRepo } from './subscriptionService.js';
import { notifyUsers } from './notificationRouter.js';

export function handleWebhookEvent(event, payload) {
  if (event === 'workflow_run') {
    handleWorkflowRunEvent(payload);
  }
}

function handleWorkflowRunEvent(payload) {
  const { workflow_run, repository } = payload;
  const { status, conclusion, name, id } = workflow_run;
  const { owner, name: repo } = repository;

  const eventType = status === 'completed' 
    ? (conclusion === 'success' ? 'completed' : 'failed')
    : status === 'in_progress' || status === 'queued'
    ? 'started'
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
    type: 'workflow_run',
    event: eventType,
    owner: owner.login,
    repo,
    workflowId,
    workflowName: name,
    runId: id,
    status,
    conclusion,
    url: workflow_run.html_url,
    createdAt: new Date(workflow_run.created_at).getTime(),
  };

  notifyUsers(subscribers, notification);
}


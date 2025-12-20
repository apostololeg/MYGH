const subscriptions = new Map();

export function getSubscriptions(userId) {
  const userSubs = subscriptions.get(userId) || new Map();
  return Array.from(userSubs.values());
}

export function addSubscription(userId, { owner, repo, workflowId }) {
  if (!subscriptions.has(userId)) {
    subscriptions.set(userId, new Map());
  }

  const userSubs = subscriptions.get(userId);
  const id = `${owner}/${repo}${workflowId ? `/${workflowId}` : ''}`;
  
  const subscription = {
    id,
    owner,
    repo,
    workflowId,
    createdAt: Date.now(),
  };

  userSubs.set(id, subscription);
  return subscription;
}

export function removeSubscription(userId, id) {
  const userSubs = subscriptions.get(userId);
  if (!userSubs) {
    return false;
  }

  return userSubs.delete(id);
}

export function getSubscribersForRepo(owner, repo, workflowId = null) {
  const subscribers = [];

  for (const [userId, userSubs] of subscriptions.entries()) {
    for (const sub of userSubs.values()) {
      if (sub.owner === owner && sub.repo === repo) {
        if (!workflowId || !sub.workflowId || sub.workflowId === workflowId) {
          subscribers.push(userId);
          break;
        }
      }
    }
  }

  return subscribers;
}


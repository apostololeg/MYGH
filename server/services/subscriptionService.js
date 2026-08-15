import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../data/subscriptions.json",
);

function toUserId(userId) {
  const n = Number(userId);
  return Number.isFinite(n) ? n : userId;
}

function loadSubscriptions() {
  try {
    const parsed = JSON.parse(readFileSync(dataPath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return new Map();
    }

    const map = new Map();
    for (const [rawId, subs] of Object.entries(parsed)) {
      if (!Array.isArray(subs)) continue;
      const userSubs = new Map();
      for (const sub of subs) {
        if (!sub?.id || !sub.owner || !sub.repo) continue;
        userSubs.set(sub.id, {
          ...sub,
          workflowId:
            sub.workflowId == null || sub.workflowId === ""
              ? undefined
              : Number(sub.workflowId),
        });
      }
      map.set(toUserId(rawId), userSubs);
    }
    return map;
  } catch {
    return new Map();
  }
}

const subscriptions = loadSubscriptions();

function persist() {
  const obj = {};
  for (const [userId, userSubs] of subscriptions.entries()) {
    obj[String(userId)] = [...userSubs.values()];
  }
  mkdirSync(dirname(dataPath), { recursive: true });
  writeFileSync(dataPath, JSON.stringify(obj, null, 2));
}

function userSubsMap(userId) {
  const id = toUserId(userId);
  return (
    subscriptions.get(id) || subscriptions.get(String(userId)) || new Map()
  );
}

function repoKey(owner, repo) {
  return `${String(owner).trim()}/${String(repo).trim()}`.toLowerCase();
}

function isSameRepo(sub, owner, repo) {
  return repoKey(sub.owner, sub.repo) === repoKey(owner, repo);
}

export function getSubscriptions(userId) {
  return Array.from(userSubsMap(userId).values());
}

export function getSubscription(userId, id) {
  return userSubsMap(userId).get(id) || null;
}

export function userHasRepoSubscriptions(userId, owner, repo) {
  for (const sub of userSubsMap(userId).values()) {
    if (isSameRepo(sub, owner, repo)) return true;
  }
  return false;
}

export function repoHasAnySubscriptions(owner, repo) {
  for (const userSubs of subscriptions.values()) {
    for (const sub of userSubs.values()) {
      if (isSameRepo(sub, owner, repo)) return true;
    }
  }
  return false;
}

export function addSubscription(
  userId,
  { owner, repo, workflowId, workflowName },
) {
  const idKey = toUserId(userId);
  if (!subscriptions.has(idKey)) {
    subscriptions.set(idKey, new Map());
  }

  const userSubs = subscriptions.get(idKey);
  const n = Number(workflowId);
  const numericWorkflowId = Number.isFinite(n) && n > 0 ? n : undefined;
  const id = `${owner}/${repo}${numericWorkflowId ? `/${numericWorkflowId}` : ""}`;

  const subscription = {
    id,
    owner,
    repo,
    workflowId: numericWorkflowId,
    workflowName,
    createdAt: Date.now(),
  };

  userSubs.set(id, subscription);
  persist();
  return subscription;
}

export function removeSubscription(userId, id) {
  const userSubs = userSubsMap(userId);
  if (userSubs.size === 0) {
    return false;
  }

  const success = userSubs.delete(id);
  if (success) persist();
  return success;
}

export function getSubscribersForRepo(owner, repo, workflowId = null) {
  const subscribers = [];
  const runWorkflowId = workflowId == null ? null : Number(workflowId);

  for (const [userId, userSubs] of subscriptions.entries()) {
    for (const sub of userSubs.values()) {
      if (sub.owner === owner && sub.repo === repo) {
        if (
          !runWorkflowId ||
          !sub.workflowId ||
          Number(sub.workflowId) === runWorkflowId
        ) {
          subscribers.push(userId);
          break;
        }
      }
    }
  }

  return subscribers;
}

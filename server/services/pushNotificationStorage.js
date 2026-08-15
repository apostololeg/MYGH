import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../data/pushSubscriptions.json",
);

function toUserId(userId) {
  return String(userId);
}

function isSubscription(value) {
  return Boolean(value?.endpoint && value.keys?.p256dh && value.keys?.auth);
}

function loadSubscriptions() {
  try {
    const parsed = JSON.parse(readFileSync(dataPath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return new Map();
    }

    const map = new Map();
    for (const [rawId, subscription] of Object.entries(parsed)) {
      if (!isSubscription(subscription)) continue;
      map.set(toUserId(rawId), subscription);
    }
    return map;
  } catch {
    return new Map();
  }
}

const pushSubscriptions = loadSubscriptions();

function persist() {
  const obj = {};
  for (const [userId, subscription] of pushSubscriptions.entries()) {
    obj[userId] = subscription;
  }
  mkdirSync(dirname(dataPath), { recursive: true });
  writeFileSync(dataPath, JSON.stringify(obj, null, 2));
}

export function savePushSubscription(userId, subscription) {
  if (!isSubscription(subscription)) return;
  pushSubscriptions.set(toUserId(userId), subscription);
  persist();
}

export function getPushSubscription(userId) {
  return pushSubscriptions.get(toUserId(userId)) || null;
}

export function deletePushSubscription(userId) {
  const success = pushSubscriptions.delete(toUserId(userId));
  if (success) persist();
  return success;
}

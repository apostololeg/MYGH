import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../data/pushSubscriptions.json",
);

// Keep one subscription per browser/device, so opening the app in a second
// browser no longer takes push away from the first one.
const MAX_SUBSCRIPTIONS_PER_USER = 10;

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
    for (const [rawId, value] of Object.entries(parsed)) {
      // Older files stored a single subscription object per user.
      const list = (Array.isArray(value) ? value : [value]).filter(
        isSubscription,
      );
      if (list.length) map.set(toUserId(rawId), list);
    }
    return map;
  } catch {
    return new Map();
  }
}

const pushSubscriptions = loadSubscriptions();

function persist() {
  const obj = {};
  for (const [userId, list] of pushSubscriptions.entries()) {
    obj[userId] = list;
  }
  mkdirSync(dirname(dataPath), { recursive: true });
  writeFileSync(dataPath, JSON.stringify(obj, null, 2));
}

export function savePushSubscription(userId, subscription) {
  if (!isSubscription(subscription)) return;
  const id = toUserId(userId);
  const clean = {
    endpoint: subscription.endpoint,
    keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
  };
  const others = (pushSubscriptions.get(id) || []).filter(
    (item) => item.endpoint !== clean.endpoint,
  );
  // Most recently seen last; drop the oldest when over the cap.
  pushSubscriptions.set(
    id,
    [...others, clean].slice(-MAX_SUBSCRIPTIONS_PER_USER),
  );
  persist();
}

/** Mark a browser as the user's most recently active one (moves it last). */
export function touchPushSubscription(userId, endpoint) {
  const id = toUserId(userId);
  const list = pushSubscriptions.get(id);
  if (!list || list.at(-1)?.endpoint === endpoint) return;
  const item = list.find((sub) => sub.endpoint === endpoint);
  if (!item) return;
  pushSubscriptions.set(id, [...list.filter((sub) => sub !== item), item]);
  persist();
}

/** The user's subscriptions, least to most recently active. */
export function getPushSubscriptions(userId) {
  return pushSubscriptions.get(toUserId(userId)) || [];
}

/** Remove one browser's subscription, or all of the user's when no endpoint is given. */
export function deletePushSubscription(userId, endpoint) {
  const id = toUserId(userId);
  const list = pushSubscriptions.get(id);
  if (!list) return false;

  const next = endpoint ? list.filter((item) => item.endpoint !== endpoint) : [];
  if (next.length === list.length) return false;

  if (next.length) pushSubscriptions.set(id, next);
  else pushSubscriptions.delete(id);
  persist();
  return true;
}

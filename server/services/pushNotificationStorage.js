const pushSubscriptions = new Map();

export function savePushSubscription(userId, subscription) {
  pushSubscriptions.set(userId.toString(), subscription);
}

export function getPushSubscription(userId) {
  return pushSubscriptions.get(userId.toString()) || null;
}

export function deletePushSubscription(userId) {
  return pushSubscriptions.delete(userId.toString());
}


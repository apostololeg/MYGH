import webpush from "web-push";
import {
  deletePushSubscription,
  getPushSubscriptions,
  savePushSubscription as saveSubscription,
  touchPushSubscription,
} from "./pushNotificationStorage.js";

export { getPushSubscriptions, touchPushSubscription };

function publicOrigin() {
  const raw = process.env.FRONTEND_URL || process.env.BACKEND_URL || "";
  return raw.replace(/\/$/, "");
}

function publicAssetUrl(pathname) {
  const origin = publicOrigin();
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return origin ? `${origin}${path}` : path;
}

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || "mailto:admin@example.com",
  process.env.VAPID_PUBLIC_KEY || "",
  process.env.VAPID_PRIVATE_KEY || "",
);

export function savePushSubscription(userId, subscription) {
  saveSubscription(userId, subscription);
}

/**
 * Send Web Push to the user's most recently active browser only. Skip it when
 * that browser has the app open (`skipEndpoints`): the tab got the WebSocket
 * message and shows the notification itself. If that browser's subscription
 * has expired, fall back to the next most recent one.
 */
export async function sendPushNotification(
  userId,
  notification,
  skipEndpoints = new Set(),
) {
  const payload = JSON.stringify({
    title: getNotificationTitle(notification),
    body: getNotificationBody(notification),
    icon: publicAssetUrl("/icon-192.png"),
    badge: publicAssetUrl("/icon-192.png"),
    data: notification,
  });

  const candidates = [...getPushSubscriptions(userId)].reverse();
  for (const subscription of candidates) {
    if (skipEndpoints.has(subscription.endpoint)) return;

    try {
      await webpush.sendNotification(subscription, payload, {
        // Deliver promptly even when the device is idle, and give up on
        // stale build news instead of showing it hours later.
        urgency: "high",
        TTL: 60 * 60,
      });
      return;
    } catch (error) {
      console.error(
        `Failed to send push notification to user ${userId}:`,
        error.statusCode || "",
        error.body || error.message,
      );

      if (error.statusCode !== 410 && error.statusCode !== 404) return;
      deletePushSubscription(userId, subscription.endpoint);
    }
  }
}

function getNotificationTitle(notification) {
  const { owner, repo, workflowName } = notification;
  return `${owner}/${repo} - ${workflowName || "Workflow"}`;
}

function getNotificationBody(notification) {
  const { event, conclusion } = notification;

  if (event === "started") {
    return "Build started";
  } else if (event === "completed") {
    return `Build completed successfully`;
  } else if (event === "failed") {
    return `Build failed: ${conclusion || "error"}`;
  }

  return "Build status updated";
}

import webpush from "web-push";
import {
  getPushSubscription,
  savePushSubscription as saveSubscription,
} from "./pushNotificationStorage.js";

export { getPushSubscription };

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

export async function sendPushNotification(userId, notification) {
  const subscription = getPushSubscription(userId);

  if (!subscription) {
    return;
  }

  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: getNotificationTitle(notification),
        body: getNotificationBody(notification),
        icon: publicAssetUrl("/icon-192.png"),
        badge: publicAssetUrl("/icon-192.png"),
        data: {
          ...notification,
          url: "/",
        },
      }),
    );
  } catch (error) {
    console.error(`Failed to send push notification to user ${userId}:`, error);

    if (error.statusCode === 410 || error.statusCode === 404) {
      const { deletePushSubscription } =
        await import("./pushNotificationStorage.js");
      deletePushSubscription(userId);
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

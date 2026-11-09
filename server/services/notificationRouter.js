import { getUserSockets } from "../websocket.js";
import { sendPushNotification } from "./pushNotification.js";

/**
 * Deliver a build event to each user: over WebSocket to every open tab, and
 * by Web Push to every browser with notifications enabled that has no open
 * tab. Before, any one open socket (another device, or a dead connection the
 * server had not noticed) suppressed push for the user everywhere.
 */
export function notifyUsers(userIds, notification) {
  const payload = JSON.stringify(notification);

  for (const userId of userIds) {
    const handled = new Set();

    for (const ws of getUserSockets(userId)) {
      try {
        ws.send(payload);
        if (ws.pushEndpoint) handled.add(ws.pushEndpoint);
      } catch (error) {
        console.error(
          `Failed to send WebSocket notification to user ${userId}:`,
          error,
        );
      }
    }

    void sendPushNotification(userId, notification, handled);
  }
}

import { getWebSocketConnections } from '../websocket.js';
import { sendPushNotification } from './pushNotification.js';

export function notifyUsers(userIds, notification) {
  const wsConnections = getWebSocketConnections();
  const usersWithWebSocket = new Set();
  const usersNeedingPush = [];

  for (const userId of userIds) {
    const ws = wsConnections.get(userId.toString());
    
    if (ws && ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(notification));
        usersWithWebSocket.add(userId.toString());
      } catch (error) {
        console.error(`Failed to send WebSocket notification to user ${userId}:`, error);
      }
    }

    if (!usersWithWebSocket.has(userId.toString())) {
      usersNeedingPush.push(userId);
    }
  }

  if (usersNeedingPush.length > 0) {
    for (const userId of usersNeedingPush) {
      sendPushNotification(userId, notification);
    }
  }
}


const connections = new Map();
let sessionStore = null;

export function setupWebSocket(wss, store) {
  sessionStore = store;

  wss.on('connection', (ws, req) => {
    const cookies = req.headers.cookie || '';
    const sessionCookie = cookies
      .split(';')
      .find((c) => c.trim().startsWith('connect.sid='));

    if (!sessionCookie) {
      ws.close(1008, 'Missing session cookie');
      return;
    }

    let sessionId = decodeURIComponent(sessionCookie.split('=')[1]);
    
    if (sessionId.startsWith('s:')) {
      sessionId = sessionId.substring(2).split('.')[0];
    }

    ws.sessionId = sessionId;
    ws.userId = null;

    authenticateConnection(ws, sessionId);

    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      if (ws.userId) {
        connections.delete(ws.userId);
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });
}

function authenticateConnection(ws, sessionId) {
  if (!sessionStore) {
    ws.close(1008, 'Session store not available');
    return;
  }

  sessionStore.get(sessionId, (err, session) => {
    if (err) {
      console.error('Session store error:', err);
      ws.close(1008, 'Session error');
      return;
    }

    if (!session || !session.user) {
      ws.close(1008, 'Authentication failed');
      return;
    }

    ws.userId = session.user.id.toString();
    connections.set(ws.userId, ws);

    ws.send(JSON.stringify({
      type: 'authenticated',
      userId: ws.userId,
    }));
  });
}

export function getWebSocketConnections() {
  return connections;
}


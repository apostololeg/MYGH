import cookie from "cookie";

const connections = new Map();
let sessionStore = null;

function parseSessionId(cookieHeader) {
  const raw = cookie.parse(cookieHeader || "")["connect.sid"];
  if (!raw) return null;
  let sessionId = raw;
  if (sessionId.startsWith("s:")) {
    sessionId = sessionId.slice(2);
    const dot = sessionId.lastIndexOf(".");
    if (dot !== -1) sessionId = sessionId.slice(0, dot);
  }
  return sessionId || null;
}

export function setupWebSocket(wss, store) {
  sessionStore = store;

  wss.on("connection", (ws, req) => {
    console.log("WebSocket handshake", {
      origin: req.headers.origin,
      url: req.url,
      hasCookie: Boolean(req.headers.cookie),
    });

    const sessionId = parseSessionId(req.headers.cookie);

    if (!sessionId) {
      console.warn("WebSocket close: Missing session cookie");
      ws.close(1008, "Missing session cookie");
      return;
    }

    ws.sessionId = sessionId;
    ws.userId = null;

    authenticateConnection(ws, sessionId);

    ws.on("message", async (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === "ping") {
          ws.send(JSON.stringify({ type: "pong" }));
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    });

    ws.on("close", (code, reason) => {
      console.log("WebSocket close", code, reason?.toString() || "(no reason)");
      if (ws.userId) {
        connections.delete(ws.userId);
      }
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
    });
  });
}

function authenticateConnection(ws, sessionId) {
  if (!sessionStore) {
    ws.close(1008, "Session store not available");
    return;
  }

  sessionStore.get(sessionId, (err, session) => {
    if (err) {
      console.error("Session store error:", err);
      ws.close(1008, "Session error");
      return;
    }

    if (!session || !session.user) {
      console.warn("WebSocket close: Authentication failed");
      ws.close(1008, "Authentication failed");
      return;
    }

    ws.userId = session.user.id.toString();
    connections.set(ws.userId, ws);

    console.log("WebSocket authenticated", ws.userId);
    ws.send(
      JSON.stringify({
        type: "authenticated",
        userId: ws.userId,
      }),
    );
  });
}

export function getWebSocketConnections() {
  return connections;
}

import cookie from "cookie";
import { touchPushSubscription } from "./services/pushNotificationStorage.js";

/** userId -> Set of open sockets (one per tab/device). */
const connections = new Map();
let sessionStore = null;

// Sockets that stop answering pings (laptop asleep, network dropped, app
// killed without a close frame) are dropped, so the server falls back to Web
// Push instead of sending into a dead connection.
const HEARTBEAT_MS = 30_000;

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

function addConnection(ws) {
  let set = connections.get(ws.userId);
  if (!set) {
    set = new Set();
    connections.set(ws.userId, set);
  }
  set.add(ws);
}

function removeConnection(ws) {
  if (!ws.userId) return;
  const set = connections.get(ws.userId);
  if (!set) return;
  // Only this socket: a newer tab or reconnect of the same user stays registered.
  set.delete(ws);
  if (set.size === 0) connections.delete(ws.userId);
}

export function setupWebSocket(wss, store) {
  sessionStore = store;

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        removeConnection(ws);
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        // close handler cleans up
      }
    }
  }, HEARTBEAT_MS);
  wss.on("close", () => clearInterval(heartbeat));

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
    ws.pushEndpoint = null;
    ws.isAlive = true;
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    authenticateConnection(ws, sessionId);

    ws.on("message", async (message) => {
      ws.isAlive = true;
      try {
        const data = JSON.parse(message.toString());
        if (data.type === "ping") {
          ws.send(JSON.stringify({ type: "pong" }));
        } else if (data.type === "push_endpoint") {
          // Lets the router skip Web Push for the browser this tab runs in,
          // and makes this browser the one that gets push once it closes.
          ws.pushEndpoint =
            typeof data.endpoint === "string" && data.endpoint
              ? data.endpoint
              : null;
          if (ws.pushEndpoint && ws.userId) {
            touchPushSubscription(ws.userId, ws.pushEndpoint);
          }
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    });

    ws.on("close", (code, reason) => {
      console.log("WebSocket close", code, reason?.toString() || "(no reason)");
      removeConnection(ws);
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

    // The socket may have closed while the session lookup ran.
    if (ws.readyState !== 1) return;

    ws.userId = session.user.id.toString();
    addConnection(ws);

    console.log("WebSocket authenticated", ws.userId);
    ws.send(
      JSON.stringify({
        type: "authenticated",
        userId: ws.userId,
      }),
    );
  });
}

/** Open sockets of a user. */
export function getUserSockets(userId) {
  const set = connections.get(String(userId));
  if (!set) return [];
  return [...set].filter((ws) => ws.readyState === 1);
}

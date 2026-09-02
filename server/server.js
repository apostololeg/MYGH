import "dotenv/config";
import cookieParser from "cookie-parser";
import history from "connect-history-api-fallback";
import express from "express";
import session from "express-session";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";

import authRoutes from "./routes/auth.js";
import githubRoutes from "./routes/github.js";
import subscriptionRoutes from "./routes/subscriptions.js";
import webhookRoutes from "./routes/webhooks.js";
import { FileSessionStore } from "./services/sessionStore.js";
import { setupWebSocket } from "./websocket.js";

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3014;

app.set("trust proxy", 1);
const jsonParser = express.json();
app.use((req, res, next) => {
  if (req.path.startsWith("/api/webhooks")) {
    return next();
  }
  return jsonParser(req, res, next);
});
app.use(cookieParser());

const frontendUrl = process.env.FRONTEND_URL;
if (frontendUrl) {
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", frontendUrl);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });
}

const sessionStore = new FileSessionStore();
const sessionMiddleware = session({
  store: sessionStore,
  secret: process.env.SESSION_SECRET || "change-this-secret",
  resave: false,
  rolling: true,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE_MS,
  },
});

app.use(sessionMiddleware);

app.use("/api/auth", authRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/push", (await import("./routes/push.js")).default);

app.use(
  history({
    disableDotRule: true,
    htmlAcceptHeaders: ["text/html", "application/xhtml+xml"],
  }),
);

app.use(express.static(join(__dirname, "../client/build")));

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

const wss = new WebSocketServer({ server, path: "/ws" });
setupWebSocket(wss, sessionStore);

process.on("SIGTERM", () => {
  wss.close();
  server.close();
});

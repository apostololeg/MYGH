const APP_PATH = "/";
const INBOX_CACHE = "mygh-push-inbox";
const INBOX_URL = "/__push_inbox";

function absoluteUrl(pathOrUrl) {
  return new URL(pathOrUrl || APP_PATH, self.location.origin).href;
}

function inScopeUrl(pathOrUrl) {
  try {
    const url = new URL(pathOrUrl || APP_PATH, self.location.origin);
    if (url.origin === self.location.origin) {
      return url.href;
    }
  } catch {
    // ignore invalid URLs
  }
  return absoluteUrl(APP_PATH);
}

function noticeFromData(data) {
  const notice = data?.data && typeof data.data === "object" ? data.data : data;
  if (!notice || typeof notice !== "object") return null;
  return { type: "workflow_run", ...notice };
}

async function readInbox() {
  try {
    const cache = await caches.open(INBOX_CACHE);
    const res = await cache.match(INBOX_URL);
    if (!res) return [];
    const parsed = await res.json();
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeInbox(notices) {
  const cache = await caches.open(INBOX_CACHE);
  await cache.put(
    INBOX_URL,
    new Response(JSON.stringify(notices.slice(-20)), {
      headers: { "Content-Type": "application/json" },
    }),
  );
}

async function saveNotice(notice) {
  if (!notice) return;
  const runId = notice.runId ?? notice.id;
  const prev = await readInbox();
  const next = prev.filter((item) => (item.runId ?? item.id) !== runId);
  next.push(notice);
  await writeInbox(next);
}

async function postToClients(payload) {
  const clientList = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  for (const client of clientList) {
    client.postMessage(payload);
  }
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const notice = noticeFromData(data);
  const title = data.title || "GitHub Actions";
  const options = {
    body: data.body || "Build status updated",
    icon: absoluteUrl(data.icon || "/icon-192.png"),
    badge: absoluteUrl(data.badge || "/icon-192.png"),
    data: notice || {},
    tag: `workflow-${notice?.runId || Date.now()}`,
    // Same tag per run: a finish must still alert, not silently replace "started".
    renotify: true,
    requireInteraction: false,
  };

  event.waitUntil(
    Promise.all([
      saveNotice(notice),
      self.registration.showNotification(title, options),
      // `pushed` tells the page this notification is already shown, so it only plays the sound.
      notice ? postToClients({ ...notice, pushed: true }) : Promise.resolve(),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const notice = noticeFromData(event.notification.data);
  const url = inScopeUrl("/");

  event.waitUntil(
    (async () => {
      await saveNotice(notice);

      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if (
          new URL(client.url).origin === self.location.origin &&
          "focus" in client
        ) {
          if (notice) client.postMessage(notice);
          return client.focus();
        }
      }

      if (!self.clients.openWindow) return;
      const opened = await self.clients.openWindow(url);
      if (opened && notice) opened.postMessage(notice);
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "GET_PENDING_WORKFLOW_RUNS") return;

  event.waitUntil(
    readInbox().then((notices) => {
      event.source?.postMessage({
        type: "PENDING_WORKFLOW_RUNS",
        notices,
      });
    }),
  );
});

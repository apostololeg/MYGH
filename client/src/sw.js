const APP_PATH = "/";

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

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "GitHub Actions";
  const options = {
    body: data.body || "Build status updated",
    icon: absoluteUrl(data.icon || "/icon-192.png"),
    badge: absoluteUrl(data.badge || "/icon-192.png"),
    data: data.data || {},
    tag: `workflow-${data.data?.runId || Date.now()}`,
    requireInteraction: false,
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clientList) => {
          const payload = { type: "workflow_run", ...data.data };
          for (const client of clientList) {
            client.postMessage(payload);
          }
        }),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = inScopeUrl(event.notification.data?.url);

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (
            new URL(client.url).origin === self.location.origin &&
            "focus" in client
          ) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      }),
  );
});

import { applyRepoLatestRun } from "../stores/repos";

export type PushWorkflowNotice = {
  type?: string;
  owner?: string;
  repo?: string;
  [key: string]: unknown;
};

const INBOX_CACHE = "mygh-push-inbox";
const INBOX_URL = "/__push_inbox";

type NoticeHandler = (notice: PushWorkflowNotice, hydrate?: boolean) => void;

let handler: NoticeHandler | null = null;
const queued: { notice: PushWorkflowNotice; hydrate: boolean }[] = [];

function applyNotice(notice: PushWorkflowNotice, hydrate = false) {
  if (!notice || (notice.type && notice.type !== "workflow_run")) return;
  if (!handler) {
    queued.push({ notice, hydrate });
    return;
  }
  handler(notice, hydrate);
  applyRepoLatestRun(notice);
}

export function setPushNoticeHandler(next: NoticeHandler) {
  handler = next;
  const pending = queued.splice(0);
  for (const item of pending) applyNotice(item.notice, item.hydrate);
  void ingestCachedInbox();
}

export async function ingestCachedInbox() {
  try {
    const cache = await caches.open(INBOX_CACHE);
    const res = await cache.match(INBOX_URL);
    if (!res) return;
    const notices = await res.json();
    if (Array.isArray(notices)) {
      notices.forEach((notice) => applyNotice(notice, true));
    }
  } catch {
    // ignore
  }
}

function onMessage(event: MessageEvent) {
  const data = event.data;
  if (!data) return;
  if (data.type === "workflow_run") {
    applyNotice(data);
    return;
  }
  if (data.type === "PENDING_WORKFLOW_RUNS") {
    (data.notices || []).forEach((notice: PushWorkflowNotice) =>
      applyNotice(notice, true),
    );
  }
}

export function initPushInbox() {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return;

  navigator.serviceWorker.addEventListener("message", onMessage);
  void ingestCachedInbox();
  void navigator.serviceWorker.ready.then((reg) => {
    reg.active?.postMessage({ type: "GET_PENDING_WORKFLOW_RUNS" });
  });
}

initPushInbox();

import React, { useEffect, useState } from "react";
import { AssistiveText, Button, Toggle } from "@homecode/ui";

import { pushNotificationService } from "../../services/pushNotifications";

import S from "./PushNotifications.styl";

type PermissionState = NotificationPermission | "unsupported";

function permissionLabel(permission: PermissionState) {
  if (permission === "unsupported") return "Not supported in this browser.";
  if (permission === "granted") return "Permission granted.";
  if (permission === "denied") {
    return "Permission blocked. Allow notifications for this site in the browser, then try again.";
  }
  return "Permission not requested yet.";
}

export default function PushNotifications() {
  const [permission, setPermission] = useState<PermissionState>(
    pushNotificationService.getPermission(),
  );
  const [enabled, setEnabled] = useState(
    () => !!pushNotificationService.getSubscription(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      await pushNotificationService.initialize();
      if (cancelled) return;
      setPermission(pushNotificationService.getPermission());
      setEnabled(!!pushNotificationService.getSubscription());
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    setBusy(true);
    setError("");
    try {
      const subscription = await pushNotificationService.subscribe();
      setPermission(pushNotificationService.getPermission());
      setEnabled(!!subscription);
      if (
        !subscription &&
        pushNotificationService.getPermission() !== "denied"
      ) {
        setError("Could not enable push notifications.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError("");
    try {
      await pushNotificationService.unsubscribe();
      setEnabled(false);
      setPermission(pushNotificationService.getPermission());
    } finally {
      setBusy(false);
    }
  }

  const unsupported = permission === "unsupported";

  return (
    <section className={S.pushNotifications}>
      <AssistiveText>
        Browser push when this tab is closed — workflow started and finished.
        In-tab alerts work automatically while Dashboard is open.
      </AssistiveText>
      <div className={S.pushNotificationsRow}>
        <Toggle
          size="s"
          label="Push notifications"
          checked={enabled}
          disabled={unsupported || busy}
          onChange={() => {
            if (enabled) {
              disable();
              return;
            }
            enable();
          }}
        />
      </div>

      <AssistiveText>{permissionLabel(permission)}</AssistiveText>

      {permission === "denied" && (
        <div className={S.pushNotificationsDenied}>
          <Button
            size="s"
            round
            type="button"
            disabled={busy}
            onClick={() => {
              window.statsSDK?.report("push_reprompt");
              enable();
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {error && <AssistiveText variant="danger">{error}</AssistiveText>}
    </section>
  );
}

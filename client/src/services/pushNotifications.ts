import { websocketService } from "./websocket";

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

class PushNotificationService {
  private registration: ServiceWorkerRegistration | null = null;
  private subscription: PushSubscription | null = null;

  isSupported(): boolean {
    return (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window
    );
  }

  getPermission(): NotificationPermission | "unsupported" {
    if (!this.isSupported()) return "unsupported";
    return Notification.permission;
  }

  getSubscription(): PushSubscription | null {
    return this.subscription;
  }

  async initialize(): Promise<boolean> {
    if (!this.isSupported()) {
      console.warn("Push notifications are not supported");
      return false;
    }

    try {
      await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
      });
      this.registration = await navigator.serviceWorker.ready;

      const existingSubscription =
        await this.registration.pushManager.getSubscription();
      if (existingSubscription) {
        const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || "";
        if (
          vapidPublicKey &&
          !this.applicationServerKeysMatch(existingSubscription, vapidPublicKey)
        ) {
          await existingSubscription.unsubscribe();
          this.setSubscription(null);
          return true;
        }

        this.setSubscription(this.subscriptionToJSON(existingSubscription));
        await this.sendSubscriptionToServer(this.subscription!);
      }

      return true;
    } catch (error) {
      console.error("Failed to initialize push notifications:", error);
      return false;
    }
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) {
      throw new Error("Notifications are not supported");
    }

    return await Notification.requestPermission();
  }

  async subscribe(): Promise<PushSubscription | null> {
    if (!this.registration) {
      await this.initialize();
    }

    if (!this.registration) {
      return null;
    }

    const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || "";
    if (!vapidPublicKey) {
      console.error("VAPID_PUBLIC_KEY is not set");
      return null;
    }

    const permission = await this.requestPermission();
    if (permission !== "granted") {
      console.warn("Notification permission denied");
      return null;
    }

    try {
      const subscription = await this.subscribePushManager(vapidPublicKey);
      this.setSubscription(this.subscriptionToJSON(subscription));
      await this.sendSubscriptionToServer(this.subscription!);

      return this.subscription;
    } catch (error) {
      console.error("Failed to subscribe to push notifications:", error);
      this.setSubscription(null);
      return null;
    }
  }

  async unsubscribe(): Promise<boolean> {
    if (!this.registration) {
      return false;
    }

    try {
      const subscription =
        await this.registration.pushManager.getSubscription();
      const endpoint = subscription?.endpoint ?? this.subscription?.endpoint;
      if (subscription) {
        await subscription.unsubscribe();
      }

      this.setSubscription(null);
      // Only this browser: other browsers keep their notifications.
      await fetch("/api/push/subscription", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });

      return true;
    } catch (error) {
      console.error("Failed to unsubscribe from push notifications:", error);
    }

    return false;
  }

  private setSubscription(subscription: PushSubscription | null) {
    this.subscription = subscription;
    websocketService.setPushEndpoint(subscription?.endpoint ?? null);
  }

  private async subscribePushManager(
    vapidPublicKey: string,
  ): Promise<globalThis.PushSubscription> {
    const applicationServerKey = this.urlBase64ToUint8Array(vapidPublicKey);
    const options: PushSubscriptionOptionsInit = {
      userVisibleOnly: true,
      applicationServerKey,
    };

    let existing = await this.registration!.pushManager.getSubscription();
    if (
      existing &&
      !this.applicationServerKeysMatch(existing, vapidPublicKey)
    ) {
      await existing.unsubscribe();
      existing = null;
    }

    if (existing) {
      return existing;
    }

    try {
      return await this.registration!.pushManager.subscribe(options);
    } catch (error) {
      if (!this.isPushServiceError(error)) {
        throw error;
      }

      const leftover = await this.registration!.pushManager.getSubscription();
      if (leftover) {
        await leftover.unsubscribe();
      }

      return await this.registration!.pushManager.subscribe(options);
    }
  }

  private applicationServerKeysMatch(
    subscription: globalThis.PushSubscription,
    vapidPublicKey: string,
  ): boolean {
    const existingKey = subscription.options.applicationServerKey;
    if (!existingKey) {
      return false;
    }

    const existing = new Uint8Array(existingKey);
    const expected = this.urlBase64ToUint8Array(vapidPublicKey);
    if (existing.byteLength !== expected.byteLength) {
      return false;
    }

    return existing.every((byte, index) => byte === expected[index]);
  }

  private isPushServiceError(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }

    const message = error.message.toLowerCase();
    return (
      error.name === "AbortError" ||
      message.includes("push service error") ||
      message.includes("registration failed")
    );
  }

  private async sendSubscriptionToServer(subscription: PushSubscription) {
    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription),
    });

    if (!response.ok) {
      throw new Error("Failed to send subscription to server");
    }
  }

  private subscriptionToJSON(
    subscription: globalThis.PushSubscription,
  ): PushSubscription {
    const json = subscription.toJSON();
    const endpoint = json.endpoint;
    const p256dh = json.keys?.p256dh;
    const auth = json.keys?.auth;

    if (!endpoint || !p256dh || !auth) {
      throw new Error("Invalid push subscription");
    }

    return { endpoint, keys: { p256dh, auth } };
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}

export const pushNotificationService = new PushNotificationService();

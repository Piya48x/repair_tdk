const DEFAULT_NOTIFICATION = {
  title: "TDK IT Service Hub",
  body: "คุณมีการแจ้งเตือนใหม่",
  url: "/dashboard",
};

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = DEFAULT_NOTIFICATION;
    try {
      payload = { ...DEFAULT_NOTIFICATION, ...(event.data?.json() || {}) };
    } catch {
      payload = { ...DEFAULT_NOTIFICATION, body: event.data?.text() || DEFAULT_NOTIFICATION.body };
    }

    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const visibleClient = clients.find((client) => client.visibilityState === "visible");
    if (visibleClient) {
      visibleClient.postMessage({ type: "TDK_PUSH_RECEIVED", payload });
      return;
    }

    const notificationOptions = {
      body: payload.body,
      icon: payload.icon || "/tdk-icon.svg",
      badge: payload.badge || "/tdk-icon.svg",
      tag: payload.tag || `tdk-${payload.type || "notification"}`,
      renotify: Boolean(payload.renotify),
      requireInteraction: Boolean(payload.requireInteraction),
      data: {
        url: payload.url || DEFAULT_NOTIFICATION.url,
        type: payload.type || "notification",
        roomId: payload.roomId || "",
        ticketId: payload.ticketId || "",
      },
      actions: Array.isArray(payload.actions) ? payload.actions.slice(0, 2) : [],
    };

    await self.registration.showNotification(payload.title || DEFAULT_NOTIFICATION.title, notificationOptions);

    if (navigator.setAppBadge && Number(payload.badgeCount) > 0) {
      await navigator.setAppBadge(Number(payload.badgeCount)).catch(() => undefined);
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || DEFAULT_NOTIFICATION.url, self.location.origin).href;

  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const sameOriginClient = clients.find((client) => new URL(client.url).origin === self.location.origin);

    if (sameOriginClient) {
      if ("navigate" in sameOriginClient) {
        await sameOriginClient.navigate(targetUrl).catch(() => undefined);
      }
      sameOriginClient.postMessage({
        type: "TDK_PUSH_NOTIFICATION_CLICK",
        payload: data,
      });
      return sameOriginClient.focus();
    }

    return self.clients.openWindow(targetUrl);
  })());
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => client.postMessage({ type: "TDK_PUSH_SUBSCRIPTION_CHANGED" }));
    }),
  );
});

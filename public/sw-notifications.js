// Handles notification clicks from the Service Worker context
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const instanceId = event.notification.data && event.notification.data.instanceId;
  const targetUrl = instanceId ? `/?openTask=${encodeURIComponent(instanceId)}` : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if (instanceId) {
            client.postMessage({ type: 'OPEN_TASK', instanceId });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});

// Shows a party invitation while Games is closed. It is installed only when someone turns alerts
// on. It never touches page requests and keeps nothing.
self.addEventListener('push', (event) => {
  let alert = {};
  try {
    alert = event.data?.json() ?? {};
  } catch {
    // An unreadable message still has to show something, or the browser shows its own notice.
  }
  const title = typeof alert.title === 'string' ? alert.title : 'You have a new invitation';
  const body = typeof alert.body === 'string' ? alert.body : 'Tap to see it in Games.';
  event.waitUntil(
    self.registration.showNotification(title.slice(0, 120), {
      body: body.slice(0, 200),
      icon: '/app-icon-192.png',
      tag: 'party-invitation',
      renotify: true,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // Come back to the home page if it is open. Never pull someone out of a game.
      const home = open.find((page) => new URL(page.url).pathname === '/');
      if (home) await home.focus();
      else await self.clients.openWindow('/');
    })(),
  );
});

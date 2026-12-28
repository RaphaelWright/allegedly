// Shows notifications, and a page of our own when there is no connection.
// It stores nothing. Stories are private, so no page or picture is kept here.

const offline = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Offline · Allegedly.</title>
<style>
  body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-content: center;
    box-sizing: border-box; padding: 24px; background: #faf6ed; color: #191719;
    font: 18px/1.5 "DM Sans", system-ui, sans-serif; }
  b { font: italic 900 56px/1 "Playfair Display", Georgia, serif; color: #ff3e9f;
    text-shadow: 2px 2px #191719; }
  h1 { margin: 28px 0 8px; font: italic 400 44px/1 Anton, Impact, sans-serif; text-transform: uppercase; }
  p { max-width: 24em; margin: 0 0 24px; }
  a { justify-self: start; padding: 14px 22px; border: 3px solid; border-radius: 6px; background: #ff3e9f;
    box-shadow: 4px 5px #191719; color: inherit; font-weight: 700; text-decoration: none; }
  a:focus-visible { outline: 3px solid #191719; outline-offset: 4px; }
</style>
<b>Allegedly.</b>
<h1>The line went dead.</h1>
<p>You’re offline, so the gist will have to wait. Check your connection.</p>
<a href="">Try again</a>
</html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      // Pages load while this file is still starting up.
      self.registration.navigationPreload?.enable(),
    ]),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) ?? (await fetch(event.request));
      } catch {
        return new Response(offline, {
          status: 503,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }
    })(),
  );
});

/** Only ever a page of this site. */
const address = (url = "/desk") => {
  try {
    const found = new URL(url, self.location.origin);
    if (found.origin === self.location.origin) return found.href;
  } catch {
    // Fall through to the Desk.
  }
  return new URL("/desk", self.location.origin).href;
};
const windows = () =>
  self.clients.matchAll({ type: "window", includeUncontrolled: true });

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let note = {};
      try {
        note = event.data.json();
      } catch {
        // Still show something. Browsers block sites that stay silent.
      }
      const url = address(note.url);
      const reading = (await windows()).some(
        (page) => page.focused && page.url.split(/[?#]/)[0] === url,
      );
      const tag = note.tag || "news";
      await self.registration.showNotification(note.title || "Allegedly.", {
        body: note.body || "There’s something new on your Desk.",
        icon: "/assets/brand/app-192.png",
        badge: "/assets/brand/badge.png",
        // A newer one about the same thing replaces the last.
        tag,
        // The page they are looking at already shows it.
        ...(reading ? { silent: true } : { renotify: true }),
        data: { url },
      });
      if (reading)
        for (const shown of await self.registration.getNotifications({ tag }))
          shown.close();
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = address(event.notification.data?.url);
      // Never take over another page. Something may be half typed there.
      const open = (await windows()).find(
        (page) => page.url.split(/[?#]/)[0] === url,
      );
      return open ? open.focus() : self.clients.openWindow(url);
    })(),
  );
});

// The browser swapped the address it can be reached at.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const { key } = await (await fetch("/desk/push")).json();
      const next =
        event.newSubscription ??
        (key &&
          (await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: key,
          })));
      if (next)
        await fetch("/desk/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        });
    })().catch(() => {
      // Opening the Desk tries again.
    }),
  );
});

// Minimal service worker: makes the site installable. Always uses the live
// network so balances and games are never stale; shows a small offline page
// only when the phone has no internet.
const OFFLINE_HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title></head>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#161420;color:#fff;font-family:sans-serif;text-align:center">
<div><div style="font-size:22px;font-weight:800;margin-bottom:8px">No internet connection</div>
<div style="color:#9EA2A8;font-size:14px;margin-bottom:18px">Please check your network and try again.</div>
<button onclick="location.reload()" style="border:0;border-radius:999px;padding:10px 26px;font-weight:800;background:linear-gradient(90deg,#21D9CC,#BED921);color:#15131E">Retry</button></div></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    fetch(e.request).catch(
      () => new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});

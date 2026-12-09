// Glovebox service worker. Makes the app installable and shows a friendly
// page when you're offline. It deliberately caches nothing else: your data
// lives on your server, and new versions should load straight away.
const OFFLINE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0E1013"><title>Glovebox · offline</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0E1013;color:#E7E9EC;font:15px system-ui,sans-serif;text-align:center;padding:24px}
b{display:block;font-size:20px;margin:16px 0 6px}p{color:#9AA2AD;margin:0 0 20px}
button{height:44px;padding:0 20px;border:0;border-radius:10px;background:#F5A524;color:#15110A;font:600 15px system-ui;cursor:pointer}</style></head>
<body><div><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#F5A524" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8c3-2.5 16-2.5 19 0"/><path d="M3.5 11h17l-1.2 6.2A2.2 2.2 0 0 1 17.1 19H6.9a2.2 2.2 0 0 1-2.2-1.8z"/><path d="M10 14.5h4"/></svg>
<b>Can’t reach your garage</b><p>Glovebox needs a connection to your server.</p>
<button onclick="location.reload()">Try again</button></div></body></html>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return; // everything else goes straight to the network
  e.respondWith(
    fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })),
  );
});

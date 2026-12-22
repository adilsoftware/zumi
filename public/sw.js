// 📱 Service Worker mínimo para habilitar a instalação PWA do Zumi.io (sem travar atualizações)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
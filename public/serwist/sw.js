// Existing registrations fetch this URL on their next update.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  const retire = async () => {
    const ownedCaches = [
      `serwist-precache-v2-${self.registration.scope}`,
      "public-static-v2",
      // Runtime caches from before the public static asset policy.
      "apis",
      "cross-origin",
      "next-data",
      "next-image",
      "others",
      "pages",
      "pages-rsc",
      "pages-rsc-prefetch",
      "static-data-assets",
      "static-image-assets",
    ];
    await Promise.all(ownedCaches.map((name) => self.caches.delete(name)));
    await self.registration.unregister();
  };
  event.waitUntil(retire());
});

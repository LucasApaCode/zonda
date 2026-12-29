"use client";

import { useEffect } from "react";

const CACHE_PREFIX = "zonda-";

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister())),
        )
        .catch((error) => {
          console.error(
            "[ServiceWorkerRegistrar] Failed to unregister existing workers:",
            error,
          );
        });

      if (typeof caches !== "undefined") {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith(CACHE_PREFIX))
                .map((key) => caches.delete(key)),
            ),
          )
          .catch((error) => {
            console.error(
              "[ServiceWorkerRegistrar] Failed to delete leftover caches:",
              error,
            );
          });
      }
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("[ServiceWorkerRegistrar] Registration failed:", error);
    });
  }, []);

  return null;
}

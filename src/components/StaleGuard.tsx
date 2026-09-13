"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/** Au-delà de ce délai sans consulter la page, on la resynchronise. */
const STALE_MS = 5 * 60 * 1000;

/**
 * Une page laissée ouverte finit par travailler sur des données périmées, et
 * si une nouvelle version a été publiée entre-temps ses actions ne sont plus
 * reconnues par le serveur. On rafraîchit donc au retour sur l'onglet.
 */
export function StaleGuard() {
  const router = useRouter();
  const hiddenSince = useRef<number | null>(null);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenSince.current = Date.now();
        return;
      }
      const since = hiddenSince.current;
      hiddenSince.current = null;
      if (since !== null && Date.now() - since > STALE_MS) router.refresh();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [router]);

  return null;
}

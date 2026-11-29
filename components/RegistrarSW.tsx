"use client";

import { useEffect } from "react";

/** Registra o service worker (só no app publicado, para não atrapalhar o desenvolvimento). */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

export function Assinatura() {
  return (
    <p className="assinatura">
      Vestille — Um produto{" "}
      <a href="https://mercadorialivre.com.br" target="_blank" rel="noopener">
        Mercadoria Livre
      </a>
    </p>
  );
}

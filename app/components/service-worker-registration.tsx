"use client";

import { useEffect, useRef, useState } from "react";

export function ServiceWorkerRegistration() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const refreshing = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    let registration: ServiceWorkerRegistration | undefined;

    const handleControllerChange = () => {
      if (!refreshing.current) return;
      refreshing.current = false;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange,
    );

    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((result) => {
        registration = result;

        if (result.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(result.waiting);
        }

        result.addEventListener("updatefound", () => {
          const installingWorker = result.installing;
          if (!installingWorker) return;

          installingWorker.addEventListener("statechange", () => {
            if (
              installingWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(result.waiting ?? installingWorker);
            }
          });
        });

        void result.update();
      })
      .catch(() => {
        // A aplicação continua utilizável mesmo quando o registro da PWA falha.
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange,
      );
      registration = undefined;
    };
  }, []);

  if (!waitingWorker) return null;

  return (
    <aside className="pwa-update-banner" role="status" aria-live="polite">
      <p>Uma nova versão do Tangerina está pronta.</p>
      <button
        type="button"
        onClick={() => {
          refreshing.current = true;
          waitingWorker.postMessage({ type: "SKIP_WAITING" });
        }}
      >
        Atualizar agora
      </button>
      <button
        type="button"
        className="pwa-update-banner__dismiss"
        onClick={() => setWaitingWorker(null)}
        aria-label="Adiar atualização"
      >
        Depois
      </button>
    </aside>
  );
}

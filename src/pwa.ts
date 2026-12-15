// Registro del service worker y aviso de versión nueva.
import { useEffect, useState } from 'preact/hooks';

let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function track(reg: ServiceWorkerRegistration) {
  const check = (w: ServiceWorker | null) => {
    if (w && navigator.serviceWorker.controller) {
      waiting = w;
      notify();
    }
  };
  if (reg.waiting) check(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => {
      if (w.state === 'installed') check(w);
    });
  });
}

export function registerSW() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      track(reg);
      // Busca versiones nuevas cada vez que vuelves a la app.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    } catch {
      /* Sin service worker la app sigue funcionando con conexión. */
    }
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    // Si la actualización se aceptó en otra pestaña, esta espera a salir de la sesión.
    const enSesion = () => location.hash.startsWith('#/sesion');
    if (!enSesion()) return location.reload();
    window.addEventListener('hashchange', () => !enSesion() && location.reload());
  });
}

export function applyUpdate() {
  waiting?.postMessage('SKIP_WAITING');
}

export function useUpdateAvailable(): boolean {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return waiting != null;
}

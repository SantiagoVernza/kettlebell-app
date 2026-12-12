// Sesión en curso: se guarda en cada cambio para retomarla si se recarga la app.
import type { Run } from '../engine/timer';

const K = 'kb.run';

export function loadRun(): Run | null {
  try {
    const r = JSON.parse(localStorage.getItem(K) ?? 'null') as Run | null;
    return r && r.finishedAt == null ? r : null;
  } catch {
    return null;
  }
}

export function saveRun(r: Run) {
  localStorage.setItem(K, JSON.stringify(r));
}

export function clearRun() {
  localStorage.removeItem(K);
}

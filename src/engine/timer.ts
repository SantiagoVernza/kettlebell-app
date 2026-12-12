// Motor de tiempos de la sesión. Funciones puras: todo se calcula a partir de
// marcas de tiempo (ms), nunca contando ticks, para que no haya desfase si el
// navegador se pone lento o la app pasa un momento a segundo plano.
import type { SessionId } from '../data/types';
import { estimatedSeconds, type Bloque, type Phase, type Step } from './steps';
import type { SetLog } from '../store/types';

export type StepLog = SetLog & { step: number };
export interface Pending {
  step: number;
  /** Segundos hechos, en series por tiempo. */
  segundos?: number;
}

export interface Run {
  sessionId: SessionId;
  fecha: string;
  steps: Step[];
  index: number;
  /** Momento en que empezó el paso actual (corrido por las pausas). */
  stepStart: number;
  /** Segundos añadidos al paso actual (+15 s). */
  extra: number;
  pausedAt: number | null;
  startedAt: number;
  finishedAt: number | null;
  /** Última vez que se evaluó el tiempo (para detectar cruces de 3, 2, 1). */
  lastTick: number;
  /** Rondas de intervalos marcadas como no completadas. */
  rondasFallidas: number[];
  /** Series registradas (con el índice del paso que las cerró). */
  logs?: StepLog[];
  /** Series terminadas que falta registrar. */
  pendientes?: Pending[];
}

export type TimerEvent =
  | { type: 'countdown'; n: number }
  | { type: 'phase'; fase: Phase; index: number; late: boolean }
  | { type: 'finish' };

/** Cuentas regresivas que llegan con más retraso que esto se descartan. */
const COUNTDOWN_STALE_MS = 1500;
/** Cambios de fase que llegan con más retraso que esto se marcan como tardíos. */
const PHASE_LATE_MS = 2500;

export function startRun(sessionId: SessionId, fecha: string, steps: Step[], now: number): Run {
  return {
    sessionId,
    fecha,
    steps,
    index: 0,
    stepStart: now,
    extra: 0,
    pausedAt: null,
    startedAt: now,
    finishedAt: steps.length === 0 ? now : null,
    lastTick: now,
    rondasFallidas: [],
  };
}

export function current(run: Run): Step | undefined {
  return run.steps[run.index];
}

/** Duración del paso actual en ms, o null si es manual. */
export function durationMs(run: Run): number | null {
  const st = current(run);
  if (!st || st.duracion == null) return null;
  return (st.duracion + run.extra) * 1000;
}

function effectiveNow(run: Run, now: number): number {
  return run.pausedAt ?? now;
}

export function elapsedMs(run: Run, now: number): number {
  return Math.max(0, effectiveNow(run, now) - run.stepStart);
}

/** Tiempo que falta del paso actual en ms; null si el paso es manual. */
export function remainingMs(run: Run, now: number): number | null {
  const d = durationMs(run);
  if (d == null) return null;
  return Math.max(0, d - elapsedMs(run, now));
}

function goTo(run: Run, index: number, at: number): Run {
  if (index >= run.steps.length) {
    return { ...run, index: run.steps.length, stepStart: at, extra: 0, finishedAt: at, pausedAt: null };
  }
  return { ...run, index: Math.max(0, index), stepStart: at, extra: 0 };
}

function arrivalEvent(run: Run, late: boolean): TimerEvent {
  if (run.finishedAt != null) return { type: 'finish' };
  return { type: 'phase', fase: run.steps[run.index].fase, index: run.index, late };
}

/**
 * Avanza el reloj hasta `now`. Si se cumplieron uno o varios pasos con tiempo,
 * pasa al siguiente usando la hora exacta en que terminó el anterior (no `now`),
 * así los intervalos de la Sesión C nunca se corren.
 */
export function tick(run: Run, now: number): { run: Run; events: TimerEvent[] } {
  if (run.finishedAt != null || run.pausedAt != null) return { run, events: [] };
  const events: TimerEvent[] = [];
  let r = run;
  for (let guard = 0; guard < 10_000; guard++) {
    const d = durationMs(r);
    if (d == null) break;
    const end = r.stepStart + d;
    const hasNext = r.index + 1 < r.steps.length;
    if (hasNext) {
      for (const n of [3, 2, 1]) {
        const t = end - n * 1000;
        if (t > r.lastTick && t <= now && t >= r.stepStart && now - t < COUNTDOWN_STALE_MS) {
          events.push({ type: 'countdown', n });
        }
      }
    }
    if (now < end) break;
    r = goTo(r, r.index + 1, end);
    r = { ...r, lastTick: end };
    events.push(arrivalEvent(r, now - end > PHASE_LATE_MS));
    if (r.finishedAt != null) break;
  }
  r = { ...r, lastTick: now };
  return { run: r, events };
}

/** Termina el paso actual ahora ("Listo", "Saltar descanso", "Terminar serie"). */
export function next(run: Run, now: number): { run: Run; events: TimerEvent[] } {
  if (run.finishedAt != null) return { run, events: [] };
  const r = { ...goTo(run, run.index + 1, now), pausedAt: null, lastTick: now };
  return { run: r, events: [arrivalEvent(r, false)] };
}

/** Vuelve al paso anterior y lo empieza de nuevo. */
export function back(run: Run, now: number): { run: Run; events: TimerEvent[] } {
  const target = Math.max(0, Math.min(run.index, run.steps.length) - 1);
  const r = { ...goTo({ ...run, finishedAt: null }, target, now), pausedAt: null, lastTick: now };
  return { run: r, events: [arrivalEvent(r, false)] };
}

/** Salta el resto del bloque actual (calentamiento, cierre o enfriamiento). */
export function skipBlock(run: Run, now: number): { run: Run; events: TimerEvent[] } {
  const st = current(run);
  if (!st) return { run, events: [] };
  let i = run.index + 1;
  while (i < run.steps.length && run.steps[i].bloque === st.bloque) i++;
  const r = { ...goTo(run, i, now), pausedAt: null, lastTick: now };
  return { run: r, events: [arrivalEvent(r, false)] };
}

export function pause(run: Run, now: number): Run {
  if (run.pausedAt != null || run.finishedAt != null) return run;
  return { ...run, pausedAt: now };
}

export function resume(run: Run, now: number): Run {
  if (run.pausedAt == null) return run;
  const shift = now - run.pausedAt;
  return { ...run, pausedAt: null, stepStart: run.stepStart + shift, lastTick: now };
}

export function addSeconds(run: Run, s: number): Run {
  if (durationMs(run) == null) return run;
  return { ...run, extra: run.extra + s };
}

export function toggleRondaFallida(run: Run, ronda: number): Run {
  const set = new Set(run.rondasFallidas);
  if (set.has(ronda)) set.delete(ronda);
  else set.add(ronda);
  return { ...run, rondasFallidas: [...set].sort((a, b) => a - b) };
}

/** Termina la sesión ahora (por ejemplo, desde "Salir"). */
export function finishNow(run: Run, now: number): Run {
  // No se mueve el índice: las series que faltaban no se hicieron (ni se registran).
  return { ...run, finishedAt: now, pausedAt: null };
}

/** Avance de toda la sesión entre 0 y 1, según la duración estimada de los pasos. */
export function progress(run: Run, now: number): number {
  if (run.finishedAt != null) return 1;
  const est = run.steps.map(estimatedSeconds);
  const total = est.reduce((a, b) => a + b, 0) || 1;
  const done = est.slice(0, run.index).reduce((a, b) => a + b, 0);
  const st = current(run);
  const cur = st ? Math.min(est[run.index], elapsedMs(run, now) / 1000) : 0;
  return Math.min(1, (done + cur) / total);
}

/** ¿Se llegó al final del bloque principal? Sirve para decidir si la sesión cuenta como completada. */
export function mainBlockDone(run: Run): boolean {
  const lastMain = run.steps.map((s) => s.bloque).lastIndexOf('principal' as Bloque);
  return run.index > lastMain;
}

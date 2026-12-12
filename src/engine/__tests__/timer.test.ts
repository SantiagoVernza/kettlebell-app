import { describe, expect, it } from 'vitest';
import type { Step } from '../steps';
import {
  addSeconds, back, next, pause, progress, remainingMs, resume, skipBlock, startRun, tick, toggleRondaFallida,
  type Run, type TimerEvent,
} from '../timer';

const T0 = 1_000_000;
const timed = (s: number, fase: Step['fase'] = 'descanso', bloque: Step['bloque'] = 'principal'): Step => ({
  fase, bloque, titulo: fase, duracion: s,
});
const manual = (): Step => ({ fase: 'trabajo', bloque: 'principal', titulo: 'Sentadilla', reps: 10 });

function runWithTicks(run: Run, from: number, to: number, step: number) {
  const events: TimerEvent[] = [];
  let r = run;
  for (let t = from; t <= to; t += step) {
    const res = tick(r, t);
    r = res.run;
    events.push(...res.events);
  }
  return { run: r, events };
}

describe('motor de tiempos', () => {
  it('el tiempo restante sale de las marcas de tiempo', () => {
    const r = startRun('A', '2026-12-14', [timed(60)], T0);
    expect(remainingMs(r, T0)).toBe(60_000);
    expect(remainingMs(r, T0 + 12_345)).toBe(47_655);
    expect(remainingMs(r, T0 + 99_000)).toBe(0);
  });

  it('un paso manual no tiene tiempo restante y no avanza solo', () => {
    const r = startRun('A', '2026-12-14', [manual(), timed(60)], T0);
    expect(remainingMs(r, T0 + 5000)).toBeNull();
    expect(tick(r, T0 + 600_000).run.index).toBe(0);
  });

  it('"Listo" pasa al descanso y el descanso empieza en ese momento', () => {
    let r = startRun('A', '2026-12-14', [manual(), timed(90)], T0);
    const res = next(r, T0 + 40_000);
    r = res.run;
    expect(r.index).toBe(1);
    expect(res.events).toEqual([{ type: 'phase', fase: 'descanso', index: 1, late: false }]);
    expect(remainingMs(r, T0 + 40_000)).toBe(90_000);
  });

  it('pitidos 3, 2, 1 antes de terminar un paso y aviso de cambio de fase', () => {
    const r = startRun('A', '2026-12-14', [timed(10), timed(10, 'trabajo')], T0);
    const { events, run } = runWithTicks(r, T0, T0 + 10_000, 100);
    expect(events).toEqual([
      { type: 'countdown', n: 3 },
      { type: 'countdown', n: 2 },
      { type: 'countdown', n: 1 },
      { type: 'phase', fase: 'trabajo', index: 1, late: false },
    ]);
    expect(run.index).toBe(1);
  });

  it('no hay cuenta regresiva antes del final de la sesión, solo "fin"', () => {
    const r = startRun('A', '2026-12-14', [timed(5)], T0);
    const { events, run } = runWithTicks(r, T0, T0 + 6000, 250);
    expect(events).toEqual([{ type: 'finish' }]);
    expect(run.finishedAt).toBe(T0 + 5000);
  });

  it('si la app estuvo en segundo plano, se pone al día sin desfase y sin pitidos viejos', () => {
    const steps = [timed(30), timed(30), timed(30), timed(30)];
    const r = startRun('C', '2026-12-15', steps, T0);
    const res = tick(r, T0 + 75_000); // 75 s sin ticks
    expect(res.run.index).toBe(2);
    expect(res.run.stepStart).toBe(T0 + 60_000); // empezó al terminar el anterior, no "ahora"
    expect(res.events.filter((e) => e.type === 'countdown')).toEqual([]);
    expect(res.events.every((e) => e.type !== 'phase' || e.late)).toBe(true);
  });

  it('intervalos: la ronda 13 empieza exactamente en t0 + 12 × 90 s aunque los ticks sean irregulares', () => {
    const steps = Array.from({ length: 13 }, () => timed(90, 'intervalo'));
    let r = startRun('C', '2026-12-15', steps, T0);
    let t = T0;
    let seed = 7;
    while (r.index < 12) {
      seed = (seed * 9301 + 49297) % 233280;
      t += 50 + Math.floor((seed / 233280) * 1200); // ticks entre 50 y 1250 ms
      r = tick(r, t).run;
    }
    expect(r.stepStart).toBe(T0 + 12 * 90_000);
  });

  it('pausa y reanudación desplazan el final del paso', () => {
    let r = startRun('A', '2026-12-14', [timed(60), timed(60)], T0);
    r = pause(r, T0 + 10_000);
    expect(remainingMs(r, T0 + 500_000)).toBe(50_000);
    expect(tick(r, T0 + 500_000).run.index).toBe(0);
    r = resume(r, T0 + 40_000);
    expect(remainingMs(r, T0 + 40_000)).toBe(50_000);
    expect(tick(r, T0 + 89_999).run.index).toBe(0);
    expect(tick(r, T0 + 90_000).run.index).toBe(1);
  });

  it('+15 s alarga solo el paso actual', () => {
    let r = startRun('A', '2026-12-14', [timed(60), timed(60)], T0);
    r = addSeconds(r, 15);
    expect(remainingMs(r, T0)).toBe(75_000);
    r = tick(r, T0 + 75_000).run;
    expect(r.index).toBe(1);
    expect(remainingMs(r, T0 + 75_000)).toBe(60_000);
  });

  it('retroceder vuelve al paso anterior desde el principio', () => {
    let r = startRun('A', '2026-12-14', [manual(), timed(90)], T0);
    r = next(r, T0 + 30_000).run;
    r = back(r, T0 + 35_000).run;
    expect(r.index).toBe(0);
    expect(r.stepStart).toBe(T0 + 35_000);
  });

  it('saltar el calentamiento lleva al primer paso del bloque principal', () => {
    const steps = [timed(60, 'calentamiento', 'calentamiento'), timed(60, 'calentamiento', 'calentamiento'), manual()];
    const r = skipBlock(startRun('A', '2026-12-14', steps, T0), T0 + 1000).run;
    expect(r.index).toBe(2);
  });

  it('marcar una ronda como no completada y desmarcarla', () => {
    let r = startRun('C', '2026-12-15', [timed(90, 'intervalo')], T0);
    r = toggleRondaFallida(r, 5);
    r = toggleRondaFallida(r, 3);
    expect(r.rondasFallidas).toEqual([3, 5]);
    r = toggleRondaFallida(r, 5);
    expect(r.rondasFallidas).toEqual([3]);
  });

  it('el avance va de 0 a 1', () => {
    const r = startRun('A', '2026-12-14', [timed(50), timed(50)], T0);
    expect(progress(r, T0)).toBe(0);
    expect(progress(r, T0 + 25_000)).toBeCloseTo(0.25);
    expect(progress(tick(r, T0 + 100_000).run, T0 + 100_000)).toBe(1);
  });
});

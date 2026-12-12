import { describe, expect, it } from 'vitest';
import type { Step } from '../steps';
import { next, back, startRun, tick } from '../timer';
import { saveLog, setLogs, skipPending, trackTransition } from '../logs';

const T0 = 1_000_000;
const work = (reps: number, extra: Partial<Step> = {}): Step => ({
  fase: 'trabajo', bloque: 'principal', titulo: 'Sentadilla goblet', ejercicio: 'goblet', reps, serie: 1, series: 3, peso: 16, registro: true, ...extra,
});
const rest: Step = { fase: 'descanso', bloque: 'principal', titulo: 'Descanso', duracion: 90 };

describe('registro de series', () => {
  it('al tocar "Listo" la serie queda pendiente de registrar', () => {
    const r0 = startRun('A', '2027-01-04', [work(10), rest], T0);
    const r1 = trackTransition(r0, next(r0, T0 + 30_000).run, T0 + 30_000);
    expect(r1.pendientes).toEqual([{ step: 0, segundos: undefined }]);
  });
  it('guardar crea el registro con objetivo y peso, y quita el pendiente', () => {
    const r0 = startRun('A', '2027-01-04', [work(10), rest], T0);
    let r = trackTransition(r0, next(r0, T0 + 1000).run, T0 + 1000);
    r = saveLog(r, r.pendientes![0], { reps: 9, rir: 1, dolor: false });
    expect(r.pendientes).toEqual([]);
    expect(setLogs(r)).toEqual([
      { ejercicio: 'goblet', serie: 1, peso: 16, objetivo: { reps: 10, repsMax: undefined, segundos: undefined }, reps: 9, segundos: undefined, rir: 1, dolor: false, dolorLumbar: undefined, evaluacion: undefined, bloque: 'principal' },
    ]);
  });
  it('serie por tiempo cortada antes: registra los segundos hechos', () => {
    const plank: Step = { fase: 'trabajo', bloque: 'principal', titulo: 'Plancha', ejercicio: 'plancha', duracion: 30, registro: true, peso: null };
    const r0 = startRun('A', '2027-01-04', [plank, rest], T0);
    const r1 = trackTransition(r0, next(r0, T0 + 22_400).run, T0 + 22_400);
    expect(r1.pendientes).toEqual([{ step: 0, segundos: 22 }]);
  });
  it('serie por tiempo completa (avanza sola): registra el tiempo completo', () => {
    const plank: Step = { fase: 'trabajo', bloque: 'principal', titulo: 'Plancha', ejercicio: 'plancha', duracion: 30, registro: true, peso: null };
    const r0 = startRun('A', '2027-01-04', [plank, rest], T0);
    const r1 = trackTransition(r0, tick(r0, T0 + 31_000).run, T0 + 31_000);
    expect(r1.pendientes).toEqual([{ step: 0, segundos: 30 }]);
  });
  it('por lado: solo el lado izquierdo (registro) deja pendiente', () => {
    const steps: Step[] = [work(10, { lado: 'derecho', registro: false }), { ...rest, fase: 'cambio', duracion: 10 }, work(10, { lado: 'izquierdo' }), rest];
    let r = startRun('A', '2027-01-04', steps, T0);
    for (let k = 0; k < 3; k++) {
      const n = next(r, T0 + k * 1000).run;
      r = trackTransition(r, n, T0 + k * 1000);
    }
    expect(r.pendientes?.map((p) => p.step)).toEqual([2]);
  });
  it('retroceder descarta pendientes y registros de los pasos que se repiten', () => {
    const r0 = startRun('A', '2027-01-04', [work(10), rest], T0);
    let r = trackTransition(r0, next(r0, T0 + 1000).run, T0 + 1000);
    r = saveLog(r, r.pendientes![0], { reps: 10, rir: 2, dolor: false });
    r = trackTransition(r, back(r, T0 + 2000).run, T0 + 2000);
    expect(r.logs).toEqual([]);
    expect(r.pendientes).toEqual([]);
  });
  it('omitir quita el pendiente sin registrar', () => {
    const r0 = startRun('A', '2027-01-04', [work(10), rest], T0);
    const r = trackTransition(r0, next(r0, T0 + 1000).run, T0 + 1000);
    expect(skipPending(r, 0).pendientes).toEqual([]);
  });
  it('serie de evaluación: el objetivo es la meta de evaluación', () => {
    const st = work(8, { ejercicio: 'press', evaluacion: 15 });
    const r0 = startRun('B', '2027-01-06', [st, rest], T0);
    let r = trackTransition(r0, next(r0, T0 + 1000).run, T0 + 1000);
    r = saveLog(r, r.pendientes![0], { reps: 15, rir: 0, dolor: false });
    expect(setLogs(r)[0]).toMatchObject({ evaluacion: true, objetivo: { reps: 15 } });
  });
});

describe('terminar antes de tiempo', () => {
  it('no marca como pendientes las series que no se hicieron y no cuenta como completa', async () => {
    const { finishNow, mainBlockDone } = await import('../timer');
    const r0 = startRun('A', '2027-01-04', [work(10), rest, work(10, { serie: 2 }), rest, work(10, { serie: 3 })], T0);
    const r1 = trackTransition(r0, finishNow(r0, T0 + 5000), T0 + 5000);
    expect(r1.pendientes ?? []).toEqual([]);
    expect(r1.finishedAt).toBe(T0 + 5000);
    expect(mainBlockDone(r1)).toBe(false);
  });
});

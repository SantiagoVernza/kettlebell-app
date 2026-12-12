// Registro de series durante la sesión (sobre el objeto Run).
import type { SetLog } from '../store/types';
import type { Pending, Run, StepLog } from './timer';

export interface LogInput {
  reps?: number;
  segundos?: number;
  rir: number | null;
  dolor: boolean;
  dolorLumbar?: boolean;
}

/**
 * Detecta las series que se cerraron entre `prev` y `next` y las deja pendientes de registrar.
 * `at` es el momento en que se pasó al paso siguiente.
 */
export function trackTransition(prev: Run, next: Run, now: number): Run {
  if (next.index === prev.index) return next;
  let pendientes = [...(next.pendientes ?? [])];
  let logs = [...(next.logs ?? [])];
  if (next.index < prev.index) {
    // Se retrocedió: lo que quedó adelante se vuelve a hacer.
    pendientes = pendientes.filter((p) => p.step < next.index);
    logs = logs.filter((l) => l.step < next.index);
    return { ...next, pendientes, logs };
  }
  for (let i = prev.index; i < next.index && i < prev.steps.length; i++) {
    const st = prev.steps[i];
    if (!st.registro) continue;
    let segundos: number | undefined;
    if (st.duracion != null) {
      if (i === prev.index) {
        const fin = next.index === i + 1 ? next.stepStart : now;
        segundos = Math.min(st.duracion + prev.extra, Math.max(0, Math.round((fin - prev.stepStart) / 1000)));
      } else {
        segundos = st.duracion;
      }
    }
    pendientes = pendientes.filter((p) => p.step !== i);
    logs = logs.filter((l) => l.step !== i);
    pendientes.push({ step: i, segundos });
  }
  return { ...next, pendientes, logs };
}

export function saveLog(run: Run, p: Pending, input: LogInput): Run {
  const st = run.steps[p.step];
  if (!st || !st.ejercicio) return run;
  const log: StepLog = {
    step: p.step,
    ejercicio: st.ejercicio,
    serie: st.serie ?? 1,
    peso: st.peso ?? null,
    objetivo: { reps: st.evaluacion ?? st.reps, repsMax: st.repsMax, segundos: st.duracion },
    reps: st.duracion == null ? input.reps : undefined,
    segundos: st.duracion != null ? input.segundos ?? p.segundos : undefined,
    rir: input.rir,
    dolor: input.dolor,
    dolorLumbar: input.dolorLumbar || undefined,
    evaluacion: st.evaluacion != null || undefined,
    bloque: st.bloque === 'cierre' ? 'cierre' : 'principal',
  };
  return {
    ...run,
    logs: [...(run.logs ?? []).filter((l) => l.step !== p.step), log],
    pendientes: (run.pendientes ?? []).filter((x) => x.step !== p.step),
  };
}

export function skipPending(run: Run, step: number): Run {
  return { ...run, pendientes: (run.pendientes ?? []).filter((x) => x.step !== step) };
}

export function setLogs(run: Run): SetLog[] {
  return (run.logs ?? [])
    .slice()
    .sort((a, b) => a.step - b.step)
    .map(({ step: _s, ...l }) => l);
}

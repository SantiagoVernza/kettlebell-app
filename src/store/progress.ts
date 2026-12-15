// Une el motor de progresión con el almacenamiento.
import { PLAN } from '../data/plan';
import { cycleInfo } from '../engine/cycle';
import { todayISO } from '../engine/dates';
import { evaluarSesion } from '../engine/progression';
import type { Run } from '../engine/timer';
import { setLogs } from '../engine/logs';
import { mainBlockDone } from '../engine/timer';
import { getSnapshot, replaceHistorial, updateState } from './store';
import type { Aviso, SessionRecord } from './types';
import { LUMBAR } from '../engine/progression';

/** Construye el registro de una sesión terminada. */
export function recordFromRun(run: Run): SessionRecord {
  const { settings, state } = getSnapshot();
  const cyc = cycleInfo(PLAN, run.fecha);
  const ses = PLAN.sesiones[run.sessionId];
  const intervalos = run.steps.filter((s) => s.fase === 'intervalo');
  const series = setLogs(run);
  return {
    id: `${run.fecha}-${run.sessionId}-${run.startedAt}`,
    fecha: run.fecha,
    sesion: run.sessionId,
    completada: mainBlockDone(run),
    inicio: run.startedAt,
    fin: run.finishedAt ?? Date.now(),
    semanaCiclo: cyc.antesDeInicio ? 0 : cyc.semanaCiclo,
    descarga: cyc.descarga && settings.descargaActiva && ses.tipo !== 'movilidad',
    series,
    intervalo: intervalos.length
      ? {
          segundos: intervalos[0].duracion ?? 0,
          rondas: intervalos.length,
          fallidas: run.rondasFallidas,
          peso: intervalos[0].peso ?? 0,
          flexionesExtra: state.flexionesExtraC,
          tandas: intervalos.slice(0, 2).map((s) => (s.items ?? []).join(' + ')),
        }
      : undefined,
    avisos: avisosDe(series),
    evaluada: false,
  };
}

export function avisosDe(series: SessionRecord['series']): Aviso[] {
  const out: Aviso[] = [];
  if (series?.some((l) => l.dolor)) out.push('articular');
  if (series?.some((l) => l.dolorLumbar && LUMBAR.includes(l.ejercicio))) out.push('lumbar');
  return out;
}

/**
 * Aplica las reglas de progresión a las sesiones aún no evaluadas.
 * Las sesiones anteriores al inicio del plan (de prueba) no generan sugerencias.
 */
export async function evaluarPendientes(): Promise<void> {
  const { historial } = getSnapshot();
  const pendientes = historial.filter((r) => !r.evaluada);
  if (!pendientes.length) return;
  let state = getSnapshot().state;
  const delPlan = historial.filter((r) => r.fecha >= PLAN.inicio);
  const actualizado = historial.map((r) => ({ ...r }));
  for (const rec of pendientes) {
    const i = actualizado.findIndex((r) => r.id === rec.id);
    if (rec.fecha >= PLAN.inicio) {
      const cyc = cycleInfo(PLAN, rec.fecha);
      const res = evaluarSesion(rec, {
        plan: PLAN,
        state,
        historial: delPlan,
        permitirPeso: !cyc.antesDeInicio && !!cyc.info.subidas,
        hoy: todayISO(),
      });
      state = res.state;
      actualizado[i] = { ...actualizado[i], avisos: res.avisos, evaluada: true };
    } else {
      actualizado[i] = { ...actualizado[i], avisos: avisosDe(rec.series), evaluada: true };
    }
  }
  updateState(() => state);
  await replaceHistorial(actualizado);
}

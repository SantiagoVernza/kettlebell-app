import type { CycleWeek, Plan } from '../data/types';
import { diffDays } from './dates';

export interface CycleInfo {
  /** true si la fecha es anterior al inicio del plan. */
  antesDeInicio: boolean;
  diasParaInicio: number;
  /** Semana desde el inicio del plan (1, 2, 3...). 0 antes del inicio. */
  semanaPrograma: number;
  /** Semana dentro del ciclo (1 a ciclo.length). */
  semanaCiclo: number;
  /** Número de ciclo (1, 2, ...). */
  ciclo: number;
  info: CycleWeek;
  /** Es semana de descarga según el plan (antes de aplicar la configuración). */
  descarga: boolean;
}

export function cycleInfo(plan: Pick<Plan, 'inicio' | 'ciclo'>, iso: string): CycleInfo {
  const dias = diffDays(plan.inicio, iso);
  const len = plan.ciclo.length;
  if (dias < 0) {
    return {
      antesDeInicio: true,
      diasParaInicio: -dias,
      semanaPrograma: 0,
      semanaCiclo: 1,
      ciclo: 0,
      info: plan.ciclo[0],
      descarga: false,
    };
  }
  const semanaIdx = Math.floor(dias / 7);
  const semanaCiclo = (semanaIdx % len) + 1;
  const info = plan.ciclo[semanaCiclo - 1];
  return {
    antesDeInicio: false,
    diasParaInicio: 0,
    semanaPrograma: semanaIdx + 1,
    semanaCiclo,
    ciclo: Math.floor(semanaIdx / len) + 1,
    info,
    descarga: !!info.descarga,
  };
}

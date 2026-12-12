import type { DayPlan, SessionId } from '../data/types';
import { addDays, diffDays, mondayOf, weekday } from './dates';

/** Días que cuentan para la racha: los planeados que no son descanso ni opcionales. */
const REQUERIDAS: SessionId[] = ['A', 'B', 'C', 'M'];
/** Sesiones que cuentan para la meta semanal. */
const META: SessionId[] = ['A', 'B', 'C'];

export interface DoneDay {
  fecha: string;
  sesion: SessionId;
}

/**
 * Racha: días entrenados seguidos contando hacia atrás desde hoy.
 * Los días de descanso o con sesión opcional no la rompen.
 * Hoy, si aún no se ha entrenado, tampoco la rompe.
 */
export function racha(semana: Record<number, DayPlan>, hechos: DoneDay[], hoy: string): number {
  if (hechos.length === 0) return 0;
  const dias = new Set(hechos.map((h) => h.fecha));
  const primero = hechos.reduce((m, h) => (h.fecha < m ? h.fecha : m), hechos[0].fecha);
  let cuenta = 0;
  for (let d = hoy; diffDays(primero, d) >= 0; d = addDays(d, -1)) {
    if (dias.has(d)) {
      cuenta++;
      continue;
    }
    if (d === hoy) continue;
    const plan = semana[weekday(d)];
    if (plan !== 'descanso' && REQUERIDAS.includes(plan)) break;
  }
  return cuenta;
}

/** Sesiones A, B o C hechas en la semana (lunes a domingo) de la fecha dada. */
export function sesionesSemana(hechos: DoneDay[], hoy: string): number {
  const lunes = mondayOf(hoy);
  const domingo = addDays(lunes, 6);
  return hechos.filter((h) => h.fecha >= lunes && h.fecha <= domingo && META.includes(h.sesion)).length;
}

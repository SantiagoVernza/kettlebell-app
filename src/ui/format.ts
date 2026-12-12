import type { PrescribedExercise } from '../engine/today';
import { kg } from '../engine/plates';

export function cantidad(e: Pick<PrescribedExercise, 'reps' | 'repsMax' | 'segundos'>): string {
  if (e.segundos) return `${e.segundos} s`;
  if (e.repsMax && e.repsMax !== e.reps) return `${e.reps}–${e.repsMax}`;
  return `${e.reps ?? ''}`;
}

export function detalle(e: PrescribedExercise): string {
  const lado = e.porLado ? ` por ${e.porLado}` : '';
  return `${e.series} × ${cantidad(e)}${lado}${e.evaluacion ? " · última serie al máximo" : ""}`;
}

export function pesoTexto(p: number | null): string {
  return p == null ? 'Peso corporal' : `${kg(p)} kg`;
}

export function minutos(seg: number): string {
  if (seg < 60) return `${seg} s`;
  const m = seg / 60;
  return Number.isInteger(m) ? `${m} min` : `${kg(Math.round(m * 2) / 2)} min`;
}

export function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

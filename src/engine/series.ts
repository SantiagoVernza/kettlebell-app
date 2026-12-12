// Datos para las gráficas de progreso.
import type { Medida, SessionRecord } from '../store/types';

export interface Point {
  fecha: string;
  y: number;
}

export interface ExercisePoint {
  fecha: string;
  peso: number | null;
  /** Repeticiones sumadas de todas las series (o segundos, en ejercicios por tiempo). */
  total: number;
  /** Mejor serie. */
  mejor: number;
  series: number;
}

export function exerciseHistory(historial: SessionRecord[], ejercicio: string): ExercisePoint[] {
  const out: ExercisePoint[] = [];
  for (const r of historial) {
    const l = (r.series ?? []).filter((x) => x.ejercicio === ejercicio && x.bloque === 'principal');
    if (!l.length) continue;
    const vals = l.map((x) => x.segundos ?? x.reps ?? 0);
    const pesos = l.map((x) => x.peso).filter((p): p is number => p != null);
    out.push({
      fecha: r.fecha,
      peso: pesos.length ? Math.max(...pesos) : null,
      total: vals.reduce((a, b) => a + b, 0),
      mejor: Math.max(...vals),
      series: l.length,
    });
  }
  return out;
}

/** Ejercicios con al menos un registro, en orden de aparición. */
export function loggedExercises(historial: SessionRecord[]): string[] {
  const s = new Set<string>();
  for (const r of historial) for (const l of r.series ?? []) if (l.bloque === 'principal') s.add(l.ejercicio);
  return [...s];
}

export function medidaSeries(medidas: Medida[], campo: 'pesoKg' | 'cinturaCm'): Point[] {
  return medidas
    .filter((m) => m[campo] != null)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((m) => ({ fecha: m.fecha, y: m[campo]! }));
}

/** Pasos "redondos" para el eje Y. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!isFinite(min) || !isFinite(max)) return [];
  if (min === max) {
    const d = Math.abs(min) * 0.05 || 1;
    min -= d;
    max += d;
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

// Logros sencillos: se calculan a partir del historial y las medidas.
import type { Plan } from '../data/types';
import type { Medida, SessionRecord } from '../store/types';
import { addDays, mondayOf } from './dates';

export interface Achievement {
  id: string;
  titulo: string;
  descripcion: string;
  icono: string;
  /** Fecha en que se logró, o null si aún no. */
  fecha: string | null;
}

const META_IDS = ['A', 'B', 'C'];

/** Semanas (lunes) en que se cumplió la meta semanal, en orden. */
export function semanasCumplidas(plan: Plan, historial: SessionRecord[]): string[] {
  const porSemana = new Map<string, number>();
  for (const r of historial) {
    if (!r.completada || !META_IDS.includes(r.sesion)) continue;
    const l = mondayOf(r.fecha);
    porSemana.set(l, (porSemana.get(l) ?? 0) + 1);
  }
  return [...porSemana.entries()].filter(([, n]) => n >= plan.metaSemanal).map(([l]) => l).sort();
}

/** Primera fecha en que se acumulan N semanas seguidas cumpliendo la meta. */
function semanasSeguidas(semanas: string[], n: number, historial: SessionRecord[]): string | null {
  let seguidas = 0;
  let prev: string | null = null;
  for (const l of semanas) {
    seguidas = prev && addDays(prev, 7) === l ? seguidas + 1 : 1;
    prev = l;
    if (seguidas >= n) return fechaCierreSemana(l, historial);
  }
  return null;
}

/** Fecha de la sesión con la que se completó la meta de esa semana. */
function fechaCierreSemana(lunes: string, historial: SessionRecord[]): string {
  const dom = addDays(lunes, 6);
  const enSemana = historial.filter((r) => r.completada && r.fecha >= lunes && r.fecha <= dom).map((r) => r.fecha).sort();
  return enSemana[enSemana.length - 1] ?? dom;
}

function nSesiones(historial: SessionRecord[], n: number): string | null {
  const hechas = historial.filter((r) => r.completada);
  return hechas.length >= n ? hechas[n - 1].fecha : null;
}

export function computeAchievements(plan: Plan, historial: SessionRecord[], medidas: Medida[]): Achievement[] {
  const h = [...historial].sort((a, b) => (a.fin ?? 0) - (b.fin ?? 0) || a.fecha.localeCompare(b.fecha));
  const semanas = semanasCumplidas(plan, h);

  const primerSalto = h.find((r) =>
    (r.series ?? []).some((l) => {
      const esc = plan.ejercicios[l.ejercicio]?.escalones;
      return l.peso != null && esc != null && l.peso > esc[0] && l.bloque === 'principal';
    }),
  )?.fecha ?? null;

  const emom60 = h.find((r) => r.sesion === 'C' && r.completada && r.intervalo?.segundos === 60 && r.intervalo.fallidas.length === 0)?.fecha ?? null;

  const conTiempo = (ej: string, s: number) =>
    h.find((r) => {
      const l = (r.series ?? []).filter((x) => x.ejercicio === ej && x.bloque === 'principal');
      return l.length > 0 && l.every((x) => (x.segundos ?? 0) >= s);
    })?.fecha ?? null;

  const pesos = [...medidas].filter((m) => m.pesoKg != null).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const inicial = pesos[0]?.pesoKg ?? Infinity;
  const menos = (kg: number) => pesos.find((m) => (m.pesoKg ?? Infinity) <= inicial - kg)?.fecha ?? null;

  return [
    { id: 'primera', icono: '👟', titulo: 'Primer paso', descripcion: 'Terminaste tu primera sesión', fecha: nSesiones(h, 1) },
    { id: 'semana1', icono: '📅', titulo: 'Primera semana completa', descripcion: `${plan.metaSemanal} sesiones de fuerza o acondicionamiento en una semana`, fecha: semanas[0] ? fechaCierreSemana(semanas[0], h) : null },
    { id: 'semanas4', icono: '🔥', titulo: 'Cuatro semanas seguidas', descripcion: 'Cumpliste la meta cuatro semanas sin cortar', fecha: semanasSeguidas(semanas, 4, h) },
    { id: 'salto', icono: '🏋️', titulo: 'Primer salto de peso', descripcion: 'Entrenaste con más peso que al principio', fecha: primerSalto },
    { id: 'emom', icono: '⏱️', titulo: 'EMOM de 60\u00a0s completo', descripcion: 'Las 20 rondas de la Sesión C a una tanda por minuto', fecha: emom60 },
    { id: 'plancha45', icono: '🧱', titulo: 'Plancha de 45\u00a0s', descripcion: 'Todas las series de plancha a 45 s', fecha: conTiempo('plancha', 45) },
    { id: 'bottoms60', icono: '🔔', titulo: 'Bottoms-up de 60\u00a0s', descripcion: 'Un minuto por brazo en todas las series', fecha: conTiempo('bottomsUp', 60) },
    { id: 'diez', icono: '🔟', titulo: '10 sesiones', descripcion: 'Diez sesiones terminadas', fecha: nSesiones(h, 10) },
    { id: 'veinticinco', icono: '⭐', titulo: '25 sesiones', descripcion: 'Veinticinco sesiones terminadas', fecha: nSesiones(h, 25) },
    { id: 'cincuenta', icono: '🏆', titulo: '50 sesiones', descripcion: 'Cincuenta sesiones terminadas', fecha: nSesiones(h, 50) },
    { id: 'menos2', icono: '📉', titulo: '2 kg menos', descripcion: 'Tu peso corporal bajó 2 kg desde el inicio', fecha: menos(2) },
    { id: 'menos5', icono: '🎯', titulo: '5 kg menos', descripcion: 'Tu peso corporal bajó 5 kg desde el inicio', fecha: menos(5) },
  ];
}

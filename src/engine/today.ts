import type { Plan, Session, SessionId, StrengthSession, ConditioningSession } from '../data/types';
import type { AppState, Settings } from '../store/types';
import { cambiosDeCarga } from './plates';

export interface PrescribedExercise {
  ejercicio: string;
  nombre: string;
  series: number;
  reps?: number;
  repsMax?: number;
  segundos?: number;
  porLado?: 'lado' | 'brazo' | 'pierna';
  peso: number | null;
  descanso: [number, number];
  /** Índice de superserie, si pertenece a una. */
  superserie?: number;
  /** La última serie es de evaluación (al máximo). */
  evaluacion?: boolean;
}

export interface ConditioningView {
  peso: number;
  intervalo: number;
  rondas: number;
  tandas: { nombre: string; items: { ejercicio: string; nombre: string; reps: number }[] }[];
  cierre: boolean;
}

export interface SessionView {
  session: Session;
  descarga: boolean;
  ejercicios: PrescribedExercise[];
  acondicionamiento?: ConditioningView;
  /** Grupos de peso en el orden en que aparecen. */
  grupos: { peso: number; ejercicios: string[] }[];
  cambiosCarga: number;
  minutos: number;
}

export function pesoActual(plan: Plan, state: AppState, ejercicio: string): number | null {
  const ex = plan.ejercicios[ejercicio];
  if (!ex || ex.pesoCorporal) return null;
  return state.pesos[ejercicio] ?? ex.escalones?.[0] ?? plan.equipo.base;
}

export function redondearMedio(kg: number): number {
  return Math.floor(kg * 2 + 1e-9) / 2;
}

function strength(plan: Plan, s: StrengthSession, state: AppState, descarga: boolean): PrescribedExercise[] {
  const out: PrescribedExercise[] = [];
  const menos = descarga ? plan.descarga.seriesMenos : 0;
  s.bloques.forEach((b, bi) => {
    const items = b.tipo === 'normal' ? [b.item] : b.items;
    for (const it of items) {
      const ex = plan.ejercicios[it.ejercicio];
      out.push({
        ejercicio: it.ejercicio,
        nombre: ex.nombre,
        series: Math.max(1, it.series - menos),
        reps: it.reps,
        repsMax: it.repsMax,
        segundos: it.segundos != null ? state.tiempos[it.ejercicio] ?? it.segundos : undefined,
        porLado: ex.porLado,
        peso: pesoActual(plan, state, it.ejercicio),
        descanso: b.tipo === 'normal' ? it.descanso : b.descanso,
        superserie: b.tipo === 'superserie' ? bi : undefined,
        evaluacion: !!state.evaluacion?.[it.ejercicio] && !!ex.repsEvaluacion,
      });
    }
  });
  return out;
}

function conditioning(
  plan: Plan,
  s: ConditioningSession,
  state: AppState,
  settings: Settings,
  descarga: boolean,
): ConditioningView {
  // La Sesión C y la C ligera comparten el peso del thruster. `pesos.sesionC` era el
  // peso del plan anterior (peso muerto): se conserva guardado, pero no se usa.
  const base = pesoActual(plan, state, s.pesoDe) ?? plan.equipo.base;
  const peso = descarga ? redondearMedio(base * (1 - plan.descarga.pesoMenosPct / 100)) : base;
  const idx = Math.min(Math.max(state.intervaloC, 0), plan.intervalosC.length - 1);
  const intervalo = plan.intervalosC[idx];
  const rondas = Math.floor((s.minutos * 60) / intervalo);
  const tandas = s.tandas.map((t) => ({
    nombre: t.nombre,
    items: t.items.map((it) => {
      let reps = it.reps;
      if (it.ejercicio === 'flexiones') reps += state.flexionesExtraC;
      // La C ligera se queda siempre con sus escaladores.
      if (it.ejercicio === 'escaladores' && s.id === 'C') reps = plan.escaladoresC[state.escaladoresC] ?? it.reps;
      return { ejercicio: it.ejercicio, nombre: plan.ejercicios[it.ejercicio].nombre, reps };
    }),
  }));
  return { peso, intervalo, rondas, tandas, cierre: !!s.cierre && settings.cierreC };
}

/** "8 thrusters", "20 escaladores (10 por pierna)" */
export function textoTanda(plan: Plan, it: { ejercicio: string; reps: number }): string {
  const ex = plan.ejercicios[it.ejercicio];
  const texto = `${it.reps} ${ex.plural ?? ex.nombre.toLowerCase()}`;
  return ex.alternaPiernas ? `${texto} (${it.reps / 2} por pierna)` : texto;
}

function trabajoSerie(e: PrescribedExercise): number {
  const base = e.segundos ?? (e.reps ?? 10) * 3;
  return e.porLado ? base * 2 + 10 : base;
}

export function buildSessionView(
  plan: Plan,
  id: SessionId,
  state: AppState,
  settings: Settings,
  semanaDescarga: boolean,
): SessionView {
  const session = plan.sesiones[id];
  // La movilidad no lleva descarga.
  const descarga = semanaDescarga && settings.descargaActiva && session.tipo !== 'movilidad';
  const calentar = (session.calentamiento ? plan.calentamiento : []).concat(session.enfriamiento ? plan.enfriamiento : []);
  let segundos = calentar.reduce((s, g) => s + g.segundos * (g.porLado ? 2 : 1), 0);

  if (session.tipo === 'fuerza') {
    const ejercicios = strength(plan, session, state, descarga);
    for (let i = 0; i < ejercicios.length; i++) {
      const e = ejercicios[i];
      const enSuper = e.superserie != null;
      const ultimoDelPar = enSuper && ejercicios[i + 1]?.superserie !== e.superserie;
      const descanso = !enSuper || ultimoDelPar ? (e.descanso[0] + e.descanso[1]) / 2 : 0;
      segundos += e.series * (trabajoSerie(e) + descanso);
    }
    const pesos = ejercicios.map((e) => e.peso);
    const cambios = cambiosDeCarga(pesos);
    segundos += cambios * 45;
    return {
      session,
      descarga,
      ejercicios,
      grupos: agrupar(ejercicios),
      cambiosCarga: cambios,
      minutos: Math.round(segundos / 60),
    };
  }

  if (session.tipo === 'acondicionamiento') {
    const ac = conditioning(plan, session, state, settings, descarga);
    segundos += session.minutos * 60;
    if (ac.cierre && session.cierre) segundos += 2 * (30 + 40 + session.cierre.descanso);
    const ejercicios: PrescribedExercise[] = ac.tandas.flatMap((t) =>
      t.items.map((it) => ({
        ejercicio: it.ejercicio,
        nombre: it.nombre,
        series: ac.rondas,
        reps: it.reps,
        peso: plan.ejercicios[it.ejercicio].pesoCorporal ? null : ac.peso,
        descanso: [0, 0] as [number, number],
      })),
    );
    return {
      session,
      descarga,
      ejercicios,
      acondicionamiento: ac,
      grupos: agrupar(ejercicios),
      cambiosCarga: 0,
      minutos: Math.round(segundos / 60),
    };
  }

  segundos += session.items.reduce((s, g) => s + g.segundos * (g.porLado ? 2 : 1), 0);
  return { session, descarga, ejercicios: [], grupos: [], cambiosCarga: 0, minutos: Math.round(segundos / 60) };
}

function agrupar(ejercicios: PrescribedExercise[]): { peso: number; ejercicios: string[] }[] {
  const grupos: { peso: number; ejercicios: string[] }[] = [];
  for (const e of ejercicios) {
    if (e.peso == null) continue;
    let g = grupos.find((x) => x.peso === e.peso);
    if (!g) grupos.push((g = { peso: e.peso, ejercicios: [] }));
    if (!g.ejercicios.includes(e.nombre)) g.ejercicios.push(e.nombre);
  }
  return grupos;
}

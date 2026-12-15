// Convierte una sesión en una lista lineal de pasos que el cronómetro recorre.
import type { GuidedItem, Plan } from '../data/types';
import { textoTanda, type PrescribedExercise, type SessionView } from './today';

export type Phase =
  | 'calentamiento'
  | 'preparacion'
  | 'trabajo'
  | 'cambio'
  | 'descanso'
  | 'intervalo'
  | 'decision'
  | 'movilidad'
  | 'enfriamiento';

export type Bloque = 'calentamiento' | 'principal' | 'cierre' | 'enfriamiento';

export interface Step {
  fase: Phase;
  bloque: Bloque;
  titulo: string;
  indicacion?: string;
  ejercicio?: string;
  serie?: number;
  series?: number;
  lado?: 'derecho' | 'izquierdo';
  ladoTipo?: 'lado' | 'brazo' | 'pierna';
  reps?: number;
  repsMax?: number;
  peso?: number | null;
  /** Duración en segundos. Sin duración, el paso termina al tocar "Listo". */
  duracion?: number;
  /** Intervalos de la Sesión C. */
  ronda?: number;
  rondas?: number;
  tanda?: number;
  items?: string[];
  /** Ejercicios de la tanda, para abrir su técnica. */
  ejercicios?: string[];
  aviso?: string;
  /** Al terminar este paso se cierra una serie que se registra. */
  registro?: boolean;
  /** Serie de evaluación: al máximo, con esta meta de repeticiones. */
  evaluacion?: number;
  /** Posición dentro de un bloque guiado (calentamiento 2 de 5). */
  pos?: number;
  total?: number;
}

export const CAMBIO_LADO_S = 10;
export const PREPARACION_S = 10;

function guided(items: GuidedItem[], fase: Phase, bloque: Bloque): Step[] {
  const out: Step[] = [];
  items.forEach((g, i) => {
    const base = { fase, bloque, titulo: g.nombre, indicacion: g.indicacion, pos: i + 1, total: items.length };
    if (g.porLado) {
      out.push({ ...base, duracion: g.segundos, lado: 'derecho' });
      out.push({ ...base, duracion: g.segundos, lado: 'izquierdo' });
    } else {
      out.push({ ...base, duracion: g.segundos });
    }
  });
  return out;
}

function workSteps(plan: Plan, e: PrescribedExercise, serie: number, bloque: Bloque): Step[] {
  const evalReps = e.evaluacion && serie === e.series ? plan.ejercicios[e.ejercicio].repsEvaluacion : undefined;
  const base: Step = {
    evaluacion: evalReps,
    fase: 'trabajo',
    bloque,
    titulo: e.nombre,
    ejercicio: e.ejercicio,
    serie,
    series: e.series,
    reps: e.reps,
    repsMax: e.repsMax,
    peso: e.peso,
    duracion: e.segundos,
    ladoTipo: e.porLado,
  };
  if (!e.porLado) return [{ ...base, registro: true }];
  return [
    { ...base, lado: 'derecho' },
    {
      fase: 'cambio',
      bloque,
      titulo: 'Cambia de lado',
      ejercicio: e.ejercicio,
      serie,
      series: e.series,
      peso: e.peso,
      duracion: CAMBIO_LADO_S,
    },
    { ...base, lado: 'izquierdo', registro: true },
  ];
}

/** Agrupa ejercicios consecutivos de la misma superserie. */
function grupos(ejercicios: PrescribedExercise[]): PrescribedExercise[][] {
  const out: PrescribedExercise[][] = [];
  for (const e of ejercicios) {
    const last = out[out.length - 1];
    if (last && e.superserie != null && last[0].superserie === e.superserie) last.push(e);
    else out.push([e]);
  }
  return out;
}

export function compileSteps(plan: Plan, view: SessionView, opts: { calentamiento?: boolean } = {}): Step[] {
  const s = view.session;
  const steps: Step[] = [];
  if (s.calentamiento && opts.calentamiento !== false) steps.push(...guided(plan.calentamiento, 'calentamiento', 'calentamiento'));

  if (s.tipo === 'fuerza') {
    const gs = grupos(view.ejercicios);
    const first = gs[0]?.[0];
    if (first) {
      steps.push({
        fase: 'preparacion',
        bloque: 'principal',
        titulo: first.nombre,
        ejercicio: first.ejercicio,
        peso: first.peso,
        indicacion: 'Prepárate para el primer ejercicio',
        duracion: PREPARACION_S,
      });
    }
    gs.forEach((g, gi) => {
      const series = Math.max(...g.map((e) => e.series));
      for (let serie = 1; serie <= series; serie++) {
        for (const e of g) if (serie <= e.series) steps.push(...workSteps(plan, e, serie, 'principal'));
        const ultimo = gi === gs.length - 1 && serie === series;
        if (!ultimo) {
          steps.push({
            fase: 'descanso',
            bloque: 'principal',
            titulo: 'Descanso',
            duracion: g[0].descanso[1],
            ejercicio: g[0].ejercicio,
            serie,
            series,
          });
        }
      }
    });
  }

  if (s.tipo === 'acondicionamiento' && view.acondicionamiento) {
    const ac = view.acondicionamiento;
    steps.push({
      fase: 'preparacion',
      bloque: 'principal',
      titulo: 'Intervalos',
      indicacion: `${ac.rondas} rondas, una tanda cada ${ac.intervalo} s`,
      peso: ac.peso,
      duracion: PREPARACION_S,
    });
    for (let r = 1; r <= ac.rondas; r++) {
      const ti = r % 2 === 1 ? 0 : 1;
      const t = ac.tandas[ti];
      steps.push({
        fase: 'intervalo',
        bloque: 'principal',
        titulo: t.nombre,
        tanda: ti + 1,
        ronda: r,
        rondas: ac.rondas,
        items: t.items.map((it) => textoTanda(plan, it)),
        ejercicios: t.items.map((it) => it.ejercicio),
        peso: ac.peso,
        duracion: ac.intervalo,
      });
    }
    if (ac.cierre && s.cierre) {
      const c = s.cierre;
      for (let k = 1; k <= c.rondasMax; k++) {
        steps.push({
          fase: 'decision',
          bloque: 'cierre',
          titulo: k === 1 ? '¿Te queda energía para el cierre?' : `¿Otra ronda de cierre? (${k} de ${c.rondasMax})`,
          indicacion: c.items
            .map((it) => (it.segundos ? `Plancha ${it.segundos} s` : `${it.reps} ${plan.ejercicios[it.ejercicio].nombre.toLowerCase()}`))
            .join(' + '),
          aviso: c.aviso,
          ronda: k,
          rondas: c.rondasMax,
        });
        for (const it of c.items) {
          const ex = plan.ejercicios[it.ejercicio];
          if (it.segundos) {
            steps.push({ fase: 'preparacion', bloque: 'cierre', titulo: ex.nombre, ejercicio: ex.id, duracion: 5 });
          }
          steps.push({
            fase: 'trabajo',
            bloque: 'cierre',
            titulo: ex.nombre,
            ejercicio: ex.id,
            reps: it.reps,
            duracion: it.segundos,
            peso: ex.pesoCorporal ? null : ac.peso,
            serie: k,
            series: c.rondasMax,
          });
        }
        if (k < c.rondasMax) {
          steps.push({ fase: 'descanso', bloque: 'cierre', titulo: 'Descanso', duracion: c.descanso, serie: k, series: c.rondasMax });
        }
      }
    }
  }

  if (s.tipo === 'movilidad') steps.push(...guided(s.items, 'movilidad', 'principal'));

  if (s.enfriamiento) steps.push(...guided(plan.enfriamiento, 'enfriamiento', 'enfriamiento'));
  return steps;
}

/** Duración estimada de un paso (s), también para los manuales. */
export function estimatedSeconds(st: Step): number {
  if (st.duracion != null) return st.duracion;
  if (st.fase === 'decision') return 5;
  return (st.reps ?? 10) * 3;
}

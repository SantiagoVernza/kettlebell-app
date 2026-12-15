// Tipos del plan de entrenamiento. El contenido vive en plan.ts.

export type SessionId = 'A' | 'B' | 'C' | 'CL' | 'M';
export type DayPlan = SessionId | 'descanso';

/**
 * doble: rango de repeticiones (sube reps, luego peso).
 * fija: repeticiones fijas (sube peso con RIR >= 2 en todas las series).
 * tiempo: sube segundos (y al final, peso).
 * reps: peso corporal, solo sube repeticiones.
 */
export type ProgressionKind = 'doble' | 'fija' | 'tiempo' | 'reps';

export interface Technique {
  pasos: string[];
  error: string;
  nota?: string;
}

export interface Exercise {
  id: string;
  nombre: string;
  /** Nombre en plural para las tandas ("10 pesos muertos"). */
  plural?: string;
  unidad: 'reps' | 'tiempo';
  /** Se hace un lado y luego el otro dentro de la misma serie. */
  porLado?: 'lado' | 'brazo' | 'pierna';
  pesoCorporal?: boolean;
  /** Ya no está en el plan: no se programa ni se sugiere, pero sigue en el historial y las gráficas. */
  inactivo?: boolean;
  /** Las repeticiones se cuentan entre las dos piernas (20 = 10 por pierna). */
  alternaPiernas?: boolean;
  /** Escalones de peso total de la kettlebell (kg), en orden. */
  escalones?: number[];
  /** Escalones de tiempo (s) para ejercicios que progresan por tiempo. */
  escalonesTiempo?: number[];
  /** Peso al que se pasa al terminar los escalones de tiempo. */
  pesoTrasTiempo?: number;
  progresion: ProgressionKind;
  /**
   * Repeticiones de la serie de evaluación: cuando se cumplen las condiciones
   * normales de subida, la última serie se hace al máximo y hay que llegar a
   * este número antes de saltar de peso.
   */
  repsEvaluacion?: number;
  /** Nombres de las poses de figures/poses.ts. */
  figuras: string[];
  tecnica: Technique;
}

export interface SetPrescription {
  ejercicio: string;
  series: number;
  /** Repeticiones (o mínimo del rango). */
  reps?: number;
  /** Máximo del rango, si es un rango. */
  repsMax?: number;
  /** Para ejercicios por tiempo. */
  segundos?: number;
  /** Descanso en segundos: [mínimo, máximo]. */
  descanso: [number, number];
}

export type StrengthBlock =
  | { tipo: 'normal'; item: SetPrescription }
  | { tipo: 'superserie'; items: SetPrescription[]; descanso: [number, number] };

export interface GuidedItem {
  nombre: string;
  segundos: number;
  porLado?: boolean;
  indicacion?: string;
}

export interface Tanda {
  nombre: string;
  items: { ejercicio: string; reps: number }[];
}

interface SessionBase {
  id: SessionId;
  nombre: string;
  subtitulo: string;
  opcional?: boolean;
  calentamiento: boolean;
  enfriamiento: boolean;
  /** Aviso visible en la tarjeta de la sesión. */
  aviso?: string;
}

export interface StrengthSession extends SessionBase {
  tipo: 'fuerza';
  bloques: StrengthBlock[];
  nota?: string;
}

export interface ConditioningSession extends SessionBase {
  tipo: 'acondicionamiento';
  minutos: number;
  /** Ejercicio cuyo peso actual se monta para toda la sesión. */
  pesoDe: string;
  tandas: [Tanda, Tanda];
  cierre?: {
    rondasMin: number;
    rondasMax: number;
    items: { ejercicio: string; reps?: number; segundos?: number }[];
    descanso: number;
    aviso?: string;
  };
}

export interface MobilitySession extends SessionBase {
  tipo: 'movilidad';
  items: GuidedItem[];
}

export type Session = StrengthSession | ConditioningSession | MobilitySession;

export interface CycleWeek {
  semana: number;
  enfoque: string;
  detalle: string;
  descarga?: boolean;
  /** En esta semana se pueden sugerir subidas de peso. */
  subidas?: boolean;
}

export interface Plan {
  inicio: string; // YYYY-MM-DD, debe ser lunes
  equipo: {
    base: number;
    discos: { kg: number; cantidad: number }[];
  };
  /** 0 = domingo ... 6 = sábado */
  semanaTipo: Record<number, DayPlan>;
  metaSemanal: number;
  ciclo: CycleWeek[];
  /** Descarga: series que se quitan en fuerza y % de peso en la Sesión C. */
  descarga: { seriesMenos: number; pesoMenosPct: number };
  /** Segundos por tanda en la Sesión C, del más lento al más rápido. */
  intervalosC: number[];
  /** Escaladores por ronda en la Sesión C, en orden. */
  escaladoresC: number[];
  calentamiento: GuidedItem[];
  enfriamiento: GuidedItem[];
  ejercicios: Record<string, Exercise>;
  sesiones: Record<SessionId, Session>;
}

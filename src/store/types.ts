import type { DayPlan, SessionId } from '../data/types';

export interface Settings {
  tema: 'oscuro' | 'claro';
  semana: Record<number, DayPlan>;
  cierreC: boolean;
  descargaActiva: boolean;
  /** Ya no se usa; se conserva para no perder la configuración guardada. */
  swing: boolean;
  sonido: boolean;
  volumen: number; // 0..1
  vibracion: boolean;
  voz: boolean;
  /** Resultado de la prueba de audio con música de fondo. */
  audioPrueba: 'ok' | 'fallo' | null;
}

export type SuggestionKind = 'peso' | 'bajar' | 'tiempo' | 'evaluacion' | 'intervalo' | 'flexiones' | 'escaladores';

export interface Suggestion {
  id: string;
  /** Id del ejercicio, o 'sesionC' para el intervalo y las flexiones de la Sesión C. */
  ejercicio: string;
  tipo: SuggestionKind;
  mensaje: string;
  detalle?: string;
  desde: number;
  hasta: number;
  /** Para 'peso' del bottoms-up: tiempo al que se vuelve. */
  tiempo?: number;
  creada: string;
}

export interface Medida {
  fecha: string;
  pesoKg?: number;
  cinturaCm?: number;
}

/** Registro de una serie. */
export interface SetLog {
  ejercicio: string;
  serie: number;
  peso: number | null;
  objetivo: { reps?: number; repsMax?: number; segundos?: number };
  reps?: number;
  segundos?: number;
  /** Repeticiones en reserva: 0, 1, 2, 3 o 4 (= 4 o más). null si no se registró. */
  rir: number | null;
  dolor: boolean;
  dolorLumbar?: boolean;
  /** Serie de evaluación al máximo (press). */
  evaluacion?: boolean;
  bloque: 'principal' | 'cierre';
}

export interface IntervalLog {
  segundos: number;
  rondas: number;
  fallidas: number[];
  peso: number;
  flexionesExtra: number;
  aireDeSobra?: boolean;
  /** Repeticiones en reserva en los thrusters (se pregunta a 60 s). */
  rirThruster?: number;
  /** Lo que se hizo en cada tanda. Falta en las sesiones del plan anterior. */
  tandas?: string[];
}

export type Aviso = 'articular' | 'lumbar';

export interface SessionRecord {
  id: string;
  fecha: string;
  sesion: SessionId;
  completada: boolean;
  inicio?: number;
  fin?: number;
  semanaCiclo?: number;
  descarga?: boolean;
  series?: SetLog[];
  intervalo?: IntervalLog;
  avisos?: Aviso[];
  /** Ya se aplicaron las reglas de progresión a esta sesión. */
  evaluada?: boolean;
}

export interface AppState {
  /** 1: plan original. 2: bisagra solo en la Sesión B. Ver store/migrate.ts. */
  version: 2;
  /** Peso actual por ejercicio (kg). Si falta, se usa el primer escalón. */
  pesos: Record<string, number>;
  /** Tiempo actual por ejercicio (s) para los que progresan por tiempo. */
  tiempos: Record<string, number>;
  /** Índice en PLAN.intervalosC. */
  intervaloC: number;
  /** Flexiones extra por ronda en la Sesión C. */
  flexionesExtraC: number;
  /** Índice en PLAN.escaladoresC. */
  escaladoresC: number;
  /** Ejercicios cuya próxima sesión lleva serie de evaluación. */
  evaluacion: Record<string, boolean>;
  /** Logros que ya se celebraron. */
  logrosVistos: string[];
  sugerencias: Suggestion[];
  medidas: Medida[];
}

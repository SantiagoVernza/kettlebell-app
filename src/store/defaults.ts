import { PLAN } from '../data/plan';
import type { AppState, Settings } from './types';

export function defaultSettings(): Settings {
  return {
    tema: 'oscuro',
    semana: { ...PLAN.semanaTipo },
    cierreC: true,
    descargaActiva: true,
    swing: false,
    sonido: true,
    volumen: 0.8,
    vibracion: true,
    voz: false,
    audioPrueba: null,
  };
}

export function defaultState(): AppState {
  return {
    version: 2,
    pesos: {},
    tiempos: {},
    intervaloC: 0,
    flexionesExtraC: 0,
    escaladoresC: 0,
    evaluacion: {},
    logrosVistos: [],
    sugerencias: [],
    medidas: [],
  };
}

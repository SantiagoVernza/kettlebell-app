// Migración de datos entre versiones del plan. Lógica sin navegador, para poder probarla.
//
// Reglas:
//  - Solo se escribe `kb.state` (una única escritura). El historial y la configuración no se tocan.
//  - Antes de migrar se guarda y se comprueba una copia completa en `kb.backup_pre_v2`.
//  - Es idempotente: con el estado ya en la versión actual no hace nada.
//  - Si algo falla, se restaura el texto original de `kb.state`.
import { defaultState } from './defaults';
import type { AppState, SessionRecord } from './types';

export const STATE_VERSION = 2 as const;

export const K_SETTINGS = 'kb.settings';
export const K_STATE = 'kb.state';
export const K_HIST = 'kb.historial';
export const K_RUN = 'kb.run';
export const K_BACKUP_V2 = 'kb.backup_pre_v2';
export const PRE_V2_FILE = 'kettlebell-copia-antes-del-plan-nuevo.json';

/** Almacenes que usa la app; en las pruebas se reemplazan por versiones en memoria. */
export interface Stores {
  /** localStorage */
  local: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  /** IndexedDB (idb-keyval) */
  idbGet: (key: string) => Promise<unknown>;
  idbSet: (key: string, value: unknown) => Promise<void>;
}

/** Copia previa a la migración: textos originales de localStorage y el historial tal cual. */
export interface PreV2Backup {
  creado: string;
  settings: string | null;
  state: string | null;
  run: string | null;
  historial: SessionRecord[];
}

export type MigrationCode = 'lectura' | 'respaldo' | 'migracion';

/** `code` indica en qué paso falló. En ningún caso quedan datos a medias. */
export class MigrationError extends Error {
  code: MigrationCode;
  constructor(code: MigrationCode, message: string) {
    super(message);
    this.code = code;
  }
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x != null && !Array.isArray(x);
}

/** Pasa el estado de la versión 1 a la 2: solo agrega campos; todo lo anterior queda igual. */
export function migrateState(old: Record<string, unknown>): AppState {
  if (typeof old.version === 'number' && old.version >= STATE_VERSION) return { ...defaultState(), ...(old as Partial<AppState>) };
  const base = defaultState();
  return { ...base, ...(old as Partial<AppState>), version: STATE_VERSION, escaladoresC: base.escaladoresC };
}

function parseObj(raw: string | null, que: string): Record<string, unknown> | null {
  if (raw == null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    v = undefined;
  }
  if (!isObj(v)) throw new MigrationError('lectura', `No se pudo leer ${que}.`);
  return v;
}

/** Lee el historial. Un fallo de lectura es un error, nunca un historial vacío. */
export async function readHistorial(s: Stores): Promise<SessionRecord[]> {
  let h: unknown;
  try {
    h = await s.idbGet(K_HIST);
  } catch {
    throw new MigrationError('lectura', 'No se pudo leer el historial.');
  }
  if (h === undefined) return [];
  if (!Array.isArray(h)) throw new MigrationError('lectura', 'El historial tiene un formato inesperado.');
  return h as SessionRecord[];
}

export interface LoadedData {
  settings: Record<string, unknown> | null;
  state: AppState;
  historial: SessionRecord[];
  migrado: boolean;
}

/** Lee todos los datos y, si vienen de la versión 1, los respalda y los migra. */
export async function loadAndMigrate(s: Stores, now = new Date()): Promise<LoadedData> {
  const rawState = s.local.getItem(K_STATE);
  const rawSettings = s.local.getItem(K_SETTINGS);
  const settings = parseObj(rawSettings, 'la configuración');
  const old = parseObj(rawState, 'el estado del plan');
  const historial = await readHistorial(s);

  if (old && typeof old.version === 'number' && old.version >= STATE_VERSION) {
    return { settings, state: migrateState(old), historial, migrado: false };
  }
  if (!old && !rawSettings && historial.length === 0) {
    // Instalación nueva: no hay nada que migrar.
    const state = defaultState();
    s.local.setItem(K_STATE, JSON.stringify(state));
    return { settings, state, historial, migrado: false };
  }

  // 1. Copia completa, comprobada. Si ya existe una (por un intento anterior), no se sobrescribe.
  try {
    if ((await s.idbGet(K_BACKUP_V2)) === undefined) {
      const copia: PreV2Backup = {
        creado: now.toISOString(),
        settings: rawSettings,
        state: rawState,
        run: s.local.getItem(K_RUN),
        historial,
      };
      await s.idbSet(K_BACKUP_V2, copia);
    }
    const leida = (await s.idbGet(K_BACKUP_V2)) as PreV2Backup | undefined;
    if (!leida || !Array.isArray(leida.historial)) throw new Error('copia incompleta');
  } catch {
    throw new MigrationError('respaldo', 'No se pudo guardar la copia de seguridad. No se cambió nada.');
  }

  // 2. Una sola escritura. 3. Comprobación. Si algo falla, vuelve el texto original.
  try {
    const state = migrateState(old ?? {});
    const texto = JSON.stringify(state);
    s.local.setItem(K_STATE, texto);
    if (s.local.getItem(K_STATE) !== texto) throw new Error('el estado no quedó guardado');
    const despues = await readHistorial(s);
    if (JSON.stringify(despues) !== JSON.stringify(historial)) throw new Error('el historial cambió');
    return { settings, state, historial, migrado: true };
  } catch {
    if (rawState == null) s.local.removeItem(K_STATE);
    else s.local.setItem(K_STATE, rawState);
    throw new MigrationError('migracion', 'No se pudo actualizar el plan. Tus datos quedaron como estaban.');
  }
}

/** Convierte la copia en un respaldo del formato de siempre, que "Importar respaldo" acepta. */
export function backupJson(b: PreV2Backup): string {
  const leer = (raw: string | null): unknown => {
    if (raw == null) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return { textoOriginal: raw };
    }
  };
  return JSON.stringify(
    { app: 'kettlebell', version: 1, exportado: b.creado, settings: leer(b.settings), state: leer(b.state), historial: b.historial },
    null,
    2,
  );
}

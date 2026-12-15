// Respaldo en JSON: exportar e importar todos los datos.
import type { AppState, SessionRecord, Settings } from './types';
import { defaultSettings } from './defaults';
import { STATE_VERSION, migrateState } from './migrate';

export interface Backup {
  app: 'kettlebell';
  /** Versión de los datos. Los respaldos de la 1 se migran al importarlos. */
  version: 2;
  exportado: string;
  settings: Settings;
  state: AppState;
  historial: SessionRecord[];
}

export function makeBackup(settings: Settings, state: AppState, historial: SessionRecord[], now = new Date()): Backup {
  return { app: 'kettlebell', version: STATE_VERSION, exportado: now.toISOString(), settings, state, historial };
}

export class BackupError extends Error {}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x != null && !Array.isArray(x);
}

/** Valida un respaldo y lo completa con los valores por defecto que falten. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('El archivo no es un JSON válido.');
  }
  if (!isObj(data) || data.app !== 'kettlebell') throw new BackupError('Este archivo no es un respaldo de esta app.');
  if (data.version !== 1 && data.version !== STATE_VERSION) throw new BackupError(`Versión de respaldo no compatible (${String(data.version)}).`);
  if (!isObj(data.settings) || !isObj(data.state) || !Array.isArray(data.historial)) {
    throw new BackupError('Al respaldo le faltan datos (configuración, estado o historial).');
  }
  const historial = data.historial.filter(
    (r): r is SessionRecord => isObj(r) && typeof r.id === 'string' && typeof r.fecha === 'string' && typeof r.sesion === 'string',
  );
  if (historial.length !== data.historial.length) throw new BackupError('Hay sesiones dañadas en el historial.');
  return {
    app: 'kettlebell',
    version: STATE_VERSION,
    exportado: typeof data.exportado === 'string' ? data.exportado : '',
    settings: { ...defaultSettings(), ...(data.settings as Partial<Settings>) },
    state: migrateState(data.state),
    historial,
  };
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `kettlebell-respaldo-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

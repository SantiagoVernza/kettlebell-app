// Almacenamiento local: configuración y estado en localStorage, historial en IndexedDB.
import { useEffect, useState } from 'preact/hooks';
import { del, get, set } from 'idb-keyval';
import type { AppState, SessionRecord, Settings } from './types';
import { defaultSettings, defaultState } from './defaults';
import {
  K_BACKUP_V2, K_HIST, K_RUN, K_SETTINGS, K_STATE, loadAndMigrate, readHistorial, type PreV2Backup, type Stores,
} from './migrate';


export interface Snapshot {
  settings: Settings;
  state: AppState;
  historial: SessionRecord[];
}

let snap: Snapshot = { settings: defaultSettings(), state: defaultState(), historial: [] };
const listeners = new Set<() => void>();

const stores: Stores = {
  local: localStorage,
  idbGet: (k) => get(k),
  idbSet: (k, v) => set(k, v),
};

/**
 * Carga los datos (y los migra si vienen de una versión anterior).
 * Si algo no se puede leer lanza MigrationError: la app no debe arrancar con datos
 * vacíos, porque la siguiente sesión sobrescribiría el historial.
 */
export async function initStore(): Promise<void> {
  const d = await loadAndMigrate(stores);
  snap = {
    settings: { ...defaultSettings(), ...(d.settings as Partial<Settings> | null) },
    state: d.state,
    historial: d.historial,
  };
}

/** Copia guardada antes de actualizar el plan, si existe. */
export async function getPreV2Backup(): Promise<PreV2Backup | undefined> {
  return get<PreV2Backup>(K_BACKUP_V2);
}

export async function deletePreV2Backup(): Promise<void> {
  await del(K_BACKUP_V2);
}

/** Datos sin interpretar, para poder descargarlos aunque la app no arranque. */
export async function rawBackup(): Promise<PreV2Backup> {
  return {
    creado: new Date().toISOString(),
    settings: localStorage.getItem(K_SETTINGS),
    state: localStorage.getItem(K_STATE),
    run: localStorage.getItem(K_RUN),
    historial: await readHistorial(stores),
  };
}

function emit() {
  listeners.forEach((l) => l());
}

export function getSnapshot(): Snapshot {
  return snap;
}

export function updateSettings(patch: Partial<Settings>) {
  snap = { ...snap, settings: { ...snap.settings, ...patch } };
  localStorage.setItem(K_SETTINGS, JSON.stringify(snap.settings));
  emit();
}

export function updateState(fn: (s: AppState) => AppState) {
  snap = { ...snap, state: fn(snap.state) };
  localStorage.setItem(K_STATE, JSON.stringify(snap.state));
  emit();
}

export async function addRecord(r: SessionRecord) {
  snap = { ...snap, historial: [...snap.historial, r] };
  emit();
  await set(K_HIST, snap.historial);
}

export function useStore(): Snapshot {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return snap;
}

export async function updateRecord(id: string, patch: Partial<SessionRecord>) {
  snap = { ...snap, historial: snap.historial.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
  emit();
  await set(K_HIST, snap.historial);
}

export async function replaceHistorial(historial: SessionRecord[]) {
  snap = { ...snap, historial };
  emit();
  await set(K_HIST, historial);
}

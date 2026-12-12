// Almacenamiento local: configuración y estado en localStorage, historial en IndexedDB.
import { useEffect, useState } from 'preact/hooks';
import { get, set } from 'idb-keyval';
import type { AppState, SessionRecord, Settings } from './types';
import { defaultSettings, defaultState } from './defaults';

const K_SETTINGS = 'kb.settings';
const K_STATE = 'kb.state';
const K_HIST = 'kb.historial';

export interface Snapshot {
  settings: Settings;
  state: AppState;
  historial: SessionRecord[];
}

let snap: Snapshot = { settings: defaultSettings(), state: defaultState(), historial: [] };
const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export async function initStore(): Promise<void> {
  const settings = read(K_SETTINGS, defaultSettings());
  const state = read(K_STATE, defaultState());
  let historial: SessionRecord[] = [];
  try {
    historial = (await get<SessionRecord[]>(K_HIST)) ?? [];
  } catch {
    historial = [];
  }
  snap = { settings, state, historial };
  if (!localStorage.getItem(K_STATE)) localStorage.setItem(K_STATE, JSON.stringify(state));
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

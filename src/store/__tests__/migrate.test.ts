// Pruebas de la migración de datos de la versión 1 a la 2.
// Para probar un respaldo real sin copiarlo al repositorio:
//   KB_RESPALDO=/ruta/al/respaldo.json npm test
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAN } from '../../data/plan';
import { computeAchievements } from '../../engine/achievements';
import { evaluarSesion } from '../../engine/progression';
import { exerciseHistory, loggedExercises } from '../../engine/series';
import { racha, sesionesSemana } from '../../engine/stats';
import { buildSessionView } from '../../engine/today';
import { parseBackup } from '../backup';
import { defaultSettings, defaultState } from '../defaults';
import {
  K_BACKUP_V2, K_HIST, K_RUN, K_SETTINGS, K_STATE, MigrationError, backupJson, loadAndMigrate, type PreV2Backup, type Stores,
} from '../migrate';
import type { Medida, SessionRecord, SetLog, Settings } from '../types';

// ---------- Datos con el formato de la versión 1 ----------
const s = (ejercicio: string, peso: number | null, reps: number, rir: number | null, extra: Partial<SetLog> = {}) =>
  [1, 2, 3].map((serie) => ({
    ejercicio, serie, peso, objetivo: { reps }, reps, rir, dolor: false, bloque: 'principal' as const, ...extra,
  }));
const t = (ejercicio: string, peso: number | null, segundos: number, rir: number) =>
  [1, 2, 3].map((serie) => ({
    ejercicio, serie, peso, objetivo: { segundos }, segundos, rir, dolor: false, bloque: 'principal' as const,
  }));
const r = (fecha: string, sesion: SessionRecord['sesion'], extra: object) => ({
  id: `${fecha}-${sesion}-1`, fecha, sesion, completada: true, inicio: Date.parse(`${fecha}T11:00:00Z`),
  fin: Date.parse(`${fecha}T11:45:00Z`), semanaCiclo: 1, descarga: false, series: [], avisos: [], evaluada: true, ...extra,
});
const sesA = (fecha: string, extra: object = {}) =>
  r(fecha, 'A', {
    series: [
      ...s('goblet', 16, 10, 3), ...s('pesoMuerto', 18, 10, 2), ...s('flexiones', null, 9, 1), ...s('remo', 12, 10, 3, { dolor: true }),
      ...t('plancha', null, 30, 3), ...s('curl', 12, 15, 2), ...s('triceps', 12, 12, null),
    ],
    avisos: ['articular'],
    ...extra,
  });
const iv = (segundos: number, rondas: number, fallidas: number[] = []) => ({
  intervalo: { segundos, rondas, fallidas, peso: 16, flexionesExtra: 0 },
});

const HISTORIAL_V1 = [
  r('2026-12-12', 'CL', iv(90, 6)),
  sesA('2026-12-14'),
  r('2026-12-15', 'C', iv(90, 13, [12])),
  r('2026-12-16', 'B', {
    series: [...s('rumano', 12, 10, 2, { dolorLumbar: true }), ...s('press', 12, 8, 3), ...t('bottomsUp', 12, 20, 2), ...s('puente', 12, 12, 4)],
    avisos: ['lumbar'],
  }),
  r('2026-12-17', 'M', {}),
  sesA('2026-12-18'),
  r('2026-12-22', 'C', iv(75, 16)),
  sesA('2026-12-25', { completada: false, evaluada: false }),
];
const STATE_V1 = {
  version: 1,
  pesos: { goblet: 18, pesoMuerto: 18, sesionC: 16, curl: 13 },
  tiempos: { plancha: 45 },
  intervaloC: 1,
  flexionesExtraC: 2,
  evaluacion: { press: true },
  logrosVistos: ['primera', 'semana1'],
  sugerencias: [
    { id: 'peso-1', ejercicio: 'pesoMuerto', tipo: 'peso', mensaje: 'Sube peso muerto', desde: 18, hasta: 20, creada: '2026-12-25' },
    { id: 'peso-2', ejercicio: 'remo', tipo: 'peso', mensaje: 'Sube remo', desde: 12, hasta: 14, creada: '2026-12-25' },
  ],
  medidas: [{ fecha: '2026-12-12', pesoKg: 90.5, cinturaCm: 100 }, { fecha: '2026-12-19', pesoKg: 89.9 }],
};
const SETTINGS_V1 = { ...defaultSettings(), sonido: false, volumen: 0.35, voz: true, semana: { ...PLAN.semanaTipo, 6: 'descanso' } };

// ---------- Teléfono simulado ----------
function telefono(datos: Record<string, string>, historial?: unknown) {
  const local = new Map(Object.entries(datos));
  const idb = new Map<string, string>();
  if (historial !== undefined) idb.set(K_HIST, JSON.stringify(historial));
  const escrituras: string[] = [];
  const stores: Stores = {
    local: {
      getItem: (k) => local.get(k) ?? null,
      setItem: (k, v) => void (escrituras.push(k), local.set(k, v)),
      removeItem: (k) => void local.delete(k),
    },
    idbGet: async (k) => (idb.has(k) ? JSON.parse(idb.get(k)!) : undefined),
    idbSet: async (k, v) => void (escrituras.push(k), idb.set(k, JSON.stringify(v))),
  };
  return { local, idb, stores, escrituras };
}
const v1 = () =>
  telefono(
    { [K_STATE]: JSON.stringify(STATE_V1), [K_SETTINGS]: JSON.stringify(SETTINGS_V1), [K_RUN]: '{"sessionId":"A"}' },
    HISTORIAL_V1,
  );

/** Todo lo que se calcula a partir de los datos y el usuario ve en pantalla. */
function derivados(settings: Settings, historial: SessionRecord[], medidas: Medida[]) {
  const hoy = historial[historial.length - 1]?.fecha ?? '2026-12-15';
  const hechos = historial.filter((h) => h.completada);
  return {
    racha: racha(settings.semana, hechos, hoy),
    semana: sesionesSemana(hechos, hoy),
    logros: computeAchievements(PLAN, historial, medidas).map((l) => [l.id, l.fecha]),
    graficas: loggedExercises(historial).map((e) => [e, exerciseHistory(historial, e)]),
  };
}

/** Comprobaciones que valen para cualquier conjunto de datos de la versión 1. */
async function comprobar(settings: object, state: Record<string, unknown>, historial: unknown[]) {
  const tel = telefono({ [K_STATE]: JSON.stringify(state), [K_SETTINGS]: JSON.stringify(settings) }, historial);
  const histAntes = tel.idb.get(K_HIST);
  const setAntes = tel.local.get(K_SETTINGS);

  const d = await loadAndMigrate(tel.stores);
  expect(d.migrado).toBe(true);

  // Historial y configuración: idénticos byte a byte, y nunca se escriben.
  expect(tel.idb.get(K_HIST)).toBe(histAntes);
  expect(tel.local.get(K_SETTINGS)).toBe(setAntes);
  expect(tel.escrituras).toEqual([K_BACKUP_V2, K_STATE]);
  expect(d.historial).toEqual(historial);

  // Estado: cada campo anterior sigue igual; solo cambian la versión y el campo nuevo.
  const guardado = JSON.parse(tel.local.get(K_STATE)!);
  expect(guardado).toEqual({ ...state, version: 2, escaladoresC: 0 });

  // Racha, logros y gráficas dan lo mismo.
  const st = settings as Settings;
  const medidas = state.medidas as Medida[];
  expect(derivados(st, d.historial, d.state.medidas)).toEqual(derivados(st, historial as SessionRecord[], medidas));

  // Idempotente.
  const foto = [JSON.stringify([...tel.local]), JSON.stringify([...tel.idb])];
  const otra = await loadAndMigrate(tel.stores);
  expect(otra.migrado).toBe(false);
  expect([JSON.stringify([...tel.local]), JSON.stringify([...tel.idb])]).toEqual(foto);

  // La copia previa se puede descargar y volver a importar sin pérdidas.
  const json = backupJson(JSON.parse(tel.idb.get(K_BACKUP_V2)!) as PreV2Backup);
  expect(JSON.parse(json)).toMatchObject({ app: 'kettlebell', version: 1, settings, state, historial });
  const importado = parseBackup(json);
  expect(importado.historial).toEqual(historial);
  expect(importado.state).toEqual(guardado);

  // El plan nuevo queda activo.
  const ver = (id: 'A' | 'C' | 'CL') => buildSessionView(PLAN, id, d.state, st, false);
  expect(ver('A').ejercicios.map((e) => e.ejercicio)).toEqual(['goblet', 'pressSuelo', 'flexiones', 'remo', 'plancha', 'curl', 'triceps']);
  expect(ver('C').acondicionamiento!.tandas.map((x) => x.items.map((i) => i.ejercicio))).toEqual([['thruster'], ['flexiones', 'escaladores']]);
  expect(ver('C').acondicionamiento).toMatchObject({ peso: 14, intervalo: PLAN.intervalosC[state.intervaloC as number] });
  expect(ver('CL').acondicionamiento!.tandas[0].items[0]).toMatchObject({ ejercicio: 'thruster', reps: 6 });
  return d;
}

describe('migración de la versión 1 a la 2', () => {
  it('conserva historial, configuración, estado, racha, logros y gráficas, y activa el plan nuevo', async () => {
    const d = await comprobar(SETTINGS_V1, STATE_V1, HISTORIAL_V1);
    expect(d.state.pesos).toEqual(STATE_V1.pesos);
    expect(d.state.sugerencias).toEqual(STATE_V1.sugerencias);
    expect(d.state.intervaloC).toBe(1);
    expect(d.state.flexionesExtraC).toBe(2);
  });

  it('el peso muerto queda inactivo pero visible en el historial y las gráficas', async () => {
    const d = await loadAndMigrate(v1().stores);
    expect(PLAN.ejercicios.pesoMuerto).toMatchObject({ inactivo: true, nombre: 'Peso muerto con kettlebell' });
    expect(loggedExercises(d.historial)).toContain('pesoMuerto');
    expect(exerciseHistory(d.historial, 'pesoMuerto')).toHaveLength(3);
  });

  it('las sesiones seguidas cumpliendo se siguen contando a través del cambio', async () => {
    const d = await loadAndMigrate(v1().stores);
    const nueva = { ...sesA('2027-01-01', { evaluada: false }), series: s('goblet', 16, 10, 2) } as SessionRecord;
    const res = evaluarSesion(nueva, {
      plan: PLAN, state: { ...d.state, pesos: {} }, historial: [...d.historial, nueva], permitirPeso: true, hoy: nueva.fecha,
    });
    expect(res.nuevas.map((x) => x.ejercicio)).toEqual(['goblet']);
  });

  it('la sesión en curso no se toca y queda en la copia', async () => {
    const tel = v1();
    await loadAndMigrate(tel.stores);
    expect(tel.local.get(K_RUN)).toBe('{"sessionId":"A"}');
    expect(JSON.parse(tel.idb.get(K_BACKUP_V2)!).run).toBe('{"sessionId":"A"}');
  });

  it('una instalación nueva no migra ni crea copia', async () => {
    const tel = telefono({});
    const d = await loadAndMigrate(tel.stores);
    expect(d).toMatchObject({ migrado: false, historial: [], state: defaultState() });
    expect(tel.idb.has(K_BACKUP_V2)).toBe(false);
  });

  it('si falta el estado pero hay historial, se respalda y el historial se conserva', async () => {
    const tel = telefono({}, HISTORIAL_V1);
    const d = await loadAndMigrate(tel.stores);
    expect(d.migrado).toBe(true);
    expect(d.historial).toEqual(HISTORIAL_V1);
    expect(tel.idb.has(K_BACKUP_V2)).toBe(true);
  });
});

describe('fallos durante la migración', () => {
  async function falla(tel: ReturnType<typeof telefono>, code: string) {
    const antes = [tel.local.get(K_STATE), tel.local.get(K_SETTINGS), tel.idb.get(K_HIST)];
    const e = await loadAndMigrate(tel.stores).then(() => null, (x) => x);
    expect(e).toBeInstanceOf(MigrationError);
    expect(e.code).toBe(code);
    expect([tel.local.get(K_STATE), tel.local.get(K_SETTINGS), tel.idb.get(K_HIST)]).toEqual(antes);
  }

  it('historial ilegible: se detiene sin escribir nada (no lo trata como vacío)', async () => {
    const tel = v1();
    tel.stores.idbGet = async () => { throw new Error('IndexedDB'); };
    await falla(tel, 'lectura');
    expect(tel.escrituras).toEqual([]);
  });
  it('estado dañado: se detiene sin escribir nada', async () => {
    const tel = v1();
    tel.local.set(K_STATE, '{"version":1,');
    await falla(tel, 'lectura');
    expect(tel.escrituras).toEqual([]);
  });
  it('sin espacio para la copia: no migra', async () => {
    const tel = v1();
    tel.stores.idbSet = async () => { throw new Error('QuotaExceeded'); };
    await falla(tel, 'respaldo');
    expect(tel.escrituras).toEqual([]);
  });
  it('el estado queda mal escrito: se restaura, y al reintentar funciona', async () => {
    const tel = v1();
    const bien = tel.stores.local.setItem;
    let n = 0;
    tel.stores.local.setItem = (k, v) => bien(k, n++ === 0 ? v.slice(0, 10) : v);
    await falla(tel, 'migracion');
    const copia = tel.idb.get(K_BACKUP_V2);
    const d = await loadAndMigrate(tel.stores);
    expect(d.migrado).toBe(true);
    expect(d.state.pesos).toEqual(STATE_V1.pesos);
    expect(tel.idb.get(K_BACKUP_V2)).toBe(copia);
  });
});

const ruta = process.env.KB_RESPALDO;
describe.skipIf(!ruta)('respaldo real (KB_RESPALDO)', () => {
  it('no se pierde ni cambia nada al migrarlo', async () => {
    const b = JSON.parse(readFileSync(ruta!, 'utf8'));
    expect(b).toMatchObject({ app: 'kettlebell', version: 1 });
    const d = await comprobar(b.settings, b.state, b.historial);
    const series = (h: SessionRecord[]) => h.reduce((n, x) => n + (x.series?.length ?? 0), 0);
    console.log(`Respaldo real: ${d.historial.length} sesiones, ${series(d.historial)} series, ${d.state.medidas.length} medidas. Todo igual.`);
  });
});

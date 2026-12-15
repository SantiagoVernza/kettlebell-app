import { describe, expect, it } from 'vitest';
import { PLAN } from '../../data/plan';
import { computeAchievements, semanasCumplidas } from '../achievements';
import { exerciseHistory, medidaSeries, niceTicks } from '../series';
import { BackupError, makeBackup, parseBackup } from '../../store/backup';
import { defaultSettings, defaultState } from '../../store/defaults';
import type { SessionRecord, SetLog } from '../../store/types';

let n = 0;
const rec = (fecha: string, sesion: SessionRecord['sesion'], extra: Partial<SessionRecord> = {}): SessionRecord => ({
  id: `r${++n}`, fecha, sesion, completada: true, fin: n, ...extra,
});
const log = (ejercicio: string, peso: number | null, reps: number | undefined, segundos?: number): SetLog => ({
  ejercicio, serie: 1, peso, objetivo: {}, reps, segundos, rir: 2, dolor: false, bloque: 'principal',
});
const logro = (a: ReturnType<typeof computeAchievements>, id: string) => a.find((x) => x.id === id)!.fecha;

describe('logros', () => {
  it('primera sesión y primera semana completa (4 de A/B/C)', () => {
    const h = [rec('2026-12-14', 'A'), rec('2026-12-15', 'C'), rec('2026-12-16', 'B'), rec('2026-12-17', 'M'), rec('2026-12-18', 'A')];
    const a = computeAchievements(PLAN, h, []);
    expect(logro(a, 'primera')).toBe('2026-12-14');
    expect(logro(a, 'semana1')).toBe('2026-12-18');
  });
  it('la movilidad no cuenta para la meta semanal', () => {
    const h = [rec('2026-12-14', 'A'), rec('2026-12-15', 'C'), rec('2026-12-16', 'B'), rec('2026-12-17', 'M')];
    expect(logro(computeAchievements(PLAN, h, []), 'semana1')).toBeNull();
  });
  it('cuatro semanas seguidas, y una semana floja reinicia la cuenta', () => {
    const semana = (lunes: string) => [0, 1, 2, 4].map((d) => {
      const f = new Date(lunes + 'T12:00:00');
      f.setDate(f.getDate() + d);
      return rec(f.toISOString().slice(0, 10), 'A');
    });
    const h = [...semana('2026-12-14'), ...semana('2026-12-21'), ...semana('2027-01-04'), ...semana('2027-01-11'), ...semana('2027-01-18')];
    expect(semanasCumplidas(PLAN, h)).toHaveLength(5);
    expect(logro(computeAchievements(PLAN, h, []), 'semanas4')).toBeNull();
    h.push(...semana('2027-01-25'));
    expect(logro(computeAchievements(PLAN, h, []), 'semanas4')).toBe('2027-01-29');
  });
  it('primer salto de peso y EMOM de 60 s', () => {
    const h = [
      rec('2026-12-14', 'A', { series: [log('goblet', 16, 10)] }),
      rec('2027-01-04', 'A', { series: [log('goblet', 18, 10)] }),
      rec('2027-02-02', 'C', { intervalo: { segundos: 60, rondas: 20, fallidas: [3], peso: 14, flexionesExtra: 0 } }),
      rec('2027-02-09', 'C', { intervalo: { segundos: 60, rondas: 20, fallidas: [], peso: 14, flexionesExtra: 0 } }),
    ];
    const a = computeAchievements(PLAN, h, []);
    expect(logro(a, 'salto')).toBe('2027-01-04');
    expect(logro(a, 'emom')).toBe('2027-02-09');
  });
  it('kilos menos desde el primer registro de peso', () => {
    const a = computeAchievements(PLAN, [], [
      { fecha: '2026-12-11', pesoKg: 85 },
      { fecha: '2026-12-21', pesoKg: 83.5 },
      { fecha: '2027-01-04', pesoKg: 82.8 },
    ]);
    expect(logro(a, 'menos2')).toBe('2027-01-04');
    expect(logro(a, 'menos5')).toBeNull();
  });
  it('sesiones incompletas no cuentan', () => {
    expect(logro(computeAchievements(PLAN, [rec('2026-12-14', 'A', { completada: false })], []), 'primera')).toBeNull();
  });
});

describe('series para gráficas', () => {
  it('historial por ejercicio: peso, total y mejor serie', () => {
    const h = [rec('2026-12-14', 'A', { series: [log('goblet', 16, 10), log('goblet', 16, 9), log('remo', 12, 10)] })];
    expect(exerciseHistory(h, 'goblet')).toEqual([{ fecha: '2026-12-14', peso: 16, total: 19, mejor: 10, series: 2 }]);
  });
  it('ejercicios por tiempo usan segundos', () => {
    const h = [rec('2026-12-14', 'A', { series: [log('plancha', null, undefined, 30), log('plancha', null, undefined, 25)] })];
    expect(exerciseHistory(h, 'plancha')[0]).toMatchObject({ peso: null, total: 55, mejor: 30 });
  });
  it('medidas ordenadas por fecha, solo las que tienen el campo', () => {
    expect(medidaSeries([{ fecha: '2027-01-02', pesoKg: 84 }, { fecha: '2026-12-11', pesoKg: 85 }, { fecha: '2026-12-20', cinturaCm: 110 }], 'pesoKg'))
      .toEqual([{ fecha: '2026-12-11', y: 85 }, { fecha: '2027-01-02', y: 84 }]);
  });
  it('ticks redondos que cubren el rango', () => {
    const t = niceTicks(93.4, 97.2);
    expect(t[0]).toBeLessThanOrEqual(93.4);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(97.2);
    expect(t).toEqual([92, 94, 96, 98]);
    expect(niceTicks(16, 16).length).toBeGreaterThan(1);
  });
});

describe('respaldo JSON', () => {
  it('exportar e importar devuelve los mismos datos', () => {
    const h = [rec('2026-12-14', 'A', { series: [log('goblet', 16, 10)] })];
    const state = { ...defaultState(), pesos: { goblet: 18 } };
    const b = makeBackup(defaultSettings(), state, h, new Date('2026-12-20T10:00:00Z'));
    const back = parseBackup(JSON.stringify(b));
    expect(back.historial).toEqual(h);
    expect(back.state.pesos).toEqual({ goblet: 18 });
    expect(back.exportado).toBe('2026-12-20T10:00:00.000Z');
  });
  it('completa campos que falten con los valores por defecto', () => {
    const b = { app: 'kettlebell', version: 1, settings: { tema: 'claro' }, state: { pesos: {} }, historial: [] };
    const back = parseBackup(JSON.stringify(b));
    expect(back.settings.tema).toBe('claro');
    expect(back.settings.voz).toBe(false);
    expect(back.state.intervaloC).toBe(0);
  });
  it('rechaza archivos que no son respaldos', () => {
    expect(() => parseBackup('no es json')).toThrow(BackupError);
    expect(() => parseBackup('{"app":"otra"}')).toThrow('no es un respaldo');
    expect(() => parseBackup('{"app":"kettlebell","version":3}')).toThrow('no compatible');
    expect(() => parseBackup('{"app":"kettlebell","version":1,"settings":{},"state":{},"historial":[{"x":1}]}')).toThrow('dañadas');
  });
});

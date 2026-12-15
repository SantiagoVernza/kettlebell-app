import { describe, expect, it } from 'vitest';
import { buildSessionView } from '../today';
import { PLAN } from '../../data/plan';
import { POSES } from '../../figures/poses';
import { loadFor } from '../plates';
import { defaultSettings, defaultState } from '../../store/defaults';

describe('vista de la sesión', () => {
  it('Sesión A: 16 kg primero, luego 12 kg, un cambio de carga', () => {
    const v = buildSessionView(PLAN, 'A', defaultState(), defaultSettings(), false);
    expect(v.grupos.map((g) => g.peso)).toEqual([16, 12]);
    expect(v.cambiosCarga).toBe(1);
    expect(v.minutos).toBeGreaterThan(35);
    expect(v.minutos).toBeLessThan(50);
  });
  it('descarga: una serie menos en fuerza', () => {
    const v = buildSessionView(PLAN, 'B', defaultState(), defaultSettings(), true);
    expect(v.descarga).toBe(true);
    expect(v.ejercicios.every((e) => e.series === 2)).toBe(true);
  });
  it('descarga desactivada en configuración', () => {
    const v = buildSessionView(PLAN, 'B', defaultState(), { ...defaultSettings(), descargaActiva: false }, true);
    expect(v.descarga).toBe(false);
    expect(v.ejercicios[0].series).toBe(3);
  });
  it('Sesión C: 13 rondas de 90 s con 14 kg', () => {
    const v = buildSessionView(PLAN, 'C', defaultState(), defaultSettings(), false);
    expect(v.acondicionamiento).toMatchObject({ peso: 14, intervalo: 90, rondas: 13 });
  });
  it('Sesión C en descarga: menos peso, mismo ritmo', () => {
    const v = buildSessionView(PLAN, 'C', defaultState(), defaultSettings(), true);
    expect(v.acondicionamiento).toMatchObject({ peso: 12.5, intervalo: 90, rondas: 13 });
  });
  it('intervalos de 75 y 60 s dan 16 y 20 rondas', () => {
    expect(buildSessionView(PLAN, 'C', { ...defaultState(), intervaloC: 1 }, defaultSettings(), false).acondicionamiento?.rondas).toBe(16);
    expect(buildSessionView(PLAN, 'C', { ...defaultState(), intervaloC: 2 }, defaultSettings(), false).acondicionamiento?.rondas).toBe(20);
  });
  it('la movilidad no tiene descarga', () => {
    expect(buildSessionView(PLAN, 'M', defaultState(), defaultSettings(), true).descarga).toBe(false);
  });
  it('Sesión A: orden del plan nuevo', () => {
    const v = buildSessionView(PLAN, 'A', defaultState(), defaultSettings(), false);
    expect(v.ejercicios.map((e) => [e.ejercicio, e.peso])).toEqual([
      ['goblet', 16], ['pressSuelo', 12], ['flexiones', null], ['remo', 12], ['plancha', null], ['curl', 12], ['triceps', 12],
    ]);
    expect(v.ejercicios[1]).toMatchObject({ series: 3, reps: 10, porLado: 'brazo', descanso: [60, 90] });
  });
  it('ningún ejercicio inactivo queda programado, aunque el swing estuviera activado', () => {
    for (const id of ['A', 'B', 'C', 'CL', 'M'] as const) {
      const v = buildSessionView(PLAN, id, defaultState(), { ...defaultSettings(), swing: true }, false);
      expect(v.ejercicios.filter((e) => PLAN.ejercicios[e.ejercicio].inactivo)).toEqual([]);
    }
  });
  it('el thruster empieza en 14 kg aunque el plan anterior tuviera otro peso en la Sesión C', () => {
    const st = { ...defaultState(), pesos: { sesionC: 20 } };
    expect(buildSessionView(PLAN, 'C', st, defaultSettings(), false).acondicionamiento?.peso).toBe(14);
  });
  it('flexiones y escaladores extra: los escaladores no cambian en la C ligera', () => {
    const st = { ...defaultState(), flexionesExtraC: 1, escaladoresC: 1 };
    const reps = (id: 'C' | 'CL') =>
      buildSessionView(PLAN, id, st, defaultSettings(), false).acondicionamiento?.tandas[1].items.map((i) => i.reps);
    expect(reps('C')).toEqual([7, 24]);
    expect(reps('CL')).toEqual([5, 12]);
  });
  it('todos los escalones se pueden armar con los discos', () => {
    for (const e of Object.values(PLAN.ejercicios)) {
      for (const w of e.escalones ?? []) expect(loadFor(w, PLAN.equipo.base, PLAN.equipo.discos)).not.toBeNull();
      for (const p of e.figuras) expect(POSES[p], p).toBeDefined();
    }
  });
  it('ninguna sesión incluye el swing por defecto', () => {
    for (const id of ['A', 'B', 'C', 'CL', 'M'] as const) {
      const v = buildSessionView(PLAN, id, defaultState(), defaultSettings(), false);
      expect(v.ejercicios.some((e) => e.ejercicio === 'swing')).toBe(false);
    }
  });
});

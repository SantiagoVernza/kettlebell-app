import { describe, expect, it } from 'vitest';
import { buildSessionView } from '../today';
import { PLAN } from '../../data/plan';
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
  it('el swing reemplaza al peso muerto de la tanda 1 solo si está activo', () => {
    const off = buildSessionView(PLAN, 'C', defaultState(), defaultSettings(), false);
    expect(off.acondicionamiento?.tandas[0].items[0].ejercicio).toBe('pesoMuerto');
    const on = buildSessionView(PLAN, 'C', defaultState(), { ...defaultSettings(), swing: true }, false);
    expect(on.acondicionamiento?.tandas[0].items[0].ejercicio).toBe('swing');
  });
  it('ninguna sesión incluye el swing por defecto', () => {
    for (const id of ['A', 'B', 'C', 'CL', 'M'] as const) {
      const v = buildSessionView(PLAN, id, defaultState(), defaultSettings(), false);
      expect(v.ejercicios.some((e) => e.ejercicio === 'swing')).toBe(false);
    }
  });
});

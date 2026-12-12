import { describe, expect, it } from 'vitest';
import { cambiosDeCarga, describeLoad, loadFor, pesosPosibles } from '../plates';
import { PLAN } from '../../data/plan';

const { base, discos } = PLAN.equipo;
const load = (kg: number) => loadFor(kg, base, discos);

describe('cargador de discos', () => {
  it('12 kg es solo la base', () => {
    expect(describeLoad(load(12))).toBe('Solo la base');
  });
  it('13 kg usa el disco de 1 kg', () => {
    expect(describeLoad(load(13))).toBe('1 kg');
  });
  it('14 kg usa un disco de 2 kg', () => {
    expect(describeLoad(load(14))).toBe('2 kg');
  });
  it('16 kg usa dos discos de 2 kg', () => {
    expect(describeLoad(load(16))).toBe('2 × 2 kg');
  });
  it('12,5 y 13,5 kg usan los de 0,5', () => {
    expect(describeLoad(load(12.5))).toBe('0,5 kg');
    expect(describeLoad(load(13.5))).toBe('1 kg + 0,5 kg');
  });
  it('24 kg usa todo el inventario', () => {
    expect(load(24)?.piezas).toBe(8);
  });
  it('rechaza pesos imposibles', () => {
    expect(load(11)).toBeNull();
    expect(load(24.5)).toBeNull();
    expect(load(12.25)).toBeNull();
  });
  it('todos los pesos de 12 a 24 en pasos de 0,5 se pueden armar', () => {
    expect(pesosPosibles(base, discos)).toHaveLength(25);
  });
  it('nunca usa más discos de los que hay', () => {
    for (const w of pesosPosibles(base, discos)) {
      for (const d of load(w)!.discos) {
        const inv = discos.find((x) => x.kg === d.kg)!;
        expect(d.cantidad).toBeLessThanOrEqual(inv.cantidad);
      }
    }
  });
  it('cuenta cambios de carga ignorando el peso corporal', () => {
    expect(cambiosDeCarga([16, 16, null, 12, null, 12, 12])).toBe(1);
    expect(cambiosDeCarga([12, 14, 12])).toBe(2);
    expect(cambiosDeCarga([null, null])).toBe(0);
  });
});

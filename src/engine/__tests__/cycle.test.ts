import { describe, expect, it } from 'vitest';
import { cycleInfo } from '../cycle';
import { PLAN } from '../../data/plan';
import { mondayOf, weekday } from '../dates';

describe('ciclo de 5 semanas', () => {
  it('el inicio es un lunes', () => {
    expect(weekday(PLAN.inicio)).toBe(1);
  });
  it('antes del inicio cuenta los días que faltan', () => {
    const c = cycleInfo(PLAN, '2026-12-11');
    expect(c.antesDeInicio).toBe(true);
    expect(c.diasParaInicio).toBe(3);
  });
  it('semana 1 del 14 al 20 de diciembre', () => {
    expect(cycleInfo(PLAN, '2026-12-14').semanaCiclo).toBe(1);
    expect(cycleInfo(PLAN, '2026-12-20').semanaCiclo).toBe(1);
    expect(cycleInfo(PLAN, '2026-12-21').semanaCiclo).toBe(2);
  });
  it('la semana 5 es de descarga y luego vuelve a la 1', () => {
    const s5 = cycleInfo(PLAN, '2027-01-11');
    expect(s5.semanaCiclo).toBe(5);
    expect(s5.descarga).toBe(true);
    const s6 = cycleInfo(PLAN, '2027-01-18');
    expect(s6.semanaCiclo).toBe(1);
    expect(s6.ciclo).toBe(2);
    expect(s6.semanaPrograma).toBe(6);
  });
  it('mondayOf devuelve el lunes', () => {
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
    expect(mondayOf('2026-12-17')).toBe('2026-12-14');
  });
});

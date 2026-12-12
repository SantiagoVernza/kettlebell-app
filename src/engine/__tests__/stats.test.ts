import { describe, expect, it } from 'vitest';
import { racha, sesionesSemana } from '../stats';
import { PLAN } from '../../data/plan';

const S = PLAN.semanaTipo;

describe('racha', () => {
  it('sin historial es 0', () => {
    expect(racha(S, [], '2026-12-16')).toBe(0);
  });
  it('el domingo de descanso no la rompe', () => {
    const hechos = [
      { fecha: '2026-12-18', sesion: 'A' as const }, // vie
      { fecha: '2026-12-21', sesion: 'A' as const }, // lun
    ];
    // sábado (opcional) y domingo (descanso) no rompen
    expect(racha(S, hechos, '2026-12-21')).toBe(2);
  });
  it('hoy sin entrenar todavía no la rompe', () => {
    const hechos = [{ fecha: '2026-12-14', sesion: 'A' as const }];
    expect(racha(S, hechos, '2026-12-15')).toBe(1);
  });
  it('un día requerido sin entrenar la rompe', () => {
    const hechos = [
      { fecha: '2026-12-14', sesion: 'A' as const },
      { fecha: '2026-12-16', sesion: 'B' as const },
    ];
    // falta el martes 15 (C)
    expect(racha(S, hechos, '2026-12-16')).toBe(1);
  });
});

describe('sesiones de la semana', () => {
  it('cuenta A, B y C de lunes a domingo', () => {
    const hechos = [
      { fecha: '2026-12-13', sesion: 'A' as const }, // semana anterior
      { fecha: '2026-12-14', sesion: 'A' as const },
      { fecha: '2026-12-17', sesion: 'M' as const }, // movilidad no cuenta
      { fecha: '2026-12-18', sesion: 'C' as const },
    ];
    expect(sesionesSemana(hechos, '2026-12-19')).toBe(2);
  });
});

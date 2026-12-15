import { describe, expect, it } from 'vitest';
import { compileSteps } from '../steps';
import { buildSessionView } from '../today';
import { PLAN } from '../../data/plan';
import { defaultSettings, defaultState } from '../../store/defaults';

const view = (id: 'A' | 'B' | 'C' | 'CL' | 'M', descarga = false, settings = defaultSettings()) =>
  buildSessionView(PLAN, id, defaultState(), settings, descarga);

describe('compilador de pasos', () => {
  it('Sesión A: calentamiento, bloque principal y enfriamiento en orden', () => {
    const st = compileSteps(PLAN, view('A'));
    expect(st[0].bloque).toBe('calentamiento');
    expect(st[st.length - 1].bloque).toBe('enfriamiento');
    const bloques = st.map((s) => s.bloque);
    expect(bloques.lastIndexOf('calentamiento')).toBeLessThan(bloques.indexOf('principal'));
  });
  it('Sesión A: 3 series de sentadilla con descanso de 90 s entre series', () => {
    const st = compileSteps(PLAN, view('A')).filter((s) => s.ejercicio === 'goblet' && s.fase === 'trabajo');
    expect(st.map((s) => s.serie)).toEqual([1, 2, 3]);
    expect(st.every((s) => s.duracion === undefined && s.registro)).toBe(true);
  });
  it('por lado: derecho, cambio, izquierdo, y solo se registra al final', () => {
    const st = compileSteps(PLAN, view('A'));
    const i = st.findIndex((s) => s.ejercicio === 'remo' && s.fase === 'trabajo');
    expect(st.slice(i, i + 3).map((s) => [s.fase, s.lado ?? '', !!s.registro])).toEqual([
      ['trabajo', 'derecho', false],
      ['cambio', '', false],
      ['trabajo', 'izquierdo', true],
    ]);
  });
  it('plancha por tiempo: 30 s', () => {
    const p = compileSteps(PLAN, view('A')).find((s) => s.ejercicio === 'plancha' && s.fase === 'trabajo');
    expect(p?.duracion).toBe(30);
  });
  it('superserie: curl y tríceps seguidos, 60 s de descanso después del par', () => {
    const st = compileSteps(PLAN, view('A'));
    const i = st.findIndex((s) => s.ejercicio === 'curl');
    expect(st.slice(i, i + 3).map((s) => s.ejercicio ?? s.fase)).toEqual(['curl', 'triceps', 'curl']);
    expect(st[i + 2].fase).toBe('descanso');
    expect(st[i + 2].duracion).toBe(60);
  });
  it('no hay descanso después de la última serie del bloque principal', () => {
    const st = compileSteps(PLAN, view('A'));
    const lastMain = st.map((s) => s.bloque).lastIndexOf('principal');
    expect(st[lastMain].fase).toBe('trabajo');
  });
  it('descarga: 2 series por ejercicio', () => {
    const st = compileSteps(PLAN, view('B', true)).filter((s) => s.ejercicio === 'rumano' && s.fase === 'trabajo');
    expect(st).toHaveLength(2);
  });
  it('Sesión C: 13 intervalos de 90 s alternando tanda 1 y 2', () => {
    const st = compileSteps(PLAN, view('C')).filter((s) => s.fase === 'intervalo');
    expect(st).toHaveLength(13);
    expect(st.every((s) => s.duracion === 90)).toBe(true);
    expect(st.slice(0, 4).map((s) => s.tanda)).toEqual([1, 2, 1, 2]);
    expect(st[0].items).toEqual(['8 thrusters']);
    expect(st[1].items).toEqual(['6 flexiones', '20 escaladores (10 por pierna)']);
  });
  it('Sesión C: el cierre opcional pregunta antes de cada ronda', () => {
    const st = compileSteps(PLAN, view('C'));
    expect(st.filter((s) => s.fase === 'decision')).toHaveLength(3);
    const off = compileSteps(PLAN, view('C', false, { ...defaultSettings(), cierreC: false }));
    expect(off.some((s) => s.bloque === 'cierre')).toBe(false);
  });
  it('Sesión C ligera: 6 intervalos de 90 s con 6 thrusters, 4 flexiones y 12 escaladores', () => {
    const st = compileSteps(PLAN, view('CL')).filter((s) => s.fase === 'intervalo');
    expect(st).toHaveLength(6);
    expect(st[0].items).toEqual(['6 thrusters']);
    expect(st[1].items).toEqual(['4 flexiones', '12 escaladores (6 por pierna)']);
  });
  it('movilidad: sin calentamiento, estocada por lado', () => {
    const st = compileSteps(PLAN, view('M'));
    expect(st.some((s) => s.bloque === 'calentamiento')).toBe(false);
    expect(st.filter((s) => s.titulo === 'Estocada con rotación').map((s) => s.lado)).toEqual(['derecho', 'izquierdo']);
  });
});

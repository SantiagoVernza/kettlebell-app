import { describe, expect, it } from 'vitest';
import { PLAN } from '../../data/plan';
import { defaultState } from '../../store/defaults';
import type { AppState, SessionRecord, SetLog } from '../../store/types';
import { aceptarSugerencia, cumple, evaluarSesion, rechazarSugerencia } from '../progression';

let n = 0;
function sets(
  ejercicio: string,
  data: { reps?: number; segundos?: number; rir: number | null; dolor?: boolean; dolorLumbar?: boolean; evaluacion?: boolean }[],
  objetivo: SetLog['objetivo'],
  peso: number | null = 16,
): SetLog[] {
  return data.map((d, i) => ({ ejercicio, serie: i + 1, peso, objetivo, bloque: 'principal', dolor: false, ...d }));
}
const tres = (reps: number, rir: number | null, extra: Partial<SetLog> = {}) =>
  [0, 1, 2].map(() => ({ reps, rir, ...extra }));

function rec(sesion: SessionRecord['sesion'], series: SetLog[], extra: Partial<SessionRecord> = {}): SessionRecord {
  n++;
  return { id: `r${n}`, fecha: `2027-01-${String(n).padStart(2, '0')}`, sesion, completada: true, fin: n, series, ...extra };
}

function evaluar(historial: SessionRecord[], state: AppState = defaultState(), permitirPeso = true) {
  const r = historial[historial.length - 1];
  return evaluarSesion(r, { plan: PLAN, state, historial, permitirPeso, hoy: r.fecha });
}

const GOBLET = { reps: 10 };

describe('progresión: repeticiones fijas (sentadilla goblet 3 × 10)', () => {
  it('sugiere subir al siguiente escalón tras dos sesiones seguidas con RIR 2+', () => {
    const h = [rec('A', sets('goblet', tres(10, 2), GOBLET)), rec('A', sets('goblet', tres(10, 3), GOBLET))];
    const res = evaluar(h);
    expect(res.nuevas).toHaveLength(1);
    expect(res.nuevas[0]).toMatchObject({ ejercicio: 'goblet', tipo: 'peso', desde: 16, hasta: 18 });
    expect(res.nuevas[0].mensaje).toBe('Sube sentadilla goblet de 16 a 18 kg');
  });
  it('una sola sesión no basta', () => {
    expect(evaluar([rec('A', sets('goblet', tres(10, 3), GOBLET))]).nuevas).toHaveLength(0);
  });
  it('RIR menor de 2 en una serie no cuenta', () => {
    const h = [
      rec('A', sets('goblet', tres(10, 2), GOBLET)),
      rec('A', sets('goblet', [{ reps: 10, rir: 2 }, { reps: 10, rir: 2 }, { reps: 10, rir: 1 }], GOBLET)),
    ];
    expect(evaluar(h).nuevas).toHaveLength(0);
  });
  it('RIR sin registrar no cuenta', () => {
    const h = [rec('A', sets('goblet', tres(10, 2), GOBLET)), rec('A', sets('goblet', tres(10, null), GOBLET))];
    expect(evaluar(h).nuevas).toHaveLength(0);
  });
  it('menos repeticiones que el objetivo no cuenta', () => {
    const h = [rec('A', sets('goblet', tres(10, 2), GOBLET)), rec('A', sets('goblet', [{ reps: 10, rir: 2 }, { reps: 9, rir: 2 }, { reps: 10, rir: 2 }], GOBLET))];
    expect(evaluar(h).nuevas).toHaveLength(0);
  });
  it('faltan series registradas: no cuenta', () => {
    const h = [rec('A', sets('goblet', tres(10, 2), GOBLET)), rec('A', sets('goblet', [{ reps: 10, rir: 3 }, { reps: 10, rir: 3 }], GOBLET))];
    expect(evaluar(h).nuevas).toHaveLength(0);
  });
  it('dolor articular en la sesión actual o la anterior bloquea la subida y muestra el aviso', () => {
    const conDolor = rec('A', sets('goblet', [{ reps: 10, rir: 3, dolor: true }, { reps: 10, rir: 3 }, { reps: 10, rir: 3 }], GOBLET));
    const res = evaluar([rec('A', sets('goblet', tres(10, 3), GOBLET)), conDolor]);
    expect(res.nuevas).toHaveLength(0);
    expect(res.avisos).toEqual(['articular']);
    const res2 = evaluar([conDolor, rec('A', sets('goblet', tres(10, 3), GOBLET))]);
    expect(res2.nuevas).toHaveLength(0);
  });
  it('en semanas sin subidas (adaptación) no sugiere peso', () => {
    const h = [rec('A', sets('goblet', tres(10, 3), GOBLET)), rec('A', sets('goblet', tres(10, 3), GOBLET))];
    expect(evaluar(h, defaultState(), false).nuevas).toHaveLength(0);
  });
  it('en descarga no se evalúa, y una sesión de descarga no rompe la secuencia', () => {
    const a = rec('A', sets('goblet', tres(10, 3), GOBLET));
    const d = rec('A', sets('goblet', [{ reps: 10, rir: 1 }, { reps: 10, rir: 1 }], GOBLET), { descarga: true });
    expect(evaluar([a, d]).nuevas).toHaveLength(0);
    const b = rec('A', sets('goblet', tres(10, 3), GOBLET));
    expect(evaluar([a, d, b]).nuevas).toHaveLength(1);
  });
  it('en el último escalón (24 kg) no sugiere nada', () => {
    const st = { ...defaultState(), pesos: { goblet: 24 } };
    const h = [rec('A', sets('goblet', tres(10, 3), GOBLET, 24)), rec('A', sets('goblet', tres(10, 3), GOBLET, 24))];
    expect(evaluar(h, st).nuevas).toHaveLength(0);
  });
  it('no duplica una sugerencia pendiente', () => {
    const h = [rec('A', sets('goblet', tres(10, 3), GOBLET)), rec('A', sets('goblet', tres(10, 3), GOBLET))];
    const r1 = evaluar(h);
    h.push(rec('A', sets('goblet', tres(10, 3), GOBLET)));
    expect(evaluar(h, r1.state).nuevas).toHaveLength(0);
  });
});

describe('progresión: doble progresión (curl 3 × 10–15, de 1 en 1 kg)', () => {
  const CURL = { reps: 10, repsMax: 15 };
  it('subir repeticiones dentro del rango no sugiere peso', () => {
    const h = [rec('A', sets('curl', tres(12, 3), CURL, 12)), rec('A', sets('curl', tres(14, 3), CURL, 12))];
    expect(evaluar(h).nuevas).toHaveLength(0);
  });
  it('con 15 en todas las series dos veces seguidas sugiere 13 kg y volver a 10', () => {
    const h = [rec('A', sets('curl', tres(15, 2), CURL, 12)), rec('B', sets('curl', tres(15, 2), CURL, 12))];
    const s = evaluar(h).nuevas[0];
    expect(s).toMatchObject({ tipo: 'peso', desde: 12, hasta: 13 });
    expect(s.detalle).toContain('Vuelves a 10 repeticiones');
  });
});

describe('progresión: press con serie de evaluación', () => {
  const PRESS = { reps: 8 };
  it('cumplir 3 × 8 dos veces propone una serie de evaluación, no el salto directo', () => {
    const h = [rec('B', sets('press', tres(8, 3), PRESS, 12)), rec('B', sets('press', tres(8, 3), PRESS, 12))];
    const s = evaluar(h).nuevas[0];
    expect(s).toMatchObject({ tipo: 'evaluacion', ejercicio: 'press', hasta: 13 });
  });
  it('llegar a 15 en la evaluación sugiere subir a 13 kg y apaga la evaluación', () => {
    const st = { ...defaultState(), evaluacion: { press: true } };
    const logs = sets('press', [{ reps: 8, rir: 3 }, { reps: 8, rir: 3 }, { reps: 15, rir: 0, evaluacion: true }], PRESS, 12);
    const res = evaluar([rec('B', logs)], st);
    expect(res.nuevas[0]).toMatchObject({ tipo: 'peso', desde: 12, hasta: 13 });
    expect(res.state.evaluacion.press).toBe(false);
  });
  it('no llegar a 15 no sugiere nada y apaga la evaluación', () => {
    const st = { ...defaultState(), evaluacion: { press: true } };
    const logs = sets('press', [{ reps: 8, rir: 3 }, { reps: 8, rir: 3 }, { reps: 12, rir: 0, evaluacion: true }], PRESS, 12);
    const res = evaluar([rec('B', logs)], st);
    expect(res.nuevas).toHaveLength(0);
    expect(res.state.evaluacion.press).toBe(false);
  });
});

describe('progresión por tiempo', () => {
  it('bottoms-up: 20 → 30 s', () => {
    const o = { segundos: 20 };
    const d = [0, 1, 2].map(() => ({ segundos: 20, rir: 2 }));
    const s = evaluar([rec('B', sets('bottomsUp', d, o, 12)), rec('B', sets('bottomsUp', d, o, 12))]).nuevas[0];
    expect(s).toMatchObject({ tipo: 'tiempo', desde: 20, hasta: 30 });
  });
  it('bottoms-up: cortar antes del tiempo no cuenta', () => {
    const o = { segundos: 20 };
    const d = [{ segundos: 20, rir: 2 }, { segundos: 15, rir: 2 }, { segundos: 20, rir: 2 }];
    expect(evaluar([rec('B', sets('bottomsUp', d, o, 12)), rec('B', sets('bottomsUp', d, o, 12))]).nuevas).toHaveLength(0);
  });
  it('bottoms-up a 60 s: pasa a 16 kg y vuelve a 20 s', () => {
    const st = { ...defaultState(), tiempos: { bottomsUp: 60 } };
    const o = { segundos: 60 };
    const d = [0, 1, 2].map(() => ({ segundos: 60, rir: 2 }));
    const res = evaluar([rec('B', sets('bottomsUp', d, o, 12)), rec('B', sets('bottomsUp', d, o, 12))], st);
    expect(res.nuevas[0]).toMatchObject({ tipo: 'peso', hasta: 16, tiempo: 20 });
    const st2 = aceptarSugerencia(PLAN, res.state, res.nuevas[0].id);
    expect(st2.pesos.bottomsUp).toBe(16);
    expect(st2.tiempos.bottomsUp).toBe(20);
  });
  it('plancha: necesita RIR alto (3 o más) para pasar a 45 s', () => {
    const o = { segundos: 30 };
    const facil = [0, 1, 2].map(() => ({ segundos: 30, rir: 3 }));
    const justo = [0, 1, 2].map(() => ({ segundos: 30, rir: 2 }));
    expect(evaluar([rec('A', sets('plancha', justo, o, null)), rec('A', sets('plancha', justo, o, null))]).nuevas).toHaveLength(0);
    expect(evaluar([rec('A', sets('plancha', facil, o, null)), rec('A', sets('plancha', facil, o, null))]).nuevas[0]).toMatchObject({
      tipo: 'tiempo', desde: 30, hasta: 45,
    });
  });
  it('subir tiempo no depende de la semana del ciclo', () => {
    const o = { segundos: 20 };
    const d = [0, 1, 2].map(() => ({ segundos: 20, rir: 2 }));
    expect(evaluar([rec('B', sets('bottomsUp', d, o, 12)), rec('B', sets('bottomsUp', d, o, 12))], defaultState(), false).nuevas).toHaveLength(1);
  });
});

describe('señales de seguridad', () => {
  it('dolor lumbar en el peso muerto rumano: aviso y sugerencia de bajar un escalón', () => {
    const st = { ...defaultState(), pesos: { rumano: 20 } };
    const logs = sets('rumano', [{ reps: 10, rir: 2, dolorLumbar: true }, { reps: 10, rir: 2 }, { reps: 10, rir: 2 }], { reps: 10 }, 20);
    const res = evaluar([rec('B', logs)], st);
    expect(res.avisos).toContain('lumbar');
    expect(res.nuevas[0]).toMatchObject({ tipo: 'bajar', desde: 20, hasta: 18 });
    expect(res.nuevas[0].detalle).toContain('cadera atrás');
  });
  it('un ejercicio inactivo conserva el aviso pero no genera sugerencias', () => {
    const st = { ...defaultState(), pesos: { pesoMuerto: 20 } };
    const logs = sets('pesoMuerto', [{ reps: 10, rir: 2, dolorLumbar: true }], { reps: 10 }, 20);
    const res = evaluar([rec('A', logs)], st);
    expect(res.avisos).toContain('lumbar');
    expect(res.nuevas).toHaveLength(0);
  });
  it('en el peso inicial no hay escalón más bajo: solo el aviso', () => {
    const logs = sets('pesoMuerto', [{ reps: 10, rir: 2, dolorLumbar: true }], { reps: 10 }, 16);
    const res = evaluar([rec('A', logs)]);
    expect(res.avisos).toContain('lumbar');
    expect(res.nuevas).toHaveLength(0);
  });
});

describe('intervalos de la Sesión C', () => {
  const iv = (segundos: number, rondas: number, fallidas: number[] = [], aireDeSobra?: boolean) => ({
    intervalo: { segundos, rondas, fallidas, peso: 14, flexionesExtra: 0, aireDeSobra },
  });
  it('dos sesiones a 90 s y la última completa: sugiere 75 s', () => {
    const h = [rec('C', [], iv(90, 13, [4])), rec('C', [], iv(90, 13))];
    expect(evaluar(h).nuevas[0]).toMatchObject({ tipo: 'intervalo', desde: 90, hasta: 75 });
  });
  it('la primera sesión no basta aunque salga perfecta', () => {
    expect(evaluar([rec('C', [], iv(90, 13))]).nuevas).toHaveLength(0);
  });
  it('si falla una ronda se queda en el mismo intervalo', () => {
    expect(evaluar([rec('C', [], iv(90, 13)), rec('C', [], iv(90, 13, [9]))]).nuevas).toHaveLength(0);
  });
  it('la Sesión C ligera no cuenta para el intervalo', () => {
    expect(evaluar([rec('C', [], iv(90, 13)), rec('CL', [], iv(90, 6))]).nuevas).toHaveLength(0);
  });
  it('a 60 s, dos sesiones completas con aire de sobra: una flexión más por ronda', () => {
    const st = { ...defaultState(), intervaloC: 2 };
    const h = [rec('C', [], iv(60, 20, [], true)), rec('C', [], iv(60, 20, [], true))];
    const res = evaluar(h, st);
    expect(res.nuevas[0]).toMatchObject({ tipo: 'flexiones', desde: 0, hasta: 1 });
    expect(aceptarSugerencia(PLAN, res.state, res.nuevas[0].id).flexionesExtraC).toBe(1);
  });
  it('después de una flexión extra, el siguiente aumento es de escaladores', () => {
    const st = { ...defaultState(), intervaloC: 2, flexionesExtraC: 1 };
    const h = [rec('C', [], iv(60, 20, [], true)), rec('C', [], iv(60, 20, [], true))];
    const res = evaluar(h, st);
    expect(res.nuevas).toHaveLength(1);
    expect(res.nuevas[0]).toMatchObject({ tipo: 'escaladores', desde: 20, hasta: 24 });
    expect(aceptarSugerencia(PLAN, res.state, res.nuevas[0].id).escaladoresC).toBe(1);
  });
  it('thruster: 20 rondas a 60 s con RIR 3 o más dos veces seguidas sugiere 16 kg', () => {
    const st = { ...defaultState(), intervaloC: 2 };
    const con = (rir: number, peso = 14, fallidas: number[] = []) => ({
      intervalo: { segundos: 60, rondas: 20, fallidas, peso, flexionesExtra: 0, aireDeSobra: false, rirThruster: rir },
    });
    const res = evaluar([rec('C', [], con(3)), rec('C', [], con(4))], st);
    expect(res.nuevas).toHaveLength(1);
    expect(res.nuevas[0]).toMatchObject({ ejercicio: 'thruster', tipo: 'peso', desde: 14, hasta: 16 });
    expect(aceptarSugerencia(PLAN, res.state, res.nuevas[0].id).pesos.thruster).toBe(16);
    expect(evaluar([rec('C', [], con(4))], st).nuevas).toHaveLength(0);
    expect(evaluar([rec('C', [], con(2)), rec('C', [], con(4))], st).nuevas).toHaveLength(0);
    expect(evaluar([rec('C', [], con(4, 14, [3])), rec('C', [], con(4))], st).nuevas).toHaveLength(0);
    expect(evaluar([rec('C', [], con(4, 12.5)), rec('C', [], con(4))], st).nuevas).toHaveLength(0);
    expect(evaluar([rec('C', [], con(4)), rec('C', [], con(4))], st, false).nuevas).toHaveLength(0);
  });
  it('press en el suelo: escalones 12, 14, 16 y 20', () => {
    const st = { ...defaultState(), pesos: { pressSuelo: 16 } };
    const h = [0, 1].map(() => rec('A', sets('pressSuelo', tres(10, 2), { reps: 10 }, 16)));
    expect(evaluar(h, st).nuevas[0]).toMatchObject({ desde: 16, hasta: 20 });
  });
  it('aceptar el intervalo cambia el índice', () => {
    const res = evaluar([rec('C', [], iv(90, 13)), rec('C', [], iv(90, 13))]);
    expect(aceptarSugerencia(PLAN, res.state, res.nuevas[0].id).intervaloC).toBe(1);
  });
});

describe('aceptar y rechazar', () => {
  it('aceptar aplica el peso y quita la sugerencia; rechazar solo la quita', () => {
    const h = [rec('A', sets('goblet', tres(10, 3), GOBLET)), rec('A', sets('goblet', tres(10, 3), GOBLET))];
    const res = evaluar(h);
    const id = res.nuevas[0].id;
    const ok = aceptarSugerencia(PLAN, res.state, id);
    expect(ok.pesos.goblet).toBe(18);
    expect(ok.sugerencias).toHaveLength(0);
    const no = rechazarSugerencia(res.state, id);
    expect(no.pesos.goblet).toBeUndefined();
    expect(no.sugerencias).toHaveLength(0);
  });
  it('cumple() exige el número de series del plan', () => {
    const ex = PLAN.ejercicios.goblet;
    expect(cumple(ex, sets('goblet', tres(10, 3), GOBLET), 3)).toBe(true);
    expect(cumple(ex, sets('goblet', tres(10, 3), GOBLET), 4)).toBe(false);
  });
});

// Reglas de progresión. Funciones puras: reciben el historial y el estado y
// devuelven sugerencias. Nada se aplica solo: el usuario acepta o rechaza.
import type { Exercise, Plan } from '../data/types';
import type { AppState, Aviso, SessionRecord, SetLog, Suggestion } from '../store/types';
import { describeLoad, kg, loadFor } from './plates';

export const AVISO_ARTICULAR =
  'Si una clase o sesión te dejó con dolor articular, haz solo movilidad. Si el dolor dura más de 3 días, consulta a un profesional.';
export const AVISO_LUMBAR =
  'Claves del peso muerto: cadera atrás, espalda plana y terminar derecho sin echarse hacia atrás. Baja el peso hasta que la técnica salga limpia.';

/** Ejercicios en los que se pregunta por dolor en la espalda baja. */
export const LUMBAR = ['pesoMuerto', 'rumano'];

/** RIR mínimo para contar una serie como cumplida. */
export const RIR_MIN = 2;
/** La plancha pide "con facilidad": RIR alto. */
export const RIR_PLANCHA = 3;
/** RIR alto en los thrusters de la Sesión C para subir de peso. */
export const RIR_THRUSTER = 3;

export interface EvalContext {
  plan: Plan;
  state: AppState;
  /** Historial completo en orden cronológico, incluida la sesión evaluada. */
  historial: SessionRecord[];
  /** La semana del ciclo permite sugerir subidas de peso. */
  permitirPeso: boolean;
  hoy: string;
}

export interface EvalResult {
  state: AppState;
  nuevas: Suggestion[];
  avisos: Aviso[];
}

function logsDe(rec: SessionRecord, ejercicio: string): SetLog[] {
  return (rec.series ?? []).filter((l) => l.ejercicio === ejercicio && l.bloque === 'principal');
}

/** Series que el plan pide para un ejercicio en una sesión (sin descarga). */
export function seriesPlaneadas(plan: Plan, rec: SessionRecord, ejercicio: string): number {
  const s = plan.sesiones[rec.sesion];
  if (s.tipo !== 'fuerza') return 0;
  for (const b of s.bloques) {
    const items = b.tipo === 'normal' ? [b.item] : b.items;
    const it = items.find((i) => i.ejercicio === ejercicio);
    if (it) return it.series;
  }
  return 0;
}

function conDolor(logs: SetLog[]): boolean {
  return logs.some((l) => l.dolor || l.dolorLumbar);
}

/** ¿La sesión cumple el criterio "alto" de este ejercicio? */
export function cumple(ex: Exercise, logs: SetLog[], seriesRequeridas: number): boolean {
  const normales = logs.filter((l) => !l.evaluacion);
  if (seriesRequeridas <= 0 || logs.length < seriesRequeridas) return false;
  const rirOk = (l: SetLog, min = RIR_MIN) => l.rir != null && l.rir >= min;
  switch (ex.progresion) {
    case 'fija':
      return normales.every((l) => (l.reps ?? 0) >= (l.objetivo.reps ?? Infinity) && rirOk(l));
    case 'doble':
      return normales.every((l) => (l.reps ?? 0) >= (l.objetivo.repsMax ?? l.objetivo.reps ?? Infinity) && rirOk(l));
    case 'tiempo':
      return normales.every(
        (l) => (l.segundos ?? 0) >= (l.objetivo.segundos ?? Infinity) && rirOk(l, ex.id === 'plancha' ? RIR_PLANCHA : RIR_MIN),
      );
    default:
      return false;
  }
}

function pesoActual(plan: Plan, state: AppState, ex: Exercise): number {
  return state.pesos[ex.id] ?? ex.escalones?.[0] ?? plan.equipo.base;
}

function siguienteEscalon(lista: number[] | undefined, actual: number): number | undefined {
  return lista?.find((w) => w > actual + 1e-9);
}

function anteriorEscalon(lista: number[] | undefined, actual: number): number | undefined {
  return lista ? [...lista].reverse().find((w) => w < actual - 1e-9) : undefined;
}

let seq = 0;
function sid(prefix: string, hoy: string): string {
  seq = (seq + 1) % 1e6;
  return `${prefix}-${hoy}-${Date.now().toString(36)}-${seq}`;
}

function nombreMin(ex: Exercise): string {
  return ex.nombre.charAt(0).toLowerCase() + ex.nombre.slice(1);
}

function montaje(plan: Plan, peso: number): string {
  return `Monta: ${describeLoad(loadFor(peso, plan.equipo.base, plan.equipo.discos)).toLowerCase()}.`;
}

export function evaluarSesion(rec: SessionRecord, ctx: EvalContext): EvalResult {
  const { plan, hoy } = ctx;
  let state: AppState = { ...ctx.state, evaluacion: { ...ctx.state.evaluacion } };
  const nuevas: Suggestion[] = [];
  const avisos = new Set<Aviso>();
  const pendiente = (ej: string, tipo?: Suggestion['tipo']) =>
    [...state.sugerencias, ...nuevas].some((s) => s.ejercicio === ej && (tipo == null || s.tipo === tipo));

  const pos = ctx.historial.findIndex((r) => r.id === rec.id);
  const anteriores = pos >= 0 ? ctx.historial.slice(0, pos) : ctx.historial;

  const ejercicios = [...new Set((rec.series ?? []).filter((l) => l.bloque === 'principal').map((l) => l.ejercicio))];
  for (const id of ejercicios) {
    const ex = plan.ejercicios[id];
    if (!ex) continue;
    const logs = logsDe(rec, id);

    // --- Señales de seguridad ---
    const lumbar = logs.some((l) => l.dolorLumbar) && LUMBAR.includes(id);
    if (logs.some((l) => l.dolor)) avisos.add('articular');
    if (lumbar) {
      avisos.add('lumbar');
      const actual = pesoActual(plan, state, ex);
      const menos = anteriorEscalon(ex.escalones, actual);
      if (!ex.inactivo && menos != null && !pendiente(id, 'bajar')) {
        nuevas.push({
          id: sid('bajar', hoy),
          ejercicio: id,
          tipo: 'bajar',
          mensaje: `Baja ${nombreMin(ex)} de ${kg(actual)} a ${kg(menos)} kg`,
          detalle: `${AVISO_LUMBAR} ${montaje(plan, menos)}`,
          desde: actual,
          hasta: menos,
          creada: hoy,
        });
      }
    }
    if (conDolor(logs)) {
      // Con dolor no se sugiere subir; si había serie de evaluación, se repite otro día.
      continue;
    }
    if (rec.descarga || ex.inactivo) continue;

    // --- Serie de evaluación (press): llegar a la meta habilita el salto ---
    const evalLog = logs.find((l) => l.evaluacion);
    if (evalLog && ex.repsEvaluacion) {
      state.evaluacion[id] = false;
      const actual = pesoActual(plan, state, ex);
      const mas = siguienteEscalon(ex.escalones, actual);
      if ((evalLog.reps ?? 0) >= ex.repsEvaluacion && mas != null && ctx.permitirPeso && !pendiente(id, 'peso')) {
        nuevas.push({
          id: sid('peso', hoy),
          ejercicio: id,
          tipo: 'peso',
          mensaje: `Sube ${nombreMin(ex)} de ${kg(actual)} a ${kg(mas)} kg`,
          detalle: `Llegaste a ${evalLog.reps} repeticiones en la serie de evaluación. ${montaje(plan, mas)}`,
          desde: actual,
          hasta: mas,
          creada: hoy,
        });
      }
      continue;
    }

    // --- Dos sesiones seguidas cumpliendo, sin dolor ---
    const requeridas = seriesPlaneadas(plan, rec, id);
    if (!cumple(ex, logs, requeridas)) continue;
    const previa = [...anteriores]
      .reverse()
      .find((r) => !r.descarga && logsDe(r, id).length > 0);
    if (!previa) continue;
    const logsPrev = logsDe(previa, id);
    if (conDolor(logsPrev) || !cumple(ex, logsPrev, seriesPlaneadas(plan, previa, id))) continue;
    if (pendiente(id)) continue;

    if (ex.progresion === 'tiempo') {
      const t = state.tiempos[id] ?? logs[0].objetivo.segundos ?? ex.escalonesTiempo?.[0] ?? 0;
      const masT = siguienteEscalon(ex.escalonesTiempo, t);
      if (masT != null) {
        nuevas.push({
          id: sid('tiempo', hoy),
          ejercicio: id,
          tipo: 'tiempo',
          mensaje: `Sube ${nombreMin(ex)} de ${t} a ${masT} s`,
          detalle: 'Completaste el tiempo con control dos sesiones seguidas.',
          desde: t,
          hasta: masT,
          creada: hoy,
        });
      } else if (ex.pesoTrasTiempo && ctx.permitirPeso) {
        const actual = pesoActual(plan, state, ex);
        if (actual < ex.pesoTrasTiempo) {
          const t0 = ex.escalonesTiempo?.[0] ?? t;
          nuevas.push({
            id: sid('peso', hoy),
            ejercicio: id,
            tipo: 'peso',
            mensaje: `Pasa ${nombreMin(ex)} a ${kg(ex.pesoTrasTiempo)} kg y vuelve a ${t0} s`,
            detalle: `Completaste ${t} s con control en todas las series. ${montaje(plan, ex.pesoTrasTiempo)}`,
            desde: actual,
            hasta: ex.pesoTrasTiempo,
            tiempo: t0,
            creada: hoy,
          });
        }
      }
      continue;
    }

    if (!ctx.permitirPeso) continue;
    const actual = pesoActual(plan, state, ex);
    const mas = siguienteEscalon(ex.escalones, actual);
    if (mas == null) continue;

    if (ex.repsEvaluacion) {
      if (!state.evaluacion[id]) {
        nuevas.push({
          id: sid('eval', hoy),
          ejercicio: id,
          tipo: 'evaluacion',
          mensaje: `Serie de evaluación en ${nombreMin(ex)}`,
          detalle: `En la próxima sesión, la última serie va al máximo. Si llegas a ${ex.repsEvaluacion} repeticiones, subes a ${kg(mas)} kg.`,
          desde: actual,
          hasta: mas,
          creada: hoy,
        });
      }
      continue;
    }

    const obj = logs[0].objetivo;
    const meta = ex.progresion === 'doble' ? `${obj.repsMax}` : `${obj.reps}`;
    nuevas.push({
      id: sid('peso', hoy),
      ejercicio: id,
      tipo: 'peso',
      mensaje: `Sube ${nombreMin(ex)} de ${kg(actual)} a ${kg(mas)} kg`,
      detalle: `Hiciste ${requeridas} × ${meta} con RIR 2 o más dos sesiones seguidas, sin dolor. ${montaje(plan, mas)}${
        ex.progresion === 'doble' ? ` Vuelves a ${obj.reps} repeticiones.` : ''
      }`,
      desde: actual,
      hasta: mas,
      creada: hoy,
    });
  }

  // --- Intervalos de la Sesión C ---
  if (rec.sesion === 'C' && rec.intervalo && rec.completada) {
    const iv = rec.intervalo;
    const idx = Math.min(state.intervaloC, plan.intervalosC.length - 1);
    const todas = iv.fallidas.length === 0;
    const enEsteIntervalo = [...anteriores, rec].filter(
      (r) => r.sesion === 'C' && r.intervalo?.segundos === iv.segundos && r.completada,
    );
    if (todas && iv.segundos === plan.intervalosC[idx]) {
      if (idx < plan.intervalosC.length - 1) {
        // Al menos dos sesiones en este intervalo (las semanas del cuadro) y la última completa.
        if (enEsteIntervalo.length >= 2 && !pendiente('sesionC', 'intervalo')) {
          const sig = plan.intervalosC[idx + 1];
          const rondas = Math.floor((plan.sesiones.C.tipo === 'acondicionamiento' ? plan.sesiones.C.minutos * 60 : 1200) / sig);
          nuevas.push({
            id: sid('intervalo', hoy),
            ejercicio: 'sesionC',
            tipo: 'intervalo',
            mensaje: `Sesión C: pasa a una tanda cada ${sig} s`,
            detalle: `Completaste las ${iv.rondas} rondas a tiempo. Serán ${rondas} rondas en 20 minutos.`,
            desde: iv.segundos,
            hasta: sig,
            creada: hoy,
          });
        }
      } else {
        const prev = [...anteriores].reverse().find((r) => r.sesion === 'C' && r.intervalo && r.completada)?.intervalo;
        const prevOk = prev?.segundos === iv.segundos && prev.fallidas.length === 0;

        // Thrusters con RIR alto dos veces seguidas con el peso actual: siguiente escalón.
        const th = plan.ejercicios.thruster;
        const actual = pesoActual(plan, state, th);
        const mas = siguienteEscalon(th.escalones, actual);
        const facil = (x: typeof iv) => x.peso === actual && (x.rirThruster ?? 0) >= RIR_THRUSTER;
        if (prevOk && facil(iv) && facil(prev) && mas != null && ctx.permitirPeso && !rec.descarga && !pendiente('thruster', 'peso')) {
          nuevas.push({
            id: sid('peso', hoy),
            ejercicio: 'thruster',
            tipo: 'peso',
            mensaje: `Sesión C: pasa los thrusters de ${kg(actual)} a ${kg(mas)} kg`,
            detalle: `Completaste las ${iv.rondas} rondas a ${iv.segundos} s con RIR ${RIR_THRUSTER} o más dos veces seguidas. ${montaje(plan, mas)}`,
            desde: actual,
            hasta: mas,
            creada: hoy,
          });
        }

        // Con aire de sobra dos veces seguidas: una flexión más, alternando con los escaladores.
        const conAire = prevOk && iv.aireDeSobra && prev.aireDeSobra;
        const libre = !pendiente('sesionC', 'flexiones') && !pendiente('sesionC', 'escaladores');
        const masEscaladores = plan.escaladoresC[state.escaladoresC + 1];
        if (conAire && libre && state.flexionesExtraC > state.escaladoresC && masEscaladores != null) {
          const desde = plan.escaladoresC[state.escaladoresC];
          nuevas.push({
            id: sid('esc', hoy),
            ejercicio: 'sesionC',
            tipo: 'escaladores',
            mensaje: `Sesión C: pasa de ${desde} a ${masEscaladores} escaladores por ronda`,
            detalle: `Completaste las ${iv.rondas} rondas con aire de sobra dos veces seguidas.`,
            desde,
            hasta: masEscaladores,
            creada: hoy,
          });
        } else if (conAire && libre) {
          const hasta = state.flexionesExtraC + 1;
          nuevas.push({
            id: sid('flex', hoy),
            ejercicio: 'sesionC',
            tipo: 'flexiones',
            mensaje: 'Sesión C: suma una flexión por ronda',
            detalle: `Completaste las ${iv.rondas} rondas con aire de sobra dos veces seguidas.`,
            desde: state.flexionesExtraC,
            hasta,
            creada: hoy,
          });
        }
      }
    }
  }

  state = { ...state, sugerencias: [...state.sugerencias, ...nuevas] };
  return { state, nuevas, avisos: [...avisos] };
}

/** Aplica una sugerencia aceptada y la quita de la lista. */
export function aceptarSugerencia(plan: Plan, state: AppState, id: string): AppState {
  const s = state.sugerencias.find((x) => x.id === id);
  if (!s) return state;
  const next: AppState = {
    ...state,
    pesos: { ...state.pesos },
    tiempos: { ...state.tiempos },
    evaluacion: { ...state.evaluacion },
    sugerencias: state.sugerencias.filter((x) => x.id !== id),
  };
  switch (s.tipo) {
    case 'peso':
    case 'bajar':
      next.pesos[s.ejercicio] = s.hasta;
      if (s.tiempo != null) next.tiempos[s.ejercicio] = s.tiempo;
      break;
    case 'tiempo':
      next.tiempos[s.ejercicio] = s.hasta;
      break;
    case 'evaluacion':
      next.evaluacion[s.ejercicio] = true;
      break;
    case 'intervalo': {
      const i = plan.intervalosC.indexOf(s.hasta);
      if (i >= 0) next.intervaloC = i;
      break;
    }
    case 'flexiones':
      next.flexionesExtraC = s.hasta;
      break;
    case 'escaladores': {
      const i = plan.escaladoresC.indexOf(s.hasta);
      if (i >= 0) next.escaladoresC = i;
      break;
    }
  }
  return next;
}

export function rechazarSugerencia(state: AppState, id: string): AppState {
  return { ...state, sugerencias: state.sugerencias.filter((x) => x.id !== id) };
}

/** Últimas series registradas de un ejercicio (para mostrar "la vez pasada"). */
export function ultimaVez(historial: SessionRecord[], ejercicio: string): SetLog[] {
  for (let i = historial.length - 1; i >= 0; i--) {
    const l = logsDe(historial[i], ejercicio);
    if (l.length) return l;
  }
  return [];
}

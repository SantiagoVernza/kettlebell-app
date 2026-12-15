import { useEffect, useRef, useState } from 'preact/hooks';
import { PLAN } from '../../data/plan';
import type { SessionId } from '../../data/types';
import { cycleInfo } from '../../engine/cycle';
import { todayISO } from '../../engine/dates';
import { describeLoad, kg, loadFor } from '../../engine/plates';
import { compileSteps, type Phase, type Step } from '../../engine/steps';
import {
  addSeconds, back, current, finishNow, mainBlockDone, next, pause, progress, remainingMs, elapsedMs, resume, skipBlock,
  startRun, tick, toggleRondaFallida, type Run, type TimerEvent,
} from '../../engine/timer';
import { buildSessionView } from '../../engine/today';
import {
  audioUnlocked, beepCountdown, beepRest, beepSoft, beepWork, melodyFinish, speak, unlockAudio,
} from '../../audio/alerts';
import { useWakeLock } from '../../audio/wakeLock';
import { clearRun, loadRun, saveRun } from '../../store/run';
import { addRecord, getSnapshot, updateRecord } from '../../store/store';
import { avisosDe, evaluarPendientes, recordFromRun } from '../../store/progress';
import { setLogs } from '../../engine/logs';
import { saveLog, skipPending, trackTransition, type LogInput } from '../../engine/logs';
import { AVISO_ARTICULAR, AVISO_LUMBAR, ultimaVez } from '../../engine/progression';
import { LogPanel } from '../components/LogPanel';
import { Icon } from '../components/Icon';
import { go } from '../router';
import { TechniqueBody } from './Technique';

const FASE: Record<Phase, string> = {
  calentamiento: 'Calentamiento',
  preparacion: 'Prepárate',
  trabajo: 'Trabajo',
  cambio: 'Cambio',
  descanso: 'Descanso',
  intervalo: 'Intervalo',
  decision: 'Cierre opcional',
  movilidad: 'Movilidad',
  enfriamiento: 'Enfriamiento',
};

function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function nuevaRun(id: SessionId): Run {
  const { settings, state } = getSnapshot();
  const hoy = todayISO();
  const view = buildSessionView(PLAN, id, state, settings, cycleInfo(PLAN, hoy).descarga);
  return startRun(id, hoy, compileSteps(PLAN, view), Date.now());
}

function playEvents(events: TimerEvent[], run: Run) {
  for (const e of events) {
    if (e.type === 'countdown') beepCountdown();
    else if (e.type === 'finish') melodyFinish();
    else if (!e.late) {
      if (e.fase === 'descanso') beepRest();
      else if (e.fase === 'cambio' || e.fase === 'preparacion' || e.fase === 'decision') beepSoft();
      else beepWork();
      const st = run.steps[e.index];
      if (st) speak(st.fase === 'descanso' ? 'Descanso' : st.titulo);
    }
  }
}

function etiqueta(st: Step): string {
  if (st.ronda && st.fase === 'intervalo') return `Ronda ${st.ronda} de ${st.rondas}`;
  if (st.pos && st.total) {
    const b = st.bloque === 'calentamiento' ? 'Calentamiento' : st.bloque === 'enfriamiento' ? 'Enfriamiento' : 'Movilidad';
    return `${b} · ${st.pos} de ${st.total}`;
  }
  if (st.bloque === 'cierre') return `Cierre · ronda ${st.serie ?? st.ronda} de ${st.series ?? st.rondas}`;
  if (st.fase === 'descanso' && st.serie && st.series) return `Serie ${st.serie} de ${st.series} hecha`;
  if (st.serie && st.series) return `Serie ${st.serie} de ${st.series}`;
  return FASE[st.fase];
}

function siguiente(st: Step | undefined): string {
  if (!st) return 'Fin de la sesión';
  if (st.fase === 'descanso') return `Descanso ${st.duracion} s`;
  if (st.fase === 'cambio') return 'Cambio de lado';
  if (st.fase === 'intervalo') return `${st.titulo} (ronda ${st.ronda}): ${st.items?.join(' + ')}`;
  if (st.fase === 'decision') return 'Cierre opcional';
  const partes = [st.titulo];
  if (st.serie && st.series && st.bloque === 'principal') partes.push(`serie ${st.serie} de ${st.series}`);
  if (st.lado) partes.push(`lado ${st.lado}`);
  return partes.join(' · ');
}

/** Próximo paso de trabajo (para mostrar en el descanso). */
function proximoTrabajo(run: Run): Step | undefined {
  for (let i = run.index + 1; i < run.steps.length; i++) {
    const s = run.steps[i];
    if (s.fase === 'trabajo' || s.fase === 'intervalo' || s.fase === 'decision') return s;
    if (s.bloque === 'enfriamiento') return s;
  }
  return undefined;
}

/** Peso que hay montado antes del paso actual. */
function pesoAnterior(run: Run): number | null {
  for (let i = run.index - 1; i >= 0; i--) {
    const p = run.steps[i].peso;
    if (p != null) return p;
  }
  return null;
}

export function SessionRun({ id }: { id: SessionId }) {
  const valid = !!PLAN.sesiones[id];
  const [run, setRun] = useState<Run | null>(() => {
    const r = loadRun();
    if (r && r.sessionId === id) return r;
    return valid && audioUnlocked() ? nuevaRun(id) : null;
  });
  const runRef = useRef<Run | null>(run);
  const [now, setNow] = useState(Date.now());
  const [needsTap, setNeedsTap] = useState(!audioUnlocked());
  const [salir, setSalir] = useState(false);
  const [tecnica, setTecnica] = useState<string[] | null>(null);
  const [terminada, setTerminada] = useState<Run | null>(null);

  useWakeLock(!!run && !terminada);

  const commit = (r0: Run, events: TimerEvent[]) => {
    const prev = runRef.current;
    const r = prev ? trackTransition(prev, r0, Date.now()) : r0;
    runRef.current = r;
    if (events.length) playEvents(events, r);
    const changed = !prev || prev.index !== r.index || prev.pausedAt !== r.pausedAt || prev.extra !== r.extra
      || prev.rondasFallidas !== r.rondasFallidas || prev.finishedAt !== r.finishedAt
      || prev.logs !== r.logs || prev.pendientes !== r.pendientes;
    if (changed) {
      setRun(r);
      if (r.finishedAt != null) void terminar(r);
      else saveRun(r);
    }
    setNow(Date.now());
  };

  const terminar = async (r: Run) => {
    clearRun();
    setTerminada(r);
    await addRecord(recordFromRun(r));
  };

  // Primer paso de una sesión nueva.
  useEffect(() => {
    if (run && run.index === 0 && Date.now() - run.startedAt < 1000) {
      saveRun(run);
      playEvents([{ type: 'phase', fase: run.steps[0].fase, index: 0, late: false }], run);
    }
  }, []);

  // Bucle de refresco: el tiempo sale siempre de las marcas de tiempo.
  useEffect(() => {
    const loop = () => {
      const r = runRef.current;
      if (!r || r.finishedAt != null) return;
      const res = tick(r, Date.now());
      commit(res.run, res.events);
    };
    const t = setInterval(loop, 200);
    const onVis = () => document.visibilityState === 'visible' && loop();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const act = (fn: (r: Run, now: number) => { run: Run; events: TimerEvent[] } | Run) => {
    const r = runRef.current;
    if (!r) return;
    const res = fn(r, Date.now());
    if ('events' in res) commit(res.run, res.events);
    else commit(res, []);
  };

  const tapStart = () => {
    unlockAudio();
    setNeedsTap(false);
    if (!runRef.current && valid) {
      const r = nuevaRun(id);
      runRef.current = r;
      setRun(r);
      saveRun(r);
      playEvents([{ type: 'phase', fase: r.steps[0].fase, index: 0, late: false }], r);
    }
  };

  if (!valid) {
    go('/');
    return null;
  }

  if (terminada) return <Finished run={terminada} />;

  if (!run) {
    return (
      <div class="run phase-preparacion">
        <div class="run-start">
          <p class="overline">{PLAN.sesiones[id].nombre}</p>
          <h1>{PLAN.sesiones[id].subtitulo}</h1>
          <button class="btn primary big" onClick={tapStart}>
            <Icon name="play" size={24} fill /> Empezar sesión
          </button>
          <button class="btn ghost light" onClick={() => go('/')}>
            Volver
          </button>
        </div>
      </div>
    );
  }

  const st = current(run)!;
  const rest = remainingMs(run, now);
  const paused = run.pausedAt != null;
  const nextStep = run.steps[run.index + 1];
  const prox = st.fase === 'descanso' || st.fase === 'preparacion' || st.fase === 'cambio' ? proximoTrabajo(run) : undefined;
  const deTecnica = (s?: Step) => (s?.ejercicio ? [s.ejercicio] : s?.ejercicios);
  const tecnicas = deTecnica(st) ?? deTecnica(prox) ?? [];
  const pesoAntes = pesoAnterior(run);
  const cambioCarga = prox?.peso != null && pesoAntes != null && prox.peso !== pesoAntes ? prox.peso : null;
  const pesoMostrar = st.peso ?? prox?.peso;
  const fallida = st.ronda != null && run.rondasFallidas.includes(st.ronda);
  const guiado = st.bloque === 'calentamiento' || st.bloque === 'enfriamiento';
  const pend = run.pendientes?.[0];
  const showLog = !(st.fase === "trabajo" && st.duracion == null) && st.fase !== "intervalo" && st.fase !== "decision";
  const vezPasada = st.fase === "trabajo" && st.bloque === "principal" && st.ejercicio ? resumenVez(ultimaVez(getSnapshot().historial, st.ejercicio)) : null;

  return (
    <div class={`run phase-${st.fase} ${st.tanda ? `tanda-${st.tanda}` : ""} ${paused ? "paused" : ""} ${pend && showLog ? "with-log" : ""}`}>
      <header class="run-top">
        <button class="run-icon" onClick={() => setSalir(true)} aria-label="Salir de la sesión">
          ✕
        </button>
        <span class="run-label">{etiqueta(st)}</span>
        {tecnicas.length > 0 ? (
          <button class="run-icon" onClick={() => setTecnica(tecnicas)} aria-label="Técnica">
            <Icon name="info" size={22} />
          </button>
        ) : (
          <span class="run-icon ghost" />
        )}
      </header>
      <div class="run-progress" aria-hidden="true">
        <span style={{ width: `${Math.round(progress(run, now) * 1000) / 10}%` }} />
      </div>

      <section class="run-main" key={run.index}>
        <p class="run-phase">{paused ? 'En pausa' : FASE[st.fase]}</p>

        {st.fase === 'descanso' && prox ? (
          <>
            <div class="run-clock">{clock(rest ?? 0)}</div>
            <p class="run-up">Sigue</p>
            <h1 class="run-title sm">{prox.titulo}</h1>
            <p class="run-sub">{siguiente(prox).split(' · ').slice(1).join(' · ')}</p>
          </>
        ) : st.fase === 'intervalo' ? (
          <>
            <h1 class="run-title xl">{st.titulo}</h1>
            <ul class="run-items">
              {st.items?.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
            <div class="run-clock">{clock(rest ?? 0)}</div>
          </>
        ) : st.fase === 'decision' ? (
          <>
            <h1 class="run-title sm">{st.titulo}</h1>
            <p class="run-sub">{st.indicacion}</p>
            {st.aviso && <p class="fin-aviso">{st.aviso}</p>}
          </>
        ) : (
          <>
            <h1 class="run-title">{st.titulo}</h1>
            {st.lado && <p class="run-side">{st.ladoTipo === 'brazo' ? 'Brazo' : st.ladoTipo === 'pierna' ? 'Pierna' : 'Lado'} {st.lado}</p>}
            {rest != null ? (
              <div class="run-clock">{clock(rest)}</div>
            ) : (
              <div class="run-clock reps">
                {st.evaluacion ? "Máx." : st.repsMax ? `${st.reps}–${st.repsMax}` : st.reps}
                <small>{st.evaluacion ? `serie de evaluación: meta ${st.evaluacion}` : "repeticiones"}</small>
              </div>
            )}
            {st.indicacion && <p class="run-sub">{st.indicacion}</p>}
          </>
        )}

        {pesoMostrar != null && st.fase !== 'decision' && (
          <p class={`run-weight ${cambioCarga != null ? 'change' : ''}`}>
            {cambioCarga != null && 'Cambia la carga: '}
            <b>{kg(pesoMostrar)} kg</b> · {describeLoad(loadFor(pesoMostrar, PLAN.equipo.base, PLAN.equipo.discos))}
          </p>
        )}
        {rest == null && st.fase === 'trabajo' && <p class="run-elapsed">{clock(elapsedMs(run, now))}</p>}
        {vezPasada && <p class="run-last">La vez pasada: {vezPasada}</p>}
      </section>

      {pend && showLog ? (
        <LogPanel
          key={pend.step}
          step={run.steps[pend.step]}
          segundos={pend.segundos}
          anterior={ultimaVez(getSnapshot().historial, run.steps[pend.step].ejercicio ?? "")}
          quedan={run.pendientes?.length ?? 0}
          onSave={(v: LogInput) => act((r) => saveLog(r, pend, v))}
          onSkip={() => act((r) => skipPending(r, pend.step))}
        />
      ) : st.fase !== "descanso" && st.fase !== "decision" && (
        <p class="run-next">
          <span>Sigue:</span> {siguiente(nextStep)}
        </p>
      )}

      <footer class="run-actions">
        {st.fase === 'decision' ? (
          <div class="row2">
            <button class="btn run-primary" onClick={() => act(next)}>
              Sí, vamos
            </button>
            <button class="btn run-secondary" onClick={() => act(skipBlock)}>
              No, terminar
            </button>
          </div>
        ) : st.fase === 'descanso' ? (
          <div class="row2">
            <button class="btn run-primary" onClick={() => act(next)}>
              Saltar descanso
            </button>
            <button class="btn run-secondary" onClick={() => act((r) => addSeconds(r, 15))}>
              +15 s
            </button>
          </div>
        ) : st.fase === 'intervalo' ? (
          <button class={`btn run-secondary wide ${fallida ? 'on' : ''}`} onClick={() => act((r) => toggleRondaFallida(r, st.ronda!))}>
            {fallida ? '✕ Ronda no completada (toca para corregir)' : 'No completé esta ronda'}
          </button>
        ) : (
          <button class="btn run-primary wide" onClick={() => act(next)}>
            {st.fase === 'trabajo' && rest == null ? 'Listo' : st.fase === 'trabajo' ? 'Terminar serie' : 'Siguiente'}
          </button>
        )}
        <div class="row3">
          <button class="btn run-ghost" onClick={() => act(back)} disabled={run.index === 0}>
            <Icon name="atras" size={20} /> Atrás
          </button>
          <button class="btn run-ghost" onClick={() => act((r, t) => (paused ? resume(r, t) : pause(r, t)))}>
            {paused ? <Icon name="play" size={20} fill /> : <span class="pause-ico" />} {paused ? 'Seguir' : 'Pausa'}
          </button>
          {guiado ? (
            <button class="btn run-ghost" onClick={() => act(skipBlock)}>
              Saltar {st.bloque === 'calentamiento' ? 'calent.' : 'enfr.'}
            </button>
          ) : (
            <button class="btn run-ghost" onClick={() => act(next)} disabled={st.fase === 'decision'}>
              Saltar
            </button>
          )}
        </div>
      </footer>

      {needsTap && (
        <div class="run-overlay" onClick={tapStart}>
          <div>
            <p>Sesión en curso</p>
            <button class="btn primary big">Toca para continuar</button>
            <small>Hace falta un toque para activar los avisos de sonido.</small>
          </div>
        </div>
      )}

      {tecnica && (
        <div class="sheet-backdrop" onClick={() => setTecnica(null)}>
          <div class="sheet tall" onClick={(e) => e.stopPropagation()}>
            <div class="sheet-handle" />
            {tecnica.map((ej) => (
              <>
                <h2>{PLAN.ejercicios[ej]?.nombre}</h2>
                <TechniqueBody id={ej} />
              </>
            ))}
            <button class="btn secondary" onClick={() => setTecnica(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {salir && (
        <div class="sheet-backdrop" onClick={() => setSalir(false)}>
          <div class="sheet" onClick={(e) => e.stopPropagation()}>
            <div class="sheet-handle" />
            <h2>¿Salir de la sesión?</h2>
            <p class="muted">El cronómetro sigue corriendo mientras decides.</p>
            <button class="btn primary" onClick={() => setSalir(false)}>
              Seguir entrenando
            </button>
            <button class="btn secondary" onClick={() => { setSalir(false); act((r, t) => ({ run: finishNow(r, t), events: [{ type: 'finish' }] })); }}>
              Terminar ahora y guardar
            </button>
            <button class="btn ghost" onClick={() => { clearRun(); go('/'); }}>
              Descartar la sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const FRASES = [
  'Constancia gana. Nos vemos en la próxima.',
  'Un día más en la cuenta. Bien hecho.',
  'Tu yo de dentro de un mes te lo agradece.',
  'Hecho. Así se construye la fuerza.',
];

function Finished({ run: inicial }: { run: Run }) {
  const [run, setRun] = useState(inicial);
  const [aire, setAire] = useState<boolean | null>(null);
  const [rirThruster, setRirThruster] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const min = Math.max(1, Math.round(((run.finishedAt ?? Date.now()) - run.startedAt) / 60000));
  const intervalos = run.steps.filter((s) => s.fase === 'intervalo');
  const rondas = intervalos.length;
  const completa = mainBlockDone(run);
  const frase = FRASES[run.startedAt % FRASES.length];
  const pend = run.pendientes?.[0];
  const avisos = avisosDe(setLogs(run));
  const { state } = getSnapshot();
  const preguntarAire =
    run.sessionId === 'C' && rondas > 0 && run.rondasFallidas.length === 0 && intervalos[0].duracion === PLAN.intervalosC[PLAN.intervalosC.length - 1];

  const guardar = async () => {
    setGuardando(true);
    const base = recordFromRun(run);
    await updateRecord(base.id, {
      series: base.series,
      avisos: base.avisos,
      intervalo: base.intervalo ? { ...base.intervalo, aireDeSobra: aire ?? undefined, rirThruster: rirThruster ?? undefined, flexionesExtra: state.flexionesExtraC } : undefined,
    });
    await evaluarPendientes();
    go('/');
  };

  return (
    <div class="run phase-fin scroll">
      {completa && (
        <div class="confetti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={`--i:${i}`} />
          ))}
        </div>
      )}
      <div class="run-start">
        <p class="overline">{PLAN.sesiones[run.sessionId].nombre}</p>
        <h1>{completa ? '¡Sesión terminada!' : 'Sesión guardada'}</h1>
        <p class="big-stat">
          {min} <small>min</small>
        </p>
        {rondas > 0 && (
          <p class="run-sub">
            Rondas completadas: {rondas - run.rondasFallidas.length} de {rondas}
          </p>
        )}
        <p class="run-sub">{completa ? frase : 'No terminaste el bloque principal; queda en el historial como incompleta.'}</p>

        {pend && (
          <LogPanel
            key={pend.step}
            light
            step={run.steps[pend.step]}
            segundos={pend.segundos}
            anterior={ultimaVez(getSnapshot().historial, run.steps[pend.step].ejercicio ?? '')}
            quedan={run.pendientes?.length ?? 0}
            onSave={(v) => setRun((r) => saveLog(r, pend, v))}
            onSkip={() => setRun((r) => skipPending(r, pend.step))}
          />
        )}

        {preguntarAire && (
          <div class="fin-q">
            <p>¿Cómo terminaste los intervalos?</p>
            <div class="row2">
              <button class={`btn run-secondary ${aire === false ? 'on' : ''}`} onClick={() => setAire(false)}>
                Justo
              </button>
              <button class={`btn run-secondary ${aire === true ? 'on' : ''}`} onClick={() => setAire(true)}>
                Con aire de sobra
              </button>
            </div>
          </div>
        )}

        {preguntarAire && intervalos[0].ejercicios?.includes('thruster') && (
          <div class="fin-q">
            <p>¿Cuántos thrusters te sobraban por tanda? (RIR)</p>
            <div class="row5">
              {[0, 1, 2, 3, 4].map((r) => (
                <button key={r} class={`btn run-secondary ${rirThruster === r ? 'on' : ''}`} onClick={() => setRirThruster(r)}>
                  {r === 4 ? '4+' : r}
                </button>
              ))}
            </div>
          </div>
        )}

        {avisos.includes('articular') && <p class="fin-aviso">{AVISO_ARTICULAR}</p>}
        {avisos.includes('lumbar') && <p class="fin-aviso">{AVISO_LUMBAR}</p>}

        <button class="btn primary big" onClick={guardar} disabled={guardando}>
          {pend ? 'Guardar sin registrar el resto' : 'Guardar y volver al inicio'}
        </button>
      </div>
    </div>
  );
}

function resumenVez(logs: import('../../store/types').SetLog[]): string | null {
  const l = logs.filter((x) => !x.evaluacion);
  if (!l.length) return null;
  const vals = l.map((x) => (x.segundos != null ? `${x.segundos} s` : `${x.reps}`)).join(' · ');
  return l[0].peso != null ? `${vals} con ${kg(l[0].peso)} kg` : vals;
}

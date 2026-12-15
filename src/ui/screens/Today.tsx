import { useState } from 'preact/hooks';
import { PLAN } from '../../data/plan';
import type { SessionId } from '../../data/types';
import { cycleInfo } from '../../engine/cycle';
import { DIAS, DIAS_CORTOS, addDays, fechaCorta, fechaLarga, mondayOf, todayISO, weekday } from '../../engine/dates';
import { describeLoad, kg, loadFor } from '../../engine/plates';
import { racha, sesionesSemana } from '../../engine/stats';
import { buildSessionView, textoTanda, type SessionView } from '../../engine/today';
import { updateState, useStore } from '../../store/store';
import { AVISO_ARTICULAR, AVISO_LUMBAR, aceptarSugerencia, rechazarSugerencia } from '../../engine/progression';
import type { Suggestion } from '../../store/types';
import { diffDays } from '../../engine/dates';
import { computeAchievements } from '../../engine/achievements';
import { Figure } from '../../figures/Figure';
import { Icon } from '../components/Icon';
import { PlanUpdated } from '../components/PlanUpdated';
import { cantidad, detalle, minutos, pesoTexto, plural } from '../format';
import { go } from '../router';
import { unlockAudio } from '../../audio/alerts';
import { loadRun } from '../../store/run';
import { applyUpdate, useUpdateAvailable } from '../../pwa';

const ELECCION = 'kb.eleccion';
const ORDEN: SessionId[] = ['A', 'B', 'C', 'CL', 'M'];

function leerEleccion(hoy: string): SessionId | null {
  try {
    const e = JSON.parse(sessionStorage.getItem(ELECCION) ?? 'null');
    return e?.fecha === hoy ? e.id : null;
  } catch {
    return null;
  }
}

export function Today() {
  const { settings, state, historial } = useStore();
  const hoy = todayISO();
  const cyc = cycleInfo(PLAN, hoy);
  const planeada = settings.semana[weekday(hoy)];
  const [eleccion, setEleccion] = useState<SessionId | null>(() => leerEleccion(hoy));
  const [picker, setPicker] = useState(false);
  const id: SessionId | null = eleccion ?? (planeada === 'descanso' ? null : planeada);

  const elegir = (s: SessionId) => {
    sessionStorage.setItem(ELECCION, JSON.stringify({ fecha: hoy, id: s }));
    setEleccion(s);
    setPicker(false);
  };

  const hechos = historial.filter((h) => h.completada);
  const r = racha(settings.semana, hechos, hoy);
  const semana = sesionesSemana(hechos, hoy);
  const view = id ? buildSessionView(PLAN, id, state, settings, cyc.descarga) : null;
  const enCurso = loadRun();
  const hayVersion = useUpdateAvailable();
  const nuevoLogro = computeAchievements(PLAN, historial, state.medidas).find(
    (l) => l.fecha && !(state.logrosVistos ?? []).includes(l.id),
  );
  const pesos = state.medidas.filter((m) => m.pesoKg != null).map((m) => m.fecha).sort();
  const ultimoPesaje = pesos[pesos.length - 1];
  const tocaPesarse = !ultimoPesaje || (!cyc.antesDeInicio && diffDays(ultimoPesaje, hoy) >= 7);
  const [celebrar, setCelebrar] = useState<string | null>(null);
  // Aviso de seguridad si hubo dolor en los últimos 3 días.
  const reciente = [...historial].reverse().find((h) => h.avisos?.length && diffDays(h.fecha, hoy) <= 3);
  const aviso = reciente?.avisos?.includes('lumbar') ? 'lumbar' : reciente?.avisos?.[0];

  const aceptar = (s: Suggestion) => {
    updateState((st) => aceptarSugerencia(PLAN, st, s.id));
    if (s.tipo === 'peso') {
      const ex = PLAN.ejercicios[s.ejercicio];
      setCelebrar(`¡Nuevo peso! ${ex?.nombre ?? ''}: ${kg(s.hasta)} kg`);
      setTimeout(() => setCelebrar(null), 3500);
    }
  };

  return (
    <div class="screen today">
      <header class="top">
        <div>
          <p class="overline">{fechaLarga(hoy)}</p>
          <h1>Hoy</h1>
        </div>
      </header>

      {enCurso && (
        <button
          class="notice accent resume"
          onClick={() => {
            unlockAudio();
            go(`/sesion/${enCurso.sessionId}`);
          }}
        >
          <Icon name="play" size={20} fill />
          <p>
            Tienes la <b>{PLAN.sesiones[enCurso.sessionId].nombre}</b> en curso. <u>Continuar</u>
          </p>
        </button>
      )}

      {cyc.antesDeInicio && (
        <div class="notice">
          <Icon name="info" size={20} />
          <p>
            El plan empieza el <b>lunes {fechaCorta(PLAN.inicio)}</b> ({plural(cyc.diasParaInicio, 'día', 'días')}). Mientras
            tanto puedes probar cualquier sesión.
          </p>
        </div>
      )}

      {aviso && (
        <div class="notice warn">
          <Icon name="info" size={20} />
          <div>
            <p>{aviso === 'lumbar' ? AVISO_LUMBAR : AVISO_ARTICULAR}</p>
            {aviso === 'articular' && id !== 'M' && (
              <button class="link-btn" onClick={() => elegir('M')}>
                Cambiar hoy a movilidad
              </button>
            )}
          </div>
        </div>
      )}

      {nuevoLogro && (
        <div class="celebrate" role="status">
          <span>{nuevoLogro.icono}</span>
          <p>
            Nuevo logro: {nuevoLogro.titulo}
            <small>{nuevoLogro.descripcion}</small>
          </p>
          <button
            class="close"
            aria-label="Cerrar"
            onClick={() => updateState((s) => ({ ...s, logrosVistos: [...(s.logrosVistos ?? []), nuevoLogro.id] }))}
          >
            ✕
          </button>
        </div>
      )}

      {hayVersion && !enCurso && (
        <button class="notice resume" onClick={applyUpdate}>
          <Icon name="info" size={20} />
          <p>
            Nueva versión disponible: <u>actualizar</u>
          </p>
        </button>
      )}

      <PlanUpdated />

      {tocaPesarse && (
        <button class="notice resume" onClick={() => go('/progreso')}>
          <Icon name="progreso" size={20} />
          <p>
            Registro semanal: anota tu peso corporal. <u>Ir a Progreso</u>
          </p>
        </button>
      )}

      {celebrar && (
        <div class="celebrate" role="status">
          <span>🎉</span>
          <p>{celebrar}</p>
        </div>
      )}

      {state.sugerencias.filter((s) => !PLAN.ejercicios[s.ejercicio]?.inactivo).map((s) => (
        <div class="suggestion" key={s.id}>
          <div class="sug-head">
            <span class={`sug-ico ${s.tipo === 'bajar' ? 'down' : ''}`}>
              <Icon name="arriba" size={18} />
            </span>
            <b>{s.mensaje}</b>
          </div>
          {s.detalle && <p>{s.detalle}</p>}
          <div class="sug-actions">
            <button class="btn primary sm" onClick={() => aceptar(s)}>
              Aceptar
            </button>
            <button class="btn secondary sm" onClick={() => updateState((st) => rechazarSugerencia(st, s.id))}>
              Ahora no
            </button>
          </div>
        </div>
      ))}

      {view ? (
        <SessionCard view={view} planeada={!eleccion || eleccion === planeada} onCambiar={() => setPicker(true)} />
      ) : (
        <div class="card rest">
          <p class="overline">{DIAS[weekday(hoy)]}</p>
          <h2>Hoy toca descanso</h2>
          <p class="muted">Descansar también es parte del plan. Si quieres moverte, elige una sesión.</p>
          <button class="btn secondary" onClick={() => setPicker(true)}>
            <Icon name="cambiar" size={20} /> Elegir una sesión
          </button>
        </div>
      )}

      <section class="stats">
        <div class="stat">
          <span class="stat-icon fire">
            <Icon name="fuego" size={18} fill />
          </span>
          <b>{r}</b>
          <span>{r === 1 ? 'día de racha' : 'días de racha'}</span>
        </div>
        <div class="stat">
          <b>
            {semana}
            <small> / {PLAN.metaSemanal}</small>
          </b>
          <span>sesiones esta semana</span>
        </div>
        <div class="stat">
          <b>
            {cyc.antesDeInicio ? '—' : cyc.semanaCiclo}
            <small> / {PLAN.ciclo.length}</small>
          </b>
          <span>{cyc.antesDeInicio ? 'ciclo sin empezar' : cyc.info.enfoque.toLowerCase()}</span>
        </div>
      </section>

      {!cyc.antesDeInicio && (
        <p class={`cycle-note ${cyc.descarga ? 'deload' : ''}`}>
          Semana {cyc.semanaCiclo} del ciclo: {cyc.info.detalle}.
          {cyc.descarga && !settings.descargaActiva && ' (Descarga desactivada en Ajustes.)'}
        </p>
      )}

      <WeekStrip hoy={hoy} />

      {picker && (
        <div class="sheet-backdrop" onClick={() => setPicker(false)}>
          <div class="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Elegir sesión">
            <div class="sheet-handle" />
            <h2>Elegir sesión</h2>
            <p class="muted">Si te saltaste un día o quieres mover la semana.</p>
            {ORDEN.map((s) => {
              const ses = PLAN.sesiones[s];
              const v = buildSessionView(PLAN, s, state, settings, cyc.descarga);
              return (
                <button key={s} class={`pick ${s === id ? 'on' : ''}`} onClick={() => elegir(s)}>
                  <span class={`badge s-${s}`}>{s === 'CL' ? 'C·' : s}</span>
                  <span class="pick-text">
                    <b>{ses.nombre}</b>
                    <small>
                      {ses.subtitulo} · ≈ {v.minutos} min{s === planeada ? ' · la de hoy' : ''}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function SessionCard({ view, planeada, onCambiar }: { view: SessionView; planeada: boolean; onCambiar: () => void }) {
  const s = view.session;
  const extras = [s.calentamiento && 'calentamiento', s.enfriamiento && 'enfriamiento'].filter(Boolean).join(' y ');
  const nEj = new Set(view.ejercicios.map((e) => e.ejercicio)).size;
  const meta = [`≈ ${view.minutos} min`];
  if (s.tipo === 'fuerza') meta.push(plural(nEj, 'ejercicio', 'ejercicios'));
  if (s.tipo === 'movilidad') meta.push(plural(s.items.length, 'ejercicio', 'ejercicios'));
  if (view.cambiosCarga > 0) meta.push(plural(view.cambiosCarga, 'cambio de carga', 'cambios de carga'));

  return (
    <article class={`card session t-${s.tipo}`}>
      <div class="session-head">
        <span class={`badge big s-${s.id}`}>{s.id === 'CL' ? 'C·' : s.id}</span>
        <div>
          <p class="overline">
            {s.nombre}
            {!planeada && ' · elegida'}
          </p>
          <h2>{s.subtitulo}</h2>
        </div>
      </div>
      <div class="chips">
        {view.descarga && <span class="chip warn">Semana de descarga</span>}
        {s.opcional && <span class="chip">Opcional</span>}
      </div>
      <p class="meta">{meta.join(' · ')}</p>
      {s.aviso && (
        <div class="notice warn">
          <Icon name="info" size={20} />
          <p>{s.aviso}</p>
        </div>
      )}

      {view.grupos.length > 0 && s.tipo === 'fuerza' && (
        <div class="loads">
          {view.grupos.map((g, i) => {
            const load = loadFor(g.peso, PLAN.equipo.base, PLAN.equipo.discos);
            return (
              <div class="load" key={g.peso}>
                <span class="load-step">{i + 1}</span>
                <div>
                  <b>{kg(g.peso)} kg</b> <small>{describeLoad(load)}</small>
                  <p>{g.ejercicios.join(', ')}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {s.tipo === 'fuerza' && (
        <ul class="ex-list">
          {view.ejercicios.map((e, i) => {
            const ex = PLAN.ejercicios[e.ejercicio];
            const prev = view.ejercicios[i - 1];
            const inicioSuper = e.superserie != null && prev?.superserie !== e.superserie;
            return (
              <li key={`${e.ejercicio}-${i}`} class={e.superserie != null ? 'in-super' : ''}>
                {inicioSuper && <span class="super-label">Superserie · {e.descanso[1]} s de descanso después del par</span>}
                <button class="ex" onClick={() => go(`/tecnica/${e.ejercicio}`)} aria-label={`Técnica de ${e.nombre}`}>
                  <Figure pose={ex.figuras[0]} class="thumb" />
                  <span class="ex-text">
                    <b>{e.nombre}</b>
                    <small>
                      {detalle(e)} · {pesoTexto(e.peso)}
                    </small>
                  </span>
                  <Icon name="info" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {view.acondicionamiento && (
        <div class="cond">
          <div class="cond-big">
            <div>
              <b>{view.acondicionamiento.rondas}</b>
              <span>rondas</span>
            </div>
            <div>
              <b>{view.acondicionamiento.intervalo} s</b>
              <span>por tanda</span>
            </div>
            <div>
              <b>{kg(view.acondicionamiento.peso)} kg</b>
              <span>{describeLoad(loadFor(view.acondicionamiento.peso, PLAN.equipo.base, PLAN.equipo.discos))}</span>
            </div>
          </div>
          {view.acondicionamiento.tandas.map((t, i) => (
            <div class="tanda" key={t.nombre}>
              <span class={`tanda-n n${i + 1}`}>{t.nombre}</span>
              <span>
                {t.items.map((it, k) => (
                  <>
                    {k > 0 && ' + '}
                    <button class="tanda-ex" onClick={() => go(`/tecnica/${it.ejercicio}`)} aria-label={`Técnica de ${it.nombre}`}>
                      {textoTanda(PLAN, it)}
                    </button>
                  </>
                ))}
                <small> · {i === 0 ? 'rondas impares' : 'rondas pares'}</small>
              </span>
            </div>
          ))}
          {view.acondicionamiento.cierre && s.tipo === 'acondicionamiento' && s.cierre && (
            <p class="muted small">
              Cierre opcional: {s.cierre.rondasMin} a {s.cierre.rondasMax} rondas de plancha{' '}
              {cantidad({ segundos: s.cierre.items[0].segundos })} + {s.cierre.items[1].reps} puentes de glúteo. {s.cierre.aviso}
            </p>
          )}
        </div>
      )}

      {s.tipo === 'movilidad' && (
        <ul class="mob-list">
          {s.items.map((it) => (
            <li key={it.nombre}>
              <span>{it.nombre}</span>
              <b>
                {minutos(it.segundos)}
                {it.porLado ? ' por lado' : ''}
              </b>
            </li>
          ))}
        </ul>
      )}

      {extras && <p class="muted small">Incluye {extras} guiados (puedes saltarlos).</p>}

      <button
        class="btn primary big"
        onClick={() => {
          unlockAudio();
          go(`/sesion/${s.id}`);
        }}
      >
        <Icon name="play" size={22} fill /> Empezar
      </button>
      <button class="btn ghost" onClick={onCambiar}>
        <Icon name="cambiar" size={18} /> Cambiar sesión
      </button>
    </article>
  );
}

function WeekStrip({ hoy }: { hoy: string }) {
  const { settings, historial } = useStore();
  const lunes = mondayOf(hoy);
  const dias = Array.from({ length: 7 }, (_, i) => addDays(lunes, i));
  return (
    <section class="week">
      {dias.map((d) => {
        const p = settings.semana[weekday(d)];
        const hecho = historial.some((h) => h.fecha === d && h.completada);
        return (
          <div key={d} class={`day ${d === hoy ? 'today' : ''} ${hecho ? 'done' : ''} ${d < hoy ? 'past' : ''}`}>
            <span class="dow">{DIAS_CORTOS[weekday(d)]}</span>
            <span class={`dot ${p === 'descanso' ? 'rest' : `s-${p}`}`}>{p === 'descanso' ? '–' : p === 'CL' ? 'C·' : p}</span>
          </div>
        );
      })}
    </section>
  );
}

// Ajustes de la etapa 4: semana, pesos a mano, respaldo y reinicio.
import { useEffect, useRef, useState } from 'preact/hooks';
import { PLAN } from '../../data/plan';
import type { DayPlan } from '../../data/types';
import { DIAS } from '../../engine/dates';
import { describeLoad, kg, loadFor, pesosPosibles } from '../../engine/plates';
import { BackupError, backupFileName, makeBackup, parseBackup, type Backup } from '../../store/backup';
import { defaultSettings, defaultState } from '../../store/defaults';
import { clearRun } from '../../store/run';
import { downloadJson } from '../../store/download';
import { PRE_V2_FILE, backupJson, type PreV2Backup } from '../../store/migrate';
import { deletePreV2Backup, getPreV2Backup, getSnapshot, replaceHistorial, updateSettings, updateState, useStore } from '../../store/store';

const OPCIONES: { v: DayPlan; t: string }[] = [
  { v: 'A', t: 'Sesión A (fuerza)' },
  { v: 'B', t: 'Sesión B (fuerza)' },
  { v: 'C', t: 'Sesión C (acondicionamiento)' },
  { v: 'CL', t: 'Sesión C ligera' },
  { v: 'M', t: 'Movilidad' },
  { v: 'descanso', t: 'Descanso' },
];
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];

export function WeekEditor() {
  const { settings } = useStore();
  const cambiado = ORDEN_DIAS.some((d) => settings.semana[d] !== PLAN.semanaTipo[d]);
  return (
    <div class="card">
      {ORDEN_DIAS.map((d) => (
        <label class="select-row" key={d}>
          <span>{DIAS[d].charAt(0).toUpperCase() + DIAS[d].slice(1)}</span>
          <select
            value={settings.semana[d]}
            onChange={(e) => updateSettings({ semana: { ...settings.semana, [d]: (e.target as HTMLSelectElement).value as DayPlan } })}
          >
            {OPCIONES.map((o) => (
              <option key={o.v} value={o.v}>
                {o.t}
              </option>
            ))}
          </select>
        </label>
      ))}
      {cambiado && (
        <button class="link-btn" onClick={() => updateSettings({ semana: { ...PLAN.semanaTipo } })}>
          Volver a la semana tipo del plan
        </button>
      )}
    </div>
  );
}

export function WeightsEditor() {
  const { state } = useStore();
  const posibles = pesosPosibles(PLAN.equipo.base, PLAN.equipo.discos);
  const ejercicios = Object.values(PLAN.ejercicios).filter((e) => e.escalones && !e.inactivo);
  const setPeso = (id: string, v: number) => updateState((s) => ({ ...s, pesos: { ...s.pesos, [id]: v } }));

  return (
    <div class="card">
      <p class="muted small">Por si la app se equivoca o quieres cambiar algo. Los cambios se aplican desde la próxima sesión.</p>
      {ejercicios.map((e) => {
        const actual = state.pesos[e.id] ?? e.escalones![0];
        return (
          <label class="select-row" key={e.id}>
            <span>
              {e.nombre}
              <small>{e.id === 'thruster' ? 'toda la Sesión C · ' : ''}{describeLoad(loadFor(actual, PLAN.equipo.base, PLAN.equipo.discos))}</small>
            </span>
            <select value={String(actual)} onChange={(ev) => setPeso(e.id, Number((ev.target as HTMLSelectElement).value))}>
              {posibles.map((w) => (
                <option key={w} value={String(w)}>
                  {kg(w)} kg
                </option>
              ))}
            </select>
          </label>
        );
      })}
      {Object.values(PLAN.ejercicios)
        .filter((e) => e.escalonesTiempo)
        .map((e) => {
          const actual = state.tiempos[e.id] ?? e.escalonesTiempo![0];
          const opciones = [...new Set([...e.escalonesTiempo!, actual])].sort((a, b) => a - b);
          return (
            <label class="select-row" key={`t-${e.id}`}>
              <span>
                {e.nombre}
                <small>tiempo por serie</small>
              </span>
              <select
                value={String(actual)}
                onChange={(ev) => updateState((s) => ({ ...s, tiempos: { ...s.tiempos, [e.id]: Number((ev.target as HTMLSelectElement).value) } }))}
              >
                {opciones.map((t) => (
                  <option key={t} value={String(t)}>
                    {t} s
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      <label class="select-row">
        <span>
          Sesión C: intervalo
          <small>una tanda cada…</small>
        </span>
        <select
          value={String(state.intervaloC)}
          onChange={(ev) => updateState((s) => ({ ...s, intervaloC: Number((ev.target as HTMLSelectElement).value) }))}
        >
          {PLAN.intervalosC.map((s, i) => (
            <option key={s} value={String(i)}>
              {s} s ({Math.floor(1200 / s)} rondas)
            </option>
          ))}
        </select>
      </label>
      <label class="select-row">
        <span>
          Sesión C: flexiones extra
          <small>por ronda en la tanda 2</small>
        </span>
        <select
          value={String(state.flexionesExtraC)}
          onChange={(ev) => updateState((s) => ({ ...s, flexionesExtraC: Number((ev.target as HTMLSelectElement).value) }))}
        >
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={String(n)}>
              +{n}
            </option>
          ))}
        </select>
      </label>
      <label class="select-row">
        <span>
          Sesión C: escaladores
          <small>por ronda en la tanda 2</small>
        </span>
        <select
          value={String(state.escaladoresC)}
          onChange={(ev) => updateState((s) => ({ ...s, escaladoresC: Number((ev.target as HTMLSelectElement).value) }))}
        >
          {PLAN.escaladoresC.map((n, i) => (
            <option key={n} value={String(i)}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

type Confirm = { tipo: 'importar'; backup: Backup } | { tipo: 'reiniciar' } | { tipo: 'borrar' };

export function DataTools() {
  const { historial } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const [previa, setPrevia] = useState<PreV2Backup | null>(null);
  useEffect(() => {
    getPreV2Backup().then((b) => setPrevia(b ?? null), () => {});
  }, []);

  const exportar = () => {
    const { settings, state, historial: h } = getSnapshot();
    const nombre = backupFileName();
    downloadJson(nombre, JSON.stringify(makeBackup(settings, state, h), null, 2));
    setMsg({ ok: true, t: `Respaldo descargado: ${nombre}` });
  };

  const leer = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const backup = parseBackup(await f.text());
      setConfirm({ tipo: 'importar', backup });
    } catch (err) {
      setMsg({ ok: false, t: err instanceof BackupError ? err.message : 'No se pudo leer el archivo.' });
    }
  };

  const aplicar = async () => {
    if (!confirm) return;
    if (confirm.tipo === 'importar') {
      const b = confirm.backup;
      updateSettings(b.settings);
      updateState(() => b.state);
      await replaceHistorial(b.historial);
      clearRun();
      setMsg({ ok: true, t: `Respaldo importado: ${b.historial.length} sesiones.` });
    } else if (confirm.tipo === 'reiniciar') {
      updateState((s) => ({ ...defaultState(), medidas: s.medidas, logrosVistos: s.logrosVistos }));
      clearRun();
      setMsg({ ok: true, t: 'Plan reiniciado: pesos, tiempos e intervalos vuelven al inicio. El historial se conserva.' });
    } else {
      updateSettings(defaultSettings());
      updateState(() => defaultState());
      await replaceHistorial([]);
      await deletePreV2Backup();
      setPrevia(null);
      clearRun();
      setMsg({ ok: true, t: 'Se borraron todos los datos.' });
    }
    setConfirm(null);
  };

  return (
    <div class="card">
      <button class="row-btn" onClick={exportar}>
        <span>
          <b>Exportar respaldo</b>
          <small>Descarga un archivo JSON con todo: {historial.length} sesiones, medidas y ajustes</small>
        </span>
      </button>
      {previa && (
        <button
          class="row-btn"
          onClick={() => {
            downloadJson(PRE_V2_FILE, backupJson(previa));
            setMsg({ ok: true, t: `Copia descargada: ${PRE_V2_FILE}` });
          }}
        >
          <span>
            <b>Descargar la copia previa al cambio de plan</b>
            <small>
              {previa.historial.length} sesiones, guardada el {new Date(previa.creado).toLocaleDateString('es')}
            </small>
          </span>
        </button>
      )}
      <button class="row-btn" onClick={() => file.current?.click()}>
        <span>
          <b>Importar respaldo</b>
          <small>Reemplaza los datos de este teléfono por los del archivo</small>
        </span>
      </button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={leer} />
      <button class="row-btn" onClick={() => setConfirm({ tipo: 'reiniciar' })}>
        <span>
          <b>Reiniciar el plan</b>
          <small>Pesos, tiempos e intervalos al inicio; conserva historial y medidas</small>
        </span>
      </button>
      <button class="row-btn danger" onClick={() => setConfirm({ tipo: 'borrar' })}>
        <span>
          <b>Borrar todos los datos</b>
          <small>Historial, medidas, progreso y ajustes</small>
        </span>
      </button>
      {msg && <p class={msg.ok ? 'form-ok' : 'form-error'}>{msg.t}</p>}

      {confirm && (
        <div class="sheet-backdrop" onClick={() => setConfirm(null)}>
          <div class="sheet" onClick={(e) => e.stopPropagation()}>
            <div class="sheet-handle" />
            {confirm.tipo === 'importar' && (
              <>
                <h2>¿Importar este respaldo?</h2>
                <p class="muted">
                  Trae {confirm.backup.historial.length} sesiones y {confirm.backup.state.medidas.length} medidas
                  {confirm.backup.exportado ? `, exportado el ${new Date(confirm.backup.exportado).toLocaleDateString('es')}` : ''}. Los datos
                  actuales de este teléfono ({historial.length} sesiones) se reemplazan.
                </p>
              </>
            )}
            {confirm.tipo === 'reiniciar' && (
              <>
                <h2>¿Reiniciar el plan?</h2>
                <p class="muted">Los pesos, tiempos, intervalos y sugerencias vuelven al inicio. El historial y las medidas se conservan.</p>
              </>
            )}
            {confirm.tipo === 'borrar' && (
              <>
                <h2>¿Borrar todos los datos?</h2>
                <p class="muted">Se borran el historial, las medidas, el progreso y los ajustes de este teléfono. No se puede deshacer; exporta un respaldo antes si lo quieres conservar.</p>
              </>
            )}
            <button class={`btn ${confirm.tipo === 'borrar' ? 'danger' : 'primary'}`} onClick={aplicar}>
              {confirm.tipo === 'importar' ? 'Importar y reemplazar' : confirm.tipo === 'reiniciar' ? 'Reiniciar' : 'Borrar todo'}
            </button>
            <button class="btn secondary" onClick={() => setConfirm(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

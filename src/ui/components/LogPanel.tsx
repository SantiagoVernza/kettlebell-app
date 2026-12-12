import { useState } from 'preact/hooks';
import type { Step } from '../../engine/steps';
import type { LogInput } from '../../engine/logs';
import { LUMBAR } from '../../engine/progression';
import type { SetLog } from '../../store/types';

const RIR = [0, 1, 2, 3, 4];

/** Valor inicial de repeticiones: la meta, o lo que hiciste la vez pasada si estaba dentro del rango. */
export function prefillReps(st: Step, anterior: SetLog[]): number {
  if (st.evaluacion) return st.evaluacion;
  const min = st.reps ?? 10;
  if (!st.repsMax) return min;
  const prev = anterior.find((l) => l.serie === st.serie && !l.evaluacion)?.reps;
  return prev != null ? Math.min(Math.max(prev, min), st.repsMax) : min;
}

export function LogPanel(props: {
  step: Step;
  segundos?: number;
  anterior: SetLog[];
  quedan: number;
  onSave: (v: LogInput) => void;
  onSkip: () => void;
  light?: boolean;
}) {
  const { step: st } = props;
  const porTiempo = st.duracion != null;
  const [reps, setReps] = useState(() => prefillReps(st, props.anterior));
  const [seg, setSeg] = useState(props.segundos ?? st.duracion ?? 0);
  const [dolor, setDolor] = useState(false);
  const [lumbar, setLumbar] = useState(false);
  const preguntaLumbar = LUMBAR.includes(st.ejercicio ?? '');

  return (
    <div class={`log ${props.light ? 'light' : ''}`} role="group" aria-label="Registrar serie">
      <div class="log-head">
        <b>
          {st.titulo} · serie {st.serie}
          {st.evaluacion ? ' (evaluación)' : ''}
        </b>
        <button class="log-skip" onClick={props.onSkip}>
          Omitir
        </button>
      </div>
      <div class="log-reps">
        <button aria-label="Menos" onClick={() => (porTiempo ? setSeg(Math.max(0, seg - 5)) : setReps(Math.max(0, reps - 1)))}>
          −
        </button>
        <span>
          {porTiempo ? seg : reps}
          <small>{porTiempo ? 's' : 'reps'}</small>
        </span>
        <button aria-label="Más" onClick={() => (porTiempo ? setSeg(seg + 5) : setReps(reps + 1))}>
          +
        </button>
      </div>
      <div class="log-pain">
        <label>
          <input type="checkbox" checked={dolor} onChange={(e) => setDolor((e.target as HTMLInputElement).checked)} /> Dolor articular
        </label>
        {preguntaLumbar && (
          <label>
            <input type="checkbox" checked={lumbar} onChange={(e) => setLumbar((e.target as HTMLInputElement).checked)} /> Dolor
            lumbar
          </label>
        )}
      </div>
      <p class="log-q">¿Cuántas repeticiones te sobraban? (RIR)</p>
      <div class="log-rir">
        {RIR.map((r) => (
          <button
            key={r}
            onClick={() => props.onSave({ reps: porTiempo ? undefined : reps, segundos: porTiempo ? seg : undefined, rir: r, dolor, dolorLumbar: lumbar })}
          >
            {r === 4 ? '4+' : r}
          </button>
        ))}
      </div>
      {props.quedan > 1 && <p class="log-more">{props.quedan - 1} serie(s) más por registrar</p>}
    </div>
  );
}

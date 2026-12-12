import { useState } from 'preact/hooks';
import { PLAN } from '../../data/plan';
import { computeAchievements } from '../../engine/achievements';
import { diffDays, fechaCorta, todayISO } from '../../engine/dates';
import { kg } from '../../engine/plates';
import { exerciseHistory, loggedExercises, medidaSeries } from '../../engine/series';
import { updateState, useStore } from '../../store/store';
import { Chart } from '../components/Chart';
import { Icon } from '../components/Icon';

function num(v: string): number | undefined {
  const n = Number(v.replace(',', '.'));
  return v.trim() && isFinite(n) && n > 0 ? n : undefined;
}

export function Progress() {
  const { historial, state } = useStore();
  const hoy = todayISO();
  const logros = computeAchievements(PLAN, historial, state.medidas);
  const hechos = logros.filter((l) => l.fecha);

  const pesos = medidaSeries(state.medidas, 'pesoKg');
  const cintura = medidaSeries(state.medidas, 'cinturaCm');
  const ultimoPeso = pesos[pesos.length - 1];
  const inicial = pesos[0];
  const ultimaCintura = cintura[cintura.length - 1];
  const tocaPeso = !ultimoPeso || diffDays(ultimoPeso.fecha, hoy) >= 7;
  const tocaCintura = !ultimaCintura || diffDays(ultimaCintura.fecha, hoy) >= 14;

  const [fecha, setFecha] = useState(hoy);
  const [peso, setPeso] = useState('');
  const [cin, setCin] = useState('');
  const [error, setError] = useState('');

  const guardarMedida = (e: Event) => {
    e.preventDefault();
    const p = num(peso);
    const c = num(cin);
    if (p == null && c == null) {
      setError('Escribe el peso, la cintura o ambos.');
      return;
    }
    if ((p != null && (p < 30 || p > 300)) || (c != null && (c < 40 || c > 250))) {
      setError('Revisa los valores: parecen fuera de rango.');
      return;
    }
    setError('');
    updateState((s) => {
      const otras = s.medidas.filter((m) => m.fecha !== fecha);
      const misma = s.medidas.find((m) => m.fecha === fecha);
      const nueva = { ...misma, fecha, ...(p != null ? { pesoKg: p } : {}), ...(c != null ? { cinturaCm: c } : {}) };
      return { ...s, medidas: [...otras, nueva].sort((a, b) => a.fecha.localeCompare(b.fecha)) };
    });
    setPeso('');
    setCin('');
  };

  const borrarMedida = (f: string) => updateState((s) => ({ ...s, medidas: s.medidas.filter((m) => m.fecha !== f) }));

  const ejercicios = loggedExercises(historial);
  const [ej, setEj] = useState<string | null>(null);
  const sel = ej && ejercicios.includes(ej) ? ej : ejercicios[0];
  const exDef = sel ? PLAN.ejercicios[sel] : null;
  const datos = sel ? exerciseHistory(historial, sel) : [];
  const porTiempo = exDef?.unidad === 'tiempo';

  return (
    <div class="screen">
      <header class="top">
        <div>
          <h1>Progreso</h1>
        </div>
      </header>

      <h2 class="section">
        Logros · {hechos.length} de {logros.length}
      </h2>
      <div class="achievements">
        {logros.map((l) => (
          <div key={l.id} class={`ach ${l.fecha ? 'on' : ''}`} title={l.descripcion}>
            <span class="ach-ico" aria-hidden="true">
              {l.icono}
            </span>
            <b>{l.titulo}</b>
            <small>{l.fecha ? fechaCorta(l.fecha) : l.descripcion}</small>
          </div>
        ))}
      </div>

      <h2 class="section">Peso corporal</h2>
      <section class="stats two">
        <div class="stat">
          <b>
            {ultimoPeso ? kg(ultimoPeso.y) : '—'}
            <small> kg</small>
          </b>
          <span>{ultimoPeso ? `al ${fechaCorta(ultimoPeso.fecha)}` : 'sin registros'}</span>
        </div>
        <div class="stat">
          <b>
            {ultimoPeso && inicial && pesos.length > 1 ? `${ultimoPeso.y - inicial.y > 0 ? '+' : ultimoPeso.y - inicial.y < 0 ? '−' : ''}${kg(Math.abs(Math.round((ultimoPeso.y - inicial.y) * 10) / 10))}` : '0'}
            <small> kg</small>
          </b>
          <span>desde el {inicial ? fechaCorta(inicial.fecha) : 'inicio'}</span>
        </div>
      </section>
      {(tocaPeso || tocaCintura) && (
        <p class="notice">
          <Icon name="info" size={20} />
          {tocaPeso && tocaCintura
            ? 'Toca registrar el peso (semanal) y la cintura (cada 15 días).'
            : tocaPeso
              ? 'Toca registrar tu peso de esta semana.'
              : 'Toca medir la cintura (cada 15 días).'}
        </p>
      )}

      <form class="card measure" onSubmit={guardarMedida}>
        <div class="fields">
          <label>
            <span>Fecha</span>
            <input type="date" value={fecha} max={hoy} onInput={(e) => setFecha((e.target as HTMLInputElement).value || hoy)} />
          </label>
          <label>
            <span>Peso (kg)</span>
            <input inputMode="decimal" placeholder={ultimoPeso ? kg(ultimoPeso.y) : 'kg'} value={peso} onInput={(e) => setPeso((e.target as HTMLInputElement).value)} />
          </label>
          <label>
            <span>Cintura (cm)</span>
            <input inputMode="decimal" placeholder={ultimaCintura ? kg(ultimaCintura.y) : '—'} value={cin} onInput={(e) => setCin((e.target as HTMLInputElement).value)} />
          </label>
        </div>
        {error && <p class="form-error">{error}</p>}
        <button class="btn primary" type="submit">
          Guardar medida
        </button>
      </form>

      <Chart titulo="Peso corporal (kg)" data={pesos} unidad="kg" />
      <Chart titulo="Cintura (cm)" data={cintura} unidad="cm" />

      {state.medidas.length > 0 && (
        <details class="card measures-list">
          <summary>Registros de medidas ({state.medidas.length})</summary>
          {[...state.medidas].reverse().map((m) => (
            <div class="m-row" key={m.fecha}>
              <span>{fechaCorta(m.fecha)}</span>
              <span>{m.pesoKg != null ? `${kg(m.pesoKg)} kg` : '—'}</span>
              <span>{m.cinturaCm != null ? `${kg(m.cinturaCm)} cm` : '—'}</span>
              <button class="link-btn danger sm" onClick={() => borrarMedida(m.fecha)} aria-label={`Borrar medida del ${fechaCorta(m.fecha)}`}>
                Borrar
              </button>
            </div>
          ))}
        </details>
      )}

      <h2 class="section">Por ejercicio</h2>
      {ejercicios.length === 0 ? (
        <div class="card empty">
          <Icon name="progreso" size={36} />
          <p>Registra tus series durante la sesión y aquí verás cómo evolucionan el peso y las repeticiones.</p>
        </div>
      ) : (
        <>
          <div class="ex-chips" role="tablist">
            {ejercicios.map((id) => (
              <button key={id} role="tab" aria-selected={id === sel} class={`chip-btn ${id === sel ? 'on' : ''}`} onClick={() => setEj(id)}>
                {PLAN.ejercicios[id]?.nombre ?? id}
              </button>
            ))}
          </div>
          {exDef && !exDef.pesoCorporal && (
            <Chart
              titulo="Peso de la kettlebell (kg)"
              tipo="escalon"
              data={datos.filter((d) => d.peso != null).map((d) => ({ fecha: d.fecha, y: d.peso! }))}
              unidad="kg"
            />
          )}
          <Chart
            titulo={porTiempo ? 'Mejor serie (segundos)' : 'Repeticiones totales por sesión'}
            tipo="columnas"
            data={datos.map((d) => ({ fecha: d.fecha, y: porTiempo ? d.mejor : d.total }))}
            unidad={porTiempo ? 's' : 'reps'}
            decimales={0}
          />
        </>
      )}
    </div>
  );
}

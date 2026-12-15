import { PLAN } from '../../data/plan';
import { kg } from '../../engine/plates';
import type { SessionRecord, SetLog } from '../../store/types';

function agrupar(series: SetLog[]): [string, SetLog[]][] {
  const m = new Map<string, SetLog[]>();
  for (const l of series) {
    const k = `${l.bloque}:${l.ejercicio}`;
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(l);
  }
  return [...m.entries()];
}

export function SessionSummary({ rec, onDelete }: { rec: SessionRecord; onDelete?: () => void }) {
  const ses = PLAN.sesiones[rec.sesion];
  const min = rec.inicio && rec.fin ? Math.max(1, Math.round((rec.fin - rec.inicio) / 60000)) : null;
  const iv = rec.intervalo;
  return (
    <article class="sum">
      <header class="sum-head">
        <span class={`badge s-${rec.sesion}`}>{rec.sesion === 'CL' ? 'C·' : rec.sesion}</span>
        <div>
          <b>{ses?.nombre ?? rec.sesion}</b>
          <small>
            {ses?.subtitulo}
            {min ? ` · ${min} min` : ''}
            {rec.descarga ? ' · descarga' : ''}
          </small>
        </div>
        <span class={`chip ${rec.completada ? 'ok' : 'warn'}`}>{rec.completada ? 'Completa' : 'Incompleta'}</span>
      </header>
      {iv && (
        <p class="sum-line">
          <span>Intervalos</span>
          <b>
            {iv.rondas - iv.fallidas.length} de {iv.rondas} rondas a {iv.segundos} s · {kg(iv.peso)} kg
            {iv.aireDeSobra ? ' · con aire de sobra' : ''}
          </b>
        </p>
      )}
      {iv?.tandas?.map((t, i) => (
        <p class="sum-line" key={t}>
          <span>Tanda {i + 1}</span>
          <b>{t}</b>
        </p>
      ))}
      {agrupar(rec.series ?? []).map(([k, logs]) => {
        const ex = PLAN.ejercicios[logs[0].ejercicio];
        const vals = logs.map((l) => (l.segundos != null ? `${l.segundos} s` : `${l.reps ?? '–'}`)).join(' · ');
        const rir = logs.map((l) => (l.rir == null ? '–' : l.rir === 4 ? '4+' : l.rir)).join('/');
        const dolor = logs.some((l) => l.dolor || l.dolorLumbar);
        return (
          <p class="sum-line" key={k}>
            <span>
              {ex?.nombre ?? logs[0].ejercicio}
              {logs[0].bloque === 'cierre' ? ' (cierre)' : ''}
              {logs[0].peso != null ? ` · ${kg(logs[0].peso)} kg` : ''}
            </span>
            <b>
              {vals} <small>RIR {rir}</small>
              {dolor && <em class="pain"> · dolor</em>}
            </b>
          </p>
        );
      })}
      {!iv && !(rec.series ?? []).length && <p class="muted small">Sin series registradas.</p>}
      {onDelete && (
        <button class="link-btn danger" onClick={onDelete}>
          Borrar esta sesión
        </button>
      )}
    </article>
  );
}

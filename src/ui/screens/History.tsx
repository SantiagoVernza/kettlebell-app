import { useState } from 'preact/hooks';
import { addDays, fechaLarga, mondayOf, todayISO } from '../../engine/dates';
import { replaceHistorial, useStore } from '../../store/store';
import type { SessionRecord } from '../../store/types';
import { SessionSummary } from '../components/SessionSummary';
import { Icon } from '../components/Icon';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function iso(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function History() {
  const { historial } = useStore();
  const hoy = todayISO();
  const [mes, setMes] = useState(() => {
    const [y, m] = hoy.split('-').map(Number);
    return { y, m: m - 1 };
  });
  const [dia, setDia] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<SessionRecord | null>(null);

  const porDia = new Map<string, SessionRecord[]>();
  for (const r of historial) {
    if (!porDia.has(r.fecha)) porDia.set(r.fecha, []);
    porDia.get(r.fecha)!.push(r);
  }

  const primero = iso(mes.y, mes.m, 1);
  const inicioGrid = mondayOf(primero);
  const diasMes = new Date(mes.y, mes.m + 1, 0).getDate();
  const ultimo = iso(mes.y, mes.m, diasMes);
  const celdas: string[] = [];
  for (let d = inicioGrid; d <= ultimo || celdas.length % 7 !== 0; d = addDays(d, 1)) celdas.push(d);

  const delMes = historial.filter((r) => r.fecha >= primero && r.fecha <= ultimo && r.completada).length;
  const total = historial.filter((r) => r.completada).length;
  const recientes = [...historial].sort((a, b) => (b.fin ?? 0) - (a.fin ?? 0)).slice(0, 10);
  const mover = (k: number) => {
    const d = new Date(mes.y, mes.m + k, 1);
    setMes({ y: d.getFullYear(), m: d.getMonth() });
    setDia(null);
  };

  const confirmarBorrar = async () => {
    if (!borrar) return;
    await replaceHistorial(historial.filter((r) => r.id !== borrar.id));
    setBorrar(null);
  };

  return (
    <div class="screen">
      <header class="top">
        <div>
          <h1>Historial</h1>
        </div>
      </header>

      <section class="stats two">
        <div class="stat">
          <b>{delMes}</b>
          <span>sesiones en {MESES[mes.m]}</span>
        </div>
        <div class="stat">
          <b>{total}</b>
          <span>sesiones en total</span>
        </div>
      </section>

      <div class="card cal">
        <div class="cal-head">
          <button class="icon-btn" onClick={() => mover(-1)} aria-label="Mes anterior">
            <Icon name="atras" size={20} />
          </button>
          <b>
            {MESES[mes.m]} {mes.y}
          </b>
          <button class="icon-btn flip" onClick={() => mover(1)} aria-label="Mes siguiente">
            <Icon name="atras" size={20} />
          </button>
        </div>
        <div class="cal-grid">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <span key={i} class="cal-dow">
              {d}
            </span>
          ))}
          {celdas.map((d) => {
            const rs = porDia.get(d) ?? [];
            const fuera = d < primero || d > ultimo;
            const hecha = rs.find((r) => r.completada) ?? rs[0];
            return (
              <button
                key={d}
                class={`cal-day ${fuera ? 'out' : ''} ${d === hoy ? 'today' : ''} ${d === dia ? 'sel' : ''}`}
                onClick={() => setDia(d === dia ? null : d)}
                aria-label={`${fechaLarga(d)}${rs.length ? `: ${rs.length} sesión(es)` : ''}`}
              >
                <span>{Number(d.slice(8))}</span>
                {hecha && <i class={`cal-dot s-${hecha.sesion} ${hecha.completada ? '' : 'inc'}`} />}
              </button>
            );
          })}
        </div>
      </div>

      {dia && (
        <section class="day-detail">
          <h2 class="section">{fechaLarga(dia)}</h2>
          {(porDia.get(dia) ?? []).length === 0 && <p class="muted pad">No entrenaste este día.</p>}
          {(porDia.get(dia) ?? []).map((r) => (
            <SessionSummary key={r.id} rec={r} onDelete={() => setBorrar(r)} />
          ))}
        </section>
      )}

      {!dia && (
        <section>
          <h2 class="section">Últimas sesiones</h2>
          {recientes.length === 0 && (
            <div class="card empty">
              <Icon name="historial" size={36} />
              <p>Cuando termines tu primera sesión, aparecerá aquí.</p>
            </div>
          )}
          <div class="sum-list">
            {recientes.map((r) => (
              <div key={r.id}>
                <p class="sum-date">{fechaLarga(r.fecha)}</p>
                <SessionSummary rec={r} />
              </div>
            ))}
          </div>
        </section>
      )}

      {borrar && (
        <div class="sheet-backdrop" onClick={() => setBorrar(null)}>
          <div class="sheet" onClick={(e) => e.stopPropagation()}>
            <div class="sheet-handle" />
            <h2>¿Borrar esta sesión?</h2>
            <p class="muted">
              {borrar.sesion} del {fechaLarga(borrar.fecha)}. Se borra del historial y no se puede deshacer (salvo que tengas un
              respaldo).
            </p>
            <button class="btn danger" onClick={confirmarBorrar}>
              Borrar
            </button>
            <button class="btn secondary" onClick={() => setBorrar(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

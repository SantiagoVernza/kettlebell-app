// Gráfica de una sola serie (línea o columnas) en SVG, con tooltip y vista de tabla.
// Un solo eje Y; color de la serie solo en las marcas, el texto usa los colores de texto.
import { useEffect, useRef, useState } from 'preact/hooks';
import { diffDays, fechaCorta } from '../../engine/dates';
import { niceTicks, type Point } from '../../engine/series';

const H = 190;
const PAD = { top: 16, right: 48, bottom: 26, left: 38 };

function fmt(n: number, dec: number): string {
  return n.toLocaleString('es', { minimumFractionDigits: 0, maximumFractionDigits: dec });
}

export function Chart(props: {
  titulo: string;
  data: Point[];
  unidad: string;
  tipo?: 'linea' | 'escalon' | 'columnas';
  decimales?: number;
  /** Empezar el eje en cero (columnas). */
  desdeCero?: boolean;
}) {
  const { data, unidad, tipo = 'linea', decimales = 1 } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(340);
  const [activo, setActivo] = useState<number | null>(null);
  const [tabla, setTabla] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [tabla, data.length === 0]);

  if (data.length === 0) {
    return (
      <figure class="chart">
        <figcaption>{props.titulo}</figcaption>
        <p class="chart-empty">Sin datos todavía.</p>
      </figure>
    );
  }

  const ys = data.map((d) => d.y);
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (props.desdeCero || tipo === 'columnas') lo = 0;
  const ticks = niceTicks(lo, hi, 4);
  lo = ticks[0];
  hi = ticks[ticks.length - 1];
  const iw = w - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const span = Math.max(1, diffDays(data[0].fecha, data[data.length - 1].fecha));
  const band = iw / data.length;
  const x = (i: number) => {
    if (tipo === 'columnas') return PAD.left + band * (i + 0.5);
    if (data.length === 1) return PAD.left + iw / 2;
    return PAD.left + (diffDays(data[0].fecha, data[i].fecha) / span) * iw;
  };
  const y = (v: number) => PAD.top + ih - ((v - lo) / (hi - lo || 1)) * ih;

  let path = '';
  if (tipo !== 'columnas') {
    data.forEach((d, i) => {
      if (i === 0) path += `M${x(i)},${y(d.y)}`;
      else if (tipo === 'escalon') path += `H${x(i)}V${y(d.y)}`;
      else path += `L${x(i)},${y(d.y)}`;
    });
  }
  const area = tipo === 'linea' && data.length > 1 ? `${path}L${x(data.length - 1)},${y(lo)}L${x(0)},${y(lo)}Z` : '';
  const bw = Math.min(24, band * 0.6);

  const pick = (e: PointerEvent) => {
    const svg = e.currentTarget as SVGSVGElement;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * w;
    let best = 0;
    data.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setActivo(best);
  };

  const last = data.length - 1;
  const a = activo != null ? data[activo] : null;

  return (
    <figure class="chart">
      <figcaption>
        <span>{props.titulo}</span>
        <button class="link-btn sm" onClick={() => setTabla(!tabla)}>
          {tabla ? 'Ver gráfica' : 'Ver tabla'}
        </button>
      </figcaption>
      {tabla ? (
        <table class="chart-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>{unidad}</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d, i) => (
              <tr key={i}>
                <td>{fechaCorta(d.fecha)}</td>
                <td>{fmt(d.y, decimales)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div class="chart-box" ref={ref}>
          <svg
            viewBox={`0 0 ${w} ${H}`}
            width={w}
            height={H}
            role="img"
            aria-label={`${props.titulo}: último valor ${fmt(data[last].y, decimales)} ${unidad}`}
            onPointerMove={pick}
            onPointerDown={pick}
            onPointerLeave={() => setActivo(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={w - PAD.right + 8} y1={y(t)} y2={y(t)} class="grid" />
                <text x={PAD.left - 6} y={y(t)} class="tick" text-anchor="end" dominant-baseline="middle">
                  {fmt(t, decimales)}
                </text>
              </g>
            ))}
            <text x={PAD.left} y={H - 6} class="tick">
              {fechaCorta(data[0].fecha)}
            </text>
            {data.length > 1 && (
              <text x={tipo === 'columnas' ? x(last) : w - PAD.right} y={H - 6} class="tick" text-anchor="end">
                {fechaCorta(data[last].fecha)}
              </text>
            )}

            {area && <path d={area} class="area" />}
            {path && <path d={path} class="line" />}
            {tipo === 'columnas' &&
              data.map((d, i) => {
                const top = y(d.y);
                const bottom = y(lo);
                const h = Math.max(0, bottom - top);
                const r = Math.min(4, h);
                const x0 = x(i) - bw / 2;
                return (
                  <path
                    key={i}
                    class={`bar ${activo === i ? 'on' : ''}`}
                    d={`M${x0},${bottom}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${bottom}Z`}
                  />
                );
              })}
            {tipo !== 'columnas' && data.length <= 24 &&
              data.map((d, i) => <circle key={i} cx={x(i)} cy={y(d.y)} r={i === last ? 5 : 4} class={`dot ${i === last ? 'end' : ''}`} />)}

            {/* Etiqueta del último valor */}
            <text
              x={tipo === 'columnas' ? x(last) : x(last) + 9}
              y={tipo === 'columnas' ? y(data[last].y) - 7 : y(data[last].y)}
              class="end-label"
              text-anchor={tipo === 'columnas' ? 'middle' : 'start'}
              dominant-baseline={tipo === 'columnas' ? 'auto' : 'middle'}
            >
              {fmt(data[last].y, decimales)}
            </text>

            {a && activo != null && (
              <g class="hover">
                {tipo !== 'columnas' && <line x1={x(activo)} x2={x(activo)} y1={PAD.top} y2={PAD.top + ih} class="cross" />}
                {tipo !== 'columnas' && <circle cx={x(activo)} cy={y(a.y)} r={6} class="dot end" />}
              </g>
            )}
          </svg>
          {a && activo != null && (
            <div class="tip" style={{ left: `${Math.min(Math.max(x(activo), 60), w - 60)}px`, top: `${Math.max(0, y(a.y) - 52)}px` }}>
              <small>{fechaCorta(a.fecha)}</small>
              <b>
                {fmt(a.y, decimales)} {unidad}
              </b>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

import { PLAN } from '../../data/plan';
import { Figure } from '../../figures/Figure';
import { Icon } from '../components/Icon';

export function TechniqueBody({ id }: { id: string }) {
  const ex = PLAN.ejercicios[id];
  if (!ex) return null;
  return (
    <>
      <div class={`figs n${ex.figuras.length}`}>
        {ex.figuras.map((f) => (
          <Figure key={f} pose={f} title={ex.nombre} />
        ))}
      </div>
      <p class="legend">
        <span class="sw mus" /> músculos que trabajan <span class="sw arrow" /> movimiento
      </p>
      <ol class="steps">
        {ex.tecnica.pasos.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      <div class="error-box">
        <b>Error común</b>
        <p>{ex.tecnica.error}</p>
      </div>
      {ex.tecnica.nota && <p class="notice">{ex.tecnica.nota}</p>}
    </>
  );
}

export function Technique({ id }: { id: string }) {
  const ex = PLAN.ejercicios[id];
  if (!ex) return <Placeholder titulo="Ejercicio no encontrado" texto="Vuelve al inicio." />;
  return (
    <div class="screen technique">
      <header class="top">
        <button class="icon-btn" onClick={() => history.back()} aria-label="Volver">
          <Icon name="atras" />
        </button>
        <div>
          <p class="overline">Técnica</p>
          <h1 class="h-sm">{ex.nombre}</h1>
        </div>
      </header>
      <TechniqueBody id={id} />
    </div>
  );
}

export function Placeholder({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div class="screen">
      <header class="top">
        <div>
          <h1>{titulo}</h1>
        </div>
      </header>
      <div class="card empty">
        <Icon name="pesa" size={40} />
        <p>{texto}</p>
      </div>
    </div>
  );
}

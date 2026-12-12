import type { ComponentChildren } from 'preact';

export function ToggleRow(props: { titulo: string; detalle?: ComponentChildren; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      class="row-btn"
      role="switch"
      aria-checked={props.on}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.on)}
    >
      <span>
        <b>{props.titulo}</b>
        {props.detalle && <small>{props.detalle}</small>}
      </span>
      <span class={`switch ${props.on ? 'on' : ''}`} aria-hidden="true" />
    </button>
  );
}

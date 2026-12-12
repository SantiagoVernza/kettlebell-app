// Cargador de discos: qué discos montar para llegar a un peso total.

export interface Disc {
  kg: number;
  cantidad: number;
}

export interface PlateLoad {
  total: number;
  /** Discos a montar, del más pesado al más liviano. */
  discos: Disc[];
  /** Número total de discos. */
  piezas: number;
}

const EPS = 1e-6;

/**
 * Elige la combinación válida con menos discos; si hay empate, la más simétrica
 * (más discos en pares). Devuelve null si el peso no se puede armar.
 */
export function loadFor(total: number, base: number, inventario: Disc[]): PlateLoad | null {
  const objetivo = total - base;
  if (objetivo < -EPS) return null;
  const tipos = [...inventario].sort((a, b) => b.kg - a.kg);
  let mejor: { cuenta: number[]; piezas: number; impares: number } | null = null;

  const cuenta: number[] = new Array(tipos.length).fill(0);
  const buscar = (i: number, resto: number) => {
    if (i === tipos.length) {
      if (Math.abs(resto) > EPS) return;
      const piezas = cuenta.reduce((s, n) => s + n, 0);
      const impares = cuenta.reduce((s, n) => s + (n % 2), 0);
      if (!mejor || piezas < mejor.piezas || (piezas === mejor.piezas && impares < mejor.impares)) {
        mejor = { cuenta: [...cuenta], piezas, impares };
      }
      return;
    }
    const t = tipos[i];
    const max = Math.min(t.cantidad, Math.floor((resto + EPS) / t.kg));
    for (let n = max; n >= 0; n--) {
      cuenta[i] = n;
      buscar(i + 1, resto - n * t.kg);
    }
    cuenta[i] = 0;
  };
  buscar(0, objetivo);

  if (!mejor) return null;
  const m = mejor as { cuenta: number[]; piezas: number };
  return {
    total,
    piezas: m.piezas,
    discos: tipos.map((t, i) => ({ kg: t.kg, cantidad: m.cuenta[i] })).filter((d) => d.cantidad > 0),
  };
}

export function kg(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}

/** "2 × 2 kg + 1 kg", o "Solo la base" */
export function describeLoad(load: PlateLoad | null): string {
  if (!load) return 'No se puede armar';
  if (load.discos.length === 0) return 'Solo la base';
  return load.discos.map((d) => (d.cantidad > 1 ? `${d.cantidad} × ${kg(d.kg)} kg` : `${kg(d.kg)} kg`)).join(' + ');
}

/** Pesos posibles entre la base y el máximo, en pasos de 0,5 kg. */
export function pesosPosibles(base: number, inventario: Disc[]): number[] {
  const max = base + inventario.reduce((s, d) => s + d.kg * d.cantidad, 0);
  const out: number[] = [];
  for (let w = base; w <= max + EPS; w += 0.5) {
    const r = Math.round(w * 2) / 2;
    if (loadFor(r, base, inventario)) out.push(r);
  }
  return out;
}

/** Número de cambios de carga en una secuencia de pesos (ignora peso corporal = null). */
export function cambiosDeCarga(pesos: (number | null)[]): number {
  let cambios = 0;
  let actual: number | null = null;
  for (const p of pesos) {
    if (p == null) continue;
    if (actual != null && Math.abs(p - actual) > EPS) cambios++;
    actual = p;
  }
  return cambios;
}

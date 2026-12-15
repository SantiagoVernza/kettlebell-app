// Traducción a TypeScript de figs.py: figuras anatómicas simplificadas en SVG.
// Siluetas con los músculos trabajados en naranja y flechas de movimiento.

type Pt = [number, number];
type Joints = Partial<Record<
  'head' | 'sh' | 'hip' | 'knee' | 'ank' | 'toe' | 'elb' | 'wri' | 'fknee' | 'fank' | 'ftoe' | 'felb' | 'fwri',
  Pt
>>;

export interface Pose {
  j: Joints;
  hl?: string[];
  kb?: number;
  vb?: string;
  props?: string[];
  arrows?: (string | [string, boolean])[];
}

const BODY = '#2f4550';
const FAR = '#9fb3bb';
const MUS = '#f26b38';
const MUS_FAR = '#f6b393';
const ARROW = '#0f8b8d';

const R: Record<string, [number, number]> = {
  torso: [15, 13], thigh: [12, 8], shin: [8, 5.5], foot: [4.5, 3.5], uarm: [7, 5.5], farm: [5.5, 4.5], neck: [5, 5],
};

const f1 = (n: number) => n.toFixed(1);

function cap(p1: Pt, p2: Pt, r1: number, r2: number, fill: string): string {
  const [x1, y1] = p1;
  const [x2, y2] = p2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  const pts: Pt[] = [
    [x1 + nx * r1, y1 + ny * r1], [x2 + nx * r2, y2 + ny * r2],
    [x2 - nx * r2, y2 - ny * r2], [x1 - nx * r1, y1 - ny * r1],
  ];
  const poly = pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ');
  return `<polygon points="${poly}" fill="${fill}"/>` +
    `<circle cx="${x1}" cy="${y1}" r="${r1}" fill="${fill}"/>` +
    `<circle cx="${x2}" cy="${y2}" r="${r2}" fill="${fill}"/>`;
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function kettlebell(wrist: Pt, theta: number): string {
  const rad = (theta * Math.PI) / 180;
  const cx = wrist[0] + 21 * Math.cos(rad);
  const cy = wrist[1] + 21 * Math.sin(rad);
  const rot = theta - 90;
  return `<g transform="translate(${f1(cx)},${f1(cy)}) rotate(${f1(rot)})">` +
    '<path d="M-8,-8 C-10,-26 10,-26 8,-8" fill="none" stroke="#222" stroke-width="4.5" stroke-linecap="round"/>' +
    '<path d="M-12,2 A12.5,12.5 0 1 1 12,2 L9,10 L-9,10 Z" fill="#2b2b2b" stroke="#fbf7f0" stroke-width="1.6"/>' +
    '<ellipse cx="-4.5" cy="-3" rx="3.5" ry="5" fill="#ffffff" opacity="0.22"/>' +
    '</g>';
}

let uid = 0;

/** Devuelve el SVG de una pose como texto. */
export function poseSvg(p: Pose, title?: string): string {
  const j = p.j;
  const hl = new Set(p.hl ?? []);
  const id = `ah${++uid}`;
  const s: string[] = [
    `<svg viewBox="${p.vb ?? '0 -24 200 236'}" xmlns="http://www.w3.org/2000/svg" role="img"${title ? ` aria-label="${title}"` : ''}>`,
    `<defs><marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">` +
      `<path d="M0,0 L10,5 L0,10 Z" fill="${ARROW}"/></marker></defs>`,
    '<line x1="4" y1="196" x2="196" y2="196" stroke="#c9c2b4" stroke-width="2"/>',
    ...(p.props ?? []),
  ];

  const seg = (a: keyof Joints, b: keyof Joints, kind: string, name: string, far = false) => {
    const pa = j[a];
    const pb = j[b];
    if (!pa || !pb) return;
    const col = far ? (hl.has(name) ? MUS_FAR : FAR) : hl.has(name) ? MUS : BODY;
    const [r1, r2] = R[kind];
    s.push(cap(pa, pb, r1, r2, col));
  };

  // Extremidades lejanas
  seg('hip', 'fknee', 'thigh', 'fthigh', true);
  seg('fknee', 'fank', 'shin', 'fshin', true);
  seg('fank', 'ftoe', 'foot', 'ffoot', true);
  seg('sh', 'felb', 'uarm', 'fuarm', true);
  seg('felb', 'fwri', 'farm', 'ffarm', true);
  if (j.fwri) s.push(`<circle cx="${j.fwri[0]}" cy="${j.fwri[1]}" r="4.5" fill="${FAR}"/>`);
  // Tronco, cuello, cabeza
  seg('sh', 'head', 'neck', 'neck');
  seg('sh', 'hip', 'torso', 'torso');
  if (hl.has('chest') && j.sh && j.hip) s.push(cap(j.sh, lerp(j.sh, j.hip, 0.42), 13, 11, MUS));
  if (hl.has('core') && j.sh && j.hip) s.push(cap(lerp(j.sh, j.hip, 0.35), lerp(j.sh, j.hip, 0.88), 11, 11, MUS));
  if (hl.has('glute') && j.hip) s.push(`<circle cx="${j.hip[0]}" cy="${j.hip[1]}" r="13" fill="${MUS}"/>`);
  if (j.head) s.push(`<circle cx="${j.head[0]}" cy="${j.head[1]}" r="12.5" fill="${BODY}"/>`);
  // Pierna cercana
  seg('hip', 'knee', 'thigh', 'thigh');
  if (hl.has('hipflex') && j.hip && j.knee) s.push(cap(j.hip, lerp(j.hip, j.knee, 0.5), 12, 10, MUS));
  seg('knee', 'ank', 'shin', 'shin');
  seg('ank', 'toe', 'foot', 'foot');
  // Brazo cercano
  seg('sh', 'elb', 'uarm', 'uarm');
  seg('elb', 'wri', 'farm', 'farm');
  if (hl.has('delt') && j.sh) s.push(`<circle cx="${j.sh[0]}" cy="${j.sh[1]}" r="9.5" fill="${MUS}"/>`);
  if (p.kb != null && j.wri) s.push(kettlebell(j.wri, p.kb));
  if (j.wri) s.push(`<circle cx="${j.wri[0]}" cy="${j.wri[1]}" r="5" fill="${BODY}"/>`);
  for (const a of p.arrows ?? []) {
    const [d, head] = typeof a === 'string' ? [a, true] : a;
    const mk = head ? ` marker-end="url(#${id})"` : '';
    s.push(`<path d="${d}" fill="none" stroke="${ARROW}" stroke-width="2.6" stroke-dasharray="5 4" stroke-linecap="round"${mk}/>`);
  }
  s.push('</svg>');
  return s.join('');
}

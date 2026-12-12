import { useMemo } from 'preact/hooks';
import { POSES } from './poses';
import { poseSvg } from './figs';

export function Figure({ pose, title, class: cls }: { pose: string; title?: string; class?: string }) {
  const html = useMemo(() => (POSES[pose] ? poseSvg(POSES[pose], title) : ''), [pose, title]);
  if (!html) return null;
  return <div class={`figure ${cls ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

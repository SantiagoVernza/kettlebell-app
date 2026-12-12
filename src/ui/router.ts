import { useEffect, useState } from 'preact/hooks';

export function currentRoute(): string[] {
  const h = location.hash.replace(/^#\/?/, '');
  return h ? h.split('/') : [];
}

export function useRoute(): string[] {
  const [r, setR] = useState(currentRoute());
  useEffect(() => {
    const on = () => {
      setR(currentRoute());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function go(path: string) {
  location.hash = path.startsWith('/') ? path : `/${path}`;
}

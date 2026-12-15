import { render } from 'preact';
import { App } from './ui/App';
import { LoadError } from './ui/screens/LoadError';
import { initStore } from './store/store';
import { evaluarPendientes } from './store/progress';
import './ui/styles.css';
import { registerSW } from './pwa';

registerSW();

const root = document.getElementById('app')!;

function arrancar(): Promise<void> {
  return initStore().then(
    () => {
      render(<App />, root);
      // Sesiones que quedaron sin evaluar (por ejemplo, si se cerró la app en la pantalla final).
      void evaluarPendientes();
    },
    (e) => {
      // Sin datos fiables no se abre la app: así nunca se sobrescribe el historial.
      render(<LoadError error={e} onRetry={arrancar} />, root);
    },
  );
}
void arrancar();

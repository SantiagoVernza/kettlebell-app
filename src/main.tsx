import { render } from 'preact';
import { App } from './ui/App';
import { initStore } from './store/store';
import { evaluarPendientes } from './store/progress';
import './ui/styles.css';
import { registerSW } from './pwa';

registerSW();

initStore().then(() => {
  render(<App />, document.getElementById('app')!);
  // Sesiones que quedaron sin evaluar (por ejemplo, si se cerró la app en la pantalla final).
  void evaluarPendientes();
});

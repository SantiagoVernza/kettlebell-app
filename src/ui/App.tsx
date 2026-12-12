import { useEffect } from 'preact/hooks';
import { useStore } from '../store/store';
import { Icon } from './components/Icon';
import { useRoute } from './router';
import { Today } from './screens/Today';
import { Technique } from './screens/Technique';
import { History } from './screens/History';
import { Progress } from './screens/Progress';
import { SettingsScreen } from './screens/SettingsScreen';
import { SessionRun } from './screens/SessionRun';
import { AudioTest } from './screens/AudioTest';
import { setAlertPrefs } from '../audio/alerts';
import type { SessionId } from '../data/types';

const TABS = [
  { path: '', label: 'Hoy', icon: 'hoy' },
  { path: 'historial', label: 'Historial', icon: 'historial' },
  { path: 'progreso', label: 'Progreso', icon: 'progreso' },
  { path: 'ajustes', label: 'Ajustes', icon: 'ajustes' },
];

export function App() {
  const route = useRoute();
  const { settings } = useStore();
  const [page, arg] = route;

  useEffect(() => {
    document.documentElement.dataset.theme = settings.tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.tema === 'claro' ? '#fbf7f0' : '#0b1f26');
  }, [settings.tema]);

  useEffect(() => {
    setAlertPrefs({ sonido: settings.sonido, volumen: settings.volumen, vibracion: settings.vibracion, voz: settings.voz });
  }, [settings.sonido, settings.volumen, settings.vibracion, settings.voz]);

  let screen;
  switch (page) {
    case undefined:
      screen = <Today />;
      break;
    case 'tecnica':
      screen = <Technique id={arg} />;
      break;
    case 'sesion':
      screen = <SessionRun key={arg} id={arg as SessionId} />;
      break;
    case 'historial':
      screen = <History />;
      break;
    case 'progreso':
      screen = <Progress />;
      break;
    case 'prueba-audio':
      screen = <AudioTest />;
      break;
    case 'ajustes':
      screen = <SettingsScreen />;
      break;
    default:
      screen = <Today />;
  }

  const showTabs = page !== 'sesion' && page !== 'prueba-audio';
  return (
    <div class="app">
      <main>{screen}</main>
      {showTabs && (
        <nav class="tabs" aria-label="Secciones">
          {TABS.map((t) => {
            const on = (page ?? '') === t.path || (t.path === '' && page === 'tecnica');
            return (
              <a key={t.path} href={`#/${t.path}`} class={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                <Icon name={t.icon} size={22} />
                <span>{t.label}</span>
              </a>
            );
          })}
        </nav>
      )}
    </div>
  );
}

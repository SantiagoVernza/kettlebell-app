import { beepWork, setAlertPrefs, unlockAudio } from '../../audio/alerts';
import { getSnapshot, updateSettings, useStore } from '../../store/store';
import { Icon } from '../components/Icon';
import { ToggleRow } from '../components/Toggle';
import { go } from '../router';
import { DataTools, WeekEditor, WeightsEditor } from './SettingsMore';

const puedeVibrar = typeof navigator !== 'undefined' && 'vibrate' in navigator;

export function SettingsScreen() {
  const { settings } = useStore();
  const claro = settings.tema === 'claro';

  const probarVolumen = () => {
    unlockAudio();
    const s = getSnapshot().settings;
    setAlertPrefs({ sonido: true, volumen: s.volumen, vibracion: s.vibracion, voz: false });
    beepWork();
    setAlertPrefs({ sonido: s.sonido, volumen: s.volumen, vibracion: s.vibracion, voz: s.voz });
  };

  return (
    <div class="screen">
      <header class="top">
        <div>
          <h1>Ajustes</h1>
        </div>
      </header>

      <h2 class="section">Avisos</h2>
      <div class="card">
        <ToggleRow
          titulo="Sonido"
          detalle={settings.audioPrueba === 'fallo' ? 'Desactivado tras la prueba de audio' : 'Pitidos sintetizados, sin cortar tu música'}
          on={settings.sonido}
          onChange={(v) => updateSettings({ sonido: v })}
        />
        <div class={`slider-row ${settings.sonido ? '' : 'off'}`}>
          <label for="vol">Volumen de los avisos</label>
          <div>
            <input
              id="vol"
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={settings.volumen}
              disabled={!settings.sonido}
              onInput={(e) => updateSettings({ volumen: Number((e.target as HTMLInputElement).value) })}
            />
            <button class="btn secondary sm" onClick={probarVolumen} disabled={!settings.sonido}>
              Probar
            </button>
          </div>
        </div>
        <ToggleRow
          titulo="Vibración"
          detalle={puedeVibrar ? 'Refuerzo de cada aviso' : 'No disponible en este teléfono (iPhone)'}
          on={settings.vibracion && puedeVibrar}
          disabled={!puedeVibrar}
          onChange={(v) => updateSettings({ vibracion: v })}
        />
        <ToggleRow
          titulo="Voz"
          detalle="Dice el nombre de cada ejercicio. Ojo: en algunos teléfonos la voz baja o pausa la música."
          on={settings.voz}
          onChange={(v) => updateSettings({ voz: v })}
        />
        <button class="row-btn link" onClick={() => go('/prueba-audio')}>
          <span>
            <b>Prueba de audio</b>
            <small>
              {settings.audioPrueba === 'ok'
                ? 'La música siguió sonando ✓'
                : settings.audioPrueba === 'fallo'
                  ? 'La música se cortó: solo vibración y avisos visuales'
                  : 'Comprueba que los avisos no cortan YouTube Music'}
            </small>
          </span>
          <Icon name="play" size={20} />
        </button>
      </div>

      <h2 class="section">Apariencia</h2>
      <div class="card">
        <ToggleRow titulo="Modo claro" detalle={claro ? 'Activado' : 'Modo oscuro'} on={claro} onChange={(v) => updateSettings({ tema: v ? 'claro' : 'oscuro' })} />
      </div>

      <h2 class="section">Sesiones</h2>
      <div class="card">
        <ToggleRow
          titulo="Cierre opcional de la Sesión C"
          detalle="Pregunta al final si quieres hacer plancha y puentes"
          on={settings.cierreC}
          onChange={(v) => updateSettings({ cierreC: v })}
        />
        <ToggleRow
          titulo="Semana de descarga"
          detalle="En la semana 5: una serie menos; Sesión C con 10 % menos de peso"
          on={settings.descargaActiva}
          onChange={(v) => updateSettings({ descargaActiva: v })}
        />
        <ToggleRow
          titulo="Swing de kettlebell"
          detalle="Excluido del plan. Si lo activas, reemplaza al peso muerto en la tanda 1 de la Sesión C"
          on={settings.swing}
          onChange={(v) => updateSettings({ swing: v })}
        />
      </div>
      <h2 class="section">Días de entrenamiento</h2>
      <WeekEditor />

      <h2 class="section">Pesos actuales</h2>
      <WeightsEditor />

      <h2 class="section">Datos</h2>
      <DataTools />
      <p class="muted small pad">Tus datos se guardan solo en este teléfono. Exporta un respaldo de vez en cuando.</p>
    </div>
  );
}

import { useState } from 'preact/hooks';
import { beepCountdown, beepRest, beepWork, melodyFinish, setAlertPrefs, unlockAudio } from '../../audio/alerts';
import { getSnapshot, updateSettings } from '../../store/store';
import { Icon } from '../components/Icon';

type Paso = 'inicio' | 'sonando' | 'pregunta' | 'ok' | 'fallo';

const SECUENCIA: [number, () => void, string][] = [
  [0, beepCountdown, '3'],
  [1000, beepCountdown, '2'],
  [2000, beepCountdown, '1'],
  [3000, beepWork, 'Inicio de trabajo'],
  [5000, beepRest, 'Inicio de descanso'],
  [7000, melodyFinish, 'Fin de la sesión'],
];

export function AudioTest() {
  const [paso, setPaso] = useState<Paso>('inicio');
  const [actual, setActual] = useState('');

  const reproducir = () => {
    unlockAudio();
    const s = getSnapshot().settings;
    // Durante la prueba suena aunque el sonido esté apagado.
    setAlertPrefs({ sonido: true, volumen: s.volumen, vibracion: s.vibracion, voz: false });
    setPaso('sonando');
    for (const [t, fn, label] of SECUENCIA) {
      setTimeout(() => {
        fn();
        setActual(label);
      }, t);
    }
    setTimeout(() => {
      const s2 = getSnapshot().settings;
      setAlertPrefs({ sonido: s2.sonido, volumen: s2.volumen, vibracion: s2.vibracion, voz: s2.voz });
      setPaso('pregunta');
    }, 9000);
  };

  const responder = (siguio: boolean) => {
    if (siguio) updateSettings({ audioPrueba: 'ok', sonido: true });
    else updateSettings({ audioPrueba: 'fallo', sonido: false, voz: false });
    setPaso(siguio ? 'ok' : 'fallo');
  };

  return (
    <div class="screen audio-test">
      <header class="top">
        <button class="icon-btn" onClick={() => history.back()} aria-label="Volver">
          <Icon name="atras" />
        </button>
        <div>
          <p class="overline">Ajustes</p>
          <h1 class="h-sm">Prueba de audio</h1>
        </div>
      </header>

      {paso === 'inicio' && (
        <div class="card">
          <ol class="steps">
            <li>Abre YouTube Music y pon una canción.</li>
            <li>Vuelve a esta app sin pausar la música.</li>
            <li>Toca “Reproducir avisos” y escucha si la música sigue sonando.</li>
          </ol>
          <button class="btn primary big" onClick={reproducir}>
            <Icon name="play" size={22} fill /> Reproducir avisos
          </button>
        </div>
      )}

      {paso === 'sonando' && (
        <div class="card center">
          <p class="overline">Sonando</p>
          <p class="big-stat">{actual || '…'}</p>
          <p class="muted">Escucha tu música mientras suenan los avisos.</p>
        </div>
      )}

      {paso === 'pregunta' && (
        <div class="card center">
          <h2>¿La música siguió sonando todo el tiempo?</h2>
          <button class="btn primary big" onClick={() => responder(true)}>
            Sí, siguió sonando
          </button>
          <button class="btn secondary" onClick={() => responder(false)}>
            No, se pausó o se cortó
          </button>
          <button class="btn ghost" onClick={reproducir}>
            Repetir los avisos
          </button>
        </div>
      )}

      {paso === 'ok' && (
        <div class="card center">
          <h2>¡Perfecto!</h2>
          <p class="muted">El sonido queda activado. Puedes entrenar con tu música.</p>
          <button class="btn primary" onClick={() => history.back()}>
            Listo
          </button>
        </div>
      )}

      {paso === 'fallo' && (
        <div class="card center">
          <h2>Sonido desactivado</h2>
          <p class="muted">
            Para no cortar tu música, la app usará solo vibración (donde exista) y avisos visuales. Puedes volver a
            activarlo en Ajustes.
          </p>
          <button class="btn primary" onClick={() => history.back()}>
            Entendido
          </button>
        </div>
      )}
    </div>
  );
}

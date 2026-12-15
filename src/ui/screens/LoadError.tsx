import { useState } from 'preact/hooks';
import { downloadJson } from '../../store/download';
import { MigrationError, backupJson } from '../../store/migrate';
import { rawBackup } from '../../store/store';

/** Se muestra si los datos no se pudieron leer o migrar. No escribe nada. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const [msg, setMsg] = useState('');
  const descargar = async () => {
    try {
      downloadJson('kettlebell-copia-de-emergencia.json', backupJson(await rawBackup()));
      setMsg('Copia descargada.');
    } catch {
      setMsg('No se pudo leer el historial para descargarlo. Cierra la app por completo y vuelve a abrirla.');
    }
  };
  return (
    <div class="app">
      <main>
        <div class="screen">
          <header class="top">
            <div>
              <h1>No se pudo abrir la app</h1>
            </div>
          </header>
          <div class="card">
            <p>{error instanceof MigrationError ? error.message : 'Hubo un error inesperado al cargar tus datos.'}</p>
            <p class="muted">La app se detuvo para no sobrescribir nada. No la desinstales ni borres los datos del navegador.</p>
            <button class="btn primary" onClick={onRetry}>
              Reintentar
            </button>
            <button class="btn secondary" onClick={descargar}>
              Descargar una copia de mis datos
            </button>
            {msg && <p class="muted">{msg}</p>}
          </div>
        </div>
      </main>
    </div>
  );
}

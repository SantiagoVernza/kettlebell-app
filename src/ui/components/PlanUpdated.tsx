import { useEffect, useState } from 'preact/hooks';
import { downloadJson } from '../../store/download';
import { PRE_V2_FILE, backupJson, type PreV2Backup } from '../../store/migrate';
import { getPreV2Backup } from '../../store/store';
import { Icon } from './Icon';

const K_VISTO = 'kb.aviso_v2';

/** Después de actualizar el plan: confirma que todo sigue y ofrece descargar la copia previa. */
export function PlanUpdated() {
  const [copia, setCopia] = useState<PreV2Backup | null>(null);
  useEffect(() => {
    if (localStorage.getItem(K_VISTO)) return;
    getPreV2Backup().then((b) => setCopia(b ?? null), () => {});
  }, []);
  if (!copia) return null;
  const n = copia.historial.length;
  return (
    <div class="notice accent">
      <Icon name="info" size={20} />
      <div>
        <p>
          <b>Plan actualizado.</b> Tu historial sigue completo ({n} {n === 1 ? 'sesión' : 'sesiones'}). La app guardó una copia de
          tus datos de antes del cambio.
        </p>
        <button class="link-btn" onClick={() => downloadJson(PRE_V2_FILE, backupJson(copia))}>
          Descargar la copia
        </button>
        {' · '}
        <button
          class="link-btn"
          onClick={() => {
            localStorage.setItem(K_VISTO, '1');
            setCopia(null);
          }}
        >
          Entendido
        </button>
      </div>
    </div>
  );
}

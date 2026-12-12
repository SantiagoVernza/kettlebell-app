// Avisos sonoros sintetizados con Web Audio (osciladores), vibración y voz opcional.
//
// REQUISITO CRÍTICO: no interrumpir la música de otras apps (YouTube Music).
//  - Sin elementos <audio>/<video> y sin navigator.mediaSession.
//  - En Safari, navigator.audioSession.type = 'ambient' para mezclar con la música.
//  - El AudioContext se crea o reanuda solo tras un toque del usuario.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

interface Prefs {
  sonido: boolean;
  volumen: number;
  vibracion: boolean;
  voz: boolean;
}
let prefs: Prefs = { sonido: true, volumen: 0.8, vibracion: true, voz: false };

export function setAlertPrefs(p: Prefs) {
  prefs = p;
  if (master) master.gain.value = p.volumen;
}

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

function setAmbient() {
  const nav = navigator as AudioSessionNav;
  try {
    if (nav.audioSession && nav.audioSession.type !== 'ambient') nav.audioSession.type = 'ambient';
  } catch {
    /* no soportado */
  }
}

/** Llamar dentro de un toque del usuario (por ejemplo, "Empezar"). */
export function unlockAudio(): void {
  setAmbient();
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC({ latencyHint: 'interactive' });
      master = ctx.createGain();
      master.gain.value = prefs.volumen;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function audioReady(): boolean {
  return !!ctx && ctx.state === 'running';
}

function tone(freq: number, dur: number, at = 0, type: OscillatorType = 'sine', gain = 1) {
  if (!ctx || !master || !prefs.sonido) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const t = ctx.currentTime + 0.01 + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  // Envolvente corta para evitar chasquidos.
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.setValueAtTime(gain, t + Math.max(0.013, dur - 0.04));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function vibrate(pattern: number | number[]) {
  if (!prefs.vibracion) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* no disponible (iPhone) */
  }
}

/** Pitido corto de la cuenta regresiva (3, 2, 1). */
export function beepCountdown() {
  tone(880, 0.12, 0, 'sine', 0.7);
  vibrate(60);
}

/** Inicio de trabajo: un pitido largo y agudo. */
export function beepWork() {
  tone(1320, 0.6, 0, 'sine', 0.9);
  vibrate(400);
}

/** Inicio de descanso: dos pitidos graves. */
export function beepRest() {
  tone(440, 0.22, 0, 'triangle', 0.9);
  tone(440, 0.22, 0.32, 'triangle', 0.9);
  vibrate([150, 120, 150]);
}

/** Aviso neutro (cambio de lado, cambio de ejercicio guiado). */
export function beepSoft() {
  tone(660, 0.18, 0, 'sine', 0.7);
  vibrate(120);
}

/** Fin de la sesión: tres notas ascendentes. */
export function melodyFinish() {
  tone(523.25, 0.22, 0, 'sine', 0.8);
  tone(659.25, 0.22, 0.24, 'sine', 0.8);
  tone(783.99, 0.5, 0.48, 'sine', 0.9);
  vibrate([100, 80, 100, 80, 300]);
}

/** Voz opcional (desactivada por defecto: en algunos teléfonos baja o pausa la música). */
export function speak(text: string) {
  if (!prefs.voz || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es';
    u.rate = 1.05;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* ignorar */
  }
}

/** ¿Ya se creó el AudioContext con un toque del usuario? */
export function audioUnlocked(): boolean {
  return !!ctx;
}

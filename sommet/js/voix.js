// Voix off du présentateur (capacité tts de la page Claude). Optionnelle :
// sans elle, ou réglage coupé, le jeu reste muet et tout reste écrit à l'écran.

let tts = null;
let active = false;

export async function initVoix() {
  try { tts = window.claude?.use ? await window.claude.use('tts') : null; } catch { tts = null; }
  return !!tts;
}

export const voixDisponible = () => !!tts;
export function activerVoix(oui) { active = !!oui; if (!active) arreterVoix(); }

export function annoncer(texte) {
  if (!tts || !active || !texte) return;
  tts.speak(texte, { voice: 'rounded', language: 'fr', rate: 1.05 }).catch(() => {});
}

export function arreterVoix() {
  try { tts?.stop(); } catch { /* rien à arrêter */ }
}

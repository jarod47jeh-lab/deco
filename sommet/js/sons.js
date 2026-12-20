// Sons synthétisés : aucun fichier audio à charger.

let ctx = null;
let actif = true;
try { actif = localStorage.getItem('sommet-son') !== 'off'; } catch { /* stockage indisponible */ }

export function sonActif() { return actif; }
export function basculerSon() {
  actif = !actif;
  try { localStorage.setItem('sommet-son', actif ? 'on' : 'off'); } catch { /* idem */ }
  return actif;
}

// À appeler sur un geste de l'utilisateur (exigence des navigateurs, iPhone surtout).
export function debloquerSon() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function note(freq, debut, duree, { type = 'sine', volume = 0.25, glisse = null } = {}) {
  if (!actif || !ctx) return;
  const t = ctx.currentTime + debut;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (glisse) osc.frequency.exponentialRampToValueAtTime(glisse, t + duree);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duree + 0.02);
}

export const sons = {
  trouve() { note(880, 0, 0.12, { type: 'triangle' }); note(1320, 0.08, 0.2, { type: 'triangle' }); },
  passe() { note(500, 0, 0.18, { type: 'sine', volume: 0.15, glisse: 300 }); },
  faute() { note(140, 0, 0.45, { type: 'sawtooth', volume: 0.2 }); note(147, 0, 0.45, { type: 'square', volume: 0.08 }); },
  brique() { note(180, 0, 0.09, { type: 'triangle', volume: 0.3, glisse: 90 }); note(1400, 0.01, 0.04, { type: 'sine', volume: 0.05 }); },
  tic() { note(1000, 0, 0.05, { type: 'square', volume: 0.06 }); },
  decompte() { note(660, 0, 0.15, { type: 'triangle', volume: 0.2 }); },
  go() { note(990, 0, 0.35, { type: 'triangle', volume: 0.25 }); },
  fin() { note(220, 0, 0.7, { type: 'sawtooth', volume: 0.18 }); note(165, 0.05, 0.7, { type: 'square', volume: 0.08 }); },
  // Indicatif de début de manche : trois notes montantes et un accord tenu.
  jingle() {
    [392, 523, 659].forEach((f, i) => note(f, i * 0.11, 0.18, { type: 'triangle', volume: 0.2 }));
    note(784, 0.33, 0.7, { type: 'triangle', volume: 0.22 });
    note(988, 0.33, 0.7, { type: 'sine', volume: 0.12 });
    note(98, 0.33, 0.5, { type: 'sine', volume: 0.3, glisse: 70 });
  },
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.25, { type: 'triangle', volume: 0.22 }));
    note(1047, 0.5, 0.6, { type: 'triangle', volume: 0.22 });
    note(1319, 0.5, 0.6, { type: 'triangle', volume: 0.15 });
  },
};

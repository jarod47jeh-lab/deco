// Chronomètre à base de requestAnimationFrame, avec pause et reprise.

let etat = null;
let verrou = null;

async function ecranAllume(oui) {
  try {
    if (oui && 'wakeLock' in navigator && !verrou) {
      verrou = await navigator.wakeLock.request('screen');
      verrou.addEventListener('release', () => { verrou = null; });
    } else if (!oui && verrou) {
      await verrou.release();
      verrou = null;
    }
  } catch { /* l'écran pourra juste se mettre en veille */ }
}

// surTic(restantMs, totalMs, seconde) à chaque image ; surFin() à zéro.
export function demarrer(ms, { surTic, surFin, total = ms }) {
  arreter();
  etat = { fin: performance.now() + ms, restant: ms, total, surTic, surFin, enPause: false, raf: 0 };
  ecranAllume(true);
  const boucle = () => {
    if (!etat || etat.enPause) return;
    etat.restant = Math.max(0, etat.fin - performance.now());
    surTic(etat.restant, etat.total);
    if (etat.restant <= 0) { const fin = etat.surFin; arreter(); fin(); return; }
    etat.raf = requestAnimationFrame(boucle);
  };
  etat.raf = requestAnimationFrame(boucle);
}

export function pause() {
  if (!etat || etat.enPause) return false;
  etat.restant = Math.max(0, etat.fin - performance.now());
  etat.enPause = true;
  cancelAnimationFrame(etat.raf);
  ecranAllume(false);
  return true;
}

export function reprendre() {
  if (!etat || !etat.enPause) return;
  const { restant, total, surTic, surFin } = etat;
  demarrer(restant, { surTic, surFin, total });
}

export function arreter() {
  if (etat) cancelAnimationFrame(etat.raf);
  etat = null;
  ecranAllume(false);
}

export const enCours = () => !!etat && !etat.enPause;
export const enPause = () => !!etat && etat.enPause;
export const restant = () => (etat ? Math.max(0, etat.enPause ? etat.restant : etat.fin - performance.now()) : 0);

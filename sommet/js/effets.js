// Animations (motion) et chiffres animés (NumberFlow), chargés depuis jsDelivr.
// Si une bibliothèque ne charge pas, ou si l'appareil demande moins
// d'animations, le jeu reste complet : seules les animations disparaissent.

const NUMBER_FLOW = 'https://cdn.jsdelivr.net/npm/number-flow@0.6.2/+esm';
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const M = () => (!reduit() && window.Motion) || null;
const ressort = { type: 'spring', bounce: 0.35, duration: 0.5 };

export function entreeEcran(racine) {
  const m = M();
  const els = racine.querySelectorAll('[data-entree]');
  if (!m || !els.length) return;
  m.animate(els, { opacity: [0, 1], y: [18, 0] }, { ...ressort, delay: m.stagger(0.045) });
}

export function poserBrique(el) {
  const m = M();
  if (m && el) m.animate(el, { y: [-22, 0], scale: [1.2, 1], opacity: [0, 1] }, { type: 'spring', bounce: 0.5, duration: 0.45 });
}

export function arriveeCarte(el, effet) {
  const m = M();
  if (!m || !el) return;
  if (effet === 'passe') m.animate(el, { x: [80, 0], opacity: [0, 1] }, ressort);
  else if (effet === 'faute' || effet === 'rate') m.animate(el, { x: [0, -14, 14, -8, 8, 0] }, { duration: 0.4 });
  else if (effet === 'trouve') m.animate(el, { scale: [0.86, 1], opacity: [0.3, 1] }, ressort);
  else if (effet === 'mise') m.animate(el, { scale: [1, 1.03, 1] }, { duration: 0.3 });
}

export function rebond(el) {
  const m = M();
  if (m && el) m.animate(el, { scale: [1, 1.12, 1] }, { duration: 0.35 });
}

export function apparitionCase(el) {
  const m = M();
  if (m && el) m.animate(el, { scale: [0.7, 1], opacity: [0, 1] }, { type: 'spring', bounce: 0.5, duration: 0.5 });
}

export function apparitionGroupe(els, delai = 0.06) {
  const m = M();
  if (m && els.length) m.animate(els, { y: [-30, 0], opacity: [0, 1] }, { type: 'spring', bounce: 0.45, duration: 0.5, delay: m.stagger(delai) });
}

let nfPret = null;
export function chargerNumberFlow() {
  if (!nfPret) {
    nfPret = import(NUMBER_FLOW)
      .then((mod) => { mod.define('number-flow', mod.default); return true; })
      .catch(() => false);
  }
  return nfPret;
}

// Écrit un nombre dans tous les éléments [data-nombre] de la racine.
// valeur de départ dans data-de, valeur finale dans data-nombre.
export async function animerNombres(racine) {
  const els = [...racine.querySelectorAll('[data-nombre]')];
  if (!els.length) return;
  const ok = await chargerNumberFlow();
  els.forEach((el) => {
    const de = Number(el.dataset.de ?? el.dataset.nombre);
    const vers = Number(el.dataset.nombre);
    if (ok && el.tagName === 'NUMBER-FLOW' && el.update) {
      el.locales = 'fr-FR';
      el.update(de);
      if (de !== vers) setTimeout(() => el.update(vers), reduit() ? 0 : 450);
    } else {
      el.textContent = vers.toLocaleString('fr-FR');
    }
  });
}

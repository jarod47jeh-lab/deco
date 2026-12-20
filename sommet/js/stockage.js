// Sauvegarde locale. Le stockage peut manquer (navigation privée, cadre restreint) :
// le jeu continue alors sans mémoire.

const CLES = { reglages: 'sommet-reglages', partie: 'sommet-partie' };

function lire(cle) {
  try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; }
}
function ecrire(cle, valeur) {
  try {
    if (valeur == null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, JSON.stringify(valeur));
  } catch { /* stockage indisponible */ }
}

export const lireReglages = () => lire(CLES.reglages);
export const lirePartie = () => lire(CLES.partie);
export function sauver({ reglages, partie }) {
  ecrire(CLES.reglages, reglages);
  ecrire(CLES.partie, partie);
}

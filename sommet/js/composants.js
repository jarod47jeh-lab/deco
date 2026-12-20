// Morceaux d'interface réutilisés par les écrans. Tout est en chaînes HTML.

import { NB_CASES } from './regles.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const pluriel = (n, mot, motPluriel = mot + 's') => `${n} ${n > 1 ? motPluriel : mot}`;

// Une rangée de briques : les « allumees » premières sont posées, les autres en pointillés.
export function rangeeBriques(total, allumees, classe = '') {
  return `<span class="rangee ${classe}">${Array.from({ length: total }, (_, k) =>
    `<i class="brique ${k < allumees ? 'posee' : ''}" data-k="${k}"></i>`).join('')}</span>`;
}

// Le capital de la manche, montré comme un petit mur : rangs de 5, en quinconce.
export function mur(restant, total) {
  const rangs = [];
  for (let i = 0; i < total; i += 5) rangs.push(Array.from({ length: Math.min(5, total - i) }, (_, k) => i + k));
  return `<span class="mur" aria-label="${pluriel(restant, 'brique')} sur ${total}">${rangs.reverse().map((r, ri) =>
    `<span class="mur-rang ${ri % 2 ? 'decale' : ''}">${r.map((k) => `<i class="${k < restant ? 'pleine' : ''}"></i>`).join('')}</span>`).join('')}</span>`;
}

// Un bloc de maçonnerie (une case de la pyramide), 3 rangs de 4 briques.
function maconnerie() {
  return `<span class="maconnerie" aria-hidden="true">${[0, 1, 2].map((r) =>
    `<span class="${r % 2 ? 'decale' : ''}">${'<i></i>'.repeat(4)}</span>`).join('')}</span>`;
}

// Cases 0-2 en bas, 3-4 au milieu, 5 au sommet : on grimpe dans l'ordre.
export function pyramide(cases, courant = -1, revele = false) {
  const rangs = [[5], [3, 4], [0, 1, 2]];
  return `<div class="pyramide">${rangs.map((rang) => `<div class="pyr-rang">${rang.map((i) => {
    const c = cases[i];
    const etat = i === courant ? 'courant' : c.etat;
    const texte = revele || c.etat === 'trouve' || c.etat === 'faute' ? esc(c.cat) : '';
    return `<div class="case ${etat} ${i === NB_CASES - 1 ? 'sommet' : ''}" data-case="${i}">${maconnerie()}<span class="case-texte">${texte}</span></div>`;
  }).join('')}</div>`).join('')}</div>`;
}

// Pyramide décorative de l'accueil : 3-2-1 briques.
export const pyramideMini = () => `<div class="pyr-mini" aria-hidden="true">
  <span><i class="rose"></i></span><span><i></i><i></i></span><span><i></i><i></i><i></i></span></div>`;

export function nombre(valeur, depart = valeur) {
  return `<number-flow data-nombre="${valeur}" data-de="${depart}">${valeur}</number-flow>`;
}

export function entete(titre, son) {
  return `<header class="entete">
    <button class="marque" data-action="menu" aria-label="Retour à l'accueil">Sommet<span>!</span></button>
    <span class="etiquette">${esc(titre)}</span>
    <button class="bouton-discret" data-action="son">${son ? 'Son activé' : 'Son coupé'}</button>
  </header>`;
}

export function overlayPause() {
  return `<div id="pause" class="voile" hidden>
    <div class="voile-boite">
      <p class="etiquette">Partie en pause</p>
      <h2 class="titre-moyen">Pause</h2>
      <p class="doux">Le mot est caché.</p>
      <div class="pile">
        <button class="btn btn-ambre" data-action="reprendre-chrono">Reprendre</button>
        <button class="btn btn-trait" data-action="abandon">Rejouer ce tour</button>
      </div>
    </div>
  </div>`;
}

// ---------- Plateau ----------

// Les pupitres des équipes, façon plateau : nom, joueurs, score lumineux.
export function pupitres(equipes, { actif = -1, scoresAvant = null } = {}) {
  return `<div class="pupitres" data-entree>${equipes.map((e, i) => `
    <div class="pupitre ${i === actif ? 'actif' : ''}" style="--c:${e.couleur}">
      <span class="pupitre-nom">${esc(e.nom)}</span>
      <span class="pupitre-joueurs">${esc(e.joueurs.join(' et '))}</span>
      <b class="pupitre-score">${nombre(e.score, scoresAvant ? scoresAvant[i] : e.score)}</b>
    </div>`).join('')}</div>`;
}

// Bandeau bas d'écran, comme à la télévision.
export function bandeau(titre, sousTitre) {
  return `<div class="bandeau" data-entree><span class="bandeau-titre">${esc(titre)}</span><span class="bandeau-sous">${esc(sousTitre)}</span></div>`;
}

// ---------- Contrôles de la régie ----------

// Contrôle segmenté. valeurs : [[valeur, libellé], ...]
export function segments(champ, courant, valeurs, { action = 'regler' } = {}) {
  return `<div class="segments" role="radiogroup">${valeurs.map(([v, libelle]) => {
    const actif = JSON.stringify(v) === JSON.stringify(courant);
    return `<button class="segment ${actif ? 'actif' : ''}" role="radio" aria-checked="${actif}" data-action="${action}" data-champ="${champ}" data-valeur='${esc(JSON.stringify(v))}'>${esc(libelle)}</button>`;
  }).join('')}</div>`;
}

export function interrupteur(champ, actif, { desactive = false, action = 'basculer', id = '' } = {}) {
  return `<button class="interrupteur ${actif ? 'actif' : ''}" role="switch" aria-checked="${actif}" data-action="${action}" data-champ="${champ}" ${id ? `data-id="${esc(id)}"` : ''} ${desactive ? 'disabled' : ''}><i></i></button>`;
}

export function reglage(titre, aide, controle) {
  return `<div class="reglage" data-entree>
    <div class="reglage-texte"><span class="reglage-titre">${esc(titre)}</span>${aide ? `<span class="reglage-aide">${aide}</span>` : ''}</div>
    <div class="reglage-controle">${controle}</div>
  </div>`;
}

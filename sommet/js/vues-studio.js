// Le studio : créer et modifier ses thèmes et ses catégories de finale.

import { THEMES, DIFFICULTES } from './mots.js';
import { LIMITES } from './bibliotheque.js';
import { motsJouables } from './moteur.js';
import { esc, pluriel, entete } from './composants.js';

const NIVEAUX = [[1, 'Enfant', 'Mots simples, connus des plus jeunes.'], [2, 'Normal', 'Vocabulaire courant.'], [3, 'Expert', 'Mots rares ou techniques.']];
const MIN_MOTS = 5;

function statutBibliotheque(bib) {
  if (bib.source === 'db') {
    if (bib.statut === 'chargement') return 'Chargement de votre bibliothèque…';
    if (bib.statut === 'injoignable') return 'Bibliothèque injoignable pour le moment. Vos modifications sont gardées sur cet appareil.';
    return 'Enregistré dans votre espace privé, retrouvé sur tous vos appareils.';
  }
  return 'Enregistré dans ce navigateur uniquement. Exportez vos listes pour les garder.';
}

// Les difficultés où ce thème peut sortir, pour un nombre de mots par manche donné.
function jouableEn(theme, motsParManche) {
  return Object.entries(DIFFICULTES).filter(([k]) => motsJouables(theme, k) >= motsParManche).map(([, d]) => d.nom);
}

export function studio(ctx) {
  const bib = ctx.bibliotheque;
  const onglet = ctx.studioOnglet || 'themes';
  return `${entete('Studio', ctx.son)}<section class="ecran studio">
    <div class="studio-tete" data-entree>
      <h2 class="titre-moyen">Vos mots</h2>
      <p class="note">${esc(statutBibliotheque(bib))}</p>
    </div>
    <nav class="onglets" aria-label="Sections du studio">
      <button class="onglet ${onglet === 'themes' ? 'actif' : ''}" data-action="studio-onglet" data-id="themes">Thèmes (${bib.themes.length})</button>
      <button class="onglet ${onglet === 'categories' ? 'actif' : ''}" data-action="studio-onglet" data-id="categories">Catégories de finale (${bib.categories.length})</button>
      <button class="onglet ${onglet === 'fichiers' ? 'actif' : ''}" data-action="studio-onglet" data-id="fichiers">Importer, exporter</button>
    </nav>
    ${onglet === 'themes' ? ongletThemes(ctx) : onglet === 'categories' ? ongletCategories(ctx) : ongletFichiers(ctx)}
    ${ctx.message ? `<p class="message" role="status">${esc(ctx.message)}</p>` : ''}
  </section>`;
}

function ongletThemes({ bibliotheque: bib, reglages }) {
  const cartes = bib.themes.map((t) => {
    const jouable = jouableEn(t, reglages.mots);
    return `<button class="carte-theme" data-action="editer-theme" data-id="${esc(t.id)}" data-entree>
      <span class="ct-nom">${esc(t.nom)}</span>
      <span class="ct-compte">${NIVEAUX.map(([n, nom]) => `<span><b>${t.mots[n].length}</b> ${nom}</span>`).join('')}</span>
      <span class="ct-jouable ${jouable.length ? '' : 'non'}">${jouable.length ? `Jouable en ${jouable.join(', ')}` : `Pas encore jouable : ${reglages.mots} mots requis par manche`}</span>
    </button>`;
  }).join('');
  return `<div class="cartes-themes">
      <button class="carte-theme nouveau" data-action="nouveau-theme" data-entree><span class="ct-plus">+</span><span class="ct-nom">Nouveau thème</span></button>
      ${cartes}
    </div>
    ${bib.themes.length ? '' : '<p class="note centre" data-entree>Vous n\'avez pas encore de thème. Créez-en un, ou partez d\'un thème intégré ci-dessous.</p>'}
    <h3 class="etiquette" data-entree>Partir d'un thème intégré</h3>
    <div class="puces" data-entree>${THEMES.map((t) => `<button class="puce" data-action="copier-theme" data-id="${t.id}">${esc(t.nom)}</button>`).join('')}</div>`;
}

function ongletCategories({ bibliotheque: bib }) {
  return `<p class="regie-intro" data-entree>En finale, celui qui fait deviner cite des exemples et son partenaire trouve la catégorie. Formulez-les comme « Des choses qui… ».</p>
    <div class="niveaux">${NIVEAUX.map(([n, nom, aide]) => {
      const liste = bib.categories.filter((c) => c.niveau === n);
      return `<div class="niveau" data-entree>
        <div class="niveau-tete"><span class="niveau-nom">${nom}</span><span class="etiquette">${pluriel(liste.length, 'catégorie')}</span></div>
        <p class="note">${aide}</p>
        <form class="ajout" data-form="categorie" data-niveau="${n}">
          <input class="champ" id="cat-${n}" maxlength="${LIMITES.categorie}" placeholder="Des choses qui…" aria-label="Nouvelle catégorie, niveau ${nom}" autocomplete="off">
          <button class="btn-petit" type="submit">Ajouter</button>
        </form>
        <ul class="jetons">${liste.map((c) => `<li class="jeton">${esc(c.texte)}<button data-action="suppr-categorie" data-id="${esc(c.id)}" aria-label="Retirer ${esc(c.texte)}">×</button></li>`).join('')}</ul>
      </div>`;
    }).join('')}</div>`;
}

function ongletFichiers({ telechargement }) {
  return `<div class="fichiers">
    <div class="fichier-bloc" data-entree>
      <h3 class="reglage-titre">Exporter</h3>
      <p class="note">Un fichier avec tous vos thèmes et catégories, pour les sauvegarder ou les partager.</p>
      <button class="btn btn-trait" data-action="exporter">${telechargement ? 'Télécharger le fichier' : 'Copier le contenu'}</button>
    </div>
    <div class="fichier-bloc" data-entree>
      <h3 class="reglage-titre">Importer</h3>
      <p class="note">Un fichier exporté depuis Sommet !. Les thèmes du même nom sont complétés, rien n'est effacé.</p>
      <label class="btn btn-trait fichier-label">Choisir un fichier<input type="file" id="import" accept=".json,application/json" hidden></label>
    </div>
  </div>`;
}

export function studioTheme(ctx) {
  const b = ctx.brouillon;
  const total = b.mots[1].length + b.mots[2].length + b.mots[3].length;
  return `${entete(b.id ? 'Modifier le thème' : 'Nouveau thème', ctx.son)}<section class="ecran studio-theme">
    <label class="etiquette" for="nom-theme" data-entree>Nom du thème</label>
    <input class="champ champ-titre" id="nom-theme" data-brouillon="nom" value="${esc(b.nom)}" maxlength="${LIMITES.nom}" placeholder="Par exemple : Le Maroc, Nos vacances, Le bureau" data-entree>
    <p class="note" data-entree>Rangez chaque mot dans un niveau. Une manche puise dans les niveaux de la difficulté choisie : Enfant prend le niveau Enfant, Normal prend Enfant et Normal, Expert prend Normal et Expert. Il faut au moins ${ctx.reglages.mots} mots jouables pour qu'un thème sorte avec vos réglages actuels.</p>
    <div class="niveaux">${NIVEAUX.map(([n, nom, aide]) => `
      <div class="niveau" data-entree>
        <div class="niveau-tete"><span class="niveau-nom">${nom}</span><span class="etiquette" id="compte-${n}">${pluriel(b.mots[n].length, 'mot')}</span></div>
        <p class="note">${aide}</p>
        <form class="ajout" data-form="mots" data-niveau="${n}">
          <input class="champ" id="mot-${n}" maxlength="400" placeholder="Un mot, ou plusieurs séparés par des virgules" aria-label="Ajouter des mots au niveau ${nom}" autocomplete="off">
          <button class="btn-petit" type="submit">Ajouter</button>
        </form>
        <ul class="jetons" id="jetons-${n}">${jetonsMots(b.mots[n], n)}</ul>
      </div>`).join('')}
    </div>
    <p class="note" id="total-theme">${pluriel(total, 'mot')} au total${total < MIN_MOTS ? `, il en faut au moins ${MIN_MOTS} pour jouer` : ''}.</p>
    ${ctx.message ? `<p class="message" role="status">${esc(ctx.message)}</p>` : ''}
    <div class="barre-actions">
      ${b.id ? '<button class="btn btn-trait danger" data-action="suppr-theme">Supprimer</button>' : ''}
      <button class="btn btn-trait" data-action="studio">Annuler</button>
      <button class="btn btn-ambre" data-action="enregistrer-theme">Enregistrer</button>
    </div>
    <div id="confirmation" class="voile" hidden>
      <div class="voile-boite">
        <h2 class="titre-moyen">Supprimer « ${esc(b.nom || 'ce thème')} » ?</h2>
        <p class="doux">Ses ${pluriel(total, 'mot')} seront effacés de votre bibliothèque.</p>
        <div class="pile">
          <button class="btn btn-ambre danger-plein" data-action="confirmer-suppr">Supprimer le thème</button>
          <button class="btn btn-trait" data-action="annuler-suppr">Garder</button>
        </div>
      </div>
    </div>
  </section>`;
}

export function jetonsMots(mots, n) {
  return mots.map((m, i) => `<li class="jeton">${esc(m)}<button data-action="suppr-mot" data-niveau="${n}" data-i="${i}" aria-label="Retirer ${esc(m)}">×</button></li>`).join('');
}

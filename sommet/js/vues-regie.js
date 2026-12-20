// La régie : tous les réglages de l'émission, rangés comme une console de production.

import { THEMES, DIFFICULTES } from './mots.js';
import { CHOIX, FORMATS, EQUIPES, NB_CASES, MISE_LIMITE, dureeEstimee } from './regles.js';
import { motsJouables } from './moteur.js';
import { esc, pluriel, entete, segments, interrupteur, reglage, rangeeBriques } from './composants.js';

export const ONGLETS = [
  ['format', 'Format'],
  ['equipes', 'Équipes'],
  ['manches', 'Manches'],
  ['briques', 'Briques et barème'],
  ['finale', 'Finale'],
  ['contenu', 'Contenu'],
  ['habillage', 'Habillage'],
];

const opts = (liste, libelle = (v) => String(v)) => liste.map((v) => [v, libelle(v)]);

const sections = {
  format(r) {
    return `<p class="regie-intro" data-entree>Choisissez un format de départ. Chaque réglage reste modifiable ensuite.</p>
      <div class="formats">${Object.entries(FORMATS).map(([id, f]) => {
        const v = f.valeurs;
        return `<button class="format ${r.format === id ? 'actif' : ''}" data-action="format" data-id="${id}" aria-pressed="${r.format === id}" data-entree>
          <span class="format-nom">${esc(f.nom)}</span>
          <span class="format-resume">${esc(f.resume)}</span>
          <span class="format-chiffres">
            <span><b>${v.duree}</b> s</span><span><b>${v.mots}</b> mots</span><span><b>${v.briques}</b> briques</span><span><b>${v.finaleDuree}</b> s finale</span>
          </span>
        </button>`;
      }).join('')}</div>
      ${r.format === 'perso' ? '<p class="note" data-entree>Format personnalisé : vos réglages ne correspondent plus à un format prédéfini.</p>' : ''}`;
  },

  equipes(r) {
    return `${reglage("Nombre d'équipes", 'Chaque équipe compte deux joueurs.', segments('nbEquipes', r.nbEquipes, opts(CHOIX.nbEquipes)))}
      <div class="equipes-saisie">
        ${r.equipes.slice(0, r.nbEquipes).map((e, i) => `
          <fieldset class="equipe-saisie" style="--c:${EQUIPES[i].couleur}" data-entree>
            <legend class="sr">Équipe ${i + 1}</legend>
            <input class="champ champ-equipe" id="eq-${i}" data-equipe="${i}" value="${esc(e.nom)}" maxlength="24" aria-label="Nom de l'équipe ${i + 1}">
            <div class="joueurs">
              <input class="champ" id="eq-${i}-j0" data-equipe="${i}" data-joueur="0" value="${esc(e.joueurs[0])}" maxlength="18" aria-label="Joueur 1 de l'équipe ${i + 1}">
              <input class="champ" id="eq-${i}-j1" data-equipe="${i}" data-joueur="1" value="${esc(e.joueurs[1])}" maxlength="18" aria-label="Joueur 2 de l'équipe ${i + 1}">
            </div>
          </fieldset>`).join('')}
      </div>`;
  },

  manches(r) {
    return [
      reglage('Difficulté des mots', 'Enfant : vocabulaire simple. Expert : mots rares.', segments('difficulte', r.difficulte, Object.entries(DIFFICULTES).map(([k, d]) => [k, d.nom]))),
      reglage('Passages par joueur', 'Chaque joueur fait deviner ce nombre de fois.', segments('tours', r.tours, opts(CHOIX.tours))),
      reglage('Chrono par manche', 'Temps de jeu de chaque manche.', segments('duree', r.duree, opts(CHOIX.duree, (v) => `${v} s`))),
      reglage('Mots par manche', 'Nombre de mots tirés dans le thème choisi.', segments('mots', r.mots, opts(CHOIX.mots))),
      reglage('Thèmes proposés', "Entre combien de thèmes l'équipe choisit.", segments('themesProposes', r.themesProposes, opts(CHOIX.themesProposes))),
      reglage('Passes autorisées', 'Passer un mot avant de miser le renvoie en fin de file.', segments('passes', r.passes, opts(CHOIX.passes, (v) => ({ '-1': 'Illimitées', 0: 'Aucune' }[v] ?? `${v} par manche`)))),
    ].join('');
  },

  briques(r) {
    const lignes = Array.from({ length: MISE_LIMITE }, (_, k) => k + 1).map((n) => {
      const off = n > r.miseMax;
      return `<div class="bareme-ligne ${off ? 'off' : ''}">
        ${rangeeBriques(n, off ? 0 : n, 'petite')}
        <span class="bareme-mise">Mise de ${n}</span>
        <span class="pas">
          <button class="pas-btn" data-action="bareme" data-n="${n}" data-delta="-5" ${off || r.bareme[n] <= 0 ? 'disabled' : ''} aria-label="Retirer 5 points à la mise de ${n}">−</button>
          <b class="pas-valeur">${r.bareme[n]}</b>
          <button class="pas-btn" data-action="bareme" data-n="${n}" data-delta="5" ${off || r.bareme[n] >= 100 ? 'disabled' : ''} aria-label="Ajouter 5 points à la mise de ${n}">+</button>
        </span>
      </div>`;
    }).join('');
    return [
      reglage('Capital de briques', 'Briques disponibles par manche. Un indice coûte une brique.', segments('briques', r.briques, opts(CHOIX.briques))),
      reglage('Mise maximale', "Nombre d'indices le plus élevé qu'on peut annoncer.", segments('miseMax', r.miseMax, opts(CHOIX.miseMax))),
      `<div class="reglage colonne" data-entree>
        <div class="reglage-texte"><span class="reglage-titre">Barème</span><span class="reglage-aide">Points gagnés pour un mot trouvé, selon la mise annoncée.</span></div>
        <div class="bareme-table">${lignes}</div>
      </div>`,
      reglage('Bonus sans faute', 'Accordé quand tous les mots de la manche sont trouvés.', segments('bonusSansFaute', r.bonusSansFaute, opts(CHOIX.bonusSansFaute, (v) => (v ? `${v} pts` : 'Aucun')))),
      reglage('Pénalité de faute', 'Points retirés quand un joueur enfreint les règles.', segments('penaliteFaute', r.penaliteFaute, opts(CHOIX.penaliteFaute, (v) => (v ? `− ${v} pts` : 'Aucune')))),
    ].join('');
  },

  finale(r) {
    return [
      reglage('Qui joue la finale', "L'équipe en tête seule (ex aequo compris), ou toutes les équipes, de la dernière à la première.", segments('finalistes', r.finalistes, [['tete', 'Équipe en tête'], ['toutes', 'Toutes les équipes']])),
      reglage('Chrono de la finale', `Temps pour trouver les ${NB_CASES} catégories.`, segments('finaleDuree', r.finaleDuree, opts(CHOIX.finaleDuree, (v) => `${v} s`))),
      reglage('Points par case', 'Pour chaque catégorie trouvée.', segments('pointsCase', r.pointsCase, opts(CHOIX.pointsCase, (v) => `${v} pts`))),
      reglage('Bonus du sommet', `Quand les ${NB_CASES} cases sont trouvées.`, segments('bonusSommet', r.bonusSommet, opts(CHOIX.bonusSommet, (v) => (v ? `${v} pts` : 'Aucun')))),
    ].join('');
  },

  contenu(r, { bibliotheque: bib }) {
    const exclus = new Set(r.themesExclus);
    const tous = [...THEMES.map((t) => ({ ...t, perso: false })), ...bib.themes.map((t) => ({ ...t, perso: true }))];
    const actifs = tous.filter((t) => !exclus.has(t.id)).length;
    return `${reglage('Catégories de finale', 'Les catégories intégrées, les vôtres, ou les deux.', segments('categories', r.categories, [['toutes', 'Toutes'], ['integrees', 'Intégrées'], ['perso', 'Les miennes']]))}
      <div class="reglage colonne" data-entree>
        <div class="reglage-texte">
          <span class="reglage-titre">Thèmes actifs</span>
          <span class="reglage-aide">${actifs} sur ${tous.length}. Un thème doit avoir au moins ${pluriel(r.mots, 'mot')} au niveau ${esc(DIFFICULTES[r.difficulte].nom)} pour sortir.</span>
        </div>
        <div class="liste-themes">${tous.map((t) => {
          const n = motsJouables(t, r.difficulte);
          const court = n < r.mots;
          return `<div class="ligne-theme ${court ? 'court' : ''}">
            <span class="lt-nom">${esc(t.nom)}${t.perso ? '<span class="pastille-perso">Perso</span>' : ''}</span>
            <span class="lt-mots">${pluriel(n, 'mot')}${court ? ', trop peu' : ''}</span>
            ${interrupteur('theme', !exclus.has(t.id), { action: 'theme-actif', id: t.id })}
          </div>`;
        }).join('')}</div>
        <div class="rangee-boutons">
          <button class="btn-petit" data-action="themes-tous">Tout activer</button>
          <button class="btn-petit" data-action="studio">Ouvrir le studio</button>
        </div>
      </div>`;
  },

  habillage(r, { voix, son }) {
    return [
      reglage('Effets sonores', 'Jingles, chrono, briques posées.', interrupteur('son', son, { action: 'son' })),
      reglage('Voix off du présentateur', voix ? 'Une voix annonce les équipes, les manches et les résultats.' : "Indisponible sur cet appareil. Le texte reste affiché à l'écran.", interrupteur('voixOff', r.voixOff && voix, { desactive: !voix })),
      reglage('Compte à rebours', 'Avant chaque manche et la finale.', segments('decompte', r.decompte, [[3, '3 secondes'], [0, 'Aucun']])),
    ].join('');
  },
};

export function regie(ctx) {
  const r = ctx.reglages;
  const onglet = ctx.onglet || 'format';
  const manches = r.tours * 2 * r.nbEquipes;
  const nomFormat = r.format === 'perso' ? 'Personnalisé' : FORMATS[r.format].nom;
  return `${entete('Régie', ctx.son)}<section class="ecran regie">
    <nav class="onglets" aria-label="Sections de la régie">${ONGLETS.map(([id, nom]) =>
      `<button class="onglet ${id === onglet ? 'actif' : ''}" data-action="onglet" data-id="${id}" aria-current="${id === onglet}">${esc(nom)}</button>`).join('')}</nav>
    <div class="regie-panneau" id="panneau">
      <h2 class="titre-moyen" data-entree>${esc(ONGLETS.find(([id]) => id === onglet)[1])}</h2>
      ${sections[onglet](r, ctx)}
    </div>
  </section>
  <footer class="regie-pied">
    <div class="regie-resume">
      <span class="regie-format">${esc(nomFormat)}</span>
      <span class="etiquette">${pluriel(r.nbEquipes, 'équipe')} · ${pluriel(manches, 'manche')} · environ ${dureeEstimee(r)} min</span>
      ${ctx.erreur ? `<span class="regie-erreur" role="alert">${esc(ctx.erreur)}</span>` : ''}
    </div>
    <button class="btn btn-ambre" data-action="lancer">Lancer l'émission</button>
  </footer>`;
}

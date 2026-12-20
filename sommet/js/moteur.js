// Moteur du jeu : uniquement des données et des règles, aucun affichage.
// Chaque fonction modifie l'objet « partie » (du JSON simple, donc sauvegardable)
// et renvoie un résultat que l'interface traduit en sons et en animations.
// La partie embarque son format (config) et son catalogue de thèmes et de
// catégories : elle se rejoue à l'identique même si la bibliothèque change.

import { THEMES, CATEGORIES, DIFFICULTES } from './mots.js';
import { NB_CASES, EQUIPES, CLES_FORMAT } from './regles.js';

let aleatoire = Math.random;
export function fixerAleatoire(fn) { aleatoire = fn; }

export function melanger(liste) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(aleatoire() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const niveauxDe = (difficulte) => DIFFICULTES[difficulte].niveaux;

// ---------- Catalogue ----------

// Thèmes intégrés et thèmes personnels, moins ceux que la régie a retirés.
// Catégories de finale selon la source choisie.
export function construireCatalogue(reglages, perso = { themes: [], categories: [] }) {
  const exclus = new Set(reglages.themesExclus || []);
  const themes = [...THEMES, ...perso.themes]
    .filter((t) => !exclus.has(t.id))
    .map((t) => ({ id: t.id, nom: t.nom, mots: { 1: [...(t.mots[1] || [])], 2: [...(t.mots[2] || [])], 3: [...(t.mots[3] || [])] } }));
  const categories = { 1: [], 2: [], 3: [] };
  const source = reglages.categories || 'toutes';
  if (source !== 'perso') [1, 2, 3].forEach((n) => categories[n].push(...CATEGORIES[n]));
  if (source !== 'integrees') perso.categories.forEach((c) => categories[c.niveau]?.push(c.texte));
  return { themes, categories };
}

// Nombre de mots d'un thème jouables à une difficulté donnée.
export const motsJouables = (theme, difficulte) => niveauxDe(difficulte).reduce((t, n) => t + (theme.mots[n]?.length || 0), 0);

// Vérifie qu'une partie peut se jouer avec ces réglages. Renvoie null ou un message.
export function verifier(reglages, catalogue) {
  const jouables = catalogue.themes.filter((t) => motsJouables(t, reglages.difficulte) >= reglages.mots);
  if (!jouables.length) {
    return `Aucun thème actif n'a ${reglages.mots} mots au niveau choisi. Activez d'autres thèmes, baissez le nombre de mots par manche ou changez de difficulté.`;
  }
  const cats = niveauxDe(reglages.difficulte).reduce((t, n) => t + catalogue.categories[n].length, 0)
    || [1, 2, 3].reduce((t, n) => t + catalogue.categories[n].length, 0);
  if (cats < NB_CASES) return `Il faut au moins ${NB_CASES} catégories de finale. Ajoutez-en dans le studio ou utilisez les catégories intégrées.`;
  return null;
}

// ---------- Partie ----------

export function creerPartie(reglages, catalogue) {
  const equipes = reglages.equipes.slice(0, reglages.nbEquipes).map((e, i) => ({
    nom: e.nom.trim() || EQUIPES[i].nom,
    joueurs: e.joueurs.map((j, k) => j.trim() || `Joueur ${i * 2 + k + 1}`),
    couleur: EQUIPES[i].couleur,
    score: 0,
    mots: 0,
  }));
  const planning = [];
  for (let t = 0; t < reglages.tours * 2; t++) {
    equipes.forEach((_, i) => planning.push({ equipe: i, donneur: t % 2 }));
  }
  const config = Object.fromEntries(CLES_FORMAT.map((k) => [k, structuredClone(reglages[k])]));
  config.decompte = reglages.decompte;
  const partie = {
    config, catalogue, equipes, planning, tour: 0, utilises: [], choix: [], manche: null, finale: null, ecran: 'generique',
  };
  proposerThemes(partie);
  return partie;
}

export const tourCourant = (partie) => partie.planning[partie.tour];
export const equipeCourante = (partie) => partie.equipes[tourCourant(partie).equipe];
export const themeParId = (partie, id) => partie.catalogue.themes.find((t) => t.id === id);

function motsDisponibles(partie, theme) {
  const deja = new Set(partie.utilises);
  return niveauxDe(partie.config.difficulte).flatMap((n) => theme.mots[n] || []).filter((m) => !deja.has(m));
}

export function proposerThemes(partie) {
  const { mots, themesProposes } = partie.config;
  const jouables = () => partie.catalogue.themes.filter((t) => motsDisponibles(partie, t).length >= mots);
  let possibles = jouables();
  if (possibles.length < themesProposes) {
    // Banque épuisée : on autorise à nouveau les mots déjà joués.
    partie.utilises = [];
    possibles = jouables();
  }
  partie.choix = melanger(possibles).slice(0, themesProposes).map((t) => t.id);
}

// ---------- Manche ----------

export function choisirTheme(partie, id) {
  const mots = melanger(motsDisponibles(partie, themeParId(partie, id))).slice(0, partie.config.mots);
  partie.utilises.push(...mots);
  partie.manche = {
    theme: id,
    mots: mots.map((mot) => ({ mot, etat: 'attente', passes: 0, mise: null, indices: 0, points: 0 })),
    file: mots.map((_, i) => i),
    capital: partie.config.briques,
    passes: 0,
    restant: partie.config.duree * 1000,
    points: 0,
    bonus: false,
  };
}

export const motCourant = (partie) => {
  const m = partie.manche;
  return m && m.file.length ? m.mots[m.file[0]] : null;
};

export const miseMax = (partie) => Math.min(partie.config.miseMax, partie.manche.capital);

// Passes encore permises dans la manche (Infinity si illimité).
export const passesRestantes = (partie) => (partie.config.passes < 0 ? Infinity : partie.config.passes - partie.manche.passes);

export function miser(partie, n) {
  const mot = motCourant(partie);
  if (!mot || mot.mise !== null || !(n >= 1 && n <= miseMax(partie))) return { ok: false };
  mot.mise = n;
  return { ok: true };
}

export function passer(partie) {
  const m = partie.manche;
  const mot = motCourant(partie);
  if (!mot || mot.mise !== null || passesRestantes(partie) <= 0 || m.file.length < 2) return { ok: false };
  mot.passes++;
  m.passes++;
  m.file.push(m.file.shift());
  return { ok: true };
}

export function donnerIndice(partie) {
  const mot = motCourant(partie);
  if (!mot || mot.mise === null || mot.indices >= mot.mise) return { ok: false };
  mot.indices++;
  partie.manche.capital--;
  return { ok: true, epuise: mot.indices >= mot.mise };
}

// type : 'trouve' | 'rate' (mise épuisée) | 'faute'. Renvoie { ok, fin }.
export function conclureMot(partie, type) {
  const m = partie.manche;
  const mot = motCourant(partie);
  if (!mot || mot.mise === null) return { ok: false };
  if (type === 'trouve') {
    if (mot.indices < 1) return { ok: false };
    mot.etat = 'trouve';
    mot.points = partie.config.bareme[mot.mise];
  } else if (type === 'rate') {
    if (mot.indices < mot.mise) return { ok: false };
    mot.etat = 'rate-mise';
  } else if (type === 'faute') {
    mot.etat = 'faute';
    mot.points = -partie.config.penaliteFaute;
  } else {
    return { ok: false };
  }
  m.file.shift();
  return { ok: true, fin: !m.file.length || m.capital <= 0 };
}

export function terminerManche(partie) {
  const m = partie.manche;
  m.mots.forEach((x) => { if (x.etat === 'attente') x.etat = 'non-joue'; });
  const trouves = m.mots.filter((x) => x.etat === 'trouve').length;
  m.bonus = trouves === m.mots.length;
  m.points = m.mots.reduce((t, x) => t + x.points, 0) + (m.bonus ? partie.config.bonusSansFaute : 0);
  const eq = equipeCourante(partie);
  eq.score = Math.max(0, eq.score + m.points);
  eq.mots += trouves;
  return { trouves, points: m.points, bonus: m.bonus };
}

export const derniereManche = (partie) => partie.tour + 1 >= partie.planning.length;

// Renvoie l'écran suivant : 'tour' ou 'classement'.
export function tourSuivant(partie) {
  partie.tour++;
  partie.manche = null;
  if (partie.tour >= partie.planning.length) return 'classement';
  proposerThemes(partie);
  return 'tour';
}

export function rejouerTour(partie) {
  partie.manche = null;
  proposerThemes(partie);
}

// ---------- Finale ----------

export function classement(partie) {
  return partie.equipes.map((e, i) => ({ ...e, i })).sort((a, b) => b.score - a.score);
}

export function lancerFinale(partie) {
  const tri = classement(partie);
  const max = tri[0].score;
  const finalistes = partie.config.finalistes === 'toutes'
    ? tri.map((e) => e.i).reverse() // du dernier au premier : le suspense monte
    : tri.filter((e) => e.score === max).map((e) => e.i);
  partie.finale = { finalistes, idx: 0, resultats: [], cases: null, file: null, donneur: null, duree: partie.config.finaleDuree };
}

export const finaliste = (partie) => partie.finale.finalistes[partie.finale.idx];

export function choisirDonneurFinale(partie, k) {
  const f = partie.finale;
  const cats = partie.catalogue.categories;
  const deja = new Set(f.resultats.flatMap((r) => r.cases.map((c) => c.cat)));
  let pool = niveauxDe(partie.config.difficulte).flatMap((n) => cats[n]);
  if (pool.length < NB_CASES) pool = [1, 2, 3].flatMap((n) => cats[n]);
  let dispo = pool.filter((c) => !deja.has(c));
  if (dispo.length < NB_CASES) dispo = pool;
  f.donneur = k;
  f.cases = melanger(dispo).slice(0, NB_CASES).map((cat) => ({ cat, etat: 'attente' }));
  f.file = f.cases.map((_, i) => i);
}

export const caseCourante = (partie) => {
  const f = partie.finale;
  return f.file && f.file.length ? f.cases[f.file[0]] : null;
};

export function actionFinale(partie, type) {
  const f = partie.finale;
  if (!caseCourante(partie)) return { ok: false };
  if (!['trouve', 'faute', 'passe'].includes(type)) return { ok: false };
  const i = f.file.shift();
  const c = f.cases[i];
  if (type === 'trouve') c.etat = 'trouve';
  else if (type === 'faute') c.etat = 'faute';
  else { c.etat = 'passe'; f.file.push(i); }
  return { ok: true, fin: !f.file.length };
}

export function terminerFinale(partie, resteMs) {
  const f = partie.finale;
  const { pointsCase, bonusSommet } = partie.config;
  f.cases.forEach((c) => { if (c.etat !== 'trouve' && c.etat !== 'faute') c.etat = 'rate'; });
  const trouvees = f.cases.filter((c) => c.etat === 'trouve').length;
  const sommet = trouvees === NB_CASES;
  const points = trouvees * pointsCase + (sommet ? bonusSommet : 0);
  partie.equipes[finaliste(partie)].score += points;
  const r = { equipe: finaliste(partie), trouvees, sommet, points, reste: Math.round(resteMs / 1000), cases: f.cases };
  f.resultats.push(r);
  return r;
}

export function rejouerFinale(partie) {
  const f = partie.finale;
  f.cases = null; f.file = null; f.donneur = null;
}

// Renvoie l'écran suivant : 'finale-intro' ou 'fin'.
export function finalisteSuivant(partie) {
  const f = partie.finale;
  f.idx++;
  rejouerFinale(partie);
  return f.idx < f.finalistes.length ? 'finale-intro' : 'fin';
}

// Équipe en tête seule : la plus haute pyramide gagne (puis le temps restant).
// Toutes les équipes en finale : le score total décide.
export function vainqueur(partie) {
  const res = partie.finale.resultats;
  if (partie.config.finalistes === 'toutes') {
    const meilleure = classement(partie)[0].i;
    return res.find((r) => r.equipe === meilleure);
  }
  return [...res].sort((a, b) => b.trouvees - a.trouvees || b.reste - a.reste)[0];
}

// Après un rechargement, on reprend au début du tour interrompu.
export function ecranDeReprise(partie) {
  const e = partie.ecran;
  if (e === 'pret' || e === 'jeu') { rejouerTour(partie); return 'tour'; }
  if (e === 'finale-pret' || e === 'finale') { rejouerFinale(partie); return 'finale-intro'; }
  return e;
}

// Moteur du jeu : uniquement des données et des règles, aucun affichage.
// Chaque fonction modifie l'objet « partie » (du JSON simple, donc sauvegardable)
// et renvoie un résultat que l'interface traduit en sons et en animations.

import { THEMES, CATEGORIES, DIFFICULTES } from './mots.js';
import {
  BAREME, MISE_MAX, BONUS_SANS_FAUTE, NB_CASES, POINTS_CASE, BONUS_SOMMET, DUREE_FINALE, EQUIPES,
} from './regles.js';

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

const niveaux = (partie) => DIFFICULTES[partie.config.difficulte].niveaux;
export const themeParId = (id) => THEMES.find((t) => t.id === id);

function motsDisponibles(partie, theme) {
  const deja = new Set(partie.utilises);
  return niveaux(partie).flatMap((n) => theme.mots[n] || []).filter((m) => !deja.has(m));
}

// ---------- Partie ----------

export function creerPartie(reglages) {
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
  const partie = {
    config: {
      difficulte: reglages.difficulte, duree: reglages.duree, mots: reglages.mots, briques: reglages.briques,
    },
    equipes, planning, tour: 0, utilises: [], choix: [], manche: null, finale: null, ecran: 'tour',
  };
  proposerThemes(partie);
  return partie;
}

export const tourCourant = (partie) => partie.planning[partie.tour];
export const equipeCourante = (partie) => partie.equipes[tourCourant(partie).equipe];

export function proposerThemes(partie) {
  let possibles = THEMES.filter((t) => motsDisponibles(partie, t).length >= partie.config.mots);
  if (possibles.length < 3) {
    // Banque épuisée pour ce niveau : on autorise à nouveau les mots déjà joués.
    partie.utilises = [];
    possibles = THEMES;
  }
  partie.choix = melanger(possibles).slice(0, 3).map((t) => t.id);
}

// ---------- Manche ----------

export function choisirTheme(partie, id) {
  const mots = melanger(motsDisponibles(partie, themeParId(id))).slice(0, partie.config.mots);
  partie.utilises.push(...mots);
  partie.manche = {
    theme: id,
    mots: mots.map((mot) => ({ mot, etat: 'attente', passes: 0, mise: null, indices: 0, points: 0 })),
    file: mots.map((_, i) => i),
    capital: partie.config.briques,
    restant: partie.config.duree * 1000,
    points: 0,
    bonus: false,
  };
}

export const motCourant = (partie) => {
  const m = partie.manche;
  return m && m.file.length ? m.mots[m.file[0]] : null;
};

export const miseMax = (partie) => Math.min(MISE_MAX, partie.manche.capital);

// Renvoie un résultat : { ok, fin } ; fin = la manche doit s'arrêter.
export function miser(partie, n) {
  const mot = motCourant(partie);
  if (!mot || mot.mise !== null || !(n >= 1 && n <= miseMax(partie))) return { ok: false };
  mot.mise = n;
  return { ok: true };
}

export function passer(partie) {
  const m = partie.manche;
  const mot = motCourant(partie);
  if (!mot || mot.mise !== null) return { ok: false };
  mot.passes++;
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

// type : 'trouve' | 'rate' (mise épuisée) | 'faute'
export function conclureMot(partie, type) {
  const m = partie.manche;
  const mot = motCourant(partie);
  if (!mot || mot.mise === null) return { ok: false };
  if (type === 'trouve') {
    if (mot.indices < 1) return { ok: false };
    mot.etat = 'trouve';
    mot.points = BAREME[mot.mise];
  } else if (type === 'rate') {
    if (mot.indices < mot.mise) return { ok: false };
    mot.etat = 'rate-mise';
  } else if (type === 'faute') {
    mot.etat = 'faute';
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
  m.points = m.mots.reduce((t, x) => t + x.points, 0) + (m.bonus ? BONUS_SANS_FAUTE : 0);
  const eq = equipeCourante(partie);
  eq.score += m.points;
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

// Rejouer le tour en cours (pause puis abandon, ou page rechargée).
export function rejouerTour(partie) {
  partie.manche = null;
  proposerThemes(partie);
}

// ---------- Finale ----------

export function classement(partie) {
  return partie.equipes.map((e, i) => ({ ...e, i })).sort((a, b) => b.score - a.score);
}

export function lancerFinale(partie) {
  const max = Math.max(...partie.equipes.map((e) => e.score));
  partie.finale = {
    finalistes: partie.equipes.map((e, i) => (e.score === max ? i : -1)).filter((i) => i >= 0),
    idx: 0,
    resultats: [],
    cases: null,
    file: null,
    donneur: null,
    duree: partie.config.difficulte === 'enfant' ? DUREE_FINALE.enfant : DUREE_FINALE.defaut,
  };
}

export const finaliste = (partie) => partie.finale.finalistes[partie.finale.idx];

export function choisirDonneurFinale(partie, k) {
  const f = partie.finale;
  const deja = new Set(f.resultats.flatMap((r) => r.cases.map((c) => c.cat)));
  const pool = niveaux(partie).flatMap((n) => CATEGORIES[n]);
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
  const i = f.file.shift();
  const c = f.cases[i];
  if (type === 'trouve') c.etat = 'trouve';
  else if (type === 'faute') c.etat = 'faute';
  else if (type === 'passe') { c.etat = 'passe'; f.file.push(i); }
  else { f.file.unshift(i); return { ok: false }; }
  return { ok: true, fin: !f.file.length };
}

export function terminerFinale(partie, resteMs) {
  const f = partie.finale;
  f.cases.forEach((c) => { if (c.etat !== 'trouve' && c.etat !== 'faute') c.etat = 'rate'; });
  const trouvees = f.cases.filter((c) => c.etat === 'trouve').length;
  const sommet = trouvees === NB_CASES;
  const points = trouvees * POINTS_CASE + (sommet ? BONUS_SOMMET : 0);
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

export function vainqueur(partie) {
  return [...partie.finale.resultats].sort((a, b) => b.trouvees - a.trouvees || b.reste - a.reste)[0];
}

// Après un rechargement, on reprend au début du tour interrompu.
export function ecranDeReprise(partie) {
  const e = partie.ecran;
  if (e === 'pret' || e === 'jeu') { rejouerTour(partie); return 'tour'; }
  if (e === 'finale-pret' || e === 'finale') { rejouerFinale(partie); return 'finale-intro'; }
  return e;
}

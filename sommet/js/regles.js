// Règles chiffrées, formats d'émission prêts à l'emploi et estimation de durée.

export const NB_CASES = 6;
export const MISE_LIMITE = 5;

export const EQUIPES = [
  { nom: 'Équipe Ambre', couleur: '#ffbe5a' },
  { nom: 'Équipe Framboise', couleur: '#ff4f86' },
  { nom: 'Équipe Lilas', couleur: '#b79cff' },
  { nom: 'Équipe Glacier', couleur: '#7fd6e8' },
];

// Les valeurs proposées par la régie pour chaque réglage.
export const CHOIX = {
  nbEquipes: [1, 2, 3, 4],
  tours: [1, 2, 3],
  duree: [30, 45, 60, 90, 120],
  mots: [5, 6, 7, 8, 10],
  themesProposes: [2, 3, 4],
  passes: [-1, 3, 1, 0], // -1 : illimité
  briques: [10, 12, 15, 20, 25, 30],
  miseMax: [3, 4, 5],
  bonusSansFaute: [0, 10, 20, 30],
  penaliteFaute: [0, 5, 10],
  finaleDuree: [45, 60, 90, 120],
  pointsCase: [25, 50, 100],
  bonusSommet: [0, 100, 200],
  finalistes: ['tete', 'toutes'],
  categories: ['toutes', 'integrees', 'perso'],
  decompte: [3, 0],
};

// Les réglages qui font un « format » (tout sauf les équipes et l'habillage).
const FORMAT_DEFAUT = {
  difficulte: 'normal', tours: 1, duree: 45, mots: 7, themesProposes: 3, passes: -1,
  briques: 15, miseMax: 5, bareme: { 1: 30, 2: 20, 3: 10, 4: 5, 5: 5 }, bonusSansFaute: 20, penaliteFaute: 0,
  finaleDuree: 60, pointsCase: 50, bonusSommet: 100, finalistes: 'tete',
};

export const FORMATS = {
  emission: {
    nom: 'Émission', resume: 'Le format de référence : rythme soutenu, barème complet.',
    valeurs: { ...FORMAT_DEFAUT },
  },
  famille: {
    nom: 'Soirée en famille', resume: 'Plus de temps, plus de briques, deux passages chacun.',
    valeurs: { ...FORMAT_DEFAUT, difficulte: 'melange', tours: 2, duree: 60, mots: 6, briques: 20, finaleDuree: 90 },
  },
  junior: {
    nom: 'Junior', resume: 'Mots simples, mises de 1 à 3, chrono généreux.',
    valeurs: {
      ...FORMAT_DEFAUT, difficulte: 'enfant', duree: 90, mots: 5, briques: 15, miseMax: 3,
      bareme: { 1: 30, 2: 20, 3: 10, 4: 5, 5: 5 }, finaleDuree: 90, finalistes: 'toutes',
    },
  },
  champions: {
    nom: 'Champions', resume: 'Mots experts, peu de briques, fautes pénalisées, une seule passe.',
    valeurs: {
      ...FORMAT_DEFAUT, difficulte: 'expert', duree: 30, mots: 8, briques: 12, passes: 1,
      penaliteFaute: 10, bonusSansFaute: 30, finaleDuree: 45, bonusSommet: 200,
    },
  },
};
export const CLES_FORMAT = Object.keys(FORMAT_DEFAUT);

export const REGLAGES_DEFAUT = {
  format: 'emission',
  ...structuredClone(FORMATS.emission.valeurs),
  nbEquipes: 2,
  equipes: EQUIPES.map((e, i) => ({ nom: e.nom, joueurs: [`Joueur ${i * 2 + 1}`, `Joueur ${i * 2 + 2}`] })),
  themesExclus: [],
  categories: 'toutes',
  decompte: 3,
  voixOff: false,
};

// Le format correspondant exactement aux réglages, ou 'perso'.
export function formatCorrespondant(r) {
  for (const [id, f] of Object.entries(FORMATS)) {
    if (CLES_FORMAT.every((k) => JSON.stringify(f.valeurs[k]) === JSON.stringify(r[k]))) return id;
  }
  return 'perso';
}

// Durée estimée de l'émission, en minutes : chrono + préparation et bilan de chaque manche,
// plus la ou les finales et le générique.
export function dureeEstimee(r) {
  const manches = r.tours * 2 * r.nbEquipes;
  const parManche = r.duree + 50;
  const finales = r.finalistes === 'toutes' ? r.nbEquipes : 1;
  const parFinale = r.finaleDuree + 70;
  return Math.round((manches * parManche + finales * parFinale + 60) / 60);
}

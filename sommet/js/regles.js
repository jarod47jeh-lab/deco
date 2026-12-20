// Toutes les règles chiffrées du jeu, au même endroit.

// Points d'un mot trouvé selon la mise annoncée : moins on annonce, plus ça rapporte.
export const BAREME = { 1: 30, 2: 20, 3: 10, 4: 5, 5: 5 };
export const MISE_MAX = 5;
export const BONUS_SANS_FAUTE = 20;

export const NB_CASES = 6;
export const POINTS_CASE = 50;
export const BONUS_SOMMET = 100;
export const DUREE_FINALE = { enfant: 90, defaut: 60 };

export const EQUIPES = [
  { nom: 'Équipe Ambre', couleur: '#ffbe5a' },
  { nom: 'Équipe Framboise', couleur: '#ff4f86' },
  { nom: 'Équipe Lilas', couleur: '#b79cff' },
  { nom: 'Équipe Glacier', couleur: '#7fd6e8' },
];

export const CHOIX = {
  nbEquipes: [1, 2, 3, 4],
  duree: [30, 40, 60, 90],
  mots: [5, 6, 7, 8],
  briques: [10, 15, 20, 25],
  tours: [1, 2],
};

export const REGLAGES_DEFAUT = {
  nbEquipes: 2,
  equipes: EQUIPES.map((e, i) => ({ nom: e.nom, joueurs: [`Joueur ${i * 2 + 1}`, `Joueur ${i * 2 + 2}`] })),
  difficulte: 'normal',
  duree: 40,
  mots: 7,
  briques: 15,
  tours: 1,
};

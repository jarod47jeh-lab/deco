// Lancer depuis la racine du dépôt : node --test sommet/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/moteur.js';
import { REGLAGES_DEFAUT, FORMATS, formatCorrespondant, dureeEstimee } from '../js/regles.js';

const BAREME = REGLAGES_DEFAUT.bareme;
const BONUS_SANS_FAUTE = REGLAGES_DEFAUT.bonusSansFaute;
const POINTS_CASE = REGLAGES_DEFAUT.pointsCase;
const BONUS_SOMMET = REGLAGES_DEFAUT.bonusSommet;
const nouvelle = (r) => M.creerPartie(r, M.construireCatalogue(r));

const reglages = (r = {}) => structuredClone({ ...REGLAGES_DEFAUT, ...r });

function partieEnManche(r) {
  const p = nouvelle(reglages(r));
  M.choisirTheme(p, p.choix[0]);
  return p;
}

test('création : équipes, planning et trois thèmes proposés', () => {
  const p = nouvelle(reglages({ nbEquipes: 3, tours: 2 }));
  assert.equal(p.equipes.length, 3);
  assert.equal(p.planning.length, 12);
  assert.deepEqual(p.planning.slice(0, 4), [
    { equipe: 0, donneur: 0 }, { equipe: 1, donneur: 0 }, { equipe: 2, donneur: 0 }, { equipe: 0, donneur: 1 },
  ]);
  assert.equal(new Set(p.choix).size, 3);
});

test('noms vides remplacés par des noms par défaut', () => {
  const r = reglages();
  r.equipes[0].nom = '  ';
  r.equipes[0].joueurs[1] = '';
  const p = nouvelle(r);
  assert.equal(p.equipes[0].nom, 'Équipe Ambre');
  assert.equal(p.equipes[0].joueurs[1], 'Joueur 2');
});

test('un mot : mise, indices décomptés du capital, points selon la mise', () => {
  const p = partieEnManche({ briques: 15 });
  assert.equal(M.donnerIndice(p).ok, false, 'pas d’indice avant la mise');
  assert.equal(M.conclureMot(p, 'trouve').ok, false, 'pas de trouvé avant la mise');
  assert.ok(M.miser(p, 3).ok);
  assert.equal(M.miser(p, 2).ok, false, 'on ne remise pas');
  assert.equal(M.passer(p).ok, false, 'on ne passe plus après la mise');
  M.donnerIndice(p);
  M.donnerIndice(p);
  assert.equal(p.manche.capital, 13, 'seuls les indices donnés coûtent');
  assert.ok(M.conclureMot(p, 'trouve').ok);
  assert.equal(p.manche.mots[0].points, BAREME[3]);
});

test('trouvé impossible sans indice, pas trouvé seulement quand la mise est épuisée', () => {
  const p = partieEnManche();
  M.miser(p, 2);
  assert.equal(M.conclureMot(p, 'trouve').ok, false);
  M.donnerIndice(p);
  assert.equal(M.conclureMot(p, 'rate').ok, false);
  const r = M.donnerIndice(p);
  assert.ok(r.epuise);
  assert.equal(M.donnerIndice(p).ok, false, 'pas d’indice au-delà de la mise');
  assert.ok(M.conclureMot(p, 'rate').ok);
  assert.equal(p.manche.mots[0].etat, 'rate-mise');
});

test('la mise ne dépasse ni 5 ni le capital restant', () => {
  const p = partieEnManche({ briques: 10 });
  assert.equal(M.miser(p, 6).ok, false);
  p.manche.capital = 2;
  assert.equal(M.miseMax(p), 2);
  assert.equal(M.miser(p, 3).ok, false);
  assert.ok(M.miser(p, 2).ok);
});

test('passer renvoie le mot en fin de file', () => {
  const p = partieEnManche();
  const premier = M.motCourant(p).mot;
  M.passer(p);
  assert.notEqual(M.motCourant(p).mot, premier);
  assert.equal(p.manche.mots[p.manche.file.at(-1)].mot, premier);
});

test('la manche s’arrête quand le capital tombe à zéro', () => {
  const p = partieEnManche({ briques: 10 });
  M.miser(p, 5); for (let i = 0; i < 5; i++) M.donnerIndice(p);
  assert.equal(M.conclureMot(p, 'rate').fin, false);
  M.miser(p, 5); for (let i = 0; i < 5; i++) M.donnerIndice(p);
  assert.equal(M.conclureMot(p, 'trouve').fin, true);
});

test('bilan : somme des points et bonus quand tout est trouvé', () => {
  const p = partieEnManche({ mots: 5, briques: 25 });
  for (let i = 0; i < 5; i++) { M.miser(p, 1); M.donnerIndice(p); M.conclureMot(p, 'trouve'); }
  const r = M.terminerManche(p);
  assert.equal(r.points, 5 * BAREME[1] + BONUS_SANS_FAUTE);
  assert.equal(p.equipes[0].score, r.points);
});

test('bilan : mots restants marqués non joués, pas de bonus', () => {
  const p = partieEnManche();
  M.miser(p, 1); M.donnerIndice(p); M.conclureMot(p, 'trouve');
  const r = M.terminerManche(p);
  assert.equal(r.bonus, false);
  assert.equal(p.manche.mots.filter((x) => x.etat === 'non-joue').length, p.config.mots - 1);
});

test('enchaînement des tours jusqu’au classement, sans mot répété', () => {
  const p = nouvelle(reglages({ nbEquipes: 2, tours: 2 }));
  const vus = [];
  let ecran = 'tour';
  let n = 0;
  while (ecran === 'tour') {
    M.choisirTheme(p, p.choix[0]);
    vus.push(...p.manche.mots.map((x) => x.mot));
    M.terminerManche(p);
    ecran = M.tourSuivant(p);
    n++;
  }
  assert.equal(n, 8);
  assert.equal(ecran, 'classement');
  assert.equal(new Set(vus).size, vus.length);
});

test('finale : les ex aequo jouent tous, la plus haute pyramide gagne', () => {
  const p = nouvelle(reglages({ nbEquipes: 3 }));
  p.equipes[0].score = 80; p.equipes[1].score = 80; p.equipes[2].score = 10;
  M.lancerFinale(p);
  assert.deepEqual(p.finale.finalistes, [0, 1]);

  M.choisirDonneurFinale(p, 0);
  M.actionFinale(p, 'trouve'); M.actionFinale(p, 'faute');
  M.terminerFinale(p, 0);
  assert.equal(M.finalisteSuivant(p), 'finale-intro');

  M.choisirDonneurFinale(p, 1);
  const cats0 = p.finale.resultats[0].cases.map((c) => c.cat);
  assert.ok(p.finale.cases.every((c) => !cats0.includes(c.cat)), 'catégories différentes');
  let r;
  do { r = M.actionFinale(p, 'trouve'); } while (!r.fin);
  const res = M.terminerFinale(p, 12000);
  assert.ok(res.sommet);
  assert.equal(res.points, 6 * POINTS_CASE + BONUS_SOMMET);
  assert.equal(M.finalisteSuivant(p), 'fin');
  assert.equal(M.vainqueur(p).equipe, 1);
});

test('finale : une case passée revient en fin de file', () => {
  const p = nouvelle(reglages());
  M.lancerFinale(p);
  M.choisirDonneurFinale(p, 0);
  const premiere = M.caseCourante(p).cat;
  M.actionFinale(p, 'passe');
  assert.equal(p.finale.cases[p.finale.file.at(-1)].cat, premiere);
});

test('reprise après rechargement : on rejoue le tour interrompu', () => {
  const p = partieEnManche();
  p.ecran = 'jeu';
  assert.equal(M.ecranDeReprise(p), 'tour');
  assert.equal(p.manche, null);
});

test('format : mise max, passes limitées et pénalité de faute', () => {
  const p = partieEnManche({ ...FORMATS.champions.valeurs, briques: 12 });
  assert.equal(M.miser(p, 4).ok, true);
  const q = partieEnManche({ miseMax: 3 });
  assert.equal(M.miser(q, 4).ok, false);
  const c = partieEnManche({ passes: 1, penaliteFaute: 10 });
  assert.ok(M.passer(c).ok);
  assert.equal(M.passer(c).ok, false, 'une seule passe');
  M.miser(c, 1);
  M.conclureMot(c, 'faute');
  const r = M.terminerManche(c);
  assert.equal(r.points, -10);
  assert.equal(c.equipes[0].score, 0, 'le score ne descend pas sous zéro');
});

test('pénalité de faute retirée du total de la manche', () => {
  const p = partieEnManche({ penaliteFaute: 10 });
  M.miser(p, 1); M.donnerIndice(p); M.conclureMot(p, 'trouve');
  M.miser(p, 1); M.conclureMot(p, 'faute');
  assert.equal(M.terminerManche(p).points, BAREME[1] - 10);
});

test('barème personnalisé appliqué', () => {
  const p = partieEnManche({ bareme: { 1: 50, 2: 25, 3: 15, 4: 10, 5: 5 } });
  M.miser(p, 2); M.donnerIndice(p); M.conclureMot(p, 'trouve');
  assert.equal(p.manche.mots[0].points, 25);
});

test('catalogue : thèmes exclus et thèmes personnels', () => {
  const perso = { themes: [{ id: 'perso-a', nom: 'Mon thème', mots: { 1: [], 2: ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept'], 3: [] } }], categories: [{ texte: 'Ma catégorie', niveau: 2 }] };
  const r = reglages({ themesExclus: ['animaux'] });
  const cat = M.construireCatalogue(r, perso);
  assert.ok(!cat.themes.some((t) => t.id === 'animaux'));
  assert.ok(cat.themes.some((t) => t.id === 'perso-a'));
  assert.ok(cat.categories[2].includes('Ma catégorie'));
  assert.equal(M.construireCatalogue({ ...r, categories: 'integrees' }, perso).categories[2].includes('Ma catégorie'), false);
  assert.deepEqual(M.construireCatalogue({ ...r, categories: 'perso' }, perso).categories[1], []);
});

test('vérification : partie injouable signalée', () => {
  const r = reglages();
  const tousExclus = { ...r, themesExclus: M.construireCatalogue(r).themes.map((t) => t.id) };
  assert.match(M.verifier(tousExclus, M.construireCatalogue(tousExclus)), /Aucun thème/);
  const sansCat = { ...r, categories: 'perso' };
  assert.match(M.verifier(sansCat, M.construireCatalogue(sansCat)), /catégories/);
  assert.equal(M.verifier(r, M.construireCatalogue(r)), null);
});

test('un thème personnel seul suffit à jouer', () => {
  const mots = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
  const perso = { themes: [{ id: 'perso-x', nom: 'X', mots: { 1: mots, 2: [], 3: [] } }], categories: [] };
  const r = reglages({ difficulte: 'enfant' });
  r.themesExclus = M.construireCatalogue(r).themes.map((t) => t.id);
  const cat = M.construireCatalogue(r, perso);
  assert.equal(M.verifier(r, cat), null);
  const p = M.creerPartie(r, cat);
  assert.deepEqual(p.choix, ['perso-x']);
});

test('finale : toutes les équipes jouent, le score total décide', () => {
  const p = nouvelle(reglages({ nbEquipes: 3, finalistes: 'toutes' }));
  p.equipes[0].score = 100; p.equipes[1].score = 40; p.equipes[2].score = 70;
  M.lancerFinale(p);
  assert.deepEqual(p.finale.finalistes, [1, 2, 0], 'du dernier au premier');
  for (const _ of [0, 1, 2]) {
    M.choisirDonneurFinale(p, 0);
    let r; do { r = M.actionFinale(p, 'trouve'); } while (!r.fin);
    M.terminerFinale(p, 0);
    M.finalisteSuivant(p);
  }
  assert.equal(M.vainqueur(p).equipe, 0);
});

test('formats : reconnaissance et durée estimée', () => {
  assert.equal(formatCorrespondant(reglages()), 'emission');
  assert.equal(formatCorrespondant(reglages(FORMATS.junior.valeurs)), 'junior');
  assert.equal(formatCorrespondant(reglages({ briques: 30 })), 'perso');
  assert.ok(dureeEstimee(reglages({ tours: 2 })) > dureeEstimee(reglages()));
});

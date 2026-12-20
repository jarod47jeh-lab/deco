// Lancer depuis la racine du dépôt : node --test sommet/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/moteur.js';
import { REGLAGES_DEFAUT, BAREME, BONUS_SANS_FAUTE, POINTS_CASE, BONUS_SOMMET } from '../js/regles.js';

const reglages = (r = {}) => structuredClone({ ...REGLAGES_DEFAUT, ...r });

function partieEnManche(r) {
  const p = M.creerPartie(reglages(r));
  M.choisirTheme(p, p.choix[0]);
  return p;
}

test('création : équipes, planning et trois thèmes proposés', () => {
  const p = M.creerPartie(reglages({ nbEquipes: 3, tours: 2 }));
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
  const p = M.creerPartie(r);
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
  const p = M.creerPartie(reglages({ nbEquipes: 2, tours: 2 }));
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
  const p = M.creerPartie(reglages({ nbEquipes: 3 }));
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
  const p = M.creerPartie(reglages());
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

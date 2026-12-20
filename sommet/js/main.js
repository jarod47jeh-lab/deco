// Contrôleur : relie le moteur (règles), les vues (HTML), le chrono, les sons et les animations.

import * as M from './moteur.js';
import * as chrono from './chrono.js';
import * as stock from './stockage.js';
import { REGLAGES_DEFAUT } from './regles.js';
import { vues, zoneMotHTML, progressionHTML, mur, pyramide } from './vues.js';
import { sons, debloquerSon, basculerSon, sonActif } from './sons.js';
import * as fx from './effets.js';

const app = document.getElementById('app');
const ECRANS_CHRONO = ['jeu', 'finale'];

const state = { ecran: 'accueil', reglages: null, partie: null, scoresAvant: null };

// ---------- Démarrage, sauvegarde ----------

function reglagesValides(r) {
  const base = structuredClone(REGLAGES_DEFAUT);
  return r && Array.isArray(r.equipes) && r.equipes.length === 4 ? { ...base, ...r } : base;
}

function demarrer(donnees = {}) {
  state.reglages = reglagesValides(donnees.reglages || stock.lireReglages());
  state.partie = donnees.partie || stock.lirePartie();
  state.ecran = 'accueil';
  // Page rechargée par une nouvelle version alors qu'une partie tournait : on y retourne.
  if (donnees.partie && donnees.ecran && donnees.ecran !== 'accueil') {
    state.ecran = M.ecranDeReprise(state.partie);
    state.partie.ecran = state.ecran;
  }
  afficher();
}

function sauver() {
  stock.sauver({ reglages: state.reglages, partie: state.partie });
}

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ reglages: state.reglages, partie: state.partie, ecran: state.ecran }));

// ---------- Affichage ----------

function aller(ecran) {
  state.ecran = ecran;
  if (state.partie) state.partie.ecran = ecran;
  sauver();
  afficher();
  window.scrollTo(0, 0);
}

function afficher() {
  app.innerHTML = vues[state.ecran]({ ...state, son: sonActif() });
  if (state.ecran === 'jeu') majManche();
  fx.entreeEcran(app);
  fx.animerNombres(app);
  if (state.ecran === 'fin') pluie();
}

function majManche(effet) {
  const p = state.partie;
  const m = p.manche;
  const zone = document.getElementById('zone');
  if (!zone) return;
  zone.innerHTML = zoneMotHTML(p);
  document.getElementById('progression').innerHTML = progressionHTML(m);
  document.getElementById('mur').innerHTML = mur(m.capital, p.config.briques);
  document.getElementById('capital-txt').textContent = m.capital;
  if (effet === 'indice') {
    const mot = M.motCourant(p);
    fx.poserBrique(zone.querySelector(`.rangee.grande .brique[data-k="${mot.indices - 1}"]`));
  } else if (effet === 'mise') {
    fx.apparitionGroupe([...zone.querySelectorAll('.rangee.grande .brique')], 0.04);
  } else if (effet) {
    fx.arriveeCarte(document.getElementById('carte'), effet);
  }
}

function majChrono(restant, total) {
  const el = document.getElementById('chrono');
  if (!el) return;
  const sec = Math.ceil(restant / 1000);
  if (el.textContent !== String(sec)) {
    el.textContent = sec;
    if (sec <= 5 && sec > 0) { sons.tic(); fx.rebond(el); }
  }
  el.classList.toggle('urgent', sec <= 5);
  document.getElementById('jauge').style.transform = `scaleX(${restant / total})`;
}

function decompte(suite) {
  debloquerSon();
  const zone = document.getElementById('decompte');
  let n = 3;
  const etape = () => {
    if (n === 0) { sons.go(); suite(); return; }
    zone.hidden = false;
    zone.innerHTML = `<div class="decompte-chiffre">${n}</div>`;
    fx.apparitionCase(zone.firstElementChild);
    sons.decompte();
    n--;
    setTimeout(etape, 800);
  };
  etape();
}

function pluie() {
  const zone = document.getElementById('pluie');
  if (!zone || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const teintes = ['#ffbe5a', '#ff4f86', '#ffe3a1', '#f0892e'];
  zone.innerHTML = Array.from({ length: 36 }, (_, i) =>
    `<i style="--x:${(i * 37) % 100}%;--d:${(2.4 + (i % 5) * 0.4).toFixed(1)}s;--t:${(i * 0.13).toFixed(2)}s;--k:${teintes[i % 4]}"></i>`).join('');
}

// ---------- Manche ----------

function lancerManche() {
  decompte(() => {
    aller('jeu');
    chrono.demarrer(state.partie.manche.restant, {
      surTic: majChrono,
      surFin: () => { sons.fin(); finManche(); },
    });
  });
}

function actionMot(type, n) {
  const p = state.partie;
  if (state.ecran !== 'jeu' || !chrono.enCours()) return;
  let r;
  if (type === 'mise') { r = M.miser(p, n); if (r.ok) sons.decompte(); }
  else if (type === 'passe') { r = M.passer(p); if (r.ok) sons.passe(); }
  else if (type === 'indice') { r = M.donnerIndice(p); if (r.ok) sons.brique(); }
  else {
    r = M.conclureMot(p, type);
    if (r.ok) (type === 'trouve' ? sons.trouve : sons.faute)();
  }
  if (!r.ok) return;
  if (r.fin) { chrono.arreter(); finManche(); return; }
  majManche(type);
}

function finManche() {
  state.scoresAvant = state.partie.equipes.map((e) => e.score);
  const r = M.terminerManche(state.partie);
  if (r.bonus) sons.fanfare();
  aller('bilan');
}

// ---------- Finale ----------

function lancerFinale() {
  decompte(() => {
    aller('finale');
    chrono.demarrer(state.partie.finale.duree * 1000, {
      surTic: majChrono,
      surFin: () => { sons.fin(); finFinale(0); },
    });
  });
}

function actionCase(type) {
  const p = state.partie;
  if (state.ecran !== 'finale' || !chrono.enCours()) return;
  const avant = p.finale.file[0];
  const r = M.actionFinale(p, type);
  if (!r.ok) return;
  ({ trouve: sons.trouve, faute: sons.faute, passe: sons.passe })[type]();
  if (r.fin) { const reste = chrono.restant(); chrono.arreter(); finFinale(reste); return; }
  document.getElementById('pyramide').innerHTML = pyramide(p.finale.cases, p.finale.file[0]);
  if (type === 'trouve') fx.apparitionCase(document.querySelector(`[data-case="${avant}"]`));
  const carte = document.getElementById('carte');
  carte.textContent = M.caseCourante(p).cat;
  fx.arriveeCarte(carte, type);
}

function finFinale(resteMs) {
  const r = M.terminerFinale(state.partie, resteMs);
  if (r.sommet) sons.fanfare();
  aller('finale-bilan');
}

function pause() {
  if (chrono.pause()) document.getElementById('pause').hidden = false;
}

function reprendre() {
  document.getElementById('pause').hidden = true;
  chrono.reprendre();
}

// ---------- Actions de l'interface ----------

const actions = {
  menu() {
    if (ECRANS_CHRONO.includes(state.ecran)) return;
    state.ecran = 'accueil';
    afficher();
  },
  accueil() { state.ecran = 'accueil'; afficher(); },
  son() {
    basculerSon();
    debloquerSon();
    document.querySelectorAll('[data-action="son"]').forEach((b) => { b.textContent = sonActif() ? 'Son activé' : 'Son coupé'; });
  },
  regles() { state.ecran = 'regles'; afficher(); },
  config() { state.ecran = 'config'; afficher(); },
  reprendre() { aller(M.ecranDeReprise(state.partie)); },
  regler(el) {
    const { champ, valeur } = el.dataset;
    state.reglages[champ] = champ === 'difficulte' ? valeur : Number(valeur);
    sauver();
    const y = window.scrollY;
    app.innerHTML = vues.config({ ...state, son: sonActif() });
    window.scrollTo(0, y);
  },
  lancer() {
    debloquerSon();
    state.partie = M.creerPartie(state.reglages);
    aller('tour');
  },
  theme(el) { M.choisirTheme(state.partie, el.dataset.id); aller('pret'); },
  top(el) { el.disabled = true; lancerManche(); },
  mot(el) { actionMot(el.dataset.type, Number(el.dataset.n)); },
  pause() { pause(); },
  'reprendre-chrono'() { reprendre(); },
  abandon() {
    chrono.arreter();
    if (state.ecran === 'finale') { M.rejouerFinale(state.partie); aller('finale-intro'); }
    else { M.rejouerTour(state.partie); aller('tour'); }
  },
  suivant() { aller(M.tourSuivant(state.partie)); },
  finale() { M.lancerFinale(state.partie); aller('finale-intro'); },
  donneur(el) { M.choisirDonneurFinale(state.partie, Number(el.dataset.k)); aller('finale-pret'); },
  'top-finale'(el) { el.disabled = true; lancerFinale(); },
  case(el) { actionCase(el.dataset.type); },
  'finaliste-suivant'() {
    const suite = M.finalisteSuivant(state.partie);
    if (suite === 'fin') sons.fanfare();
    aller(suite);
  },
  rejouer() {
    const r = state.reglages;
    state.partie.equipes.forEach((e, i) => { r.equipes[i].nom = e.nom; r.equipes[i].joueurs = [...e.joueurs]; });
    r.nbEquipes = state.partie.equipes.length;
    state.partie = M.creerPartie(r);
    aller('tour');
  },
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  actions[el.dataset.action]?.(el);
});

app.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.equipe === undefined) return;
  const eq = state.reglages.equipes[Number(el.dataset.equipe)];
  if (el.dataset.joueur !== undefined) eq.joueurs[Number(el.dataset.joueur)] = el.value;
  else eq.nom = el.value;
  sauver();
});

const TOUCHES = {
  jeu: { ' ': 'trouve', enter: 'trouve', i: 'indice', arrowup: 'indice', n: 'rate', p: 'passe', arrowright: 'passe', f: 'faute' },
  finale: { ' ': 'trouve', enter: 'trouve', p: 'passe', arrowright: 'passe', f: 'faute' },
};

document.addEventListener('keydown', (e) => {
  if (!ECRANS_CHRONO.includes(state.ecran) || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const voile = document.getElementById('pause');
  if (k === 'escape') { e.preventDefault(); voile.hidden ? pause() : reprendre(); return; }
  if (!voile.hidden) return;
  if (state.ecran === 'jeu' && /^[1-9]$/.test(k)) { e.preventDefault(); actionMot('mise', Number(k)); return; }
  const type = TOUCHES[state.ecran][k];
  if (!type) return;
  e.preventDefault();
  if (state.ecran === 'jeu') actionMot(type);
  else actionCase(type);
});

// Onglet masqué ou téléphone verrouillé : pause automatique.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ECRANS_CHRONO.includes(state.ecran)) pause();
});

if (hot?.ready) hot.ready(demarrer);
else demarrer(hot?.data ?? {});

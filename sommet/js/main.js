// Contrôleur : relie le moteur (règles), les vues (HTML), le chrono, les sons, la voix,
// la bibliothèque personnelle et les animations.

import * as M from './moteur.js';
import * as chrono from './chrono.js';
import * as stock from './stockage.js';
import * as bib from './bibliotheque.js';
import { THEMES } from './mots.js';
import { REGLAGES_DEFAUT, FORMATS, CHOIX, formatCorrespondant } from './regles.js';
import { vues, zoneMotHTML, progressionHTML, mur, pyramide } from './vues.js';
import { jetonsMots } from './vues-studio.js';
import { pluriel } from './composants.js';
import { sons, debloquerSon, basculerSon, sonActif } from './sons.js';
import { initVoix, voixDisponible, activerVoix, annoncer, arreterVoix } from './voix.js';
import * as fx from './effets.js';

const app = document.getElementById('app');
const ECRANS_CHRONO = ['jeu', 'finale'];

const state = {
  ecran: 'accueil', reglages: null, partie: null, scoresAvant: null,
  onglet: 'format', studioOnglet: 'themes', brouillon: null, message: '', erreur: '', bumper: false,
};
let downloads = null;

// ---------- Démarrage, sauvegarde ----------

function reglagesValides(r) {
  const base = structuredClone(REGLAGES_DEFAUT);
  if (!r || !Array.isArray(r.equipes) || r.equipes.length !== 4) return base;
  const out = { ...base, ...r, bareme: { ...base.bareme, ...(r.bareme || {}) } };
  // Une valeur qui n'existe plus dans la régie revient à celle du format de référence.
  for (const [k, liste] of Object.entries(CHOIX)) {
    if (!liste.some((v) => JSON.stringify(v) === JSON.stringify(out[k]))) out[k] = base[k];
  }
  if (!Array.isArray(out.themesExclus)) out.themesExclus = [];
  out.format = formatCorrespondant(out);
  return out;
}

// Une partie enregistrée par une ancienne version (sans catalogue) ne peut pas reprendre.
const partieValide = (p) => (p && p.catalogue && p.config && p.config.bareme ? p : null);

function demarrer(donnees = {}) {
  state.reglages = reglagesValides(donnees.reglages || stock.lireReglages());
  state.partie = partieValide(donnees.partie || stock.lirePartie());
  state.ecran = 'accueil';
  activerVoix(state.reglages.voixOff);
  // Page rechargée par une nouvelle version alors qu'une partie tournait : on y retourne.
  if (state.partie && donnees.partie && donnees.ecran && !['accueil', 'regie', 'studio', 'studio-theme', 'regles'].includes(donnees.ecran)) {
    state.ecran = M.ecranDeReprise(state.partie);
    state.partie.ecran = state.ecran;
  }
  afficher();
  bib.surChangement(bibliothequeChangee);
  bib.ouvrir().catch(() => {});
  initVoix().then(() => { activerVoix(state.reglages.voixOff); if (state.ecran === 'regie') rafraichir(); });
  window.claude?.use?.('downloads').then((d) => { downloads = d; if (state.ecran === 'studio') rafraichir(); }).catch(() => {});
}

function sauver() {
  stock.sauver({ reglages: state.reglages, partie: state.partie });
}

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ reglages: state.reglages, partie: state.partie, ecran: state.ecran }));

// ---------- Affichage ----------

const contexte = () => ({
  ...state, son: sonActif(), voix: voixDisponible(), bibliotheque: bib.lire(), telechargement: !!downloads,
});

function aller(ecran) {
  state.ecran = ecran;
  state.message = '';
  state.erreur = '';
  if (state.partie && !['accueil', 'regie', 'studio', 'studio-theme', 'regles'].includes(ecran)) state.partie.ecran = ecran;
  sauver();
  afficher();
  window.scrollTo(0, 0);
  presenter(ecran);
}

function afficher() {
  app.innerHTML = vues[state.ecran](contexte());
  state.bumper = false;
  if (state.ecran === 'jeu') majManche();
  fx.entreeEcran(app);
  fx.animerNombres(app);
  if (state.ecran === 'fin') pluie();
}

// Nouveau rendu du même écran, sans animation d'entrée ni saut de défilement.
function rafraichir() {
  const y = window.scrollY;
  app.innerHTML = vues[state.ecran](contexte());
  fx.animerNombres(app);
  window.scrollTo(0, y);
}

// La bibliothèque a changé (chargement, autre appareil) : on met à jour les écrans qui l'affichent,
// sauf si quelqu'un est en train de taper.
function bibliothequeChangee() {
  const saisie = document.activeElement?.matches?.('input, textarea');
  if (saisie) return;
  if (state.ecran === 'studio' || (state.ecran === 'regie' && state.onglet === 'contenu')) rafraichir();
}

// ---------- Présentateur : voix off ----------

function presenter(ecran) {
  const p = state.partie;
  if (!p) return;
  const noms = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]);
  const texte = {
    generique: () => `Bonsoir et bienvenue sur Sommet ! Ce soir sur le plateau : ${noms(p.equipes.map((e) => e.nom))}.`,
    tour: () => `Manche ${p.tour + 1}. À vous, ${M.equipeCourante(p).nom}.`,
    bilan: () => `${M.equipeCourante(p).nom} marque ${pluriel(p.manche.points, 'point')}.`,
    'finale-intro': () => `Place à la finale. ${p.equipes[M.finaliste(p)].nom}, la pyramide vous attend.`,
    'finale-bilan': () => (p.finale.resultats.at(-1).sommet ? 'Sommet atteint !' : `${pluriel(p.finale.resultats.at(-1).trouvees, 'case')} sur six.`),
    fin: () => `Victoire de ${p.equipes[M.vainqueur(p).equipe].nom} ! Merci et à bientôt sur Sommet !`,
  }[ecran];
  if (texte) annoncer(texte());
}

// ---------- Manche ----------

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
  arreterVoix();
  let n = state.partie.config.decompte ?? 3;
  const zone = document.getElementById('decompte');
  if (!n) { sons.go(); suite(); return; }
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

// L'écran de choix du thème s'ouvre sur l'habillage « Manche n ».
function allerTour() {
  state.bumper = true;
  sons.jingle();
  aller('tour');
}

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

// ---------- Régie ----------

function reglagesModifies() {
  state.reglages.format = formatCorrespondant(state.reglages);
  state.erreur = '';
  sauver();
  rafraichir();
}

function lancerEmission() {
  debloquerSon();
  const catalogue = M.construireCatalogue(state.reglages, bib.lire());
  const erreur = M.verifier(state.reglages, catalogue);
  if (erreur) { state.erreur = erreur; rafraichir(); return; }
  state.partie = M.creerPartie(state.reglages, catalogue);
  aller('generique');
}

// ---------- Studio ----------

const brouillonVide = () => ({ nom: '', mots: { 1: [], 2: [], 3: [] } });

function ouvrirStudio(message = '') {
  state.brouillon = null;
  aller('studio');
  if (message) { state.message = message; rafraichir(); }
}

function majNiveau(n) {
  const mots = state.brouillon.mots;
  document.getElementById(`jetons-${n}`).innerHTML = jetonsMots(mots[n], n);
  document.getElementById(`compte-${n}`).textContent = pluriel(mots[n].length, 'mot');
  const total = mots[1].length + mots[2].length + mots[3].length;
  document.getElementById('total-theme').textContent = `${pluriel(total, 'mot')} au total${total < 5 ? ', il en faut au moins 5 pour jouer' : ''}.`;
}

function ajouterMots(n, texte) {
  const b = state.brouillon;
  const nouveaux = bib.normaliserMots(bib.decouper(texte));
  // Un mot ne peut être que dans un seul niveau du thème.
  const ailleurs = new Set([1, 2, 3].filter((k) => k !== n).flatMap((k) => b.mots[k]).map((m) => m.toLocaleLowerCase('fr')));
  b.mots[n] = bib.normaliserMots([...b.mots[n], ...nouveaux.filter((m) => !ailleurs.has(m.toLocaleLowerCase('fr')))]);
  majNiveau(n);
}

async function enregistrerTheme() {
  const b = state.brouillon;
  if (!b.nom.trim()) { messageStudio('Donnez un nom au thème.'); document.getElementById('nom-theme')?.focus(); return; }
  const total = b.mots[1].length + b.mots[2].length + b.mots[3].length;
  if (!total) { messageStudio('Ajoutez au moins un mot.'); return; }
  try {
    await bib.enregistrerTheme(b);
    state.studioOnglet = 'themes';
    ouvrirStudio(`Thème « ${b.nom.trim()} » enregistré.`);
  } catch (e) {
    messageStudio(e.message || "L'enregistrement a échoué. Réessayez.");
  }
}

function messageStudio(texte) {
  state.message = texte;
  const ancien = app.querySelector('.message');
  if (ancien) { ancien.textContent = texte; return; }
  rafraichir();
}

async function exporterBibliotheque() {
  const texte = bib.exporter();
  try {
    if (downloads) {
      await downloads.save({ filename: 'sommet-mes-mots.json', data: texte });
      messageStudio('Fichier enregistré.');
    } else {
      await navigator.clipboard.writeText(texte);
      messageStudio('Contenu copié. Collez-le dans un fichier texte pour le garder.');
    }
  } catch {
    messageStudio("L'export a échoué sur cet appareil.");
  }
}

async function importerFichier(fichier) {
  try {
    const r = await bib.importer(await fichier.text());
    messageStudio(`${pluriel(r.themes, 'thème importé', 'thèmes importés')}, ${pluriel(r.categories, 'catégorie ajoutée', 'catégories ajoutées')}.`);
  } catch (e) {
    messageStudio(e.message || "Ce fichier n'a pas pu être lu.");
  }
}

// ---------- Actions de l'interface ----------

const actions = {
  menu() {
    if (ECRANS_CHRONO.includes(state.ecran)) return;
    aller('accueil');
  },
  accueil() { aller('accueil'); },
  son() {
    basculerSon();
    debloquerSon();
    if (state.ecran === 'regie') { rafraichir(); return; }
    document.querySelectorAll('[data-action="son"]').forEach((b) => { if (!b.classList.contains('interrupteur')) b.textContent = sonActif() ? 'Son activé' : 'Son coupé'; });
  },
  regles() { aller('regles'); },
  regie() { aller('regie'); },
  reprendre() { aller(M.ecranDeReprise(state.partie)); },

  // Régie
  onglet(el) { state.onglet = el.dataset.id; state.erreur = ''; afficher(); window.scrollTo(0, 0); },
  format(el) {
    Object.assign(state.reglages, structuredClone(FORMATS[el.dataset.id].valeurs));
    reglagesModifies();
  },
  regler(el) {
    state.reglages[el.dataset.champ] = JSON.parse(el.dataset.valeur);
    reglagesModifies();
  },
  bareme(el) {
    const n = Number(el.dataset.n);
    const b = state.reglages.bareme;
    b[n] = Math.max(0, Math.min(100, b[n] + Number(el.dataset.delta)));
    reglagesModifies();
  },
  'theme-actif'(el) {
    const id = el.dataset.id;
    const l = state.reglages.themesExclus;
    state.reglages.themesExclus = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
    reglagesModifies();
  },
  'themes-tous'() { state.reglages.themesExclus = []; reglagesModifies(); },
  basculer(el) {
    if (el.dataset.champ !== 'voixOff') return;
    state.reglages.voixOff = !state.reglages.voixOff;
    activerVoix(state.reglages.voixOff);
    if (state.reglages.voixOff) annoncer('Bonsoir et bienvenue sur Sommet !');
    sauver();
    rafraichir();
  },
  lancer() { lancerEmission(); },

  // Studio
  studio() { ouvrirStudio(); },
  'studio-onglet'(el) { state.studioOnglet = el.dataset.id; state.message = ''; rafraichir(); },
  'nouveau-theme'() { state.brouillon = brouillonVide(); aller('studio-theme'); },
  'editer-theme'(el) {
    const t = bib.lire().themes.find((x) => x.id === el.dataset.id);
    if (!t) return;
    state.brouillon = structuredClone({ id: t.id, nom: t.nom, mots: t.mots });
    aller('studio-theme');
  },
  'copier-theme'(el) {
    const t = THEMES.find((x) => x.id === el.dataset.id);
    state.brouillon = { nom: `${t.nom} (ma version)`.slice(0, bib.LIMITES.nom), mots: structuredClone(t.mots) };
    aller('studio-theme');
  },
  'suppr-mot'(el) {
    const n = Number(el.dataset.niveau);
    state.brouillon.mots[n].splice(Number(el.dataset.i), 1);
    majNiveau(n);
  },
  'suppr-theme'() { document.getElementById('confirmation').hidden = false; },
  'annuler-suppr'() { document.getElementById('confirmation').hidden = true; },
  async 'confirmer-suppr'() {
    const { id, nom } = state.brouillon;
    state.reglages.themesExclus = state.reglages.themesExclus.filter((x) => x !== id);
    sauver();
    try { await bib.supprimerTheme(id); ouvrirStudio(`Thème « ${nom} » supprimé.`); }
    catch { ouvrirStudio('La suppression a échoué. Réessayez.'); }
  },
  'enregistrer-theme'() { enregistrerTheme(); },
  async 'suppr-categorie'(el) {
    try { await bib.supprimerCategorie(el.dataset.id); } catch { messageStudio('La suppression a échoué.'); }
    rafraichir();
  },
  exporter() { exporterBibliotheque(); },

  // Émission
  ouvrir() { allerTour(); },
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
  suivant() {
    const suite = M.tourSuivant(state.partie);
    if (suite === 'tour') allerTour(); else aller(suite);
  },
  finale() { M.lancerFinale(state.partie); sons.jingle(); aller('finale-intro'); },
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
    const catalogue = M.construireCatalogue(r, bib.lire());
    if (M.verifier(r, catalogue)) { aller('regie'); return; }
    state.partie = M.creerPartie(r, catalogue);
    aller('generique');
  },
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  if (state.ecran === 'studio' && state.message && !el.closest('form')) state.message = '';
  actions[el.dataset.action]?.(el);
});

app.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.brouillon === 'nom') { state.brouillon.nom = el.value; return; }
  if (el.dataset.equipe === undefined) return;
  const eq = state.reglages.equipes[Number(el.dataset.equipe)];
  if (el.dataset.joueur !== undefined) eq.joueurs[Number(el.dataset.joueur)] = el.value;
  else eq.nom = el.value;
  sauver();
});

app.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const n = Number(form.dataset.niveau);
  const champ = form.querySelector('input');
  const texte = champ.value;
  if (!texte.trim()) return;
  champ.value = '';
  if (form.dataset.form === 'mots') { ajouterMots(n, texte); champ.focus(); return; }
  try {
    const ajoutees = await bib.ajouterCategories(bib.decouper(texte), n);
    state.message = ajoutees ? '' : 'Cette catégorie existe déjà.';
  } catch { state.message = "L'enregistrement a échoué. Réessayez."; }
  rafraichir();
  document.getElementById(`cat-${n}`)?.focus();
});

app.addEventListener('change', (e) => {
  if (e.target.id !== 'import' || !e.target.files?.[0]) return;
  importerFichier(e.target.files[0]);
  e.target.value = '';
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

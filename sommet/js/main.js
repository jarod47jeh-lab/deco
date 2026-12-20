import { THEMES, CATEGORIES, DIFFICULTES } from './mots.js';
import { sons, debloquerSon, basculerSon, sonActif } from './sons.js';

const app = document.getElementById('app');
const CLE = 'sommet-partie';
const COULEURS = ['#ff3d8b', '#2de2e6', '#ffc83d', '#a66bff'];
const NOMS_EQUIPES = ['Équipe Rose', 'Équipe Turquoise', 'Équipe Or', 'Équipe Violette'];
// Points d'un mot trouvé selon la mise annoncée : moins on annonce de briques, plus ça rapporte.
const BAREME = { 1: 30, 2: 20, 3: 10, 4: 5, 5: 5 };
const MISE_MAX = 5;
const BONUS_SANS_FAUTE = 20;
const POINTS_CASE = 50;
const BONUS_SOMMET = 100;
const NB_CASES = 6;

// ---------- État ----------

const brouillonParDefaut = () => ({
  nbEquipes: 2,
  equipes: NOMS_EQUIPES.map((nom, i) => ({ nom, joueurs: [`Joueur ${i * 2 + 1}`, `Joueur ${i * 2 + 2}`] })),
  difficulte: 'normal',
  duree: 40,
  mots: 7,
  briques: 15,
  tours: 1,
});

let state = {
  ecran: 'accueil',
  brouillon: chargerBrouillon(),
  partie: chargerPartie(),
};

// Ce qui tourne pendant une manche, jamais sauvegardé.
let chrono = { fin: 0, restant: 0, enPause: false, raf: 0, dernierTic: -1 };
let verrouEcran = null;

function chargerBrouillon() {
  try {
    const b = JSON.parse(localStorage.getItem('sommet-brouillon'));
    if (b && Array.isArray(b.equipes) && b.equipes.length === 4) return { ...brouillonParDefaut(), ...b };
  } catch { /* brouillon illisible : on repart du défaut */ }
  return brouillonParDefaut();
}

function chargerPartie() {
  try { return JSON.parse(localStorage.getItem(CLE)); } catch { return null; }
}

function sauver() {
  try {
    localStorage.setItem('sommet-brouillon', JSON.stringify(state.brouillon));
    if (state.partie) localStorage.setItem(CLE, JSON.stringify(state.partie));
    else localStorage.removeItem(CLE);
  } catch { /* stockage indisponible : la partie continue sans sauvegarde */ }
}

// ---------- Outils ----------

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function melanger(liste) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const p = () => state.partie;
const niveaux = () => DIFFICULTES[p().config.difficulte].niveaux;
const tourCourant = () => p().planning[p().tour];
const equipe = (i) => p().equipes[i];

function motsDisponibles(theme) {
  const deja = new Set(p().utilises);
  return niveaux().flatMap((n) => theme.mots[n] || []).filter((m) => !deja.has(m));
}

function aller(ecran) {
  state.ecran = ecran;
  if (state.partie) state.partie.ecran = ecran;
  sauver();
  rendre();
  window.scrollTo(0, 0);
}

async function garderEcranAllume(oui) {
  try {
    if (oui && 'wakeLock' in navigator && !verrouEcran) {
      verrouEcran = await navigator.wakeLock.request('screen');
      verrouEcran.addEventListener('release', () => { verrouEcran = null; });
    } else if (!oui && verrouEcran) {
      await verrouEcran.release();
      verrouEcran = null;
    }
  } catch { /* pas grave : l'écran peut juste se mettre en veille */ }
}

// ---------- Déroulé de la partie ----------

function nouvellePartie() {
  const b = state.brouillon;
  const equipes = b.equipes.slice(0, b.nbEquipes).map((e, i) => ({
    nom: e.nom.trim() || NOMS_EQUIPES[i],
    joueurs: e.joueurs.map((j, k) => j.trim() || `Joueur ${i * 2 + k + 1}`),
    couleur: COULEURS[i],
    score: 0,
    mots: 0,
  }));
  const planning = [];
  for (let t = 0; t < b.tours * 2; t++) {
    equipes.forEach((_, i) => planning.push({ equipe: i, donneur: t % 2 }));
  }
  state.partie = {
    config: { difficulte: b.difficulte, duree: b.duree, mots: b.mots, briques: b.briques },
    equipes, planning, tour: 0, utilises: [], historique: [],
    choix: null, manche: null, finale: null, ecran: 'tour',
  };
  preparerTour();
  aller('tour');
}

function preparerTour() {
  const n = p().config.mots;
  let possibles = THEMES.filter((t) => motsDisponibles(t).length >= n);
  if (possibles.length < 3) {
    // Banque épuisée pour ce niveau : on autorise à nouveau les mots déjà joués.
    p().utilises = [];
    possibles = THEMES;
  }
  p().choix = melanger(possibles).slice(0, 3).map((t) => t.id);
}

function choisirTheme(id) {
  const theme = THEMES.find((t) => t.id === id);
  const mots = melanger(motsDisponibles(theme)).slice(0, p().config.mots);
  p().utilises.push(...mots);
  p().manche = {
    theme: theme.id,
    mots: mots.map((mot) => ({ mot, etat: 'attente', passes: 0, mise: null, indices: 0 })),
    capital: p().config.briques,
    file: mots.map((_, i) => i),
    restant: p().config.duree * 1000,
  };
  aller('pret');
}

function lancerDecompte(suite) {
  debloquerSon();
  const zone = document.getElementById('decompte');
  let n = 3;
  const etape = () => {
    if (n === 0) { sons.go(); suite(); return; }
    zone.innerHTML = `<div class="decompte-chiffre" key="${n}">${n}</div>`;
    zone.hidden = false;
    sons.decompte();
    n--;
    setTimeout(etape, 800);
  };
  etape();
}

function demarrerChrono(ms, surTic, surFin, total = ms) {
  cancelAnimationFrame(chrono.raf);
  chrono = { fin: performance.now() + ms, restant: ms, enPause: false, raf: 0, dernierTic: -1, total, surTic, surFin };
  garderEcranAllume(true);
  const boucle = () => {
    if (chrono.enPause) return;
    chrono.restant = Math.max(0, chrono.fin - performance.now());
    surTic(chrono.restant, chrono.total);
    const sec = Math.ceil(chrono.restant / 1000);
    if (sec <= 5 && sec > 0 && sec !== chrono.dernierTic) { chrono.dernierTic = sec; sons.tic(); }
    if (chrono.restant <= 0) { arreterChrono(); surFin(); return; }
    chrono.raf = requestAnimationFrame(boucle);
  };
  chrono.raf = requestAnimationFrame(boucle);
}

function arreterChrono() {
  cancelAnimationFrame(chrono.raf);
  chrono.enPause = true;
  garderEcranAllume(false);
}

function pause() {
  if (chrono.enPause) return;
  chrono.restant = Math.max(0, chrono.fin - performance.now());
  arreterChrono();
  document.getElementById('pause').hidden = false;
}

function reprendre() {
  document.getElementById('pause').hidden = true;
  demarrerChrono(chrono.restant, chrono.surTic, chrono.surFin, chrono.total);
}

function majChrono(restant, total) {
  const el = document.getElementById('chrono');
  const barre = document.getElementById('barre');
  if (!el) return;
  const sec = Math.ceil(restant / 1000);
  el.textContent = sec;
  el.classList.toggle('urgent', sec <= 5);
  barre.style.transform = `scaleX(${restant / total})`;
}

// --- Manche ---

function demarrerManche() {
  lancerDecompte(() => {
    aller('jeu');
    demarrerChrono(p().manche.restant, majChrono, () => { sons.fin(); terminerManche(); });
  });
}

// Un mot se joue en deux temps : on annonce une mise de briques, puis on donne
// les indices un par un. Seules les briques réellement utilisées sont décomptées.
function actionMot(type, n) {
  const m = p().manche;
  if (!m || chrono.enPause || !m.file.length) return;
  const i = m.file[0];
  const mot = m.mots[i];

  if (mot.mise === null) {
    if (type === 'mise' && n >= 1 && n <= Math.min(MISE_MAX, m.capital)) {
      mot.mise = n;
      sons.decompte();
      afficherMotCourant('mise');
    } else if (type === 'passe') {
      mot.passes++;
      m.file.push(m.file.shift());
      sons.passe();
      afficherMotCourant('passe');
    }
    return;
  }

  if (type === 'indice') {
    if (mot.indices >= mot.mise) return;
    mot.indices++;
    m.capital--;
    sons.tic();
    afficherMotCourant('indice');
    return;
  }
  if (type === 'trouve' && mot.indices >= 1) { mot.etat = 'trouve'; mot.points = BAREME[mot.mise]; sons.trouve(); }
  else if (type === 'rate' && mot.indices >= mot.mise) { mot.etat = 'rate-mise'; sons.faute(); }
  else if (type === 'faute') { mot.etat = 'faute'; sons.faute(); }
  else return;

  m.file.shift();
  if (!m.file.length || m.capital <= 0) {
    arreterChrono();
    terminerManche();
    return;
  }
  afficherMotCourant(type);
}

function briquesHTML(total, allumees) {
  return Array.from({ length: total }, (_, k) => `<span class="brique ${k < allumees ? 'posee' : ''}"></span>`).join('');
}

function afficherMotCourant(effet) {
  const m = p().manche;
  const mot = m.mots[m.file[0]];
  const carte = document.getElementById('mot');
  carte.textContent = mot.mot;
  carte.className = 'mot-carte ' + (effet && effet !== 'indice' && effet !== 'mise' ? 'effet-' + effet : '');
  const trouves = m.mots.filter((x) => x.etat === 'trouve').length;
  document.getElementById('compteur').innerHTML = pastilles(m.mots);
  document.getElementById('compteur-txt').textContent = `${trouves} / ${m.mots.length}`;
  document.getElementById('capital').innerHTML = `<b>${m.capital}</b> brique${m.capital > 1 ? 's' : ''}`;
  const info = document.getElementById('mot-info');
  const zone = document.getElementById('actions');

  if (mot.mise === null) {
    const max = Math.min(MISE_MAX, m.capital);
    info.innerHTML = `${mot.passes ? 'Mot déjà passé. ' : ''}En combien d'indices ?`;
    zone.className = 'actions mise';
    zone.innerHTML = `<div class="mises">${Array.from({ length: MISE_MAX }, (_, k) => k + 1).map((n) => `
        <button class="btn-mise" data-action="mot" data-type="mise" data-n="${n}" ${n > max ? 'disabled' : ''}>
          <span class="mise-n">${n}</span><span class="mise-pts">${BAREME[n]} pts</span>
        </button>`).join('')}</div>
      <button class="btn-action passe" data-action="mot" data-type="passe">Passer</button>`;
    return;
  }

  const epuise = mot.indices >= mot.mise;
  info.innerHTML = `<div class="briques" aria-label="${mot.indices} indice(s) donné(s) sur ${mot.mise}">${briquesHTML(mot.mise, mot.indices)}</div>
    <span>Mise ${mot.mise} pour ${BAREME[mot.mise]} pts, ${mot.indices} indice${mot.indices > 1 ? 's' : ''} donné${mot.indices > 1 ? 's' : ''}</span>`;
  zone.className = 'actions';
  zone.innerHTML = `
    <button class="btn-action faute" data-action="mot" data-type="faute">Faute</button>
    ${epuise
      ? `<button class="btn-action rate" data-action="mot" data-type="rate">Pas trouvé</button>`
      : `<button class="btn-action indice" data-action="mot" data-type="indice">Indice${mot.indices ? ` ${mot.indices + 1}` : ''}</button>`}
    <button class="btn-action trouve" data-action="mot" data-type="trouve" ${mot.indices ? '' : 'disabled'}>Trouvé</button>`;
}

function pastilles(mots) {
  return mots.map((x) => `<span class="pastille ${x.etat}"></span>`).join('');
}

function terminerManche() {
  const m = p().manche;
  m.mots.forEach((x) => { if (x.etat === 'attente') x.etat = 'rate'; });
  const trouves = m.mots.filter((x) => x.etat === 'trouve').length;
  const sansFaute = trouves === m.mots.length;
  m.points = m.mots.reduce((t, x) => t + (x.points || 0), 0) + (sansFaute ? BONUS_SANS_FAUTE : 0);
  m.bonus = sansFaute;
  const t = tourCourant();
  const eq = equipe(t.equipe);
  eq.score += m.points;
  eq.mots += trouves;
  p().historique.push({ equipe: t.equipe, theme: m.theme, points: m.points, trouves });
  if (sansFaute) sons.fanfare();
  aller('bilan');
}

function tourSuivant() {
  p().tour++;
  p().manche = null;
  if (p().tour >= p().planning.length) { aller('classement'); return; }
  preparerTour();
  aller('tour');
}

// --- Finale ---

function lancerFinale() {
  const max = Math.max(...p().equipes.map((e) => e.score));
  const finalistes = p().equipes.map((e, i) => (e.score === max ? i : -1)).filter((i) => i >= 0);
  p().finale = { finalistes, idx: 0, resultats: [], cases: null, file: null, donneur: null, duree: p().config.difficulte === 'enfant' ? 90 : 60 };
  aller('finale-intro');
}

const finaliste = () => p().finale.finalistes[p().finale.idx];

function choisirDonneurFinale(k) {
  const f = p().finale;
  const deja = new Set(f.resultats.flatMap((r) => r.categories));
  const pool = niveaux().flatMap((n) => CATEGORIES[n]);
  let dispo = pool.filter((c) => !deja.has(c));
  if (dispo.length < NB_CASES) dispo = pool;
  f.donneur = k;
  f.cases = melanger(dispo).slice(0, NB_CASES).map((cat) => ({ cat, etat: 'attente' }));
  f.file = f.cases.map((_, i) => i);
  aller('finale-pret');
}

function demarrerFinale() {
  lancerDecompte(() => {
    aller('finale');
    demarrerChrono(p().finale.duree * 1000, majChrono, () => { sons.fin(); terminerFinale(0); });
  });
}

function actionCase(type) {
  const f = p().finale;
  if (chrono.enPause || !f.file.length) return;
  const i = f.file.shift();
  const c = f.cases[i];
  if (type === 'trouve') { c.etat = 'trouve'; sons.trouve(); }
  if (type === 'faute') { c.etat = 'faute'; sons.faute(); }
  if (type === 'passe') { c.etat = 'passe'; f.file.push(i); sons.passe(); }
  if (!f.file.length) {
    const reste = Math.max(0, chrono.fin - performance.now());
    arreterChrono();
    terminerFinale(reste);
    return;
  }
  majPyramide(type);
}

function majPyramide(effet) {
  const f = p().finale;
  document.getElementById('pyramide').innerHTML = pyramideHTML(f);
  const c = f.cases[f.file[0]];
  const carte = document.getElementById('mot');
  carte.textContent = c.cat;
  carte.className = 'mot-carte categorie ' + (effet ? 'effet-' + effet : '');
}

function terminerFinale(resteMs) {
  const f = p().finale;
  f.cases.forEach((c) => { if (c.etat !== 'trouve' && c.etat !== 'faute') c.etat = 'rate'; });
  const trouvees = f.cases.filter((c) => c.etat === 'trouve').length;
  const sommet = trouvees === NB_CASES;
  const points = trouvees * POINTS_CASE + (sommet ? BONUS_SOMMET : 0);
  const eq = equipe(finaliste());
  eq.score += points;
  f.resultats.push({ equipe: finaliste(), trouvees, sommet, points, reste: Math.round(resteMs / 1000), categories: f.cases.map((c) => c.cat), cases: f.cases });
  if (sommet) sons.fanfare();
  aller('finale-bilan');
}

function finalisteSuivant() {
  const f = p().finale;
  f.idx++;
  f.cases = null; f.file = null; f.donneur = null;
  if (f.idx < f.finalistes.length) aller('finale-intro');
  else { sons.fanfare(); aller('fin'); }
}

function vainqueur() {
  const r = [...p().finale.resultats].sort((a, b) => b.trouvees - a.trouvees || b.reste - a.reste);
  return r[0];
}

// Si on recharge la page en pleine manche, on rejoue ce tour depuis le début.
function reprendrePartie() {
  const e = p().ecran;
  if (e === 'pret' || e === 'jeu') {
    p().manche = null;
    preparerTour();
    aller('tour');
  } else if (e === 'finale-pret' || e === 'finale') {
    p().finale.cases = null; p().finale.file = null; p().finale.donneur = null;
    aller('finale-intro');
  } else {
    aller(e);
  }
}

// ---------- Écrans ----------

const boutonSon = () => `<button class="btn-icone" data-action="son" aria-label="Son">${sonActif() ? 'Son : oui' : 'Son : non'}</button>`;

function entete(titre = '') {
  return `<header class="entete">
    <button class="logo-mini" data-action="menu">Sommet !</button>
    <span class="entete-titre">${esc(titre)}</span>
    ${boutonSon()}
  </header>`;
}

function scoresMini() {
  return `<div class="scores-mini">${p().equipes.map((e) => `
    <div class="score-mini" style="--c:${e.couleur}">
      <span>${esc(e.nom)}</span><b>${e.score}</b>
    </div>`).join('')}</div>`;
}

const ecrans = {
  accueil() {
    const enCours = state.partie && state.partie.ecran !== 'fin';
    return `<section class="ecran accueil">
      <div class="projecteurs"></div>
      <div class="accueil-centre">
        ${miniPyramide()}
        <h1 class="titre">Sommet<span>!</span></h1>
        <p class="accroche">Faites deviner un maximum de mots, grimpez jusqu'au sommet.</p>
        <div class="pile-boutons">
          ${enCours ? `<button class="btn btn-or" data-action="reprendre">Reprendre la partie</button>` : ''}
          <button class="btn ${enCours ? 'btn-contour' : 'btn-or'}" data-action="config">Nouvelle partie</button>
          <button class="btn btn-contour" data-action="regles">Les règles</button>
        </div>
      </div>
      <div class="coin">${boutonSon()}</div>
    </section>`;
  },

  regles() {
    return `${entete('Règles')}<section class="ecran texte">
      <h2>Le principe</h2>
      <p>Les joueurs jouent par équipes de deux. À chaque manche, un joueur fait deviner, l'autre devine.</p>
      <h2>Une manche</h2>
      <ul>
        <li>L'équipe choisit un thème parmi trois.</li>
        <li>Celui qui devine tourne le dos à l'écran. Celui qui fait deviner voit les mots un par un.</li>
        <li>Il donne des indices pour faire trouver chaque mot avant la fin du chrono.</li>
        <li>Chaque équipe reçoit un capital de briques pour la manche. Un indice d'un seul mot coûte une brique.</li>
        <li>Avant chaque mot, celui qui fait deviner annonce sa mise : en combien d'indices il va le faire trouver (de 1 à ${MISE_MAX}).</li>
        <li>Il touche <b>Indice</b> à chaque mot d'indice donné. Seules les briques réellement utilisées sont retirées du capital.</li>
        <li><b>Trouvé</b> : les points dépendent de la mise annoncée : ${Object.entries(BAREME).map(([n, v]) => `${n} brique${n > 1 ? 's' : ''} = ${v} pts`).join(', ')}.</li>
        <li>Mise épuisée sans bonne réponse : le mot est perdu. <b>Faute</b> : le mot est perdu. <b>Passer</b> (avant la mise seulement) : le mot revient plus tard.</li>
        <li>La manche s'arrête à la fin du chrono, quand tous les mots sont joués ou quand il n'y a plus de briques.</li>
        <li>Tous les mots trouvés : ${BONUS_SANS_FAUTE} points de bonus.</li>
      </ul>
      <h2>Ce qui est interdit</h2>
      <ul>
        <li>Dire le mot, une partie du mot ou un mot de la même famille.</li>
        <li>Le traduire dans une autre langue ou l'épeler.</li>
        <li>Mimer ou montrer un objet du doigt.</li>
      </ul>
      <p>En cas d'infraction, l'arbitre (ou l'autre équipe) appuie sur <b>Faute</b>.</p>
      <h2>La finale</h2>
      <p>L'équipe en tête grimpe la pyramide : ${NB_CASES} cases, chacune cache une catégorie (par exemple « Des choses qui piquent »).
      Celui qui fait deviner cite des exemples, son partenaire doit trouver la catégorie. Toutes les cases trouvées avant la fin du chrono : le sommet est atteint.</p>
      <p>Chaque case vaut ${POINTS_CASE} points, et le sommet rapporte ${BONUS_SOMMET} points de bonus. En cas d'égalité, chaque équipe à égalité tente sa finale : la plus haute pyramide gagne.</p>
      <h2>Raccourcis clavier</h2>
      <p>Chiffres 1 à ${MISE_MAX} : mise. I ou flèche haut : indice. Espace ou Entrée : trouvé. N : pas trouvé (mise épuisée). P : passer. F : faute. Échap : pause.</p>
      <div class="pile-boutons"><button class="btn btn-or" data-action="config">Lancer une partie</button></div>
    </section>`;
  },

  config() {
    const b = state.brouillon;
    const choix = (champ, valeurs, libelle = (v) => v) => valeurs.map((v) =>
      `<button class="puce ${b[champ] === v ? 'active' : ''}" data-action="regler" data-champ="${champ}" data-valeur="${v}">${esc(libelle(v))}</button>`).join('');
    return `${entete('Nouvelle partie')}<section class="ecran config">
      <h2>Équipes</h2>
      <div class="puces">${choix('nbEquipes', [1, 2, 3, 4], (v) => (v === 1 ? '1 équipe' : `${v} équipes`))}</div>
      <div class="equipes-saisie">
        ${b.equipes.slice(0, b.nbEquipes).map((e, i) => `
          <fieldset class="equipe-saisie" style="--c:${COULEURS[i]}">
            <input class="champ champ-equipe" data-equipe="${i}" value="${esc(e.nom)}" maxlength="24" aria-label="Nom de l'équipe ${i + 1}">
            <div class="joueurs">
              <input class="champ" data-equipe="${i}" data-joueur="0" value="${esc(e.joueurs[0])}" maxlength="18" aria-label="Joueur 1">
              <input class="champ" data-equipe="${i}" data-joueur="1" value="${esc(e.joueurs[1])}" maxlength="18" aria-label="Joueur 2">
            </div>
          </fieldset>`).join('')}
      </div>
      <h2>Difficulté</h2>
      <div class="puces">${choix('difficulte', Object.keys(DIFFICULTES), (v) => DIFFICULTES[v].nom)}</div>
      <h2>Chrono par manche</h2>
      <div class="puces">${choix('duree', [30, 40, 60, 90], (v) => `${v} s`)}</div>
      <h2>Mots par manche</h2>
      <div class="puces">${choix('mots', [5, 6, 7, 8])}</div>
      <h2>Briques par manche</h2>
      <div class="puces">${choix('briques', [10, 15, 20, 25])}</div>
      <h2>Nombre de manches</h2>
      <div class="puces">${choix('tours', [1, 2], (v) => (v === 1 ? 'Chaque joueur fait deviner 1 fois' : 'Chaque joueur fait deviner 2 fois'))}</div>
      <div class="pile-boutons"><button class="btn btn-or btn-grand" data-action="lancer">C'est parti</button></div>
    </section>`;
  },

  tour() {
    const t = tourCourant();
    const eq = equipe(t.equipe);
    const donneur = eq.joueurs[t.donneur];
    const devineur = eq.joueurs[1 - t.donneur];
    return `${entete(`Manche ${p().tour + 1} / ${p().planning.length}`)}<section class="ecran tour" style="--c:${eq.couleur}">
      ${scoresMini()}
      <div class="annonce">
        <div class="annonce-equipe">${esc(eq.nom)}</div>
        <p><b>${esc(donneur)}</b> fait deviner à <b>${esc(devineur)}</b></p>
      </div>
      <h2 class="centre">Choisissez un thème</h2>
      <div class="themes">
        ${p().choix.map((id) => {
          const th = THEMES.find((x) => x.id === id);
          return `<button class="theme-carte" data-action="theme" data-id="${id}"><span>${esc(th.nom)}</span></button>`;
        }).join('')}
      </div>
    </section>`;
  },

  pret() {
    const t = tourCourant();
    const eq = equipe(t.equipe);
    const th = THEMES.find((x) => x.id === p().manche.theme);
    return `${entete(th.nom)}<section class="ecran pret" style="--c:${eq.couleur}">
      <div class="consigne">
        <p class="grand"><b>${esc(eq.joueurs[1 - t.donneur])}</b>, tournez le dos à l'écran.</p>
        <p class="grand"><b>${esc(eq.joueurs[t.donneur])}</b>, placez-vous face à l'écran.</p>
        <p>${p().manche.mots.length} mots à faire deviner en ${p().config.duree} secondes, avec ${p().manche.capital} briques.</p>
        <p>Pour chaque mot, annoncez en combien d'indices vous le faites deviner. Un indice = un seul mot = une brique.</p>
      </div>
      <div class="pile-boutons"><button class="btn btn-or btn-grand" data-action="top">Top départ</button></div>
      <div id="decompte" class="decompte" hidden></div>
    </section>`;
  },

  jeu() {
    const t = tourCourant();
    const eq = equipe(t.equipe);
    const m = p().manche;
    const th = THEMES.find((x) => x.id === m.theme);
    return `<section class="ecran jeu" style="--c:${eq.couleur}">
      <div class="jeu-haut">
        <span class="jeu-theme">${esc(th.nom)}</span>
        <span id="chrono" class="chrono">${Math.ceil(m.restant / 1000)}</span>
        <button class="btn-icone" data-action="pause">Pause</button>
      </div>
      <div class="barre-fond"><div id="barre" class="barre"></div></div>
      <div class="compteur"><div id="compteur">${pastilles(m.mots)}</div><span id="compteur-txt"></span><span id="capital" class="capital"></span></div>
      <div class="scene">
        <div id="mot" class="mot-carte"></div>
        <div id="mot-info" class="mot-info">&nbsp;</div>
      </div>
      <div id="actions" class="actions"></div>
      ${overlayPause()}
    </section>`;
  },

  bilan() {
    const t = tourCourant();
    const eq = equipe(t.equipe);
    const m = p().manche;
    const trouves = m.mots.filter((x) => x.etat === 'trouve').length;
    const dernier = p().tour + 1 >= p().planning.length;
    const detail = (x) => {
      if (x.etat === 'trouve') return `Mise ${x.mise}, trouvé en ${x.indices} : +${x.points}`;
      if (x.etat === 'rate-mise') return `Mise ${x.mise} épuisée`;
      if (x.etat === 'faute') return 'Faute';
      return 'Pas joué';
    };
    return `${entete('Fin de la manche')}<section class="ecran bilan" style="--c:${eq.couleur}">
      <div class="annonce">
        <div class="annonce-equipe">${esc(eq.nom)}</div>
        <div class="points-gros">+${m.points}</div>
        <p>${trouves} mot${trouves > 1 ? 's' : ''} trouvé${trouves > 1 ? 's' : ''} sur ${m.mots.length}${m.bonus ? `, bonus de ${BONUS_SANS_FAUTE} points` : ''}</p>
        <p>${m.capital <= 0 ? 'Toutes les briques ont été utilisées.' : `Briques restantes : ${m.capital} sur ${p().config.briques}.`}</p>
      </div>
      <ul class="liste-mots">
        ${m.mots.map((x) => `<li class="${x.etat}"><span>${esc(x.mot)}</span><em>${detail(x)}</em></li>`).join('')}
      </ul>
      ${scoresMini()}
      <div class="pile-boutons"><button class="btn btn-or btn-grand" data-action="suivant">${dernier ? 'Voir le classement' : 'Manche suivante'}</button></div>
    </section>`;
  },

  classement() {
    const tri = p().equipes.map((e, i) => ({ ...e, i })).sort((a, b) => b.score - a.score);
    const max = tri[0].score;
    const egalite = tri.filter((e) => e.score === max).length > 1;
    return `${entete('Classement')}<section class="ecran classement">
      <h2 class="centre">Fin des manches</h2>
      <ol class="podium">
        ${tri.map((e, r) => `<li style="--c:${e.couleur}" class="${e.score === max ? 'tete' : ''}">
          <span class="rang">${r + 1}</span><span class="nom">${esc(e.nom)}</span><span class="pts">${e.score}</span></li>`).join('')}
      </ol>
      <p class="centre">${egalite ? 'Égalité en tête : chaque équipe à égalité va tenter la finale.' : `<b>${esc(tri[0].nom)}</b> part à l'assaut de la pyramide.`}</p>
      <div class="pile-boutons"><button class="btn btn-or btn-grand" data-action="finale">Place à la finale</button></div>
    </section>`;
  },

  'finale-intro'() {
    const eq = equipe(finaliste());
    return `${entete('Finale')}<section class="ecran finale-intro" style="--c:${eq.couleur}">
      ${miniPyramide()}
      <div class="annonce">
        <div class="annonce-equipe">${esc(eq.nom)}</div>
        <p>${NB_CASES} catégories à trouver en ${p().finale.duree} secondes.</p>
      </div>
      <h2 class="centre">Qui fait deviner ?</h2>
      <div class="themes deux">
        ${eq.joueurs.map((j, k) => `<button class="theme-carte" data-action="donneur" data-k="${k}"><span>${esc(j)}</span></button>`).join('')}
      </div>
    </section>`;
  },

  'finale-pret'() {
    const f = p().finale;
    const eq = equipe(finaliste());
    return `${entete('Finale')}<section class="ecran pret" style="--c:${eq.couleur}">
      <div class="consigne">
        <p class="grand"><b>${esc(eq.joueurs[1 - f.donneur])}</b>, tournez le dos à l'écran.</p>
        <p class="grand"><b>${esc(eq.joueurs[f.donneur])}</b>, citez des exemples pour faire trouver chaque catégorie.</p>
        <p>Exemple : pour « Des choses qui piquent », dites « cactus, aiguille, guêpe… ». Interdit de dire les mots de la catégorie.</p>
      </div>
      <div class="pile-boutons"><button class="btn btn-or btn-grand" data-action="top-finale">Top départ</button></div>
      <div id="decompte" class="decompte" hidden></div>
    </section>`;
  },

  finale() {
    const f = p().finale;
    const eq = equipe(finaliste());
    return `<section class="ecran jeu finale" style="--c:${eq.couleur}">
      <div class="jeu-haut">
        <span class="jeu-theme">Finale</span>
        <span id="chrono" class="chrono">${f.duree}</span>
        <button class="btn-icone" data-action="pause">Pause</button>
      </div>
      <div class="barre-fond"><div id="barre" class="barre"></div></div>
      <div id="pyramide" class="pyramide">${pyramideHTML(f)}</div>
      <div class="scene">
        <div id="mot" class="mot-carte categorie">${esc(f.cases[f.file[0]].cat)}</div>
      </div>
      <div class="actions">
        <button class="btn-action faute" data-action="case" data-type="faute">Faute</button>
        <button class="btn-action passe" data-action="case" data-type="passe">Passer</button>
        <button class="btn-action trouve" data-action="case" data-type="trouve">Trouvé</button>
      </div>
      ${overlayPause()}
    </section>`;
  },

  'finale-bilan'() {
    const f = p().finale;
    const r = f.resultats[f.resultats.length - 1];
    const eq = equipe(r.equipe);
    const encore = f.idx + 1 < f.finalistes.length;
    return `${entete('Finale')}<section class="ecran bilan" style="--c:${eq.couleur}">
      <div class="annonce">
        <div class="annonce-equipe">${esc(eq.nom)}</div>
        <div class="points-gros ${r.sommet ? 'sommet' : ''}">${r.sommet ? 'Sommet atteint !' : `${r.trouvees} / ${NB_CASES}`}</div>
        <p>+${r.points} points${r.sommet && r.reste ? `, avec ${r.reste} s d'avance` : ''}</p>
      </div>
      <div class="pyramide">${pyramideHTML({ cases: r.cases, file: [] }, true)}</div>
      <div class="pile-boutons"><button class="btn btn-or btn-grand" data-action="finaliste-suivant">${encore ? 'Finaliste suivant' : 'Résultat final'}</button></div>
    </section>`;
  },

  fin() {
    const v = vainqueur();
    const eq = equipe(v.equipe);
    const tri = [...p().equipes].sort((a, b) => b.score - a.score);
    return `${entete('Résultat')}<section class="ecran fin" style="--c:${eq.couleur}">
      <div class="projecteurs"></div>
      <div class="confettis">${Array.from({ length: 40 }, (_, i) => `<i style="--x:${Math.random() * 100}%;--d:${(Math.random() * 2 + 2).toFixed(2)}s;--r:${i * 37}deg;--k:${COULEURS[i % 4]}"></i>`).join('')}</div>
      <div class="annonce">
        <p>Victoire de</p>
        <div class="annonce-equipe enorme">${esc(eq.nom)}</div>
        <p>${esc(eq.joueurs.join(' et '))}</p>
        <p>${v.sommet ? 'Sommet atteint en finale.' : `${v.trouvees} case${v.trouvees > 1 ? 's' : ''} sur ${NB_CASES} en finale.`}</p>
      </div>
      <ol class="podium">
        ${tri.map((e, r) => `<li style="--c:${e.couleur}"><span class="rang">${r + 1}</span><span class="nom">${esc(e.nom)}</span><span class="pts">${e.score}</span></li>`).join('')}
      </ol>
      <div class="pile-boutons">
        <button class="btn btn-or btn-grand" data-action="rejouer">Rejouer avec les mêmes équipes</button>
        <button class="btn btn-contour" data-action="accueil">Accueil</button>
      </div>
    </section>`;
  },
};

function overlayPause() {
  return `<div id="pause" class="pause" hidden>
    <div class="pause-boite">
      <h2>Pause</h2>
      <p>Le mot est caché.</p>
      <div class="pile-boutons">
        <button class="btn btn-or btn-grand" data-action="reprendre-chrono">Reprendre</button>
        <button class="btn btn-contour" data-action="abandon">Rejouer cette manche</button>
      </div>
    </div>
  </div>`;
}

function pyramideHTML(f, revele = false) {
  // Cases 0-2 en bas, 3-4 au milieu, 5 au sommet : on grimpe dans l'ordre.
  const rangs = [[5], [3, 4], [0, 1, 2]];
  const courant = f.file && f.file.length ? f.file[0] : -1;
  return rangs.map((rang) => `<div class="rang-pyr">${rang.map((i) => {
    const c = f.cases[i];
    const cls = i === courant ? 'courant' : c.etat;
    const texte = revele || c.etat === 'trouve' || c.etat === 'faute' ? esc(c.cat) : '';
    return `<div class="case ${cls}"><span>${texte}</span></div>`;
  }).join('')}</div>`).join('');
}

function miniPyramide() {
  return `<div class="mini-pyr" aria-hidden="true">
    <div><i></i></div><div><i></i><i></i></div><div><i></i><i></i><i></i></div>
  </div>`;
}

function rendre() {
  app.innerHTML = ecrans[state.ecran]();
  if (state.ecran === 'jeu') afficherMotCourant();
}

// ---------- Actions ----------

const actions = {
  menu() {
    if (state.partie && ['jeu', 'finale'].includes(state.ecran)) return;
    arreterChrono();
    state.ecran = 'accueil';
    rendre();
  },
  accueil() { state.ecran = 'accueil'; rendre(); },
  son() { basculerSon(); debloquerSon(); rendre(); if (state.ecran === 'jeu') afficherMotCourant(); },
  regles() { aller('regles'); },
  config() { state.ecran = 'config'; rendre(); },
  reprendre() { reprendrePartie(); },
  regler(el) {
    const { champ, valeur } = el.dataset;
    state.brouillon[champ] = champ === 'difficulte' ? valeur : Number(valeur);
    sauver();
    rendre();
  },
  lancer() { debloquerSon(); nouvellePartie(); },
  theme(el) { choisirTheme(el.dataset.id); },
  top(el) { el.disabled = true; demarrerManche(); },
  mot(el) { actionMot(el.dataset.type, Number(el.dataset.n)); },
  pause() { pause(); },
  'reprendre-chrono'() { reprendre(); },
  abandon() {
    arreterChrono();
    if (p().ecran === 'finale') {
      p().finale.cases = null; p().finale.file = null; p().finale.donneur = null;
      aller('finale-intro');
    } else {
      p().manche = null;
      preparerTour();
      aller('tour');
    }
  },
  suivant() { tourSuivant(); },
  finale() { lancerFinale(); },
  donneur(el) { choisirDonneurFinale(Number(el.dataset.k)); },
  'top-finale'(el) { el.disabled = true; demarrerFinale(); },
  case(el) { actionCase(el.dataset.type); },
  'finaliste-suivant'() { finalisteSuivant(); },
  rejouer() {
    const b = state.brouillon;
    p().equipes.forEach((e, i) => { b.equipes[i].nom = e.nom; b.equipes[i].joueurs = [...e.joueurs]; });
    b.nbEquipes = p().equipes.length;
    nouvellePartie();
  },
};

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el);
});

app.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.equipe === undefined) return;
  const eq = state.brouillon.equipes[Number(el.dataset.equipe)];
  if (el.dataset.joueur !== undefined) eq.joueurs[Number(el.dataset.joueur)] = el.value;
  else eq.nom = el.value;
  sauver();
});

document.addEventListener('keydown', (e) => {
  if (!['jeu', 'finale'].includes(state.ecran)) return;
  const pauseOuverte = !document.getElementById('pause').hidden;
  if (e.key === 'Escape') { e.preventDefault(); pauseOuverte ? reprendre() : pause(); return; }
  if (pauseOuverte || e.repeat) return;
  if (state.ecran === 'jeu') {
    const m = p().manche;
    const mot = m.mots[m.file[0]];
    const k = e.key.toLowerCase();
    if (/^[1-9]$/.test(k)) { e.preventDefault(); actionMot('mise', Number(k)); }
    else if (k === 'i' || k === 'arrowup') { e.preventDefault(); actionMot('indice'); }
    else if (k === ' ' || k === 'enter') { e.preventDefault(); actionMot('trouve'); }
    else if (k === 'n' && mot.mise !== null) { e.preventDefault(); actionMot('rate'); }
    else if (k === 'p' || k === 'arrowright') { e.preventDefault(); actionMot('passe'); }
    else if (k === 'f') { e.preventDefault(); actionMot('faute'); }
    return;
  }
  const agir = actionCase;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); agir('trouve'); }
  else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'p') { e.preventDefault(); agir('passe'); }
  else if (e.key.toLowerCase() === 'f') { e.preventDefault(); agir('faute'); }
});

// Onglet masqué ou téléphone verrouillé : on met en pause pour ne rien perdre.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ['jeu', 'finale'].includes(state.ecran) && !chrono.enPause) pause();
});

rendre();

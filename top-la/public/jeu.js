import { PACKS } from './mots.js';

const $ = id => document.getElementById(id);
const app = $('app'), sable = $('sable');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const alea = n => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map(x => a[x % 32]).join(''); };
const melange = t => { const a = [...t]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mem = { get(k) { try { return JSON.parse(localStorage.getItem('topla.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('topla.' + k, JSON.stringify(v)); } catch {} } };
const NOMS = ['Équipe corail', 'Équipe azur', 'Équipe soleil'];
const MANCHES = [
  ['Décrire', 'Parlez librement, sans dire un mot écrit sur la carte.'],
  ['Un seul mot', 'Un mot par carte, pas un de plus. Une seule réponse de l\'équipe.'],
  ['Mimer', 'Plus un mot\u00a0: gestes et bruitages uniquement.']];

let moi = mem.get('moi'); if (!moi) mem.set('moi', moi = alea(10));
let salle = (new URLSearchParams(location.search).get('s') || '').toUpperCase();
if (!/^[A-Z0-9]{5}$/.test(salle)) salle = '';
let base = salle ? mem.get('etat.' + salle) : null, vue = base, attente = [];
let decalage = 0, echecs = 0, occupe = false, minuterie;
const maintenant = () => Date.now() + decalage;

/* ---------- synchronisation ---------- */
const appliquer = (e, f) => { const n = structuredClone(e); if (f(n) === false) return e; n.v++; n.k = alea(8); return n; };
function agir(f) {
  if (!vue) return;
  const n = appliquer(vue, f);
  if (n === vue) return;
  attente.push(f); vue = n; dessiner(); synchro();
}
function adopter(e) {
  base = e; vue = e;
  attente = attente.filter(f => { const n = appliquer(vue, f); if (n === vue) return false; vue = n; return true; });
  mem.set('etat.' + salle, base);
}
async function synchro(forcer) {
  if (!salle || occupe) return;
  occupe = true; clearTimeout(minuterie);
  const envoi = attente.length || forcer ? vue : null, nb = attente.length;
  let vite = false;
  try {
    const t0 = Date.now();
    const r = await fetch('/api/salle', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout?.(6000),
      body: JSON.stringify({ salle, base: base && { v: base.v, k: base.k }, etat: envoi || undefined }) });
    if (!r.ok) throw 0;
    const d = await r.json(), t1 = Date.now();
    if (t1 - t0 < 1500) decalage = d.now - (t0 + t1) / 2;
    echecs = 0;
    if (d.etat) { adopter(d.etat); vite = attente.length > 0; }
    else if (d.pris) { base = envoi; attente.splice(0, nb); mem.set('etat.' + salle, base); vite = attente.length > 0; }
    else if (d.absent && vue) { occupe = false; return synchro(true); }
    // Présence perdue lors d'une collision d'inscriptions : on se réinscrit.
    const nom = mem.get('nom.' + salle);
    if (vue && nom && !attente.length && !vue.players.some(p => p.id === moi) && !vue.out.includes(moi)) { attente.push(e => inscrire(e, moi, nom)); vue = appliquer(vue, attente[0]); vite = true; }
  } catch { echecs++; }
  occupe = false;
  $('alerte').hidden = echecs < 3;
  dessiner();
  minuterie = setTimeout(synchro, vite ? 0 : document.hidden ? 4000 : 900);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { synchro(); veille(); } });

/* ---------- règles ---------- */
const membres = (e, t) => e.players.filter(p => p.team === t);
const plusPetite = e => { let m = 0; for (let t = 1; t < e.nt; t++) if (membres(e, t).length < membres(e, m).length) m = t; return m; };
function inscrire(e, id, nom, owner) {
  if (e.players.some(p => p.id === id) || e.players.length >= 14) return false;
  e.players.push({ id, name: nom, team: plusPetite(e), owner: owner || id });
}
const repartir = e => melange(e.players.map((_, i) => i)).forEach((i, n) => e.players[i].team = n % e.nt);
function preparer(e) {
  for (let i = 0; i < e.nt && !membres(e, e.ti).length; i++) e.ti = (e.ti + 1) % e.nt;
  const m = membres(e, e.ti), p = m[e.pi[e.ti] % m.length];
  e.phase = 'pret'; e.tour = { pid: p.id, dev: p.owner, fin: 0, ok: [], liste: [] };
}
function lancer(e) {
  if (e.phase !== 'salon') return false;
  const perso = melange(e.perso.map(x => x.t)).slice(0, e.n);
  const tous = [...new Set(e.packs.flatMap(p => PACKS[p].mots))].filter(m => !perso.includes(m));
  const neufs = melange(tous.filter(m => !e.vus.includes(m))), deja = melange(tous.filter(m => e.vus.includes(m)));
  e.jeu = [...perso, ...neufs, ...deja].slice(0, e.n);
  if (!e.jeu.length) return false;
  e.vus = [...e.vus, ...e.jeu].slice(-300);
  e.perso = []; e.pile = melange(e.jeu); e.m = 0;
  e.ti = Math.random() * e.nt | 0; e.pi = [0, 0, 0]; e.sc = Array.from({ length: e.nt }, () => [0, 0, 0]);
  preparer(e);
}
function finTour(e) {
  if (e.phase !== 'jeu') return false;
  e.phase = 'bilan';
  e.tour.liste = e.tour.ok.map(t => ({ t, ok: true }));
  if (e.pile.length) e.tour.liste.push({ t: e.pile.shift(), ok: false });
}
function valider(e) {
  if (e.phase !== 'bilan') return false;
  e.sc[e.ti][e.m] += e.tour.liste.filter(x => x.ok).length;
  e.pile = melange([...e.pile, ...e.tour.liste.filter(x => !x.ok).map(x => x.t)]);
  e.pi[e.ti]++; e.ti = (e.ti + 1) % e.nt;
  if (e.pile.length) preparer(e); else e.phase = e.m === 2 ? 'fin' : 'manche';
}

/* ---------- écrans ---------- */
const nomDe = id => esc(vue.players.find(p => p.id === id)?.name || '?');
const total = s => s.reduce((a, b) => a + b, 0);
const choix = (a, opts, v) => `<div class="choix">${opts.map(([x, t]) => `<button data-a="${a}" data-v="${x}" aria-pressed="${Array.isArray(v) ? v.includes(x) : v === x}">${t}</button>`).join('')}</div>`;
const scores = () => `<table><thead><tr><th></th><th>1</th><th>2</th><th>3</th><th>Total</th></tr></thead><tbody>${vue.sc.map((s, t) => [s, t]).sort((a, b) => total(b[0]) - total(a[0])).map(([s, t]) => `<tr><th><span class="pt c${t}"></span>${membres(vue, t).map(p => esc(p.name)).join(', ') || NOMS[t]}</th>${s.map((x, i) => `<td>${i > vue.m ? '' : x}</td>`).join('')}<td>${total(s)}</td></tr>`).join('')}</tbody></table>`;

function ecran() {
  if (!salle) return accueil('Créer la partie', 'creer');
  if (!vue) return `<h1>Top là&nbsp;!</h1><h2>Recherche de la partie</h2><p>Si rien ne se passe, demandez à la personne qui l'a créée de rouvrir le jeu.</p><div class="pousse"><button class="b nu" data-a="accueil">Créer une autre partie</button></div>`;
  if (!vue.players.some(p => p.id === moi)) return accueil('Rejoindre la partie', 'rejoindre');
  const e = vue, hote = e.players[0].id === moi, T = e.tour;
  const retour = hote ? '<button class="lien petit" data-a="salon">Arrêter et revenir au salon</button>' : '';
  if (e.phase === 'salon') {
    const pret = Array.from({ length: e.nt }, (_, t) => membres(e, t).length).every(n => n >= 2);
    return `<h2>Salon ${salle}</h2>
    <button class="b vif" data-a="partager">Envoyer le lien aux autres</button>
    <div class="pile">${Array.from({ length: e.nt }, (_, t) => `<section class="eq c${t}"><h3>${NOMS[t]}</h3>${membres(e, t).map(p => `<span class="j"><button data-a="bouger" data-v="${p.id}" class="${p.id === moi ? 'moi' : ''}" aria-label="Changer ${esc(p.name)} d'équipe">${esc(p.name)}</button>${hote && p.id !== moi ? `<button class="x" data-a="retirer" data-v="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button>` : ''}</span>`).join('') || '<p class="petit">Personne pour le moment</p>'}</section>`).join('')}</div>
    <p class="petit">Touchez un prénom pour le changer d'équipe.</p>
    <div class="rang"><button class="b nu" data-a="melanger">Mélanger</button><button class="b nu" data-a="sanstel">Sans téléphone</button></div>
    <button class="b nu" data-a="perso">Glisser vos propres cartes (${e.perso.length})</button>
    ${hote ? `<h3>Équipes</h3>${choix('nt', [[2, '2 équipes'], [3, '3 équipes']], e.nt)}
    <h3>Cartes</h3>${choix('n', [[20, '20'], [30, '30'], [40, '40'], [50, '50']], e.n)}
    <h3>Temps par tour</h3>${choix('sec', [[30, '30 s'], [45, '45 s'], [60, '60 s']], e.sec)}
    <h3>Thèmes</h3>${choix('pack', Object.entries(PACKS).map(([k, p]) => [k, p.nom]), e.packs)}
    <button class="b vif" data-a="lancer" ${pret ? '' : 'disabled'}>${pret ? 'Lancer la partie' : 'Il faut 2 joueurs par équipe'}</button>`
    : `<p class="pousse">${esc(e.players[0].name)} règle la partie et la lance.</p>`}`;
  }
  const [mt, mr] = MANCHES[e.m], cest = T.dev === moi, monEq = e.players.find(p => p.id === moi).team === e.ti;
  const tete = `<div class="haut"><h3>Manche ${e.m + 1} : ${mt}</h3><span>${e.pile.length} cartes</span></div>`;
  if (e.phase === 'pret') return `${tete}<div><p>${cest ? (T.pid === moi ? 'À toi de jouer' : 'Passe le téléphone à') : 'C\'est au tour de'}</p><p class="gros">${nomDe(T.pid)}</p></div><p>${mr}</p>
    ${scores()}<div class="pousse pile">${cest ? '<button class="b" data-a="go">Lancer le chrono</button>' : `<p>${monEq ? 'Tu es dans son équipe : prépare-toi à deviner.' : 'L\'équipe adverse joue. Ouvrez l\'œil.'}</p><button class="lien petit" data-a="prendre">Faire jouer ${nomDe(T.pid)} sur ce téléphone</button>`}<button class="lien petit" data-a="sauter">Absent ? Passer au joueur suivant</button>${retour}</div>`;
  if (e.phase === 'jeu') return cest
    ? `<div class="haut"><span class="chrono"></span><h3>${mt}<br>${T.ok.length} trouvée${T.ok.length > 1 ? 's' : ''}</h3></div><div class="carte"><p class="gros">${esc(e.pile[0])}</p></div><div class="rang"><button class="b nu" data-a="passer" ${e.pile.length < 2 ? 'disabled' : ''}>Passer</button><button class="b" data-a="trouve">Trouvé</button></div>`
    : `${tete}<p class="chrono" style="font-size:34vw"></p><div><p>${monEq ? 'Devine ! C\'est' : 'En train de jouer :'}</p><p class="gros">${nomDe(T.pid)}</p></div><h2>${T.ok.length} trouvée${T.ok.length > 1 ? 's' : ''}</h2><p class="pousse">${mr}</p><button class="lien petit" id="secours" data-a="stop" hidden>Le téléphone ne répond plus ? Terminer le tour</button>`;
  if (e.phase === 'bilan') {
    const n = T.liste.filter(x => x.ok).length;
    return `${tete}<div><p>${nomDe(T.pid)} a fait trouver</p><p class="gros">${n} carte${n > 1 ? 's' : ''}</p></div><p>${cest ? 'Touchez une carte pour corriger.' : ''}</p><ul class="mots">${T.liste.map((x, i) => cest ? `<li><button data-a="corriger" data-v="${i}" aria-pressed="${x.ok}"><span>${esc(x.t)}</span><span>${x.ok ? 'Trouvée' : 'Ratée'}</span></button></li>` : x.ok ? `<li>${esc(x.t)}</li>` : '').join('')}</ul><div class="pousse pile">${cest ? '<button class="b" data-a="valider">Valider</button>' : `<p>${nomDe(T.pid)} vérifie et valide.</p><button class="lien petit" data-a="prendre">Valider sur ce téléphone</button>`}</div>`;
  }
  if (e.phase === 'manche') return `<p>Manche ${e.m + 1} terminée</p><p class="gros">Ensuite : ${MANCHES[e.m + 1][0].toLowerCase()}</p><p>Les mêmes cartes reviennent. ${MANCHES[e.m + 1][1]}</p>${scores()}<div class="pousse pile"><button class="b vif" data-a="suite">Commencer la manche ${e.m + 2}</button></div>`;
  const best = Math.max(...e.sc.map(total)), g = e.sc.flatMap((s, t) => total(s) === best ? [t] : []);
  return `<p>${g.length > 1 ? 'Égalité' : 'Victoire'}</p><p class="gros">${g.map(t => membres(e, t).map(p => esc(p.name)).join(', ')).join(' et ')}</p>${scores()}<div class="pousse pile"><button class="b" data-a="salon">Rejouer avec d'autres cartes</button></div>`;
}
const accueil = (t, a) => `<h1>Top<br>là&nbsp;!</h1><p>Trois manches avec les mêmes cartes : on décrit, puis un seul mot, puis on mime. Chacun joue depuis son téléphone.</p><form class="pile pousse" data-a="${a}"><label for="nom">Ton prénom</label><input id="nom" maxlength="16" autocomplete="given-name" enterkeyhint="go" required value="${esc(mem.get('nom') || '')}"><button class="b vif">${t}</button></form>`;

let html = '', cle = '';
function dessiner() {
  const h = ecran();
  const c = salle && vue ? vue.phase + (vue.tour?.pid || '') : '';
  if (h !== html) { app.innerHTML = html = h; if (c !== cle) scrollTo(0, 0); }
  cle = c;
  const col = vue && salle && ['pret', 'jeu', 'bilan'].includes(vue.phase) ? `var(--t${vue.ti})` : vue?.phase === 'fin' && salle ? `var(--t${vue.sc.map(total).indexOf(Math.max(...vue.sc.map(total)))})` : '';
  document.body.style.setProperty('--fond', col || 'var(--nuit)');
  document.body.style.setProperty('--texte', col ? 'var(--nuit)' : 'var(--creme)');
  if ($('dlg').open && mode === 'perso') listePerso();
  tic();
}

/* ---------- chrono : la couleur de l'équipe se vide comme un sablier ---------- */
let dernier = -1;
function tic() {
  const jeu = vue && salle && vue.phase === 'jeu';
  sable.style.transform = `scaleY(${jeu ? Math.min(1, Math.max(0, 1 - (vue.tour.fin - maintenant()) / (vue.sec * 1000))) : 0})`;
  sable.style.background = '#fff8ea73';
  if (!jeu) { dernier = -1; return; }
  const ms = vue.tour.fin - maintenant(), s = Math.min(vue.sec, Math.max(0, Math.ceil(ms / 1000)));
  const el = app.querySelector('.chrono'); if (el && el.textContent !== String(s)) el.textContent = s;
  const cest = vue.tour.dev === moi;
  if (s !== dernier) { if (cest && s <= 5 && s > 0) bip(700, .07); dernier = s; }
  if (ms <= 0 && cest) { bip(220, .7); navigator.vibrate?.([200, 80, 400]); agir(finTour); }
  const sec = $('secours'); if (sec) sec.hidden = ms > -4000;
}
setInterval(tic, 100);

let audio;
function bip(f, d) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(audio.destination); o.start(); o.stop(t + d);
}
let verrou;
async function veille() { try { if (!verrou || verrou.released) verrou = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- fenêtre d'ajout ---------- */
let mode = '';
function listePerso() {
  const h = vue.perso.filter(x => x.by === moi).map(x => `<li>${esc(x.t)}</li>`).join('');
  if ($('dliste').innerHTML !== h) $('dliste').innerHTML = h;
}
function ouvrir(m) {
  mode = m; $('dval').value = ''; $('dliste').innerHTML = '';
  $('dtitre').textContent = m === 'perso' ? 'Vos propres cartes' : 'Joueur sans téléphone';
  $('daide').textContent = m === 'perso' ? 'Un ami, une anecdote, une blague entre vous. Les autres ne voient pas vos cartes avant la partie.' : 'Son tour se jouera sur ce téléphone.';
  $('dval').placeholder = m === 'perso' ? 'Les vacances à Biarritz' : 'Prénom';
  if (m === 'perso') listePerso();
  $('dlg').showModal(); $('dval').focus();
}
$('dfermer').onclick = () => $('dlg').close();
$('dform').onsubmit = ev => {
  ev.preventDefault();
  const t = $('dval').value.trim(); if (!t) return;
  $('dval').value = '';
  if (mode === 'perso') agir(e => { if (e.perso.length >= 60 || e.perso.some(x => x.t === t)) return false; e.perso.push({ t, by: moi }); });
  else { const id = alea(10); agir(e => inscrire(e, id, t.slice(0, 16), moi)); $('dlg').close(); }
};

/* ---------- actions ---------- */
let dernierTap = 0;
const A = {
  accueil() { location.href = location.pathname; },
  async partager() {
    const url = `${location.origin}${location.pathname}?s=${salle}`;
    if (navigator.share) { try { await navigator.share({ title: 'Top là !', text: 'Rejoins la partie :', url }); return; } catch (x) { if (x.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); const b = app.querySelector('[data-a=partager]'); if (b) { b.textContent = 'Lien copié'; html = ''; } } catch { prompt('Copiez ce lien :', url); }
  },
  bouger: v => agir(e => { const p = e.players.find(x => x.id === v); if (!p || e.phase !== 'salon') return false; p.team = (p.team + 1) % e.nt; }),
  retirer: v => agir(e => { if (e.phase !== 'salon' || !e.players.some(p => p.id === v)) return false; e.players = e.players.filter(p => p.id !== v && p.owner !== v); e.out.push(v); }),
  melanger: () => agir(e => e.phase === 'salon' ? repartir(e) : false),
  sanstel: () => ouvrir('joueur'), perso: () => ouvrir('perso'),
  nt: v => agir(e => { if (e.nt === +v) return false; e.nt = +v; repartir(e); }),
  n: v => agir(e => { e.n = +v; }), sec: v => agir(e => { e.sec = +v; }),
  pack: v => agir(e => { const s = new Set(e.packs); s.has(v) ? s.delete(v) : s.add(v); if (!s.size) return false; e.packs = [...s]; }),
  lancer: () => agir(lancer),
  prendre: () => agir(e => { if (!['pret', 'bilan'].includes(e.phase)) return false; e.tour.dev = moi; }),
  sauter() { const p = vue.tour.pid; if (confirm('Passer au joueur suivant ?')) agir(e => { if (e.phase !== 'pret' || e.tour.pid !== p) return false; e.pi[e.ti]++; preparer(e); }); },
  go() { const fin = maintenant() + vue.sec * 1000; agir(e => { if (e.phase !== 'pret' || e.tour.dev !== moi) return false; e.phase = 'jeu'; e.tour.fin = fin; }); },
  trouve() { const c = vue.pile[0]; if (Date.now() - dernierTap < 350) return; dernierTap = Date.now(); bip(980, .12); agir(e => { if (e.phase !== 'jeu' || e.pile[0] !== c) return false; e.tour.ok.push(e.pile.shift()); if (!e.pile.length) finTour(e); }); },
  passer() { const c = vue.pile[0]; if (Date.now() - dernierTap < 350) return; dernierTap = Date.now(); agir(e => { if (e.phase !== 'jeu' || e.pile[0] !== c) return false; e.pile.push(e.pile.shift()); }); },
  stop: () => agir(finTour),
  corriger: v => { const ok = !vue.tour.liste[v].ok; agir(e => { if (e.phase !== 'bilan') return false; e.tour.liste[v].ok = ok; }); },
  valider: () => { const p = vue.tour.pid; agir(e => e.tour.pid === p ? valider(e) : false); },
  suite: () => agir(e => { if (e.phase !== 'manche') return false; e.m++; e.pile = melange(e.jeu); preparer(e); }),
  salon() { if (vue.phase !== 'fin' && !confirm('Arrêter la partie en cours ?')) return; agir(e => { if (e.phase === 'salon') return false; e.phase = 'salon'; e.tour = null; }); }
};
app.addEventListener('click', ev => {
  audio ||= window.AudioContext ? new AudioContext() : null; audio?.resume?.(); veille();
  const b = ev.target.closest('button[data-a]'); if (b) A[b.dataset.a](b.dataset.v);
});
app.addEventListener('submit', ev => {
  ev.preventDefault();
  const nom = $('nom').value.trim(); if (!nom) return;
  mem.set('nom', nom);
  if (ev.target.dataset.a === 'creer') {
    salle = alea(5);
    history.replaceState(null, '', `?s=${salle}`);
    vue = base = { v: 1, k: alea(8), phase: 'salon', players: [{ id: moi, name: nom, team: 0, owner: moi }], out: [], nt: 3, n: 30, sec: 45, packs: Object.keys(PACKS), perso: [], vus: [], tour: null };
    mem.set('nom.' + salle, nom); dessiner(); synchro(true);
  } else { mem.set('nom.' + salle, nom); agir(e => { e.out = e.out.filter(x => x !== moi); return inscrire(e, moi, nom); }); }
});
dessiner(); synchro();

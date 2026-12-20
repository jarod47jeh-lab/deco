// Bibliothèque personnelle : thèmes et catégories de finale créés dans le studio.
// Enregistrés dans l'espace privé de la personne (capacité db de la page Claude),
// sinon dans la mémoire du navigateur. Rien n'est jamais écrit au chargement.

const LOCAL = 'sommet-bibliotheque';
const NIVEAUX = [1, 2, 3];
export const LIMITES = { nom: 30, mot: 40, motsParNiveau: 300, categorie: 60 };

const etat = {
  source: 'local', // 'db' : espace privé ; 'local' : ce navigateur
  statut: 'chargement', // 'chargement' | 'pret' | 'injoignable'
  themes: [],
  categories: [],
};
const abonnes = new Set();
let base = null; // accès aux deux collections privées de la personne

export const lire = () => etat;
export function surChangement(fn) { abonnes.add(fn); return () => abonnes.delete(fn); }
const prevenir = () => abonnes.forEach((fn) => fn(etat));

// ---------- Normalisation ----------

const nettoyer = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function normaliserMots(liste) {
  const vus = new Set();
  const out = [];
  for (const brut of liste) {
    const m = nettoyer(brut, LIMITES.mot);
    const cle = m.toLocaleLowerCase('fr');
    if (m && !vus.has(cle)) { vus.add(cle); out.push(m); }
  }
  return out.slice(0, LIMITES.motsParNiveau);
}

// Découpe une saisie : virgules, points-virgules ou retours à la ligne.
export const decouper = (texte) => String(texte).split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);

export function normaliserTheme(t) {
  const mots = {};
  NIVEAUX.forEach((n) => { mots[n] = normaliserMots(t?.mots?.[n] || []); });
  return { id: t?.id, nom: nettoyer(t?.nom, LIMITES.nom), mots };
}

const nouvelId = (prefixe) => `${prefixe}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const trierThemes = (l) => l.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

// ---------- Stockage local ----------

function lireLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LOCAL));
    if (d && Array.isArray(d.themes) && Array.isArray(d.categories)) return d;
  } catch { /* rien d'enregistré ou stockage indisponible */ }
  return { themes: [], categories: [] };
}
function ecrireLocal() {
  try { localStorage.setItem(LOCAL, JSON.stringify({ themes: etat.themes, categories: etat.categories })); } catch { /* indisponible */ }
}

// ---------- Ouverture ----------

export async function ouvrir() {
  const local = lireLocal();
  etat.themes = trierThemes(local.themes.map((t) => ({ ...normaliserTheme(t), id: t.id })));
  etat.categories = local.categories;
  etat.statut = 'pret';
  prevenir();

  if (!window.claude?.use) return;
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
  const uid = user ? await user.id() : null;
  if (!db || !uid) return;

  const racine = `data/users/${uid}/bibliotheque`;
  base = { collection: (nom) => db.collection(`${racine}/${nom}`), doc: (nom, id) => db.doc(`${racine}/${nom}/${id}`) };
  etat.source = 'db';
  etat.statut = 'chargement';
  prevenir();

  const recus = { themes: false, categories: false };
  const delai = setTimeout(() => {
    if (!recus.themes || !recus.categories) { etat.statut = 'injoignable'; prevenir(); }
  }, 10000);
  const confirme = (cle) => {
    recus[cle] = true;
    if (recus.themes && recus.categories) { clearTimeout(delai); etat.statut = 'pret'; }
  };
  const erreur = () => { clearTimeout(delai); etat.statut = 'injoignable'; prevenir(); };

  base.collection('themes').onSnapshot((snap) => {
    etat.themes = trierThemes(snap.docs.map((d) => ({ ...normaliserTheme(d.data()), id: d.id })));
    if (!snap.metadata.fromCache) confirme('themes');
    ecrireLocal();
    prevenir();
  }, erreur);

  base.collection('categories').onSnapshot((snap) => {
    etat.categories = snap.docs
      .map((d) => ({ id: d.id, texte: nettoyer(d.data().texte, LIMITES.categorie), niveau: Number(d.data().niveau) || 2 }))
      .filter((c) => c.texte)
      .sort((a, b) => a.texte.localeCompare(b.texte, 'fr'));
    if (!snap.metadata.fromCache) confirme('categories');
    ecrireLocal();
    prevenir();
  }, erreur);
}

// ---------- Écritures ----------

export async function enregistrerTheme(theme) {
  const t = normaliserTheme(theme);
  if (!t.nom) throw new Error('Donnez un nom au thème.');
  const id = theme.id || nouvelId('perso');
  const doc = { nom: t.nom, mots: t.mots, maj: Date.now() };
  const i = etat.themes.findIndex((x) => x.id === id);
  if (i >= 0) etat.themes[i] = { ...t, id }; else etat.themes.push({ ...t, id });
  trierThemes(etat.themes);
  ecrireLocal();
  prevenir();
  if (base) await base.doc('themes', id).set(doc);
  return id;
}

export async function supprimerTheme(id) {
  etat.themes = etat.themes.filter((t) => t.id !== id);
  ecrireLocal();
  prevenir();
  if (base) await base.doc('themes', id).delete();
}

export async function ajouterCategories(textes, niveau) {
  const existantes = new Set(etat.categories.map((c) => c.texte.toLocaleLowerCase('fr')));
  const nouvelles = normaliserMots(textes.map((t) => nettoyer(t, LIMITES.categorie)))
    .filter((t) => !existantes.has(t.toLocaleLowerCase('fr')))
    .map((texte) => ({ id: nouvelId('cat'), texte, niveau }));
  etat.categories.push(...nouvelles);
  ecrireLocal();
  prevenir();
  if (base) {
    for (const c of nouvelles) await base.doc('categories', c.id).set({ texte: c.texte, niveau: c.niveau, maj: Date.now() });
  }
  return nouvelles.length;
}

export async function supprimerCategorie(id) {
  etat.categories = etat.categories.filter((c) => c.id !== id);
  ecrireLocal();
  prevenir();
  if (base) await base.doc('categories', id).delete();
}

// ---------- Import, export ----------

export function exporter() {
  return JSON.stringify({
    format: 'sommet-bibliotheque',
    version: 1,
    themes: etat.themes.map(({ nom, mots }) => ({ nom, mots })),
    categories: etat.categories.map(({ texte, niveau }) => ({ texte, niveau })),
  }, null, 2);
}

// Ajoute le contenu d'un fichier exporté. Un thème du même nom est complété, pas remplacé.
export async function importer(texte) {
  let d;
  try { d = JSON.parse(texte); } catch { throw new Error("Ce fichier n'est pas un export de Sommet !"); }
  if (!d || d.format !== 'sommet-bibliotheque' || !Array.isArray(d.themes)) throw new Error("Ce fichier n'est pas un export de Sommet !");
  let themes = 0;
  for (const brut of d.themes) {
    const t = normaliserTheme(brut);
    if (!t.nom) continue;
    const existant = etat.themes.find((x) => x.nom.toLocaleLowerCase('fr') === t.nom.toLocaleLowerCase('fr'));
    const fusion = existant
      ? { id: existant.id, nom: existant.nom, mots: Object.fromEntries(NIVEAUX.map((n) => [n, [...existant.mots[n], ...t.mots[n]]])) }
      : t;
    await enregistrerTheme(fusion);
    themes++;
  }
  let categories = 0;
  for (const n of NIVEAUX) {
    const textes = (d.categories || []).filter((c) => Number(c.niveau) === n).map((c) => c.texte);
    if (textes.length) categories += await ajouterCategories(textes, n);
  }
  return { themes, categories };
}

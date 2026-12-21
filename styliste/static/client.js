// Parcours client : questionnaire de style, tenues tendances, box et favoris (Alpine.js).

const appel = async (chemin, options = {}) => {
  const r = await fetch(chemin, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!r.ok) {
    let detail = `Erreur ${r.status}`;
    try { const j = await r.json(); detail = typeof j.detail === 'string' ? j.detail : 'Données invalides'; } catch {}
    throw new Error(detail);
  }
  return r.json();
};

const memoire = {
  lire(cle, defaut) { try { const v = JSON.parse(localStorage.getItem(cle)); return v ?? defaut; } catch { return defaut; } },
  ecrire(cle, v) { try { v == null ? localStorage.removeItem(cle) : localStorage.setItem(cle, JSON.stringify(v)); } catch {} },
};

const VUES = ['accueil', 'questionnaire', 'tenues', 'box', 'favoris', 'profil'];
const TENUES_DEPART = 3;

// Silhouettes du questionnaire : largeur des épaules, de la taille et des hanches.
const FORMES = { A: [36, 28, 54], V: [58, 34, 36], H: [46, 42, 46], X: [52, 26, 52], O: [46, 58, 48] };

const questionnaireVide = () => ({
  nom: '', genre: 'femme', morphologie: '', taille_haut: 'M', taille_bas: '38', pointure: '38',
  tailles_strictes: true, styles: [], occasions: ['quotidien'], tendances_aimees: [], tendances_rejetees: [],
  couleurs_aimees: [], couleurs_evitees: [], mots_evites: [], marques_aimees: [], etat_minimum: 'Très bon état',
  budget_box: 150, notes: '',
});

function malle() {
  return {
    ETAPES: ['toi', 'silhouette', 'tailles', 'tendances', 'styles', 'couleurs', 'limites', 'budget'],
    MOTS_SUGGERES: ['slim', 'crop', 'moulant', 'décolleté', 'transparent', 'talons', 'polyester', 'fourrure', 'logo'],
    RAISONS: [['style', 'Pas mon style'], ['couleur', 'La couleur'], ['taille', 'La coupe'], ['prix', 'Trop cher'], ['matiere', 'La matière']],
    meta: {}, vue: 'accueil', moi: null, etape: 0, q: questionnaireVide(), motLibre: '',
    tendancesQuiz: [], vitrine: [], classement: [], tenues: [], panier: [], message: '',
    filtres: { saison: new Date().getMonth() >= 3 && new Date().getMonth() <= 8 ? 'ete' : 'hiver', occasion: '', budget: null },
    erreur: '', envoi: false, flashTexte: '', confirmeOubli: false,

    async demarrer() {
      this.meta = await appel('/api/meta');
      this.panier = memoire.lire('malle-panier', []);
      const id = memoire.lire('malle-cliente', null);
      if (id) {
        try { this.moi = await appel(`/api/clients/${encodeURIComponent(id)}`); }
        catch { memoire.ecrire('malle-cliente', null); }
      }
      this.vitrine = (await appel(`/api/tendances?saison=${this.filtres.saison}&genre=femme`)).slice(0, 3);
      this.$watch('q.genre', () => this.chargerTendancesQuiz());
      window.addEventListener('hashchange', () => this.router());
      this.router();
    },

    router() {
      let v = location.hash.slice(1);
      if (!VUES.includes(v)) v = this.moi ? 'tenues' : 'accueil';
      if (['tenues', 'box', 'favoris', 'profil'].includes(v) && !this.moi) v = 'questionnaire';
      if (v === 'questionnaire' && this.vue !== 'questionnaire') this.ouvrirQuiz();
      if (v === 'tenues' && !this.tenues.length) this.rafraichir();
      this.vue = v;
      this.erreur = '';
      window.scrollTo(0, 0);
    },

    // ---------- Questionnaire ----------
    async ouvrirQuiz() {
      this.etape = 0;
      this.q = this.moi ? { ...questionnaireVide(), ...JSON.parse(JSON.stringify(this.moi)), morphologie: this.moi.morphologie || '' } : questionnaireVide();
      await this.chargerTendancesQuiz();
    },
    async chargerTendancesQuiz() {
      this.tendancesQuiz = await appel(`/api/tendances?genre=${this.q.genre}`);
    },
    silhouette(k) {
      const [e, t, h] = FORMES[k] || FORMES.H;
      const x = (w) => [60 - w / 2, 60 + w / 2];
      const [e1, e2] = x(e), [t1, t2] = x(t), [h1, h2] = x(h);
      return `<circle cx="60" cy="22" r="13" fill="currentColor" opacity=".85"/>
        <path d="M${e1} 46 Q60 40 ${e2} 46 L${t2} 98 Q${h2 + 4} 120 ${h2} 138 L${h2 - 6} 194 L${60 + 4} 194 L60 150 L${60 - 4} 194 L${h1 + 6} 194 L${h1} 138 Q${h1 - 4} 120 ${t1} 98 Z" fill="currentColor"/>`;
    },
    avisTendance(t, aime) {
      const oui = this.q.tendances_aimees, non = this.q.tendances_rejetees;
      [oui, non].forEach((l) => { const i = l.indexOf(t.id); if (i >= 0) l.splice(i, 1); });
      (aime ? oui : non).push(t.id);
    },
    stylesDeduits() {
      const n = {};
      for (const id of this.q.tendances_aimees) {
        const t = this.tendancesQuiz.find((x) => x.id === id);
        t?.styles.forEach((s, i) => { n[s] = (n[s] || 0) + (i === 0 ? 2 : 1); });
      }
      for (const id of this.q.tendances_rejetees) {
        const t = this.tendancesQuiz.find((x) => x.id === id);
        t?.styles.forEach((s) => { n[s] = (n[s] || 0) - 1; });
      }
      return Object.entries(n).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    },
    etapeValide() {
      const e = this.ETAPES[this.etape];
      if (e === 'toi') return this.q.nom.trim().length > 0;
      if (e === 'tendances') return this.q.tendances_aimees.length > 0;
      if (e === 'styles') return this.q.styles.length > 0;
      return true;
    },
    suivant() {
      if (this.ETAPES[this.etape] === 'tendances') {
        const d = this.stylesDeduits();
        if (d.length && (!this.q.styles.length || !this.moi)) this.q.styles = d;
      }
      this.etape++;
      window.scrollTo(0, 0);
    },
    basculer(l, v) { const i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); },
    cycleCouleur(k) {
      const a = this.q.couleurs_aimees, e = this.q.couleurs_evitees;
      if (a.includes(k)) { a.splice(a.indexOf(k), 1); e.push(k); }
      else if (e.includes(k)) e.splice(e.indexOf(k), 1);
      else a.push(k);
    },
    ajoutMot() {
      const m = this.motLibre.trim().toLowerCase();
      if (m && !this.q.mots_evites.includes(m)) this.q.mots_evites.push(m);
      this.motLibre = '';
    },
    liste(t) { return t.split(',').map((s) => s.trim()).filter(Boolean); },

    async terminerQuiz() {
      this.envoi = true; this.erreur = '';
      const champs = ['nom', 'genre', 'morphologie', 'taille_haut', 'taille_bas', 'pointure', 'tailles_strictes', 'styles', 'occasions',
        'tendances_aimees', 'tendances_rejetees', 'couleurs_aimees', 'couleurs_evitees', 'mots_evites', 'marques_aimees',
        'etat_minimum', 'budget_box', 'notes'];
      const corps = Object.fromEntries(champs.map((k) => [k, this.q[k]]));
      corps.morphologie = corps.morphologie || null;
      corps.nom = corps.nom.trim();
      try {
        this.moi = this.moi
          ? await appel(`/api/clients/${this.moi.id}`, { method: 'PUT', body: corps })
          : await appel('/api/clients', { method: 'POST', body: corps });
        memoire.ecrire('malle-cliente', this.moi.id);
        this.tenues = [];
        this.filtres.budget = this.moi.budget_box;
        location.hash = 'tenues';
      } catch (e) { this.erreur = e.message; }
      finally { this.envoi = false; }
    },

    // ---------- Tenues ----------
    resume() {
      const m = this.moi;
      if (!m) return '';
      const s = (m.styles || []).map((k) => this.meta.styles?.[k]?.toLowerCase()).filter(Boolean).join(', ');
      return `Style ${s} · haut ${m.taille_haut}, bas ${m.taille_bas}${m.pointure ? ', pointure ' + m.pointure : ''} · pièces en vente sur Vinted.`;
    },
    async rafraichir() {
      if (!this.moi) return;
      this.filtres.budget ||= this.moi.budget_box;
      const p = new URLSearchParams({ saison: this.filtres.saison });
      if (this.filtres.occasion) p.set('occasion', this.filtres.occasion);
      try {
        this.classement = await appel(`/api/clients/${this.moi.id}/tendances?${p}`);
      } catch (e) { this.erreur = e.message; return; }
      this.tenues = [];
      for (const t of this.classement.slice(0, TENUES_DEPART)) this.tenues.push(this.nouvelleTenue(t));
      // Une tenue après l'autre : Vinted est interrogé pièce par pièce, sans rafale.
      for (const tn of [...this.tenues]) await this.remplir(tn);
    },
    nouvelleTenue(t) {
      return { cle: `${t.id}-${Date.now()}-${Math.random()}`, tendance: t, budget: this.filtres.budget, variante: 0, chargement: true, progression: 3, pieces: null, conseil: '', erreur: '' };
    },
    async remplir(tn) {
      tn.chargement = true; tn.erreur = ''; tn.progression = 3;
      const n = tn.tendance.pieces?.length || 5;
      const minuteur = setInterval(() => { tn.progression = Math.min(94, tn.progression + 90 / (n * 1.5 * 4)); }, 250);
      try {
        const r = await appel(`/api/clients/${this.moi.id}/tenue`, {
          method: 'POST',
          body: { tendance: tn.tendance.id, budget: tn.budget, variante: tn.variante, exclure: this.idsAffiches(tn) },
        });
        r.pieces.forEach((p) => { p.raisons = false; });
        Object.assign(tn, { pieces: r.pieces, conseil: r.conseil });
      } catch (e) { tn.erreur = e.message; }
      finally { clearInterval(minuteur); tn.chargement = false; }
    },
    idsAffiches(sauf) {
      return this.tenues.filter((t) => t !== sauf && t.pieces).flatMap((t) => t.pieces.map((p) => p.choix?.id)).filter(Boolean);
    },
    totalTenue(tn) { return (tn.pieces || []).reduce((s, p) => s + (p.choix?.prix_total || 0), 0); },
    restantes() { const vus = new Set(this.tenues.map((t) => t.tendance.id)); return this.classement.filter((t) => !vus.has(t.id)); },
    async plusDeTenues() {
      const t = this.restantes()[0];
      if (!t) return;
      const tn = this.nouvelleTenue(t);
      this.tenues.push(tn);
      await this.remplir(this.tenues[this.tenues.length - 1]);
    },
    async variante(i) {
      const tn = this.tenues[i];
      tn.variante++;
      await this.remplir(tn);
    },
    async retirerTenue(i) {
      const t = this.tenues[i].tendance;
      this.tenues.splice(i, 1);
      const rej = [...new Set([...(this.moi.tendances_rejetees || []), t.id])];
      try { this.moi = await appel(`/api/clients/${this.moi.id}`, { method: 'PUT', body: this.corpsProfil({ tendances_rejetees: rej }) }); } catch {}
      this.classement = this.classement.filter((x) => x.id !== t.id);
    },
    corpsProfil(changement) {
      const m = { ...this.moi, ...changement };
      const garder = ['nom', 'genre', 'morphologie', 'taille_haut', 'taille_bas', 'pointure', 'tailles_strictes', 'styles', 'occasions',
        'tendances_aimees', 'tendances_rejetees', 'couleurs_aimees', 'couleurs_evitees', 'mots_evites', 'marques_aimees',
        'etat_minimum', 'budget_box', 'notes'];
      return Object.fromEntries(garder.map((k) => [k, m[k]]));
    },
    autre(tn, pi) {
      const p = tn.pieces[pi];
      if (!p.alternatives.length) return;
      const suivant = p.alternatives.shift();
      if (p.choix) p.alternatives.push(p.choix);
      p.choix = suivant;
      p.raisons = false;
    },

    // ---------- Avis ----------
    estFavori(a) { return (this.moi?.favoris || []).some((f) => f.id === a.id); },
    async aimer(a) {
      try { this.moi = await appel(`/api/clients/${this.moi.id}/avis`, { method: 'POST', body: { annonce: a, avis: this.estFavori(a) ? 'retirer' : 'aime' } }); }
      catch (e) { this.erreur = e.message; }
    },
    async retirerFavori(f) {
      try { this.moi = await appel(`/api/clients/${this.moi.id}/avis`, { method: 'POST', body: { annonce: f, avis: 'retirer' } }); }
      catch (e) { this.erreur = e.message; }
    },
    async rejeter(tn, pi, raison) {
      const p = tn.pieces[pi];
      const a = p.choix;
      p.choix = p.alternatives.shift() || null;
      p.raisons = false;
      this.retirerDuPanier(a);
      try { this.moi = await appel(`/api/clients/${this.moi.id}/avis`, { method: 'POST', body: { annonce: a, avis: 'pas_aime', raison } }); }
      catch (e) { this.erreur = e.message; }
    },

    // ---------- Box ----------
    dansPanier(a) { return this.panier.some((p) => p.annonce.id === a.id); },
    sauverPanier() { memoire.ecrire('malle-panier', this.panier); },
    retirerDuPanier(a) { this.panier = this.panier.filter((p) => p.annonce.id !== a.id); this.sauverPanier(); },
    basculerPanier(p, tn) {
      if (this.dansPanier(p.choix)) this.retirerDuPanier(p.choix);
      else { this.panier.push({ cle: p.cle, libelle: p.libelle, tendance: tn.tendance.nom, annonce: p.choix }); this.sauverPanier(); }
    },
    tenueDansPanier(tn) {
      for (const p of tn.pieces) if (p.choix && !this.dansPanier(p.choix)) this.panier.push({ cle: p.cle, libelle: p.libelle, tendance: tn.tendance.nom, annonce: p.choix });
      this.sauverPanier();
      location.hash = 'box';
    },
    async envoyerBox() {
      this.envoi = true;
      try {
        await appel(`/api/clients/${this.moi.id}/commande`, {
          method: 'POST',
          body: { pieces: this.panier.map((p) => ({ cle: p.cle, libelle: p.libelle, annonce: p.annonce })), message: this.message, saison: this.filtres.saison, occasion: this.filtres.occasion || 'quotidien' },
        });
        this.flash('Box envoyée. Ta styliste la vérifie et te répond.');
        this.panier = []; this.message = ''; this.sauverPanier();
      } catch (e) { this.flash(e.message); }
      finally { this.envoi = false; }
    },

    // ---------- Divers ----------
    oublier() {
      if (!this.confirmeOubli) { this.confirmeOubli = true; return; }
      memoire.ecrire('malle-cliente', null); memoire.ecrire('malle-panier', null);
      Object.assign(this, { moi: null, tenues: [], panier: [], confirmeOubli: false });
      location.hash = 'accueil';
    },
    flash(t) { this.flashTexte = t; clearTimeout(this._f); this._f = setTimeout(() => { this.flashTexte = ''; }, 5000); },
    hex(c) { return this.meta.couleurs?.[c]?.hex || '#ccc'; },
    euros(v) { return (Number(v) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }); },
  };
}

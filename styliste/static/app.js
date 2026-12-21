// État et actions de l'interface (Alpine.js).

const api = async (chemin, options = {}) => {
  const r = await fetch(chemin, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!r.ok) {
    let detail = `Erreur ${r.status}`;
    try { const j = await r.json(); detail = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail); } catch {}
    throw new Error(detail);
  }
  return r.json();
};

const profilVide = () => ({
  nom: '', genre: 'femme', morphologie: '', taille_haut: 'M', taille_bas: '38',
  styles: ['casual'], couleurs_aimees: [], couleurs_evitees: [], mots_evites: [], marques_aimees: [],
  budget_box: 120, etat_minimum: 'Bon état', tailles_strictes: true, notes: '', pointure: '',
});

function atelier() {
  return {
    meta: {}, clientes: [], client: null, filtre: '', onglet: 'composer',
    form: profilVide(), boxesCliente: [],
    demande: { saison: new Date().getMonth() >= 3 && new Date().getMonth() <= 8 ? 'ete' : 'hiver', occasion: 'quotidien', budget: null, emplacements: [] },
    box: null, chargement: false, progression: 0, erreur: '', message: '',
    sante: { texte: 'Vinted : en attente', erreur: false },
    recherche: { ouvert: false, index: 0, texte: '', budget: null, resultats: [], chargement: false, erreur: '' },
    statuts: [['demandee', 'Demandée par la cliente'], ['brouillon', 'Brouillon'], ['validee', 'Validée'], ['envoyee', 'Envoyée'], ['terminee', 'Retours reçus']],

    async demarrer() {
      this.meta = await api('/api/meta');
      this.demande.emplacements = [...this.meta.gabarits[this.demande.saison]];
      this.$watch('demande.saison', (s) => { this.demande.emplacements = [...this.meta.gabarits[s]]; });
      await this.chargerClientes();
      this.majSante();
    },

    async majSante() {
      try {
        const s = await api('/api/sante');
        this.sante = { erreur: false, texte: s.vinted_profil ? `Vinted connecté · ${s.appels} appel(s), ${s.depuis_cache} depuis le cache` : 'Vinted : session ouverte à la première recherche' };
      } catch { this.sante = { erreur: true, texte: 'Serveur injoignable' }; }
    },

    async chargerClientes() { this.clientes = await api('/api/clients'); },
    clientesFiltrees() {
      const f = this.filtre.trim().toLowerCase();
      return f ? this.clientes.filter((c) => c.nom.toLowerCase().includes(f)) : this.clientes;
    },

    ouvrir(c) {
      this.client = c;
      this.form = { ...profilVide(), ...JSON.parse(JSON.stringify(c)), morphologie: c.morphologie || '' };
      this.box = null; this.erreur = ''; this.message = '';
      this.demande.budget = null;
      this.onglet = 'composer';
      this.chargerBoxes();
    },
    nouvelleCliente() {
      this.client = { id: null, nom: 'Nouvelle cliente' };
      this.form = profilVide();
      this.box = null; this.boxesCliente = [];
      this.onglet = 'profil';
      this.$nextTick(() => document.getElementById('p-nom')?.focus());
    },

    async sauverCliente() {
      const corps = { ...this.form, morphologie: this.form.morphologie || null };
      delete corps.id; delete corps.cree_le; delete corps.nb_boxes;
      try {
        const c = this.form.id
          ? await api(`/api/clients/${this.form.id}`, { method: 'PUT', body: corps })
          : await api('/api/clients', { method: 'POST', body: corps });
        await this.chargerClientes();
        this.ouvrir(this.clientes.find((x) => x.id === c.id) || c);
        this.onglet = 'profil';
        this.flash('Profil enregistré');
      } catch (e) { this.flash(e.message); }
    },
    async supprimerCliente() {
      if (!this.form.id) return;
      if (this.confirmationSuppr !== this.form.id) { this.confirmationSuppr = this.form.id; this.flash('Cliquez encore pour confirmer la suppression (ses box seront effacées)'); return; }
      await api(`/api/clients/${this.form.id}`, { method: 'DELETE' });
      this.client = null; this.confirmationSuppr = null;
      await this.chargerClientes();
    },

    basculer(liste, v) { const i = liste.indexOf(v); i < 0 ? liste.push(v) : liste.splice(i, 1); },
    etatCouleur(k) { return this.form.couleurs_aimees.includes(k) ? 'on' : this.form.couleurs_evitees.includes(k) ? 'non' : ''; },
    cycleCouleur(k) {
      const a = this.form.couleurs_aimees, e = this.form.couleurs_evitees;
      if (a.includes(k)) { a.splice(a.indexOf(k), 1); e.push(k); }
      else if (e.includes(k)) e.splice(e.indexOf(k), 1);
      else a.push(k);
    },
    liste(t) { return t.split(',').map((s) => s.trim()).filter(Boolean); },

    // ---- Génération ----
    async generer() {
      if (!this.client?.id) { this.erreur = "Enregistrez d'abord le profil."; return; }
      this.chargement = true; this.erreur = ''; this.box = null; this.progression = 4;
      const n = this.demande.emplacements.length;
      const minuteur = setInterval(() => { this.progression = Math.min(95, this.progression + 90 / (n * 1.6 * 4)); }, 250);
      try {
        const corps = { ...this.demande, budget: this.demande.budget || null };
        const b = await api(`/api/clients/${this.client.id}/generer`, { method: 'POST', body: corps });
        b.emplacements.forEach((e) => { e.ouvert = false; e.ecartes = []; });
        this.box = b;
      } catch (e) { this.erreur = e.message; }
      finally { clearInterval(minuteur); this.chargement = false; this.majSante(); }
    },
    totalBox() { return this.box ? this.box.emplacements.reduce((s, e) => s + (e.choix?.prix_total || 0), 0) : 0; },
    budgetBox() { return this.demande.budget || this.client?.budget_box || 1; },
    motifs(e) {
      const m = Object.entries(e.motifs_exclusion || {}).slice(0, 3).map(([k, v]) => `${k} (${v})`).join(', ');
      return `${e.nb_trouves} annonce(s) trouvée(s)${m ? ', écartées surtout pour : ' + m : ''}.`;
    },
    idsDansBox() { return this.box.emplacements.flatMap((e) => [e.choix?.id, ...e.ecartes]).filter(Boolean); },
    ecarter(i) {
      const e = this.box.emplacements[i];
      e.ecartes.push(e.choix.id);
      e.choix = e.alternatives.shift() || null;
    },
    choisir(i, j) {
      const e = this.box.emplacements[i];
      const [a] = e.alternatives.splice(j, 1);
      if (e.choix) e.alternatives.unshift(e.choix);
      e.choix = a;
      e.ouvert = false;
    },

    // ---- Recherche libre ----
    ouvrirRecherche(i) {
      const e = this.box.emplacements[i];
      this.recherche = { ouvert: true, index: i, texte: e.requete, budget: Math.round(e.budget), resultats: [], chargement: false, erreur: '' };
      this.$nextTick(() => document.getElementById('r-texte')?.select());
    },
    async lancerRecherche() {
      const r = this.recherche;
      r.chargement = true; r.erreur = '';
      try {
        r.resultats = await api(`/api/clients/${this.client.id}/recherche`, {
          method: 'POST',
          body: { texte: r.texte, emplacement: this.box.emplacements[r.index].cle, budget: r.budget || null, exclure: this.idsDansBox() },
        });
        if (!r.resultats.length) r.erreur = 'Aucune annonce pour cette recherche.';
      } catch (e) { r.erreur = e.message; }
      finally { r.chargement = false; this.majSante(); }
    },
    prendre(a) {
      const e = this.box.emplacements[this.recherche.index];
      if (e.choix) e.alternatives.unshift(e.choix);
      e.choix = a;
      e.requete = this.recherche.texte;
      this.recherche.ouvert = false;
    },

    // ---- Enregistrement ----
    async enregistrer(statut) {
      const corps = {
        client_id: this.client.id,
        demande: { ...this.demande, budget: this.demande.budget || null },
        pieces: this.box.emplacements.map((e) => ({ cle: e.cle, libelle: e.libelle, annonce: e.choix })),
        note: this.box.note, statut,
      };
      try {
        await api('/api/boxes', { method: 'POST', body: corps });
        this.flash(statut === 'validee' ? 'Box validée et ajoutée à l\'historique' : 'Brouillon enregistré');
        await Promise.all([this.chargerBoxes(), this.chargerClientes()]);
      } catch (e) { this.flash(e.message); }
    },
    async chargerBoxes() {
      if (!this.client?.id) { this.boxesCliente = []; return; }
      this.boxesCliente = await api(`/api/boxes?client_id=${encodeURIComponent(this.client.id)}`);
    },
    async majBox(b, changement) {
      const n = await api(`/api/boxes/${b.id}`, { method: 'PATCH', body: changement });
      Object.assign(b, n);
      if (changement.retours) {
        const c = await api(`/api/clients/${this.client.id}`);
        this.client = { ...this.client, ...c };
        this.form = { ...profilVide(), ...JSON.parse(JSON.stringify(c)), morphologie: c.morphologie || '' };
      }
    },
    async supprimerBox(b) {
      if (this.confirmationBox !== b.id) { this.confirmationBox = b.id; this.flash('Cliquez encore sur Supprimer pour confirmer'); return; }
      await api(`/api/boxes/${b.id}`, { method: 'DELETE' });
      this.confirmationBox = null;
      await Promise.all([this.chargerBoxes(), this.chargerClientes()]);
    },

    // ---- Affichage ----
    flash(t) { this.message = t; clearTimeout(this._flash); this._flash = setTimeout(() => { this.message = ''; }, 3500); },
    euros(v) { return (Number(v) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }); },
    initiales(n) { return (n || '?').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase(); },
    dateFr(t) { return new Date(t * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); },
    resumeCliente(c) {
      if (!c || !c.id) return 'Profil à remplir';
      const s = (c.styles || []).map((k) => this.meta.styles?.[k]).filter(Boolean).join(', ');
      return [c.genre === 'homme' ? 'Homme' : 'Femme', c.taille_haut && `haut ${c.taille_haut}`, c.taille_bas && `bas ${c.taille_bas}`, s, c.budget_box && `${c.budget_box} €`].filter(Boolean).join(' · ');
    },
  };
}

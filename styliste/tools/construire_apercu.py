"""Construit un aperçu statique de l'espace client, sans serveur.

Il crée une cliente d'exemple, compose ses tenues avec de vraies annonces Vinted,
télécharge leurs photos, puis copie l'interface en remplaçant l'API par une
simulation qui rejoue ces données. Le dossier produit s'ouvre ou se publie tel quel.

Lancer depuis styliste/ : .venv/bin/python tools/construire_apercu.py <dossier de sortie>
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

PROFIL = {
    "nom": "Inès", "genre": "femme", "morphologie": "A", "taille_haut": "M", "taille_bas": "40", "pointure": "39",
    "styles": ["boheme", "casual", "romantique"], "occasions": ["quotidien", "weekend"],
    "tendances_aimees": ["western", "boheme"], "tendances_rejetees": ["cuir-rock"],
    "couleurs_aimees": ["camel", "ecru"], "couleurs_evitees": ["rouge"], "mots_evites": ["slim"],
    "marques_aimees": [], "etat_minimum": "Très bon état", "budget_box": 150, "tailles_strictes": True,
}
NB_TENUES = 6
NB_ALTERNATIVES = 3


def capturer(sortie: Path) -> dict:
    os.environ["STYLISTE_DATA"] = tempfile.mkdtemp()
    from fastapi.testclient import TestClient
    from curl_cffi import requests
    import backend.main as main

    c = TestClient(main.app)
    cid = c.post("/api/clients", json=PROFIL).json()["id"]
    snap = {
        "capture": time.strftime("%d/%m/%Y"),
        "meta": c.get("/api/meta").json(),
        "tendances": {g: c.get("/api/tendances", params={"genre": g}).json() for g in ("femme", "homme")},
        "profil": {**PROFIL, "id": "apercu"},
        "classement": c.get(f"/api/clients/{cid}/tendances", params={"saison": "hiver"}).json(),
        "tenues": {},
    }
    vus: list[int] = []
    for t in snap["classement"][:NB_TENUES]:
        r = c.post(f"/api/clients/{cid}/tenue", json={"tendance": t["id"], "budget": PROFIL["budget_box"], "exclure": vus})
        if r.status_code != 200:
            print(f"{t['id']} : {r.status_code}")
            continue
        tenue = r.json()
        for p in tenue["pieces"]:
            p["alternatives"] = p["alternatives"][:NB_ALTERNATIVES]
            if p["choix"]:
                vus.append(p["choix"]["id"])
        snap["tenues"][t["id"]] = tenue
        print(t["nom"], "→", " | ".join((p["choix"] or {}).get("titre", "—")[:28] for p in tenue["pieces"]))

    # Photos copiées localement : un aperçu publié ne peut pas charger d'image distante.
    (sortie / "img").mkdir(parents=True, exist_ok=True)
    s = requests.Session(impersonate="chrome")
    for tenue in snap["tenues"].values():
        for p in tenue["pieces"]:
            for a in ([p["choix"]] if p["choix"] else []) + p["alternatives"]:
                nom = hashlib.sha1(a["image"].encode()).hexdigest()[:12] + ".webp"
                f = sortie / "img" / nom
                if not f.exists():
                    r = s.get(a["image"], timeout=20)
                    if r.status_code == 200:
                        f.write_bytes(r.content)
                if f.exists():
                    a["image"] = f"img/{nom}"
    return snap


SIMULATION = r"""
// Aperçu : l'API est simulée à partir d'une sélection capturée sur Vinted.
(() => {
  const vrai = window.fetch.bind(window);
  let donnees = null;
  const charger = async () => donnees ||= await (await vrai('snapshot.json')).json();
  const etat = () => { try { return JSON.parse(localStorage.getItem('apercu-profil')); } catch { return null; } };
  const garder = (p) => { try { localStorage.setItem('apercu-profil', JSON.stringify(p)); } catch {} return p; };
  const rep = (corps, code = 200) => new Response(JSON.stringify(corps), { status: code, headers: { 'Content-Type': 'application/json' } });
  const complet = (p) => ({ favoris: [], annonces_rejetees: [], ...p, id: 'apercu' });

  window.fetch = async (url, opts = {}) => {
    const u = new URL(url, location.href);
    if (!u.pathname.includes('/api/')) return vrai(url, opts);
    const d = await charger();
    const chemin = u.pathname.slice(u.pathname.indexOf('/api/'));
    const corps = opts.body ? JSON.parse(opts.body) : {};
    const m = opts.method || 'GET';
    if (chemin === '/api/meta') return rep(d.meta);
    if (chemin === '/api/tendances') return rep(d.tendances[u.searchParams.get('genre') || 'femme'] || d.tendances.femme);
    if (chemin === '/api/clients' && m === 'POST') return rep(garder(complet({ ...d.profil, ...corps })), 201);
    if (/\/api\/clients\/[^/]+$/.test(chemin)) {
      if (m === 'PUT') return rep(garder(complet({ ...(etat() || d.profil), ...corps })));
      return rep(complet(etat() || d.profil));
    }
    if (chemin.endsWith('/tendances')) {
      const rej = (etat() || d.profil).tendances_rejetees || [];
      return rep(d.classement.filter((t) => d.tenues[t.id] && !rej.includes(t.id)));
    }
    if (chemin.endsWith('/tenue')) {
      const t = structuredClone(d.tenues[corps.tendance]);
      if (!t) return rep({ detail: 'Aperçu : tendance non capturée' }, 503);
      const rej = new Set((etat() || {}).annonces_rejetees || []);
      for (const p of t.pieces) {
        let liste = [p.choix, ...p.alternatives].filter((a) => a && !rej.has(a.id));
        const k = liste.length ? (corps.variante || 0) % liste.length : 0;
        liste = [...liste.slice(k), ...liste.slice(0, k)];
        p.choix = liste[0] || null;
        p.alternatives = liste.slice(1);
      }
      await new Promise((r) => setTimeout(r, 700));
      return rep(t);
    }
    if (chemin.endsWith('/avis')) {
      const p = complet(etat() || d.profil);
      const a = corps.annonce;
      p.favoris = p.favoris.filter((f) => f.id !== a.id);
      p.annonces_rejetees = p.annonces_rejetees.filter((i) => i !== a.id);
      if (corps.avis === 'aime') p.favoris.unshift(a);
      if (corps.avis === 'pas_aime') p.annonces_rejetees.push(a.id);
      return rep(garder(p));
    }
    if (chemin.endsWith('/commande')) return rep({ statut: 'demandee' }, 201);
    return rep({ detail: 'Indisponible dans l\u2019aperçu' }, 404);
  };
})();
"""


def construire(sortie: Path, snap: dict):
    st = RACINE / "static"
    for f in ("style.css", "client.css", "client.js"):
        shutil.copy(st / f, sortie / f)
    shutil.copy(st / "vendor" / "alpine-3.14.1.min.js", sortie / "alpine.min.js")
    (sortie / "simulation.js").write_text(SIMULATION, "utf-8")
    (sortie / "snapshot.json").write_text(json.dumps(snap, ensure_ascii=False), "utf-8")
    html = (st / "index.html").read_text("utf-8")
    html = html.replace('href="/static/style.css"', 'href="style.css"').replace('href="/static/client.css"', 'href="client.css"')
    html = html.replace('src="/static/vendor/alpine-3.14.1.min.js"', 'src="alpine.min.js"')
    html = html.replace('<script src="/static/client.js"></script>', '<script src="simulation.js"></script>\n<script src="client.js"></script>')
    html = html.replace(
        '<title>Seconde Malle</title>',
        '<title>Seconde Malle</title>\n<meta name="claude:search" content="Aperçu d\'un service de stylisme en seconde main : '
        'un questionnaire de style (silhouette, tailles, tendances, couleurs, budget) puis des tenues tendances complètes '
        'composées avec des annonces Vinted, à aimer, écarter, remplacer ou ajouter à sa box. Fond crème, terracotta et noir, '
        'cartes de tenues avec nuancier et photos des pièces.">',
    )
    bandeau = (f'<p class="bandeau-apercu">Aperçu : sélection réelle capturée sur Vinted le {snap["capture"]} pour un profil '
               "d'exemple. Les pièces ont pu être vendues depuis ; dans l'app, la recherche est en direct.</p>")
    html = html.replace("</header>", "</header>\n" + bandeau, 1)
    html = html.replace('<a href="/atelier">Espace styliste</a>', "L'espace styliste n'est pas inclus dans cet aperçu.")
    (sortie / "index.html").write_text(html, "utf-8")
    with open(sortie / "client.css", "a", encoding="utf-8") as f:
        f.write("\n.bandeau-apercu { margin: 0; padding: 10px max(16px, 4vw); background: var(--terra-pale); font-size: 14px; }\n")


if __name__ == "__main__":
    sortie = Path(sys.argv[1] if len(sys.argv) > 1 else "apercu").resolve()
    sortie.mkdir(parents=True, exist_ok=True)
    construire(sortie, capturer(sortie))
    print(f"Aperçu prêt dans {sortie}")

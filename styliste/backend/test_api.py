"""Tests de l'API, sans réseau : la recherche Vinted est remplacée par un faux stock."""
import importlib
import itertools

import pytest
from fastapi.testclient import TestClient

_ids = itertools.count(1000)


def fausse_annonce(titre, prix=20.0, taille="M"):
    i = next(_ids)
    return {"id": i, "titre": titre, "prix": prix, "prix_total": prix + 1, "devise": "EUR",
            "url": f"https://www.vinted.fr/items/{i}", "image": "https://images1.vinted.net/x.webp",
            "marque": "Maison", "taille": taille, "etat": "Très bon état", "couleur_dominante": None,
            "favoris": 2, "professionnel": False, "requete": ""}


@pytest.fixture()
def api(tmp_path, monkeypatch):
    monkeypatch.setenv("STYLISTE_DATA", str(tmp_path))
    import backend.main as main
    main = importlib.reload(main)
    stock = [fausse_annonce(t, p, s) for t, p, s in [
        ("Perfecto cuir noir", 60, "M"), ("Blouson cuir noir", 50, "M"), ("T-shirt imprimé noir", 10, "M"),
        ("Jean noir slim", 25, "38"), ("Jean noir", 20, "38"), ("Boots noires", 30, "38"),
        ("Ceinture cloutée", 12, None), ("Bottines cloutées", 35, "38"),
    ]]

    def chercher(texte, **kw):
        mot = texte.split()[0].lower()
        return [a for a in stock if mot in a["titre"].lower()]

    monkeypatch.setattr(main, "_chercher", chercher)
    return TestClient(main.app), stock


def creer(c):
    r = c.post("/api/clients", json={"nom": "Alex", "styles": ["rock"], "taille_haut": "M", "taille_bas": "38",
                                     "pointure": "38", "couleurs_aimees": ["noir"], "budget_box": 200})
    assert r.status_code == 201
    return r.json()["id"]


def test_parcours_client(api):
    c, stock = api
    cid = creer(c)
    tendances = c.get(f"/api/clients/{cid}/tendances", params={"saison": "hiver"}).json()
    assert tendances[0]["id"] == "cuir-rock"
    t = c.post(f"/api/clients/{cid}/tenue", json={"tendance": "cuir-rock"}).json()
    choix = [p["choix"] for p in t["pieces"] if p["choix"]]
    assert len(choix) == len(t["pieces"])
    # J'aime : la pièce part en favori.
    moi = c.post(f"/api/clients/{cid}/avis", json={"annonce": choix[0], "avis": "aime"}).json()
    assert moi["favoris"][0]["id"] == choix[0]["id"]
    # Pas pour moi : l'annonce n'est plus proposée.
    moi = c.post(f"/api/clients/{cid}/avis", json={"annonce": choix[1], "avis": "pas_aime", "raison": "style"}).json()
    assert choix[1]["id"] in moi["annonces_rejetees"]
    t2 = c.post(f"/api/clients/{cid}/tenue", json={"tendance": "cuir-rock"}).json()
    assert choix[1]["id"] not in [p["choix"]["id"] for p in t2["pieces"] if p["choix"]]
    # La box envoyée arrive dans le back-office, à valider.
    r = c.post(f"/api/clients/{cid}/commande", json={"pieces": [{"cle": "dessus", "libelle": "Pièce de dessus", "annonce": choix[0]}], "message": "Pour un concert"})
    assert r.status_code == 201 and r.json()["statut"] == "demandee"
    boxes = c.get("/api/boxes", params={"client_id": cid}).json()
    assert len(boxes) == 1 and "concert" in boxes[0]["note"]
    csv = c.get("/api/export.csv").text
    assert "Perfecto" in csv or choix[0]["titre"] in csv


def test_couleur_rejetee_deux_fois_devient_evitee(api):
    c, stock = api
    cid = creer(c)
    for a in stock[:2]:
        a = {**a, "couleurs": ["bordeaux"]}
        moi = c.post(f"/api/clients/{cid}/avis", json={"annonce": a, "avis": "pas_aime", "raison": "couleur"}).json()
    assert "bordeaux" in moi["couleurs_evitees"]


def test_modifier_le_profil_garde_favoris_et_rejets(api):
    c, stock = api
    cid = creer(c)
    c.post(f"/api/clients/{cid}/avis", json={"annonce": stock[0], "avis": "aime"})
    r = c.put(f"/api/clients/{cid}", json={"nom": "Alex B", "styles": ["chic"]}).json()
    assert r["favoris"] and r["nom"] == "Alex B"


def test_erreurs(api):
    c, _ = api
    cid = creer(c)
    assert c.post(f"/api/clients/{cid}/tenue", json={"tendance": "inconnue"}).status_code == 404
    assert c.post(f"/api/clients/{cid}/commande", json={"pieces": []}).status_code == 422
    assert c.get("/api/clients/absente").status_code == 404
    assert c.get("/").status_code == 200 and c.get("/atelier").status_code == 200

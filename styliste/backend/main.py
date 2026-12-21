"""API du back-office styliste et service de l'interface.

Lancer depuis styliste/ : .venv/bin/uvicorn backend.main:app --reload
"""
from __future__ import annotations

import csv
import io
import json
import os
import threading
import time
import uuid
from dataclasses import asdict
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import stylist as S
from . import tendances as T
from .vinted_client import VintedClient, VintedErreur

RACINE = Path(__file__).resolve().parent.parent
STATIC = RACINE / "static"
DONNEES = Path(os.environ.get("STYLISTE_DATA", RACINE / "data"))
DONNEES.mkdir(parents=True, exist_ok=True)

vinted = VintedClient(cache_ttl=int(os.environ.get("STYLISTE_CACHE_TTL", 1800)))
app = FastAPI(title="Styliste — back-office", version="1.0")


# ---------------------------------------------------------------------------
# Stockage : deux fichiers JSON, écrits de façon atomique.
# ---------------------------------------------------------------------------

class Depot:
    def __init__(self, fichier: Path):
        self.fichier = fichier
        self.verrou = threading.Lock()

    def lire(self) -> dict[str, dict[str, Any]]:
        try:
            return json.loads(self.fichier.read_text("utf-8"))
        except (FileNotFoundError, json.JSONDecodeError):
            return {}

    def ecrire(self, donnees: dict[str, dict[str, Any]]):
        tmp = self.fichier.with_suffix(".tmp")
        tmp.write_text(json.dumps(donnees, ensure_ascii=False, indent=1), "utf-8")
        tmp.replace(self.fichier)


clients = Depot(DONNEES / "clients.json")
boxes = Depot(DONNEES / "boxes.json")


def _exemple():
    if clients.fichier.exists():
        return
    cid = "exemple-camille"
    clients.ecrire({cid: {
        "id": cid, "nom": "Camille (exemple)", "genre": "femme", "morphologie": "A",
        "taille_haut": "M", "taille_bas": "40", "styles": ["classique", "boheme"],
        "couleurs_aimees": ["camel", "ecru", "vert"], "couleurs_evitees": ["fuchsia", "rouge"],
        "mots_evites": ["slim", "crop"], "marques_aimees": ["Sézane", "Des Petits Hauts", "Maje"],
        "budget_box": 150, "etat_minimum": "Très bon état", "tailles_strictes": True,
        "notes": "Profil d'exemple. Travaille en agence, aime les matières naturelles.",
        "cree_le": time.time(),
    }})


_exemple()


# ---------------------------------------------------------------------------
# Modèles
# ---------------------------------------------------------------------------

Genre = Literal["femme", "homme"]


class ClientIn(BaseModel):
    nom: str = Field(min_length=1, max_length=80)
    genre: Genre = "femme"
    morphologie: str | None = None
    taille_haut: str | None = "M"
    taille_bas: str | None = "38"
    styles: list[str] = ["casual"]
    couleurs_aimees: list[str] = []
    couleurs_evitees: list[str] = []
    mots_evites: list[str] = []
    marques_aimees: list[str] = []
    budget_box: float = Field(120, gt=0, le=5000)
    etat_minimum: str = "Bon état"
    tailles_strictes: bool = True
    notes: str = ""
    pointure: str | None = None
    occasions: list[str] = []
    tendances_aimees: list[str] = []
    tendances_rejetees: list[str] = []


class TenueIn(BaseModel):
    tendance: str
    budget: float | None = Field(None, gt=0, le=5000)
    variante: int = Field(0, ge=0, le=50)
    exclure: list[int] = []


class AvisIn(BaseModel):
    annonce: dict[str, Any]
    avis: Literal["aime", "pas_aime", "retirer"]
    raison: Literal["couleur", "style", "taille", "prix", "matiere", "autre"] | None = None


class CommandeIn(BaseModel):
    pieces: list["PieceIn"] = Field(min_length=1, max_length=12)
    message: str = Field("", max_length=1000)
    saison: Literal["hiver", "ete"] = "hiver"
    occasion: str = "quotidien"


class DemandeIn(BaseModel):
    saison: Literal["hiver", "ete"] = "hiver"
    occasion: str = "quotidien"
    emplacements: list[str] | None = None
    budget: float | None = Field(None, gt=0, le=5000)
    exclure: list[int] = []


class RechercheIn(BaseModel):
    texte: str = Field(min_length=2, max_length=120)
    emplacement: str = "haut"
    budget: float | None = Field(None, gt=0, le=5000)
    exclure: list[int] = []


class PieceIn(BaseModel):
    cle: str
    libelle: str
    annonce: dict[str, Any] | None = None


class BoxIn(BaseModel):
    client_id: str
    demande: DemandeIn
    pieces: list[PieceIn]
    note: str = ""
    statut: Literal["demandee", "brouillon", "validee", "envoyee", "terminee"] = "brouillon"


class BoxMaj(BaseModel):
    note: str | None = None
    statut: Literal["demandee", "brouillon", "validee", "envoyee", "terminee"] | None = None
    pieces: list[PieceIn] | None = None
    retours: dict[str, Literal["garde", "renvoye", "aime", "pas_aime"]] | None = None


def _profil(client_id: str) -> tuple[dict[str, Any], S.Profil]:
    c = clients.lire().get(client_id)
    if not c:
        raise HTTPException(404, "Cliente introuvable")
    return c, S.Profil.depuis(c)


def _chercher(texte: str, **kw) -> list[dict[str, Any]]:
    return [a.dict() for a in vinted.rechercher(texte, **kw)]


def _vinted_ou_503(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except VintedErreur as e:
        raise HTTPException(503, f"Vinted indisponible : {e}")


# ---------------------------------------------------------------------------
# Routes : référentiels et santé
# ---------------------------------------------------------------------------

@app.get("/api/meta")
def meta():
    return {
        "styles": S.STYLES, "occasions": S.OCCASIONS, "saisons": S.SAISONS,
        "morphologies": S.MORPHOLOGIES,
        "couleurs": {k: {"hex": v["hex"], "neutre": v["neutre"]} for k, v in S.COULEURS.items()},
        "emplacements": S.LIBELLES_EMPLACEMENTS, "gabarits": S.GABARITS,
        "etats": list(S.ETATS_RANG), "conseils_morpho": {k: v["conseil"] for k, v in S.REGLES_MORPHO.items()},
    }


@app.get("/api/sante")
def sante():
    return {"vinted_profil": vinted.profil, "appels": vinted.stats["appels"], "depuis_cache": vinted.stats["cache"]}


@app.post("/api/cache/vider")
def vider_cache():
    vinted.vider_cache()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Clientes
# ---------------------------------------------------------------------------

@app.get("/api/clients")
def lister_clients():
    toutes = clients.lire()
    nb = {}
    for b in boxes.lire().values():
        nb[b["client_id"]] = nb.get(b["client_id"], 0) + 1
    return sorted(({**c, "nb_boxes": nb.get(c["id"], 0)} for c in toutes.values()), key=lambda c: c["nom"].lower())


@app.post("/api/clients", status_code=201)
def creer_client(c: ClientIn):
    with clients.verrou:
        toutes = clients.lire()
        cid = uuid.uuid4().hex[:10]
        toutes[cid] = {"id": cid, **c.model_dump(), "cree_le": time.time()}
        clients.ecrire(toutes)
    return toutes[cid]


@app.get("/api/clients/{cid}")
def lire_client(cid: str):
    return _profil(cid)[0]


@app.put("/api/clients/{cid}")
def maj_client(cid: str, c: ClientIn):
    with clients.verrou:
        toutes = clients.lire()
        if cid not in toutes:
            raise HTTPException(404, "Cliente introuvable")
        toutes[cid] = {**toutes[cid], **c.model_dump()}
        clients.ecrire(toutes)
    return toutes[cid]


@app.delete("/api/clients/{cid}")
def supprimer_client(cid: str):
    with clients.verrou:
        toutes = clients.lire()
        if toutes.pop(cid, None) is None:
            raise HTTPException(404, "Cliente introuvable")
        clients.ecrire(toutes)
    with boxes.verrou:
        b = {k: v for k, v in boxes.lire().items() if v["client_id"] != cid}
        boxes.ecrire(b)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Génération
# ---------------------------------------------------------------------------

def _deja_proposees(cid: str) -> list[int]:
    ids = []
    for b in boxes.lire().values():
        if b["client_id"] == cid:
            ids += [p["annonce"]["id"] for p in b["pieces"] if p.get("annonce")]
    return ids


@app.post("/api/clients/{cid}/generer")
def generer(cid: str, d: DemandeIn):
    _, profil = _profil(cid)
    demande = S.Demande(**{**d.model_dump(), "exclure": d.exclure + _deja_proposees(cid)})
    debut = time.time()
    box = _vinted_ou_503(S.composer_box, _chercher, profil, demande)
    box["plan"] = [asdict(e) for e in S.planifier(profil, demande)]
    box["duree"] = round(time.time() - debut, 1)
    return box


@app.post("/api/clients/{cid}/recherche")
def recherche(cid: str, r: RechercheIn):
    _, profil = _profil(cid)
    exclure = r.exclure + _deja_proposees(cid)
    return _vinted_ou_503(S.rechercher_pour, _chercher, profil, r.texte, r.emplacement, r.budget, exclure)


# ---------------------------------------------------------------------------
# Box enregistrées
# ---------------------------------------------------------------------------

def _total(pieces: list[dict[str, Any]]) -> float:
    return round(sum(float(p["annonce"].get("prix_total") or p["annonce"].get("prix") or 0) for p in pieces if p.get("annonce")), 2)


@app.get("/api/boxes")
def lister_boxes(client_id: str | None = None):
    toutes = boxes.lire().values()
    if client_id:
        toutes = [b for b in toutes if b["client_id"] == client_id]
    return sorted(toutes, key=lambda b: -b["cree_le"])


@app.post("/api/boxes", status_code=201)
def enregistrer_box(b: BoxIn):
    c, _ = _profil(b.client_id)
    with boxes.verrou:
        toutes = boxes.lire()
        bid = uuid.uuid4().hex[:10]
        pieces = [p.model_dump() for p in b.pieces]
        toutes[bid] = {
            "id": bid, "client_id": b.client_id, "client_nom": c["nom"],
            "demande": b.demande.model_dump(), "pieces": pieces, "note": b.note,
            "statut": b.statut, "retours": {}, "total": _total(pieces),
            "cree_le": time.time(), "maj_le": time.time(),
        }
        boxes.ecrire(toutes)
    return toutes[bid]


@app.get("/api/boxes/{bid}")
def lire_box(bid: str):
    b = boxes.lire().get(bid)
    if not b:
        raise HTTPException(404, "Box introuvable")
    return b


@app.patch("/api/boxes/{bid}")
def maj_box(bid: str, m: BoxMaj):
    with boxes.verrou:
        toutes = boxes.lire()
        b = toutes.get(bid)
        if not b:
            raise HTTPException(404, "Box introuvable")
        if m.note is not None:
            b["note"] = m.note
        if m.statut is not None:
            b["statut"] = m.statut
        if m.pieces is not None:
            b["pieces"] = [p.model_dump() for p in m.pieces]
            b["total"] = _total(b["pieces"])
        if m.retours is not None:
            b["retours"] = {**b.get("retours", {}), **m.retours}
        b["maj_le"] = time.time()
        boxes.ecrire(toutes)
    if m.retours:
        _apprendre(b)
    return b


def _apprendre(b: dict[str, Any]):
    """Les retours de la cliente enrichissent son profil : couleurs et marques gardées."""
    with clients.verrou:
        toutes = clients.lire()
        c = toutes.get(b["client_id"])
        if not c:
            return
        for p in b["pieces"]:
            a = p.get("annonce")
            r = b["retours"].get(str(a["id"])) if a else None
            if not r:
                continue
            couleurs = a.get("couleurs") or []
            if r in ("garde", "aime"):
                for col in couleurs[:1]:
                    if col not in c["couleurs_aimees"] and col not in c["couleurs_evitees"]:
                        c["couleurs_aimees"].append(col)
                if a.get("marque") and a["marque"] not in c["marques_aimees"] and r == "garde":
                    c["marques_aimees"].append(a["marque"])
        clients.ecrire(toutes)


@app.delete("/api/boxes/{bid}")
def supprimer_box(bid: str):
    with boxes.verrou:
        toutes = boxes.lire()
        if toutes.pop(bid, None) is None:
            raise HTTPException(404, "Box introuvable")
        boxes.ecrire(toutes)
    return {"ok": True}


# ---------------------------------------------------------------------------
# Export CSV
# ---------------------------------------------------------------------------

COLONNES = ["box", "cliente", "statut", "date", "emplacement", "titre", "marque", "taille", "etat",
            "prix", "prix_total", "devise", "url", "image", "retour", "note_styliste"]


def _lignes(liste: list[dict[str, Any]]):
    for b in liste:
        date = time.strftime("%Y-%m-%d", time.localtime(b["cree_le"]))
        for p in b["pieces"]:
            a = p.get("annonce") or {}
            yield {
                "box": b["id"], "cliente": b["client_nom"], "statut": b["statut"], "date": date,
                "emplacement": p["libelle"], "titre": a.get("titre", ""), "marque": a.get("marque") or "",
                "taille": a.get("taille") or "", "etat": a.get("etat") or "",
                "prix": a.get("prix", ""), "prix_total": a.get("prix_total", ""), "devise": a.get("devise", ""),
                "url": a.get("url", ""), "image": a.get("image", ""),
                "retour": b.get("retours", {}).get(str(a.get("id")), ""), "note_styliste": b["note"],
            }


def _csv(liste: list[dict[str, Any]], nom: str) -> StreamingResponse:
    tampon = io.StringIO()
    tampon.write("\ufeff")  # BOM : Excel ouvre l'UTF-8 correctement
    w = csv.DictWriter(tampon, fieldnames=COLONNES, delimiter=";")
    w.writeheader()
    for ligne in _lignes(liste):
        w.writerow(ligne)
    tampon.seek(0)
    return StreamingResponse(iter([tampon.getvalue()]), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f'attachment; filename="{nom}"'})


@app.get("/api/boxes/{bid}/export.csv")
def exporter_box(bid: str):
    b = lire_box(bid)
    return _csv([b], f"box-{bid}.csv")


@app.get("/api/export.csv")
def exporter_tout(client_id: str | None = None):
    return _csv(lister_boxes(client_id), "boxes.csv")


# ---------------------------------------------------------------------------
# Parcours client : tendances, tenues, avis, commande
# ---------------------------------------------------------------------------

CommandeIn.model_rebuild()


@app.get("/api/tendances")
def lister_tendances(saison: str | None = None, genre: Genre = "femme"):
    return [T.public(t, genre) for t in T.TENDANCES
            if T.pour_genre(t, genre) and (not saison or saison in t["saisons"])]


@app.get("/api/clients/{cid}/tendances")
def tendances_cliente(cid: str, saison: Literal["hiver", "ete"] = "hiver", occasion: str | None = None):
    _, profil = _profil(cid)
    return S.classer_tendances(profil, saison, occasion)


@app.post("/api/clients/{cid}/tenue")
def tenue(cid: str, t: TenueIn):
    if t.tendance not in T.PAR_ID:
        raise HTTPException(404, "Tendance inconnue")
    _, profil = _profil(cid)
    debut = time.time()
    out = _vinted_ou_503(S.composer_tenue, _chercher, profil, t.tendance, t.budget, t.exclure, t.variante)
    out["duree"] = round(time.time() - debut, 1)
    return out


SEUIL_APPRENTISSAGE = 2  # deux signaux concordants avant de modifier le profil


@app.post("/api/clients/{cid}/avis")
def avis(cid: str, a: AvisIn):
    """Un « j'aime » ou un « pas pour moi » sur une pièce affine le profil."""
    annonce = a.annonce
    if not isinstance(annonce.get("id"), int):
        raise HTTPException(422, "Annonce sans identifiant")
    with clients.verrou:
        toutes = clients.lire()
        c = toutes.get(cid)
        if not c:
            raise HTTPException(404, "Cliente introuvable")
        favoris = [f for f in c.get("favoris", []) if f["id"] != annonce["id"]]
        rejetees = [i for i in c.get("annonces_rejetees", []) if i != annonce["id"]]
        app_ = c.setdefault("apprentissage", {"couleurs": {}, "marques": {}, "raisons": {}})
        couleur = (annonce.get("couleurs") or [None])[0]
        marque = annonce.get("marque")
        if a.avis == "aime":
            favoris.insert(0, {k: annonce.get(k) for k in ("id", "titre", "prix", "prix_total", "url", "image", "taille", "marque", "etat", "couleurs")})
            if couleur:
                n = app_["couleurs"][couleur] = app_["couleurs"].get(couleur, 0) + 1
                if n >= SEUIL_APPRENTISSAGE and couleur not in c["couleurs_aimees"] and couleur not in c["couleurs_evitees"]:
                    c["couleurs_aimees"].append(couleur)
            if marque:
                n = app_["marques"][marque] = app_["marques"].get(marque, 0) + 1
                if n >= SEUIL_APPRENTISSAGE and marque not in c["marques_aimees"]:
                    c["marques_aimees"].append(marque)
        elif a.avis == "pas_aime":
            rejetees.append(annonce["id"])
            if a.raison:
                app_["raisons"][a.raison] = app_["raisons"].get(a.raison, 0) + 1
            if a.raison == "couleur" and couleur:
                n = app_["couleurs"][couleur] = app_["couleurs"].get(couleur, 0) - 1
                if n <= -SEUIL_APPRENTISSAGE and couleur not in c["couleurs_evitees"]:
                    c["couleurs_evitees"].append(couleur)
                    if couleur in c["couleurs_aimees"]:
                        c["couleurs_aimees"].remove(couleur)
        c["favoris"] = favoris[:200]
        c["annonces_rejetees"] = rejetees[-1000:]
        toutes[cid] = c
        clients.ecrire(toutes)
    return c


@app.post("/api/clients/{cid}/commande", status_code=201)
def commande(cid: str, cmd: CommandeIn):
    """La cliente envoie sa sélection : elle arrive dans le back-office comme box à valider."""
    pieces = [p for p in cmd.pieces if p.annonce]
    if not pieces:
        raise HTTPException(422, "Aucune pièce dans la box")
    note = f"Message de la cliente : {cmd.message.strip()}" if cmd.message.strip() else ""
    return enregistrer_box(BoxIn(client_id=cid, demande=DemandeIn(saison=cmd.saison, occasion=cmd.occasion),
                                 pieces=[p.model_dump() for p in pieces], note=note, statut="demandee"))


# ---------------------------------------------------------------------------
# Interface
# ---------------------------------------------------------------------------

@app.get("/")
def accueil():
    return FileResponse(STATIC / "index.html")


@app.get("/atelier")
def atelier():
    return FileResponse(STATIC / "atelier.html")


app.mount("/static", StaticFiles(directory=STATIC), name="static")

"""Client Vinted : lit le catalogue public de vinted.fr et met les résultats en cache.

Vinted n'a pas d'API publique documentée, et l'ancienne route JSON du site
(/api/v2/catalog/items) répond désormais 404. La page de recherche /catalog, elle,
embarque les annonces dans les données de rendu Next.js (self.__next_f) : on les
extrait de là. Une première visite de l'accueil donne le cookie de session anonyme.
Les appels sont espacés et mis en cache pour rester discrets et rapides.
"""
from __future__ import annotations

import hashlib
import json
import re
import threading
import time
from dataclasses import asdict, dataclass
from typing import Any

from curl_cffi import requests

BASE = "https://www.vinted.fr"

# Profils navigateur de curl_cffi essayés dans l'ordre si Vinted refuse le premier.
# On n'ajoute aucun en-tête : ceux du profil restent cohérents avec son empreinte TLS.
PROFILS = ["chrome", "safari", "firefox"]

# Grandes catégories Vinted (paramètre catalog[]).
CATALOGUES = {"femme": 1904, "homme": 5}

TRIS = {
    "pertinence": "relevance",
    "recent": "newest_first",
    "prix_croissant": "price_low_to_high",
    "prix_decroissant": "price_high_to_low",
}

ETATS = {
    "New with tags": "Neuf avec étiquette",
    "New without tags": "Neuf sans étiquette",
    "Very good": "Très bon état",
    "Good": "Bon état",
    "Satisfactory": "Satisfaisant",
}

_RE_FLIGHT = re.compile(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)')
_MARQUEUR = '"items":{"items":'


class VintedErreur(Exception):
    pass


@dataclass
class Article:
    id: int
    titre: str
    prix: float
    prix_total: float
    devise: str
    url: str
    image: str
    marque: str | None = None
    taille: str | None = None
    etat: str | None = None
    couleur_dominante: str | None = None
    favoris: int = 0
    professionnel: bool = False
    requete: str = ""

    def dict(self) -> dict[str, Any]:
        return asdict(self)


def _montant(v: Any) -> float:
    if isinstance(v, dict):
        v = v.get("amount")
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _texte(v: Any) -> str | None:
    return v if isinstance(v, str) and v and v != "$undefined" else None


def convertir(entree: dict[str, Any], requete: str = "") -> Article | None:
    """Transforme une annonce telle que la page /catalog la décrit."""
    p = entree.get("productItem") or entree
    image = _texte(p.get("thumbnailUrl")) or next(iter(p.get("thumbnailUrls") or []), None)
    url = _texte(p.get("url"))
    if not (p.get("id") and _texte(p.get("title")) and image and url):
        return None
    if url.startswith("/"):
        url = BASE + url
    boite = p.get("itemBox") or {}
    seconde = _texte(boite.get("secondLine")) or ""
    taille, etat = None, seconde
    if " · " in seconde:
        taille, etat = seconde.split(" · ", 1)
    if taille == "One size":
        taille = "TU"
    prix = p.get("price") or {}
    return Article(
        id=int(p["id"]),
        titre=p["title"].strip(),
        prix=_montant(prix),
        prix_total=_montant(p.get("totalItemPrice")) or _montant(prix),
        devise=prix.get("currencyCode", "EUR") if isinstance(prix, dict) else "EUR",
        url=url,
        image=image,
        marque=_texte(boite.get("firstLine")),
        taille=taille,
        etat=ETATS.get(etat, etat) or None,
        couleur_dominante=_texte(p.get("dominantColor")),
        favoris=int(p.get("favouriteCount") or 0),
        professionnel=bool((p.get("user") or {}).get("isBusiness")),
        requete=requete,
    )


def extraire_annonces(html: str) -> list[dict[str, Any]]:
    """Retrouve la liste des annonces dans les données Next.js d'une page /catalog."""
    morceaux = _RE_FLIGHT.findall(html)
    if not morceaux:
        raise VintedErreur("Page Vinted sans données de rendu : la structure du site a changé")
    flux = "".join(json.loads(m) for m in morceaux)
    i = flux.find(_MARQUEUR)
    if i < 0:
        return []
    annonces, _ = json.JSONDecoder().raw_decode(flux, i + len(_MARQUEUR))
    return annonces if isinstance(annonces, list) else []


class VintedClient:
    def __init__(self, cache_ttl: int = 900, delai_min: float = 1.0):
        self.cache_ttl = cache_ttl
        self.delai_min = delai_min
        self.profil: str | None = None
        self._cache: dict[str, tuple[float, list[Article]]] = {}
        self._verrou = threading.Lock()
        self._dernier_appel = 0.0
        self._session = None
        self.stats = {"appels": 0, "cache": 0}

    # --- session -------------------------------------------------------------

    def _nouvelle_session(self):
        codes = []
        for profil in PROFILS:
            s = requests.Session(impersonate=profil)
            self._patienter()
            r = s.get(BASE + "/", timeout=20)
            codes.append(f"{profil} : {r.status_code}")
            if r.status_code == 200 and "access_token_web" in s.cookies.keys():
                self._session, self.profil = s, profil
                return s
        raise VintedErreur("Vinted refuse la session (" + ", ".join(codes) + "). Réessayer dans quelques minutes.")

    def _patienter(self):
        attente = self.delai_min - (time.monotonic() - self._dernier_appel)
        if attente > 0:
            time.sleep(attente)
        self._dernier_appel = time.monotonic()

    def _page(self, chemin: str, params: list[tuple[str, Any]]) -> str:
        code = None
        for tentative in range(3):
            s = self._session or self._nouvelle_session()
            self._patienter()
            r = s.get(BASE + chemin, params=params, timeout=25)
            code = r.status_code
            self.stats["appels"] += 1
            if code == 200:
                return r.text
            if code in (401, 403):
                self._session = None  # session expirée ou refusée : on en ouvre une autre
                continue
            if code == 429:
                time.sleep(3 * (tentative + 1))
                continue
            raise VintedErreur(f"{chemin} : HTTP {code}")
        raise VintedErreur(f"{chemin} : refusé après 3 tentatives (HTTP {code})")

    # --- recherche -----------------------------------------------------------

    def rechercher(
        self,
        texte: str,
        *,
        genre: str | None = None,
        prix_max: float | None = None,
        prix_min: float | None = None,
        tri: str = "pertinence",
        page: int = 1,
        limite: int | None = None,
    ) -> list[Article]:
        params: list[tuple[str, Any]] = [("search_text", texte), ("order", TRIS.get(tri, "relevance")), ("page", page)]
        if genre in CATALOGUES:
            params.append(("catalog[]", CATALOGUES[genre]))
        if prix_max:
            params.append(("price_to", int(prix_max)))
        if prix_min:
            params.append(("price_from", int(prix_min)))
        cle = hashlib.sha1(json.dumps(params).encode()).hexdigest()
        with self._verrou:
            en_cache = self._cache.get(cle)
            if en_cache and time.time() - en_cache[0] < self.cache_ttl:
                self.stats["cache"] += 1
                articles = en_cache[1]
            else:
                html = self._page("/catalog", params)
                articles = [a for a in (convertir(e, texte) for e in extraire_annonces(html)) if a]
                self._cache[cle] = (time.time(), articles)
        return articles[:limite] if limite else articles

    def vider_cache(self):
        with self._verrou:
            self._cache.clear()

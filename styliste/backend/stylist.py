"""Moteur de règles stylistiques.

À partir du profil d'une cliente (morphologie, tailles, styles, couleurs, budget,
saison, occasion), il compose une box : une liste d'emplacements (haut, bas, pièce
de dessus...), une requête Vinted par emplacement, puis il note chaque annonce
trouvée et garde la meilleure, avec des remplaçantes que la styliste peut choisir.

Le moteur ne fait aucun appel réseau lui-même : il reçoit une fonction de recherche,
ce qui permet de le tester avec de fausses annonces.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from typing import Any, Callable, Iterable

# ---------------------------------------------------------------------------
# Référentiels
# ---------------------------------------------------------------------------

STYLES = {
    "classique": "Classique",
    "casual": "Décontracté",
    "minimaliste": "Minimaliste",
    "boheme": "Bohème",
    "romantique": "Romantique",
    "rock": "Rock",
    "sportchic": "Sport chic",
    "chic": "Chic soirée",
}

OCCASIONS = {
    "quotidien": "Tous les jours",
    "travail": "Travail",
    "weekend": "Week-end",
    "soiree": "Soirée",
    "ceremonie": "Cérémonie",
}

SAISONS = {"hiver": "Automne-hiver", "ete": "Printemps-été"}

MORPHOLOGIES = {
    "femme": {
        "A": "A : hanches plus larges que les épaules",
        "V": "V : épaules plus larges que les hanches",
        "H": "H : épaules, taille et hanches alignées",
        "X": "X : taille marquée, épaules et hanches équilibrées",
        "O": "O : ventre et taille plus ronds",
    },
    "homme": {
        "V": "Triangle inversé : épaules larges",
        "H": "Rectangle : silhouette droite",
        "A": "Triangle : hanches plus larges que les épaules",
        "O": "Ovale : ventre plus rond",
    },
}

# Couleurs : mots qui les désignent dans les titres d'annonces, teinte de référence,
# et si elles sont neutres (vont avec tout).
COULEURS: dict[str, dict[str, Any]] = {
    "noir": {"mots": ["noir", "noire", "black"], "hex": "#1d1d1f", "neutre": True},
    "blanc": {"mots": ["blanc", "blanche", "white"], "hex": "#f5f5f2", "neutre": True},
    "ecru": {"mots": ["ecru", "creme", "ivoire", "beige", "sable"], "hex": "#e6dcc8", "neutre": True},
    "gris": {"mots": ["gris", "grise", "anthracite", "grey"], "hex": "#8e8e92", "neutre": True},
    "marine": {"mots": ["marine", "navy"], "hex": "#1f2f52", "neutre": True},
    "camel": {"mots": ["camel", "cognac", "caramel", "fauve"], "hex": "#b9864f", "neutre": True},
    "marron": {"mots": ["marron", "chocolat", "brun", "brown", "taupe"], "hex": "#5e3c2a", "neutre": True},
    "denim": {"mots": ["denim", "brut", "jean bleu", "delave"], "hex": "#4a6a93", "neutre": True},
    "kaki": {"mots": ["kaki", "olive", "militaire"], "hex": "#6b6b3f", "neutre": False},
    "bordeaux": {"mots": ["bordeaux", "lie de vin", "prune"], "hex": "#6e1f2e", "neutre": False},
    "rouge": {"mots": ["rouge", "red"], "hex": "#c8282e", "neutre": False},
    "rose": {"mots": ["rose", "pink", "poudre"], "hex": "#e7b6b4", "neutre": False},
    "terracotta": {"mots": ["terracotta", "rouille", "brique", "orange"], "hex": "#c0603e", "neutre": False},
    "moutarde": {"mots": ["moutarde", "jaune", "ocre"], "hex": "#d1a13a", "neutre": False},
    "vert": {"mots": ["vert", "verte", "sapin", "emeraude", "green"], "hex": "#23513f", "neutre": False},
    "bleu": {"mots": ["bleu", "bleue", "ciel", "azur", "blue"], "hex": "#5b8fc9", "neutre": False},
    "violet": {"mots": ["violet", "violette", "lilas", "mauve", "lavande"], "hex": "#8a6aa8", "neutre": False},
}

ACCORDS = {
    frozenset(p) for p in [
        ("bordeaux", "rose"), ("vert", "moutarde"), ("terracotta", "moutarde"), ("kaki", "terracotta"),
        ("bleu", "rose"), ("vert", "rose"), ("rouge", "bleu"), ("kaki", "moutarde"), ("bordeaux", "vert"),
        ("violet", "vert"), ("terracotta", "bleu"),
    ]
}

# Pièces par style : (emplacement, requête Vinted, genre ou None pour les deux, saison ou None).
PIECES: dict[str, list[tuple[str, str, str | None, str | None]]] = {
    "classique": [
        ("haut", "chemise", None, None), ("haut", "blouse col lavallière", "femme", None),
        ("maille", "pull col rond laine", None, "hiver"), ("maille", "pull fin", None, None),
        ("bas", "pantalon tailleur", None, None), ("bas", "jupe midi", "femme", None), ("bas", "chino", "homme", None),
        ("dessus", "blazer", None, None), ("dessus", "trench", None, None), ("dessus", "manteau laine", None, "hiver"),
        ("robe", "robe chemise", "femme", None),
        ("chaussures", "mocassins cuir", None, None), ("chaussures", "derbies cuir", "homme", None),
        ("accessoire", "foulard soie", "femme", None), ("accessoire", "ceinture cuir", None, None),
    ],
    "casual": [
        ("haut", "t-shirt coton", None, None), ("haut", "chemise en jean", None, None),
        ("maille", "sweat", None, None), ("maille", "pull col rond", None, "hiver"),
        ("bas", "jean droit", None, None), ("bas", "jean mom", "femme", None),
        ("dessus", "veste en jean", None, "ete"), ("dessus", "parka", None, "hiver"),
        ("robe", "robe chemise", "femme", "ete"),
        ("chaussures", "baskets blanches", None, None),
        ("accessoire", "sac cabas", "femme", None), ("accessoire", "casquette", "homme", None),
    ],
    "minimaliste": [
        ("haut", "t-shirt blanc", None, None), ("haut", "chemise blanche", None, None),
        ("maille", "pull col roulé", None, "hiver"), ("maille", "pull cachemire", None, "hiver"),
        ("bas", "pantalon large", "femme", None), ("bas", "pantalon droit", None, None),
        ("dessus", "manteau long", None, "hiver"), ("dessus", "blazer oversize", None, None),
        ("robe", "robe pull", "femme", "hiver"), ("robe", "robe longue unie", "femme", "ete"),
        ("chaussures", "bottines cuir", None, "hiver"), ("chaussures", "sandales cuir", "femme", "ete"),
        ("accessoire", "sac cuir", "femme", None),
    ],
    "boheme": [
        ("haut", "blouse brodée", "femme", None), ("haut", "chemise lin", None, "ete"),
        ("maille", "gilet long maille", None, "hiver"), ("maille", "pull crochet", "femme", None),
        ("bas", "jupe longue fleurie", "femme", None), ("bas", "pantalon fluide", "femme", "ete"), ("bas", "pantalon lin", "homme", "ete"),
        ("dessus", "kimono", "femme", "ete"), ("dessus", "veste daim", None, None),
        ("robe", "robe longue fleurie", "femme", None),
        ("chaussures", "bottes cuir", "femme", "hiver"), ("chaussures", "sandales cuir", None, "ete"),
        ("accessoire", "sac franges", "femme", None), ("accessoire", "chapeau", None, "ete"),
    ],
    "romantique": [
        ("haut", "blouse volants", "femme", None), ("haut", "top dentelle", "femme", None),
        ("maille", "gilet court", "femme", None),
        ("bas", "jupe plissée", "femme", None), ("bas", "jupe midi satin", "femme", None),
        ("dessus", "veste en tweed", "femme", None),
        ("robe", "robe fleurie", "femme", None), ("robe", "robe portefeuille", "femme", None),
        ("chaussures", "ballerines", "femme", None), ("chaussures", "babies", "femme", None),
        ("accessoire", "sac perles", "femme", None),
    ],
    "rock": [
        ("haut", "t-shirt imprimé", None, None), ("haut", "chemise noire", None, None),
        ("maille", "pull noir", None, "hiver"),
        ("bas", "jean noir slim", None, None), ("bas", "jupe cuir", "femme", None),
        ("dessus", "perfecto cuir", None, None), ("dessus", "blouson cuir", None, None),
        ("robe", "robe noire courte", "femme", None),
        ("chaussures", "bottines", None, None), ("chaussures", "boots", "homme", None),
        ("accessoire", "ceinture cloutée", None, None),
    ],
    "sportchic": [
        ("haut", "polo", None, None), ("haut", "t-shirt col rond", None, None),
        ("maille", "sweat col rond", None, None), ("maille", "pull zippé", None, "hiver"),
        ("bas", "pantalon jogging chic", None, None), ("bas", "chino", None, None),
        ("dessus", "veste matelassée", None, None), ("dessus", "doudoune sans manches", None, "hiver"),
        ("robe", "robe sweat", "femme", None),
        ("chaussures", "baskets cuir", None, None),
        ("accessoire", "sac banane", None, None),
    ],
    "chic": [
        ("haut", "top satin", "femme", None), ("haut", "chemise soie", None, None),
        ("maille", "pull cachemire", None, "hiver"),
        ("bas", "pantalon palazzo", "femme", None), ("bas", "pantalon costume", "homme", None),
        ("dessus", "blazer cintré", None, None), ("dessus", "manteau long laine", None, "hiver"),
        ("robe", "robe satin", "femme", None), ("robe", "petite robe noire", "femme", None),
        ("chaussures", "escarpins", "femme", None), ("chaussures", "richelieu", "homme", None),
        ("accessoire", "pochette soirée", "femme", None), ("accessoire", "cravate soie", "homme", None),
    ],
}

# Occasions -> styles qui les servent le mieux.
OCCASION_STYLES = {
    "travail": ["classique", "minimaliste", "chic"],
    "soiree": ["chic", "rock", "romantique"],
    "ceremonie": ["chic", "romantique", "classique"],
    "weekend": ["casual", "sportchic", "boheme"],
    "quotidien": [],
}

# Règles de morphologie : mots à privilégier et à éviter dans les titres, par emplacement.
# "*" vaut pour tous les emplacements.
REGLES_MORPHO: dict[str, dict[str, dict[str, list[str]]]] = {
    "A": {
        "favoriser": {"haut": ["col v", "col bateau", "epaulette", "manches bouffantes", "volant", "raye"],
                      "bas": ["taille haute", "evase", "bootcut", "flare", "droit", "wide", "large", "trapeze", "fonce"],
                      "robe": ["trapeze", "evasee", "portefeuille", "cintree"],
                      "dessus": ["court", "cintre", "epaulette"]},
        "eviter": {"bas": ["slim", "skinny", "moulant", "legging", "cargo", "poches laterales"],
                   "robe": ["moulante", "fourreau"]},
        "conseil": "Équilibrer les hanches : du volume et de la lumière en haut, des bas foncés et évasés.",
    },
    "V": {
        "favoriser": {"haut": ["col v", "fluide", "uni", "fonce"],
                      "bas": ["large", "wide", "palazzo", "evase", "cargo", "imprime", "clair", "plissee"],
                      "robe": ["evasee", "patineuse", "col v"],
                      "dessus": ["long", "fluide"]},
        "eviter": {"haut": ["epaulette", "col bateau", "manches bouffantes", "volant"],
                   "dessus": ["epaulette"]},
        "conseil": "Adoucir les épaules et donner du volume aux hanches : hauts sobres, bas amples ou imprimés.",
    },
    "H": {
        "favoriser": {"haut": ["cintre", "peplum", "noue", "cache-coeur"],
                      "bas": ["taille haute", "plissee", "patineuse", "paperbag"],
                      "robe": ["ceinturee", "portefeuille", "cache-coeur"],
                      "dessus": ["ceinture", "cintre", "trench"],
                      "accessoire": ["ceinture"]},
        "eviter": {"robe": ["droite", "sac", "tube"]},
        "conseil": "Créer une taille : ceintures, portefeuilles et pièces qui se nouent.",
    },
    "X": {
        "favoriser": {"haut": ["cintre", "cache-coeur", "col v", "ajuste"],
                      "bas": ["taille haute", "crayon", "droit"],
                      "robe": ["portefeuille", "cintree", "ceinturee", "fourreau"],
                      "dessus": ["cintre", "ceinture"]},
        "eviter": {"*": ["oversize", "boxy", "sac"]},
        "conseil": "Suivre la taille sans la cacher : coupes cintrées et portefeuilles.",
    },
    "O": {
        "favoriser": {"haut": ["col v", "fluide", "tunique", "long"],
                      "bas": ["droit", "taille mi-haute", "fluide", "fonce"],
                      "robe": ["empire", "trapeze", "fluide", "chemise"],
                      "dessus": ["long", "ouvert", "droit"]},
        "eviter": {"haut": ["crop", "court", "moulant", "ceinture"],
                   "robe": ["moulante", "ceinturee"], "bas": ["taille basse", "legging"]},
        "conseil": "Allonger la silhouette : verticales, cols en V, matières fluides, pas de ceinture sur le ventre.",
    },
}

# Emplacements d'une box, par saison.
GABARITS = {
    "hiver": ["haut", "maille", "bas", "dessus", "accessoire"],
    "ete": ["haut", "haut", "bas", "robe", "accessoire"],
}

LIBELLES_EMPLACEMENTS = {
    "haut": "Haut", "maille": "Maille", "bas": "Bas", "robe": "Robe",
    "dessus": "Pièce de dessus", "chaussures": "Chaussures", "accessoire": "Accessoire",
}

# Mots qui trahissent une autre pièce que celle de l'emplacement.
HORS_EMPLACEMENT = {
    "haut": ["robe", "jupe", "combinaison", "pantalon", "short", "manteau", "lot "],
    "maille": ["robe", "jupe", "pantalon", "lot "],
    "bas": ["robe", "veste", "chemise", "blouse", "pull", "lot "],
    "robe": ["lot "],
    "dessus": ["robe", "jupe", "pantalon", "lot "],
    "chaussures": ["lot ", "chaussettes", "semelles"],
    "accessoire": ["lot "],
}

# Mots dont l'un doit figurer dans le titre (une « robe pull » cherchée ne doit pas
# ramener un pull).
REQUIS_EMPLACEMENT = {"robe": ["robe", "combinaison", "combi"]}

# Part du budget de la box allouée à chaque emplacement (normalisée ensuite).
POIDS_BUDGET = {"haut": 1.0, "maille": 1.3, "bas": 1.3, "robe": 1.6, "dessus": 2.2, "chaussures": 1.6, "accessoire": 0.7}

ETATS_RANG = {"Neuf avec étiquette": 4, "Neuf sans étiquette": 3, "Très bon état": 2, "Bon état": 1, "Satisfaisant": 0}

# Correspondance des tailles françaises en chiffres et en lettres.
TAILLES_FR = {"32": "XXS", "34": "XS", "36": "S", "38": "M", "40": "L", "42": "XL", "44": "XXL", "46": "3XL", "48": "4XL"}
TAILLES_H = {"44": "XS", "46": "S", "48": "M", "50": "L", "52": "XL", "54": "XXL", "56": "3XL"}


def normaliser(texte: str | None) -> str:
    if not texte:
        return ""
    t = unicodedata.normalize("NFD", texte.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 /-]", " ", t)).strip()


def _contient(titre: str, mot: str) -> bool:
    return re.search(rf"(^|\W){re.escape(mot)}", titre) is not None


# ---------------------------------------------------------------------------
# Profil
# ---------------------------------------------------------------------------

@dataclass
class Profil:
    nom: str
    genre: str = "femme"
    morphologie: str | None = None
    taille_haut: str | None = "M"
    taille_bas: str | None = "38"
    styles: list[str] = field(default_factory=lambda: ["casual"])
    couleurs_aimees: list[str] = field(default_factory=list)
    couleurs_evitees: list[str] = field(default_factory=list)
    mots_evites: list[str] = field(default_factory=list)
    marques_aimees: list[str] = field(default_factory=list)
    budget_box: float = 120.0
    etat_minimum: str = "Bon état"
    tailles_strictes: bool = True
    pointure: str | None = None
    occasions: list[str] = field(default_factory=list)
    tendances_aimees: list[str] = field(default_factory=list)
    tendances_rejetees: list[str] = field(default_factory=list)
    annonces_rejetees: list[int] = field(default_factory=list)

    @classmethod
    def depuis(cls, d: dict[str, Any]) -> "Profil":
        champs = {k: v for k, v in d.items() if k in cls.__dataclass_fields__}
        return cls(**champs)


@dataclass
class Demande:
    saison: str = "hiver"
    occasion: str = "quotidien"
    emplacements: list[str] | None = None
    budget: float | None = None
    exclure: list[int] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Tailles et couleurs
# ---------------------------------------------------------------------------

def equivalents_taille(taille: str | None, genre: str = "femme") -> set[str]:
    """Toutes les écritures d'une même taille : 'M', '38', 'M / 38', 'T2'..."""
    if not taille:
        return set()
    t = normaliser(taille).upper().replace(" ", "")
    out = {t}
    table = TAILLES_FR if genre == "femme" else {**TAILLES_FR, **TAILLES_H}
    for chiffre, lettre in table.items():
        if t == chiffre:
            out.add(lettre)
        if t == lettre:
            out.add(chiffre)
    return out


def taille_compatible(taille_annonce: str | None, voulue: str | None, genre: str) -> bool | None:
    """True si l'annonce est à la bonne taille, False sinon, None si on ne sait pas.

    Une taille unique sur un vêtement ne dit rien de l'allure : on la traite comme
    inconnue (les accessoires n'ont pas de taille voulue et ne passent pas ici)."""
    if not voulue:
        return None
    if not taille_annonce:
        return None
    t = taille_annonce.upper().replace(" ", "")
    if t in ("TU", "ONESIZE", "TAILLEUNIQUE"):
        return None
    voulus = equivalents_taille(voulue, genre)
    # "EU 40", "FR40", "T40", "L / 40 / 12" : on garde chaque écriture sans préfixe.
    morceaux = {re.sub(r"^(EU|FR|T)(?=\d)", "", m) for m in re.split(r"[/|,()]", t) if m}
    # Tailles jean type W28 : on ne sait pas convertir de façon fiable.
    if any(m.startswith("W") for m in morceaux):
        return None
    return bool(morceaux & voulus)


def pointure_compatible(taille_annonce: str | None, pointure: str | None) -> bool | None:
    """Compare une pointure : '38', 'EU 38', '38,5' ; demi-pointure tolérée."""
    if not pointure or not taille_annonce:
        return None
    try:
        voulue = float(str(pointure).replace(",", "."))
    except ValueError:
        return None
    nombres = [float(n.replace(",", ".")) for n in re.findall(r"\d+(?:[.,]5)?", taille_annonce)]
    nombres = [n for n in nombres if 15 <= n <= 50]
    if not nombres:
        return None
    return any(abs(n - voulue) <= 0.5 for n in nombres)


def couleurs_du_titre(titre_norm: str) -> list[str]:
    trouvees = []
    for nom, c in COULEURS.items():
        if any(_contient(titre_norm, normaliser(m)) for m in c["mots"]):
            trouvees.append(nom)
    return trouvees


def _rgb(hex_: str) -> tuple[int, int, int]:
    h = hex_.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def couleur_proche(hex_: str | None) -> str | None:
    """Couleur du référentiel la plus proche d'une teinte de photo."""
    if not hex_ or not re.fullmatch(r"#?[0-9a-fA-F]{6}", hex_):
        return None
    r, g, b = _rgb(hex_)
    meilleure, dist = None, 1e9
    for nom, c in COULEURS.items():
        r2, g2, b2 = _rgb(c["hex"])
        # Distance pondérée simple, proche de la perception.
        d = 2 * (r - r2) ** 2 + 4 * (g - g2) ** 2 + 3 * (b - b2) ** 2
        if d < dist:
            meilleure, dist = nom, d
    return meilleure


def couleurs_accordees(a: str, b: str) -> bool:
    if a == b:
        return True
    if COULEURS[a]["neutre"] or COULEURS[b]["neutre"]:
        return True
    return frozenset((a, b)) in ACCORDS


# ---------------------------------------------------------------------------
# Plan de la box
# ---------------------------------------------------------------------------

@dataclass
class Emplacement:
    cle: str
    requete: str
    style: str
    budget: float
    taille: str | None
    couleur: str | None = None


def _styles_effectifs(profil: Profil, demande: Demande) -> list[str]:
    styles = [s for s in profil.styles if s in STYLES] or ["casual"]
    for s in OCCASION_STYLES.get(demande.occasion, []):
        if s in styles:
            # On met en tête le style de la cliente qui sert l'occasion.
            styles.remove(s)
            styles.insert(0, s)
            break
    else:
        extra = OCCASION_STYLES.get(demande.occasion, [])
        if extra and extra[0] not in styles:
            styles.append(extra[0])
    return styles


def planifier(profil: Profil, demande: Demande) -> list[Emplacement]:
    """Choisit les emplacements de la box et la requête Vinted de chacun."""
    cles = list(demande.emplacements or GABARITS.get(demande.saison, GABARITS["hiver"]))
    if profil.genre == "homme":
        cles = ["maille" if c == "robe" else c for c in cles]
    styles = _styles_effectifs(profil, demande)
    budget_total = demande.budget or profil.budget_box
    poids = sum(POIDS_BUDGET[c] for c in cles)
    couleurs = [c for c in profil.couleurs_aimees if c in COULEURS and c not in profil.couleurs_evitees]
    deja: set[str] = set()
    plan = []
    for i, cle in enumerate(cles):
        candidates = []
        for rang, s in enumerate(styles):
            for (emp, req, genre, saison) in PIECES.get(s, []):
                if emp != cle or (genre and genre != profil.genre) or (saison and saison != demande.saison):
                    continue
                if any(_contient(normaliser(req), normaliser(m)) for m in profil.mots_evites):
                    continue
                candidates.append((rang, s, req))
        if not candidates:
            candidates = [(9, styles[0], LIBELLES_EMPLACEMENTS[cle].lower())]
        # On alterne les styles d'un emplacement à l'autre et on évite les doublons.
        candidates.sort(key=lambda c: (c[2] in deja, (c[0] - i) % max(1, len(styles)), c[0]))
        _, style, req = candidates[0]
        deja.add(req)
        couleur = None
        if couleurs and cle not in ("bas",):
            couleur = couleurs[i % len(couleurs)]
        taille = _taille_pour(profil, cle)
        plan.append(Emplacement(cle, req, style, round(budget_total * POIDS_BUDGET[cle] / poids, 2), taille, couleur))
    return plan


def requete_vinted(e: Emplacement) -> str:
    return f"{e.requete} {e.couleur}" if e.couleur else e.requete


# ---------------------------------------------------------------------------
# Notation d'une annonce
# ---------------------------------------------------------------------------

def noter(annonce: dict[str, Any], profil: Profil, e: Emplacement, demande: Demande) -> dict[str, Any]:
    """Renvoie {'score', 'raisons', 'exclu'} pour une annonce Vinted."""
    titre = normaliser(annonce.get("titre"))
    raisons: list[str] = []
    exclu = None
    score = 0.0

    if annonce.get("id") in demande.exclure:
        exclu = "Déjà proposée ou écartée"

    # Une annonce d'un autre type de pièce que l'emplacement (une robe chemise
    # proposée comme haut, par exemple) est écartée.
    for m in HORS_EMPLACEMENT.get(e.cle, []):
        if _contient(titre, m):
            exclu = exclu or f"Pas un {LIBELLES_EMPLACEMENTS[e.cle].lower()} ({m})"
            break
    requis = REQUIS_EMPLACEMENT.get(e.cle)
    if requis and not any(_contient(titre, m) for m in requis):
        exclu = exclu or f"Pas une {LIBELLES_EMPLACEMENTS[e.cle].lower()}"

    for m in profil.mots_evites:
        if m and _contient(titre, normaliser(m)):
            exclu = exclu or f"Contient « {m} »"

    couleurs = couleurs_du_titre(titre)
    teinte = couleur_proche(annonce.get("couleur_dominante"))
    evitees = [c for c in couleurs if c in profil.couleurs_evitees]
    if evitees:
        exclu = exclu or f"Couleur évitée ({evitees[0]})"
    aimees = [c for c in couleurs if c in profil.couleurs_aimees]
    if aimees:
        score += 2.5
        raisons.append(f"Couleur aimée : {aimees[0]}")
    elif e.couleur and teinte == e.couleur:
        score += 1.0
        raisons.append(f"Teinte proche du {e.couleur}")
    elif not couleurs and teinte in profil.couleurs_evitees:
        score -= 1.5

    if e.cle == "chaussures":
        compat = pointure_compatible(annonce.get("taille"), e.taille)
    else:
        compat = taille_compatible(annonce.get("taille"), e.taille, profil.genre)
    if compat is True:
        score += 3
        raisons.append(f"Taille {annonce.get('taille')} : la sienne")
    elif compat is False:
        if profil.tailles_strictes:
            exclu = exclu or f"Taille {annonce.get('taille')} au lieu de {e.taille}"
        score -= 4
    else:
        score -= 0.5

    prix = float(annonce.get("prix_total") or annonce.get("prix") or 0)
    if prix <= 0:
        exclu = exclu or "Prix manquant"
    elif prix > e.budget * 1.25:
        exclu = exclu or f"Trop cher ({prix:.0f} € pour {e.budget:.0f} €)"
    elif prix > e.budget:
        score -= 1.5
        raisons.append("Un peu au-dessus du budget")
    else:
        # Ni la pièce la moins chère ni la plus chère : autour de 70 % du budget de
        # l'emplacement, on a en général une meilleure qualité sans gaspiller.
        r = prix / max(e.budget, 1)
        score += 1.0 - abs(r - 0.7) * 1.4

    etat = annonce.get("etat")
    rang = ETATS_RANG.get(etat or "", 1)
    if rang < ETATS_RANG.get(profil.etat_minimum, 0):
        exclu = exclu or f"État insuffisant ({etat})"
    score += rang * 0.5
    if rang >= 3:
        raisons.append(etat)

    marque = normaliser(annonce.get("marque"))
    if marque and any(normaliser(m) == marque for m in profil.marques_aimees):
        score += 2
        raisons.append(f"Marque aimée : {annonce.get('marque')}")

    # Pertinence : les mots de la requête retrouvés dans le titre.
    mots = [m for m in normaliser(e.requete).split() if len(m) > 2]
    trouves = sum(1 for m in mots if m in titre)
    score += 2 * trouves / max(1, len(mots))
    if mots and trouves == 0:
        score -= 2

    regle = REGLES_MORPHO.get(profil.morphologie or "")
    if regle:
        cles = (e.cle, "*", "haut" if e.cle == "maille" else e.cle)
        for m in {m for k in cles for m in regle["favoriser"].get(k, [])}:
            if _contient(titre, m):
                score += 1.5
                raisons.append(f"Flatteur pour une silhouette {profil.morphologie} ({m})")
                break
        for m in {m for k in cles for m in regle["eviter"].get(k, [])}:
            if _contient(titre, m):
                score -= 3
                raisons.append(f"Peu flatteur en {profil.morphologie} ({m})")
                break

    favoris = int(annonce.get("favoris") or 0)
    score += min(favoris, 40) / 40

    return {"score": round(score, 2), "raisons": raisons, "exclu": exclu, "couleurs": couleurs or ([teinte] if teinte else [])}


def _couleur_principale(choix: dict[str, Any]) -> str | None:
    c = choix.get("couleurs") or []
    return c[0] if c else None


def harmonie(choisis: Iterable[dict[str, Any]], candidat: dict[str, Any]) -> float:
    c = _couleur_principale(candidat)
    autres = [x for x in (_couleur_principale(ch) for ch in choisis) if x]
    if not c or not autres:
        return 0.0
    ok = sum(1 for a in autres if couleurs_accordees(a, c))
    return 1.5 * ok / len(autres) - 0.75


# ---------------------------------------------------------------------------
# Composition
# ---------------------------------------------------------------------------

Recherche = Callable[..., list[dict[str, Any]]]


def chercher_emplacement(chercher: Recherche, profil: Profil, e: Emplacement, demande: Demande) -> list[dict[str, Any]]:
    """Annonces notées d'un emplacement, meilleures d'abord, exclues à la fin."""
    requetes = [requete_vinted(e)]
    if e.couleur:
        requetes.append(e.requete)  # repli sans couleur si trop peu de résultats
    vus: dict[int, dict[str, Any]] = {}
    for q in requetes:
        # Plancher de prix : sous 25 % du budget, ce sont surtout des pièces fatiguées.
        prix_min = round(e.budget * 0.25) if e.budget >= 20 else None
        for a in chercher(q, genre=profil.genre, prix_max=e.budget * 1.25, prix_min=prix_min):
            if a["id"] not in vus:
                vus[a["id"]] = {**a, **noter(a, profil, e, demande)}
        if sum(1 for v in vus.values() if not v["exclu"]) >= 6:
            break
    return sorted(vus.values(), key=lambda a: (a["exclu"] is not None, -a["score"]))


def composer_box(chercher: Recherche, profil: Profil, demande: Demande, nb_alternatives: int = 4) -> dict[str, Any]:
    plan = planifier(profil, demande)
    emplacements = []
    choisis: list[dict[str, Any]] = []
    exclus_ids = set(demande.exclure)
    for e in plan:
        annonces = chercher_emplacement(chercher, profil, e, demande)
        valides = [a for a in annonces if not a["exclu"] and a["id"] not in exclus_ids]
        for a in valides:
            a["score_box"] = round(a["score"] + harmonie(choisis, a), 2)
        valides.sort(key=lambda a: -a["score_box"])
        choix = valides[0] if valides else None
        if choix:
            choisis.append(choix)
            exclus_ids.add(choix["id"])
        emplacements.append({
            "cle": e.cle,
            "libelle": LIBELLES_EMPLACEMENTS[e.cle],
            "requete": requete_vinted(e),
            "style": e.style,
            "budget": e.budget,
            "taille": e.taille,
            "choix": choix,
            "alternatives": valides[1:1 + nb_alternatives],
            "nb_trouves": len(annonces),
            "nb_exclus": len(annonces) - len(valides),
            "motifs_exclusion": _motifs(annonces),
        })
    total = round(sum(c["prix_total"] for c in choisis), 2)
    regle = REGLES_MORPHO.get(profil.morphologie or "")
    return {
        "emplacements": emplacements,
        "total": total,
        "budget": demande.budget or profil.budget_box,
        "conseil_morpho": regle["conseil"] if regle else None,
        "note": rediger_note(profil, demande, choisis),
    }


def _motifs(annonces: list[dict[str, Any]]) -> dict[str, int]:
    out: dict[str, int] = {}
    for a in annonces:
        if a["exclu"]:
            cle = a["exclu"].split(" (")[0].split(" au lieu")[0]
            out[cle] = out.get(cle, 0) + 1
    return dict(sorted(out.items(), key=lambda kv: -kv[1]))


def rediger_note(profil: Profil, demande: Demande, choisis: list[dict[str, Any]]) -> str:
    prenom = profil.nom.split()[0] if profil.nom else ""
    lignes = [f"Bonjour {prenom}," if prenom else "Bonjour,"]
    styles = [STYLES[s].lower() for s in profil.styles if s in STYLES]
    occ = OCCASIONS.get(demande.occasion, "").lower()
    intro = "J'ai composé cette sélection"
    if styles:
        intro += f" autour de ton style {' et '.join(styles[:2])}"
    if demande.occasion != "quotidien" and occ:
        intro += f", pensée pour : {occ}"
    lignes.append(intro + ".")
    regle = REGLES_MORPHO.get(profil.morphologie or "")
    if regle:
        lignes.append(regle["conseil"])
    if len(choisis) >= 2:
        a, b = choisis[0], choisis[1]
        lignes.append(f"À essayer ensemble : « {a['titre']} » avec « {b['titre']} ».")
    lignes.append("Ce sont des pièces de seconde main : chacune est unique. Dis-moi ce qui te plaît ou pas, j'affinerai la prochaine sélection.")
    return "\n".join(lignes)


def rechercher_pour(chercher: Recherche, profil: Profil, texte: str, emplacement: str = "haut",
                    budget: float | None = None, exclure: Iterable[int] = ()) -> list[dict[str, Any]]:
    """Recherche libre de la styliste, notée pour une cliente."""
    taille = _taille_pour(profil, emplacement)
    e = Emplacement(emplacement, texte, "", budget or profil.budget_box, taille)
    d = Demande(exclure=list(exclure))
    return chercher_emplacement(chercher, profil, e, d)


# ---------------------------------------------------------------------------
# Tenues tendances (parcours client)
# ---------------------------------------------------------------------------

from . import tendances as T  # noqa: E402


def classer_tendances(profil: Profil, saison: str, occasion: str | None = None) -> list[dict[str, Any]]:
    """Tendances de la saison, des plus proches du profil aux plus lointaines."""
    out = []
    for t in T.TENDANCES:
        if saison not in t["saisons"] or not T.pour_genre(t, profil.genre):
            continue
        if t["id"] in profil.tendances_rejetees:
            continue
        raisons = []
        communs = [s for s in t["styles"] if s in profil.styles]
        score = 3.0 * len(communs) + (1.5 if communs and communs[0] == t["styles"][0] else 0)
        score += 2.0 * len(communs) / len(t["styles"])  # tendance entièrement dans son style
        if communs:
            raisons.append("Ton style " + " et ".join(STYLES[s].lower() for s in communs[:2]))
        if t["id"] in profil.tendances_aimees:
            score += 4
            raisons.append("Tu l'as aimée dans le questionnaire")
        aimees = [c for c in t["palette"] if c in profil.couleurs_aimees]
        evitees = [c for c in t["palette"] if c in profil.couleurs_evitees]
        score += 1.2 * len(aimees) - 2.5 * len(evitees)
        if aimees:
            raisons.append("Tes couleurs : " + ", ".join(aimees[:2]))
        occ = t.get("occasions", [])
        if occasion and occasion in occ:
            score += 8
            raisons.append("Pour " + OCCASIONS.get(occasion, occasion).lower())
        elif occ and occasion not in occ:
            score -= 3
        elif occasion and set(t["styles"]) & set(OCCASION_STYLES.get(occasion, [])):
            score += 2
        out.append({**T.public(t, profil.genre), "score": round(score, 2), "raisons": raisons})
    return sorted(out, key=lambda x: -x["score"])


def _taille_pour(profil: Profil, cle: str) -> str | None:
    if cle == "bas":
        return profil.taille_bas
    if cle == "chaussures":
        return profil.pointure
    if cle == "accessoire":
        return None
    return profil.taille_haut


def composer_tenue(chercher: Recherche, profil: Profil, tendance_id: str, budget: float | None = None,
                   exclure: Iterable[int] = (), variante: int = 0, nb_alternatives: int = 6) -> dict[str, Any]:
    """Remplit une tendance avec des annonces : une pièce par emplacement, assorties."""
    t = T.PAR_ID[tendance_id]
    pieces = T.pour_genre(t, profil.genre)
    budget = budget or profil.budget_box
    poids = sum(POIDS_BUDGET[c] for c, _ in pieces)
    exclus = set(exclure) | set(profil.annonces_rejetees)
    demande = Demande(exclure=list(exclus))
    choisis: list[dict[str, Any]] = []
    sortie = []
    for i, (cle, requetes) in enumerate(pieces):
        possibles = [q for q in requetes if not any(_contient(normaliser(q), normaliser(m)) for m in profil.mots_evites)] or requetes
        depart = (variante + i) % len(possibles)
        # On commence par la requête de la variante ; si elle ne donne rien de
        # portable, on essaie les autres pièces possibles de la tendance.
        for k in range(len(possibles)):
            req = possibles[(depart + k) % len(possibles)]
            e = Emplacement(cle, req, t["styles"][0], round(budget * POIDS_BUDGET[cle] / poids, 2), _taille_pour(profil, cle))
            annonces = chercher_emplacement(chercher, profil, e, demande)
            valides = [a for a in annonces if not a["exclu"] and a["id"] not in exclus]
            if valides:
                break
        for a in valides:
            bonus = 1.0 if any(c in t["palette"] for c in a.get("couleurs") or []) else 0.0
            a["score_box"] = round(a["score"] + bonus + harmonie(choisis, a), 2)
        valides.sort(key=lambda a: -a["score_box"])
        choix = valides[0] if valides else None
        if choix:
            choisis.append(choix)
            exclus.add(choix["id"])
        sortie.append({
            "cle": cle, "libelle": LIBELLES_EMPLACEMENTS[cle], "requete": req, "budget": e.budget, "taille": e.taille,
            "choix": choix, "alternatives": valides[1:1 + nb_alternatives],
            "nb_trouves": len(annonces), "motifs_exclusion": _motifs(annonces),
        })
    regle = REGLES_MORPHO.get(profil.morphologie or "")
    return {
        "tendance": T.public(t, profil.genre),
        "pieces": sortie,
        "total": round(sum(c["prix_total"] for c in choisis), 2),
        "budget": budget,
        "conseil": conseil_tenue(profil, t, choisis, regle),
    }


def conseil_tenue(profil: Profil, t: dict[str, Any], choisis: list[dict[str, Any]], regle: dict[str, Any] | None) -> str:
    lignes = [t["accroche"]]
    if regle:
        lignes.append(regle["conseil"])
    neutres = [c for c in t["palette"] if COULEURS.get(c, {}).get("neutre")]
    if neutres:
        lignes.append(f"Base de la tenue : {', '.join(neutres[:3])}. Une seule pièce forte à la fois.")
    return " ".join(lignes)

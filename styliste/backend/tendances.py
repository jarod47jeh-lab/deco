"""Tendances : des tenues complètes, prêtes à être remplies avec des annonces Vinted.

Chaque tendance décrit une silhouette (une pièce par emplacement, avec plusieurs
requêtes possibles), la palette qui la tient, les styles auxquels elle parle et la
saison où elle se porte. C'est une sélection éditoriale : on l'enrichit ici, sans
toucher au moteur.

Format d'une pièce : (emplacement, [requêtes Vinted possibles]).
"""
from __future__ import annotations

from typing import Any

TENDANCES: list[dict[str, Any]] = [
    {
        "id": "bordeaux",
        "nom": "Tout bordeaux",
        "accroche": "Le rouge profond du vin, en ton sur ton ou réchauffé de marron.",
        "styles": ["classique", "chic", "minimaliste"],
        "saisons": ["hiver"],
        "palette": ["bordeaux", "marron", "ecru"],
        "pieces": {
            "femme": [("maille", ["pull bordeaux", "pull col roulé bordeaux"]), ("bas", ["jupe midi bordeaux", "pantalon large bordeaux"]),
                      ("dessus", ["manteau long marron", "trench marron"]), ("chaussures", ["bottes cuir marron", "bottines bordeaux"]),
                      ("accessoire", ["sac cuir bordeaux", "sac cuir marron"])],
            "homme": [("maille", ["pull bordeaux laine"]), ("bas", ["pantalon velours marron", "chino marron"]),
                      ("dessus", ["manteau laine marron", "veste velours bordeaux"]), ("chaussures", ["boots cuir marron"]),
                      ("accessoire", ["écharpe bordeaux"])],
        },
    },
    {
        "id": "quiet-luxury",
        "nom": "Luxe discret",
        "accroche": "Belles matières, coupes nettes, aucune marque visible : camel, écru et gris.",
        "styles": ["minimaliste", "classique", "chic"],
        "saisons": ["hiver", "ete"],
        "palette": ["camel", "ecru", "gris", "blanc"],
        "pieces": {
            "femme": [("maille", ["pull cachemire", "pull col roulé laine"]), ("bas", ["pantalon tailleur large", "pantalon à pinces"]),
                      ("dessus", ["manteau camel laine", "blazer oversize beige"]), ("chaussures", ["mocassins cuir", "bottines cuir noir"]),
                      ("accessoire", ["sac cuir camel", "ceinture cuir"])],
            "homme": [("maille", ["pull cachemire", "pull col roulé laine"]), ("bas", ["pantalon à pinces laine", "pantalon tailleur gris"]),
                      ("dessus", ["manteau laine camel", "manteau long gris"]), ("chaussures", ["mocassins cuir"]),
                      ("accessoire", ["écharpe cachemire"])],
        },
    },
    {
        "id": "western",
        "nom": "Esprit western",
        "accroche": "Daim, franges et santiags, adoucis par le denim et l'écru.",
        "styles": ["boheme", "rock", "casual"],
        "saisons": ["hiver", "ete"],
        "palette": ["camel", "marron", "denim", "ecru"],
        "pieces": {
            "femme": [("haut", ["chemise en jean", "chemise western"]), ("bas", ["jean flare", "jean bootcut", "jupe daim"]),
                      ("dessus", ["veste daim", "veste franges"]), ("chaussures", ["santiags", "bottes western"]),
                      ("accessoire", ["ceinture boucle western", "ceinture cuir marron"])],
            "homme": [("haut", ["chemise western", "chemise en jean"]), ("bas", ["jean droit brut"]),
                      ("dessus", ["veste daim", "veste en jean doublée"]), ("chaussures", ["santiags", "boots cuir marron"]),
                      ("accessoire", ["ceinture cuir marron"])],
        },
    },
    {
        "id": "boheme",
        "nom": "Bohème retrouvée",
        "accroche": "Dentelle, broderies et longueurs fluides, comme au début des années 70.",
        "styles": ["boheme", "romantique"],
        "saisons": ["ete", "hiver"],
        "palette": ["ecru", "terracotta", "marron", "blanc"],
        "pieces": {
            "femme": [("haut", ["blouse brodée", "blouse dentelle"]), ("bas", ["jupe longue fleurie", "jupe longue"]),
                      ("dessus", ["gilet long maille", "veste daim"]), ("chaussures", ["bottes cuir marron", "sandales cuir"]),
                      ("accessoire", ["sac franges", "sac crochet"])],
            "homme": [("haut", ["chemise lin", "chemise col tunisien"]), ("bas", ["pantalon lin", "pantalon large"]),
                      ("dessus", ["gilet maille"]), ("chaussures", ["sandales cuir", "boots daim"]),
                      ("accessoire", ["chapeau"])],
        },
    },
    {
        "id": "preppy",
        "nom": "Esprit campus",
        "accroche": "Col chemise, pull sur les épaules, plis nets : le chic des bancs de fac.",
        "styles": ["classique", "sportchic"],
        "saisons": ["hiver", "ete"],
        "palette": ["marine", "blanc", "vert", "bordeaux", "camel"],
        "pieces": {
            "femme": [("haut", ["chemise rayée", "chemise oxford"]), ("maille", ["pull col v", "gilet laine"]),
                      ("bas", ["jupe plissée", "chino"]), ("chaussures", ["mocassins", "derbies"]),
                      ("dessus", ["blazer marine", "trench"])],
            "homme": [("haut", ["chemise oxford", "polo"]), ("maille", ["pull col v laine", "pull torsadé"]),
                      ("bas", ["chino beige", "pantalon flanelle"]), ("chaussures", ["mocassins cuir", "derbies"]),
                      ("dessus", ["blazer marine", "duffle coat"])],
        },
    },
    {
        "id": "total-denim",
        "nom": "Denim sur denim",
        "accroche": "Le jean de la tête aux pieds, avec deux lavages différents.",
        "styles": ["casual", "rock"],
        "saisons": ["ete", "hiver"],
        "palette": ["denim", "blanc", "noir"],
        "pieces": {
            "femme": [("haut", ["chemise en jean"]), ("bas", ["jean large", "jean droit"]), ("dessus", ["veste en jean"]),
                      ("chaussures", ["baskets blanches", "bottines noires"]), ("accessoire", ["sac cuir noir"])],
            "homme": [("haut", ["chemise en jean"]), ("bas", ["jean droit"]), ("dessus", ["veste en jean"]),
                      ("chaussures", ["baskets blanches"]), ("accessoire", ["ceinture cuir"])],
        },
    },
    {
        "id": "leopard",
        "nom": "Une touche léopard",
        "accroche": "Un seul imprimé fauve, posé sur une base noire et sobre.",
        "styles": ["rock", "chic"],
        "saisons": ["hiver", "ete"],
        "palette": ["noir", "camel", "marron"],
        "pieces": {
            "femme": [("haut", ["t-shirt noir", "top noir"]), ("bas", ["jupe léopard", "jean noir"]),
                      ("dessus", ["manteau léopard", "blazer noir"]), ("chaussures", ["bottines noires", "ballerines léopard"]),
                      ("accessoire", ["sac léopard", "foulard léopard"])],
            "homme": [("haut", ["chemise léopard", "t-shirt noir"]), ("bas", ["jean noir"]),
                      ("dessus", ["blouson cuir noir"]), ("chaussures", ["boots noires"]), ("accessoire", ["ceinture cuir noir"])],
        },
    },
    {
        "id": "cuir-rock",
        "nom": "Rock en cuir",
        "accroche": "Perfecto, noir et métal : l'allure ne vieillit pas.",
        "styles": ["rock"],
        "saisons": ["hiver", "ete"],
        "palette": ["noir", "gris", "blanc"],
        "pieces": {
            "femme": [("haut", ["t-shirt imprimé", "t-shirt blanc"]), ("bas", ["jean noir", "jupe cuir"]),
                      ("dessus", ["perfecto cuir", "blouson cuir"]), ("chaussures", ["boots noires", "bottines cloutées"]),
                      ("accessoire", ["ceinture cloutée", "sac bandoulière noir"])],
            "homme": [("haut", ["t-shirt imprimé", "t-shirt noir"]), ("bas", ["jean noir"]),
                      ("dessus", ["perfecto cuir", "blouson cuir"]), ("chaussures", ["boots noires"]),
                      ("accessoire", ["ceinture cloutée"])],
        },
    },
    {
        "id": "mariniere",
        "nom": "Bord de mer",
        "accroche": "Rayures, marine et blanc, avec une pointe de rouge.",
        "styles": ["classique", "casual"],
        "saisons": ["ete"],
        "palette": ["marine", "blanc", "rouge", "ecru"],
        "pieces": {
            "femme": [("haut", ["marinière", "t-shirt rayé"]), ("bas", ["pantalon blanc", "jean blanc"]),
                      ("dessus", ["veste marine", "trench"]), ("chaussures", ["espadrilles", "baskets toile"]),
                      ("accessoire", ["panier osier", "foulard rouge"])],
            "homme": [("haut", ["marinière", "polo marine"]), ("bas", ["chino blanc", "bermuda beige"]),
                      ("dessus", ["veste marine"]), ("chaussures", ["espadrilles", "baskets toile"]),
                      ("accessoire", ["casquette"])],
        },
    },
    {
        "id": "athleisure",
        "nom": "Sport élégant",
        "accroche": "Le confort du sport, la tenue du vestiaire de ville.",
        "styles": ["sportchic", "casual"],
        "saisons": ["hiver", "ete"],
        "palette": ["gris", "blanc", "marine", "noir"],
        "pieces": {
            "femme": [("maille", ["sweat col rond", "sweat zippé"]), ("bas", ["pantalon jogging large", "jupe plissée"]),
                      ("dessus", ["doudoune courte", "veste matelassée"]), ("chaussures", ["baskets blanches", "baskets rétro"]),
                      ("accessoire", ["casquette", "sac banane"])],
            "homme": [("maille", ["sweat col rond", "sweat à capuche"]), ("bas", ["pantalon jogging", "pantalon cargo"]),
                      ("dessus", ["doudoune", "veste coach"]), ("chaussures", ["baskets rétro", "baskets blanches"]),
                      ("accessoire", ["casquette"])],
        },
    },
    {
        "id": "romantique",
        "nom": "Romance moderne",
        "accroche": "Volants, nœuds et rose poudré, portés avec une pièce plus franche.",
        "styles": ["romantique", "chic"],
        "saisons": ["ete", "hiver"],
        "palette": ["rose", "ecru", "blanc", "noir"],
        "pieces": {
            "femme": [("haut", ["blouse volants", "blouse noeud"]), ("bas", ["jupe midi satin", "jupe plissée"]),
                      ("dessus", ["gilet court", "veste tweed"]), ("chaussures", ["ballerines", "babies"]),
                      ("accessoire", ["sac perles", "noeud cheveux"])],
            "homme": [("haut", ["chemise rose", "chemise col cubain"]), ("bas", ["pantalon à pinces"]),
                      ("dessus", ["cardigan"]), ("chaussures", ["mocassins"]), ("accessoire", ["foulard"])],
        },
    },
    {
        "id": "soiree-satin",
        "nom": "Soirée satinée",
        "accroche": "Une matière qui accroche la lumière et des accessoires précis.",
        "styles": ["chic", "romantique", "minimaliste"],
        "saisons": ["hiver", "ete"],
        "palette": ["noir", "vert", "bordeaux", "ecru"],
        "occasions": ["soiree", "ceremonie"],
        "pieces": {
            "femme": [("robe", ["robe satin", "robe nuisette satin"]), ("dessus", ["blazer noir", "manteau long noir"]),
                      ("chaussures", ["escarpins", "sandales talons"]), ("accessoire", ["pochette soirée", "boucles d'oreilles"])],
            "homme": [("haut", ["chemise satin", "chemise noire"]), ("bas", ["pantalon costume noir"]),
                      ("dessus", ["blazer velours", "veste costume"]), ("chaussures", ["richelieu", "derbies noires"]),
                      ("accessoire", ["noeud papillon", "cravate soie"])],
        },
    },
    {
        "id": "robe-hiver",
        "nom": "La robe en hiver",
        "accroche": "Une robe pull ou chemise, des bottes hautes, un grand manteau.",
        "styles": ["casual", "minimaliste", "classique"],
        "saisons": ["hiver"],
        "palette": ["camel", "gris", "noir", "ecru"],
        "genres": ["femme"],
        "pieces": {
            "femme": [("robe", ["robe pull", "robe chemise"]), ("dessus", ["manteau long", "manteau laine"]),
                      ("chaussures", ["bottes hautes", "bottes cuir"]), ("accessoire", ["écharpe laine", "ceinture cuir"])],
        },
    },
    {
        "id": "lin-ete",
        "nom": "Lin et légèreté",
        "accroche": "Du lin froissé, des tons de sable, rien qui serre.",
        "styles": ["minimaliste", "boheme", "casual"],
        "saisons": ["ete"],
        "palette": ["ecru", "blanc", "kaki", "terracotta"],
        "pieces": {
            "femme": [("haut", ["chemise lin", "top lin"]), ("bas", ["pantalon lin", "jupe lin"]),
                      ("robe", ["robe lin"]), ("chaussures", ["sandales cuir", "mules"]), ("accessoire", ["panier osier", "chapeau paille"])],
            "homme": [("haut", ["chemise lin"]), ("bas", ["pantalon lin", "short lin"]),
                      ("chaussures", ["sandales cuir", "espadrilles"]), ("accessoire", ["chapeau paille"])],
        },
    },
]

PAR_ID = {t["id"]: t for t in TENDANCES}


def pour_genre(t: dict[str, Any], genre: str) -> list[tuple[str, list[str]]]:
    return t["pieces"].get(genre, [])


def public(t: dict[str, Any], genre: str | None = None) -> dict[str, Any]:
    """Description d'une tendance pour l'interface."""
    out = {k: t[k] for k in ("id", "nom", "accroche", "styles", "saisons", "palette")}
    out["occasions"] = t.get("occasions", [])
    if genre:
        out["pieces"] = [emp for emp, _ in pour_genre(t, genre)]
    return out

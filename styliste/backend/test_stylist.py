"""Tests du moteur de règles, sans réseau : la recherche Vinted est simulée.

Lancer depuis styliste/ : .venv/bin/python -m pytest backend -q
"""
import itertools

from backend import stylist as S

_ids = itertools.count(1)


def annonce(titre, prix=15.0, taille="M", etat="Très bon état", marque=None, couleur=None):
    return {"id": next(_ids), "titre": titre, "prix": prix, "prix_total": prix + 1, "taille": taille,
            "etat": etat, "marque": marque, "couleur_dominante": couleur, "favoris": 3,
            "url": "https://www.vinted.fr/items/1", "image": "https://images1.vinted.net/x.webp"}


def faux_vinted(stock):
    appels = []

    def chercher(texte, **kw):
        appels.append((texte, kw))
        base = texte.split()[0]
        return [a for a in stock if base in S.normaliser(a["titre"])]

    chercher.appels = appels
    return chercher


def profil(**kw):
    base = dict(nom="Léa Test", morphologie="A", taille_haut="M", taille_bas="40", styles=["classique"],
                couleurs_aimees=["camel"], couleurs_evitees=["rouge"], mots_evites=["crop"], budget_box=200)
    base.update(kw)
    return S.Profil(**base)


def test_tailles_equivalentes():
    assert S.taille_compatible("EU 40", "40", "femme") is True
    assert S.taille_compatible("L / 40 / 12", "L", "femme") is True
    assert S.taille_compatible("M", "38", "femme") is True
    assert S.taille_compatible("S", "M", "femme") is False
    assert S.taille_compatible("TU", "M", "femme") is None
    assert S.taille_compatible("W28", "40", "femme") is None
    assert S.taille_compatible(None, "M", "femme") is None


def test_couleurs():
    assert S.couleurs_du_titre(S.normaliser("Pull Camel en laine")) == ["camel"]
    assert "ecru" in S.couleurs_du_titre(S.normaliser("Chemise crème"))
    assert S.couleur_proche("#1e1e1e") == "noir"
    assert S.couleurs_accordees("camel", "rouge")
    assert not S.couleurs_accordees("rouge", "fuchsia" if "fuchsia" in S.COULEURS else "vert")


def test_exclusions():
    p = profil()
    e = S.Emplacement("haut", "chemise", "classique", 30, "M")
    d = S.Demande()
    assert S.noter(annonce("Chemise rouge"), p, e, d)["exclu"].startswith("Couleur évitée")
    assert S.noter(annonce("Chemise crop"), p, e, d)["exclu"].startswith("Contient")
    assert S.noter(annonce("Chemise", taille="S"), p, e, d)["exclu"].startswith("Taille")
    assert S.noter(annonce("Chemise", prix=80), p, e, d)["exclu"].startswith("Trop cher")
    assert S.noter(annonce("Chemise", etat="Bon état"), profil(etat_minimum="Très bon état"), e, d)["exclu"].startswith("État")
    assert S.noter(annonce("Chemise camel"), p, e, d)["exclu"] is None


def test_preferences_et_morphologie():
    p = profil()
    e = S.Emplacement("bas", "jean", "casual", 40, "40")
    d = S.Demande()
    evase = S.noter(annonce("Jean évasé taille haute", taille="40"), p, e, d)
    slim = S.noter(annonce("Jean slim", taille="40"), p, e, d)
    assert evase["score"] > slim["score"]
    marque = S.noter(annonce("Jean", taille="40", marque="Sézane"), profil(marques_aimees=["sezane"]), e, d)
    sans = S.noter(annonce("Jean", taille="40", marque="Autre"), profil(), e, d)
    assert marque["score"] > sans["score"]


def test_plan_suit_saison_genre_et_budget():
    plan = S.planifier(profil(), S.Demande(saison="hiver"))
    assert [e.cle for e in plan] == S.GABARITS["hiver"]
    assert abs(sum(e.budget for e in plan) - 200) < 0.1
    ete_homme = S.planifier(profil(genre="homme", styles=["casual"]), S.Demande(saison="ete"))
    assert "robe" not in [e.cle for e in ete_homme]
    assert next(e for e in plan if e.cle == "bas").taille == "40"
    assert next(e for e in plan if e.cle == "accessoire").taille is None


def test_occasion_oriente_les_styles():
    plan = S.planifier(profil(styles=["casual", "minimaliste"]), S.Demande(occasion="travail"))
    assert plan[0].style == "minimaliste"


def test_composer_box_complete_et_sans_doublon():
    stock = [
        annonce("Chemise camel", 20), annonce("Chemise blanche", 12), annonce("Chemise rouge", 10),
        annonce("Pull col rond laine camel", 25), annonce("Pull fin écru", 18),
        annonce("Pantalon tailleur noir", 30, taille="40"), annonce("Pantalon slim", 20, taille="40"),
        annonce("Blazer camel", 45), annonce("Trench beige", 60), annonce("Manteau laine", 70),
        annonce("Foulard soie", 15, taille=None), annonce("Ceinture cuir", 12, taille="TU"),
    ]
    ch = faux_vinted(stock)
    box = S.composer_box(ch, profil(), S.Demande(saison="hiver"))
    choix = [e["choix"] for e in box["emplacements"]]
    assert all(choix), [e["requete"] for e in box["emplacements"] if not e["choix"]]
    assert len({c["id"] for c in choix}) == len(choix)
    assert all("rouge" not in c["titre"].lower() for c in choix)
    bas = next(e for e in box["emplacements"] if e["cle"] == "bas")["choix"]
    assert bas["titre"] == "Pantalon tailleur noir"
    assert box["total"] == round(sum(c["prix_total"] for c in choix), 2)
    assert "Léa" in box["note"]
    # Le budget de chaque emplacement est transmis à Vinted.
    assert all(kw.get("prix_max") for _, kw in ch.appels)


def test_exclure_les_annonces_deja_proposees():
    stock = [annonce("Chemise camel"), annonce("Chemise blanche")]
    ch = faux_vinted(stock)
    d = S.Demande(emplacements=["haut"], exclure=[stock[0]["id"]])
    box = S.composer_box(ch, profil(), d)
    assert box["emplacements"][0]["choix"]["id"] == stock[1]["id"]


def test_pointure():
    assert S.pointure_compatible("EU 38", "38") is True
    assert S.pointure_compatible("38,5", "38") is True
    assert S.pointure_compatible("40", "38") is False
    assert S.pointure_compatible("M", "38") is None


def test_tendances_classees_selon_le_profil():
    p = profil(styles=["rock"], couleurs_aimees=["noir"], couleurs_evitees=[])
    ids = [t["id"] for t in S.classer_tendances(p, "hiver")]
    assert ids[0] == "cuir-rock"
    assert "mariniere" not in ids  # tendance d'été
    rejet = S.classer_tendances(profil(styles=["rock"], tendances_rejetees=["cuir-rock"]), "hiver")
    assert "cuir-rock" not in [t["id"] for t in rejet]
    soiree = S.classer_tendances(profil(styles=["casual"]), "hiver", "soiree")
    assert soiree[0]["id"] == "soiree-satin"


def test_composer_tenue_complete():
    stock = [
        annonce("Chemise en jean", 20), annonce("Jean flare", 30, taille="40"), annonce("Jean bootcut", 25, taille="40"),
        annonce("Veste daim camel", 40), annonce("Santiags camel", 35, taille="38"), annonce("Santiags", 30, taille="41"),
        annonce("Ceinture boucle western", 12, taille=None), annonce("Bottes western", 30, taille="38"),
    ]
    p = profil(styles=["boheme"], pointure="38", annonces_rejetees=[stock[1]["id"]])
    t = S.composer_tenue(faux_vinted(stock), p, "western", budget=200)
    choix = {x["cle"]: x["choix"] for x in t["pieces"]}
    assert all(choix.values())
    assert choix["bas"]["titre"] == "Jean bootcut"  # le jean flare a été rejeté
    assert choix["chaussures"]["taille"] == "38"
    assert t["tendance"]["id"] == "western"


def test_piece_hors_emplacement_ecartee():
    e = S.Emplacement("haut", "chemise en jean", "casual", 40, "M")
    assert S.noter(annonce("Robe chemise en jean"), profil(), e, S.Demande())["exclu"].startswith("Pas un haut")
    assert S.noter(annonce("Chemise en jean"), profil(), e, S.Demande())["exclu"] is None


def test_robe_doit_etre_une_robe():
    e = S.Emplacement("robe", "robe pull", "casual", 60, "M")
    assert S.noter(annonce("Pull mérinos beige"), profil(), e, S.Demande())["exclu"] == "Pas une robe"
    assert S.noter(annonce("Robe pull côtelée"), profil(), e, S.Demande())["exclu"] is None

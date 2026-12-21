"""Test de bout en bout du client Vinted : récupère de vrais articles et vérifie
qu'ils ont un titre, un prix, une image et une URL.

Lancer depuis styliste/ : .venv/bin/python backend/test_vinted.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from vinted_client import VintedClient  # noqa: E402


def main() -> int:
    client = VintedClient(cache_ttl=0)
    articles = client.rechercher("pull laine", genre="femme", prix_max=40, limite=20)
    print(f"Session ouverte avec le profil {client.profil}")
    trop_chers = [a for a in articles if a.prix > 40]
    if trop_chers:
        print(f"ATTENTION : {len(trop_chers)} article(s) au-dessus du prix max demandé")
    print(f"{len(articles)} articles reçus")
    for a in articles[:5]:
        print(f"- {a.titre[:50]:50} | {a.prix:7.2f} {a.devise} | {a.marque or '-':15} | {a.taille or "-":6} | {a.url}")
        print(f"  image : {a.image}")
    manquants = [a for a in articles if not (a.titre and a.prix > 0 and a.image and a.url.startswith("https://www.vinted.fr/items/"))]
    if not articles:
        print("ÉCHEC : aucun article")
        return 1
    if manquants:
        print(f"ÉCHEC : {len(manquants)} article(s) incomplet(s)")
        return 1
    print("OK : tous les articles ont titre, prix, image et URL")
    return 0


if __name__ == "__main__":
    sys.exit(main())

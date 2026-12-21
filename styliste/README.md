# Seconde Malle — tenues tendances en seconde main

Un service de stylisme à la manière des box de vêtements à domicile, alimenté par
les annonces **Vinted**. La cliente remplit un questionnaire de style ; l'outil
compose des **tenues tendances complètes** (haut, bas, pièce de dessus,
chaussures, accessoire) avec des pièces en vente sur Vinted, à sa taille et dans
son budget. Elle aime, écarte, remplace, puis achète sur Vinted ou envoie sa box à
une styliste, qui la reprend dans le back-office.

- **Espace client** (`/`) : questionnaire en 8 étapes (rayon, silhouette, tailles
  et pointure, réactions à des tenues tendances, styles et occasions, couleurs,
  ce qu'elle ne porte pas, budget), puis ses tenues, sa box et ses favoris.
- **Espace styliste** (`/atelier`) : fiches clientes, composition de box pièce par
  pièce, box envoyées par les clientes (statut « Demandée »), suivi des retours,
  export CSV.

## Démarrer

```bash
cd styliste
./lancer.sh
```

Puis ouvrir <http://localhost:8000> (espace client) et <http://localhost:8000/atelier> (espace styliste). Au premier lancement, le script crée
l'environnement Python (`.venv`) et installe les dépendances.

Sans le script :

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn backend.main:app --port 8000
```

## Tests

```bash
.venv/bin/python -m pytest backend -q      # moteur et API, sans réseau
.venv/bin/python backend/test_vinted.py    # vraie requête Vinted
```

## Tenues tendances (`backend/tendances.py`)

Quatorze tendances éditoriales (Tout bordeaux, Luxe discret, Esprit western,
Bohème retrouvée, Esprit campus, Denim sur denim, Une touche léopard, Rock en cuir,
Bord de mer, Sport élégant, Romance moderne, Soirée satinée, La robe en hiver, Lin
et légèreté). Chacune décrit une silhouette complète, version femme et homme : une
pièce par emplacement avec plusieurs requêtes Vinted possibles, une palette, les
styles auxquels elle parle et sa saison. C'est une sélection à tenir à jour :
on en ajoute ou on en retire dans ce fichier, sans toucher au moteur.

Pour une cliente, les tendances sont classées selon ses réactions dans le
questionnaire, ses styles, ses couleurs, l'occasion choisie ; celles qu'elle a
écartées disparaissent. Chaque tenue est remplie pièce par pièce : si la requête
principale ne donne rien de portable, le moteur essaie les autres pièces possibles
de la tendance. « Une autre version » change de requêtes.

## Apprentissage

- « J'aime » : la pièce va dans les favoris ; une couleur ou une marque aimée deux
  fois rejoint le profil.
- « Pas pour moi » (avec la raison) : l'annonce n'est plus jamais proposée ; une
  couleur rejetée deux fois passe dans les couleurs évitées.
- Côté styliste, une pièce marquée « gardée » ajoute aussi sa couleur et sa marque.

## Ce que fait le moteur (`backend/stylist.py`)

- **Plan de la box** : gabarit selon la saison (hiver : haut, maille, bas, pièce de
  dessus, accessoire ; été : deux hauts, bas, robe, accessoire), modifiable pièce par
  pièce. Chaque emplacement reçoit une requête tirée des styles de la cliente
  (classique → chemise, pantalon tailleur, trench… ; bohème → blouse brodée, jupe
  longue…), en alternant les styles et en donnant la priorité à celui qui sert
  l'occasion (travail, soirée, cérémonie…).
- **Budget** : réparti entre les emplacements (une pièce de dessus pèse plus qu'un
  haut), transmis à Vinted en prix plancher (25 %) et plafond (125 %).
- **Exclusions** : autre taille (équivalences 38 = M, `EU 40`, `L / 40 / 12` ;
  pointure à la demi-pointure près), annonce d'un autre type de pièce (une robe
  chemise proposée comme haut),
  couleur ou mot évité, état insuffisant, trop cher, annonce déjà proposée à la
  cliente.
- **Notation** : couleur aimée (titre de l'annonce ou teinte dominante de la
  photo), règles de morphologie (A, V, H, X, O : mots flatteurs ou à éviter par
  type de pièce), marque aimée, pertinence du titre, prix proche de 70 % du
  budget de l'emplacement, état, popularité.
- **Harmonie** : à score proche, la pièce dont la couleur s'accorde avec celles déjà
  choisies passe devant (neutres avec tout, plus une liste d'accords).
- **Retours** : une pièce marquée « gardée » ajoute sa couleur et sa marque aux
  préférences de la cliente.

## Accès à Vinted (`backend/vinted_client.py`)

Vinted n'a pas d'API publique. L'ancienne route JSON du site
(`/api/v2/catalog/items`) répond désormais 404 ; le client lit donc les annonces
dans la page de recherche `/catalog`, qui les embarque dans ses données de rendu
Next.js. Une visite de l'accueil fournit le cookie de session anonyme ; `curl_cffi`
reproduit l'empreinte d'un navigateur (Chrome, puis Safari, puis Firefox si le
premier est refusé). Les appels sont espacés d'une seconde et mis en cache
30 minutes (`STYLISTE_CACHE_TTL` pour changer).

À savoir :

- Les conditions d'utilisation de Vinted encadrent la collecte automatisée. L'outil
  reste à un usage interne et modéré (une requête par pièce, avec cache) ; ne pas
  l'industrialiser sans accord de Vinted.
- Si Vinted change la structure de sa page, `extraire_annonces` lèvera une erreur
  claire ; c'est là qu'il faudra adapter.
- Les photos sont chargées par le navigateur directement depuis `images1.vinted.net`.

## API

| Route | Rôle |
| --- | --- |
| `GET /api/tendances` | Tendances de la saison pour un rayon |
| `GET /api/clients/{id}/tendances` | Tendances classées pour la cliente (saison, occasion) |
| `POST /api/clients/{id}/tenue` | Remplit une tendance avec des annonces Vinted |
| `POST /api/clients/{id}/avis` | J'aime, pas pour moi (avec raison), retirer un favori |
| `POST /api/clients/{id}/commande` | La cliente envoie sa box à la styliste |
| `GET /api/meta` | Référentiels : styles, occasions, morphologies, couleurs, gabarits |
| `GET/POST /api/clients`, `GET/PUT/DELETE /api/clients/{id}` | Fiches clientes |
| `POST /api/clients/{id}/generer` | Compose une box (saison, occasion, budget, emplacements) |
| `POST /api/clients/{id}/recherche` | Recherche libre notée pour la cliente |
| `GET/POST /api/boxes`, `GET/PATCH/DELETE /api/boxes/{id}` | Box enregistrées, statut, retours |
| `GET /api/boxes/{id}/export.csv`, `GET /api/export.csv` | Export CSV (séparateur `;`, ouvrable dans Excel) |

Les données sont gardées dans `data/clients.json` et `data/boxes.json`
(`STYLISTE_DATA` pour changer de dossier). La cliente « Camille (exemple) » est
créée au premier lancement pour essayer l'espace styliste ; on peut la supprimer.
Côté client, l'identifiant de la cliente et sa box sont gardés dans le navigateur
(pas de compte ni de mot de passe : outil à usage interne ou de démonstration).

Alpine.js 3.14.1 (licence MIT) est fourni dans `static/vendor/` pour que
l'interface fonctionne sans CDN.

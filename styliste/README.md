# Atelier — back-office styliste

Outil interne pour composer des box de vêtements à la manière d'un service de
stylisme à domicile, à partir d'annonces de seconde main **Vinted**.

La styliste choisit une cliente ; le moteur lit son profil, cherche sur Vinted une
pièce par emplacement (haut, maille, bas, pièce de dessus, accessoire…), écarte ce
qui ne va pas et classe le reste. Elle garde la main : remplacer par une
alternative, écarter, lancer une recherche libre, réécrire la note, valider. Les box
validées partent dans l'historique et s'exportent en CSV pour l'achat.

## Démarrer

```bash
cd styliste
./lancer.sh
```

Puis ouvrir <http://localhost:8000>. Au premier lancement, le script crée
l'environnement Python (`.venv`) et installe les dépendances.

Sans le script :

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn backend.main:app --port 8000
```

## Tests

```bash
.venv/bin/python -m pytest backend -q      # moteur de règles, sans réseau
.venv/bin/python backend/test_vinted.py    # vraie requête Vinted
```

## Ce que fait le moteur (`backend/stylist.py`)

- **Plan de la box** : gabarit selon la saison (hiver : haut, maille, bas, pièce de
  dessus, accessoire ; été : deux hauts, bas, robe, accessoire), modifiable pièce par
  pièce. Chaque emplacement reçoit une requête tirée des styles de la cliente
  (classique → chemise, pantalon tailleur, trench… ; bohème → blouse brodée, jupe
  longue…), en alternant les styles et en donnant la priorité à celui qui sert
  l'occasion (travail, soirée, cérémonie…).
- **Budget** : réparti entre les emplacements (une pièce de dessus pèse plus qu'un
  haut), transmis à Vinted en prix plancher (25 %) et plafond (125 %).
- **Exclusions** : autre taille (équivalences 38 = M, `EU 40`, `L / 40 / 12`),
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
| `GET /api/meta` | Référentiels : styles, occasions, morphologies, couleurs, gabarits |
| `GET/POST /api/clients`, `GET/PUT/DELETE /api/clients/{id}` | Fiches clientes |
| `POST /api/clients/{id}/generer` | Compose une box (saison, occasion, budget, emplacements) |
| `POST /api/clients/{id}/recherche` | Recherche libre notée pour la cliente |
| `GET/POST /api/boxes`, `GET/PATCH/DELETE /api/boxes/{id}` | Box enregistrées, statut, retours |
| `GET /api/boxes/{id}/export.csv`, `GET /api/export.csv` | Export CSV (séparateur `;`, ouvrable dans Excel) |

Les données sont gardées dans `data/clients.json` et `data/boxes.json`
(`STYLISTE_DATA` pour changer de dossier). La cliente « Camille (exemple) » est
créée au premier lancement pour essayer l'outil ; on peut la supprimer.

Alpine.js 3.14.1 (licence MIT) est fourni dans `static/vendor/` pour que
l'interface fonctionne sans CDN.

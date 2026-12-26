# deco

- **`sommet/`** : « Sommet ! », jeu de mots en équipes avec mise de briques, studio
  et régie. Publié sur GitHub Pages (la racine du site renvoie vers le jeu) par
  `.github/workflows/pages.yml`. Tests : `node sommet/tests/moteur.test.mjs`.
- **`top-la/`** : « Top là ! », jeu en trois manches (décrire, un mot, mimer), un
  téléphone par joueur, synchronisé par `api/salle.js`. Hébergé sur Vercel.
  Test : `node top-la/tests/partie.test.mjs`.
- **`integrations/claude-ai/`** : intégrations Claude (skill llm-council, fiche
  Crouzil Expédition).
- **`.claude/`** : agents et skills du dépôt (banana, llm-council).

L'application Seconde Malle (tenues tendances Vinted) vit dans son propre dépôt,
`seconde-malle`.

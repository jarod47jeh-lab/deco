# Centre Carrosserie 31 · kit logo (piste 08 « Vitesse »)

## Contenu
- `charte-logo.pdf` / `charte-logo.png` : charte d'utilisation (versions, zone de protection, tailles minimales, couleurs, typographie, interdits).
- `mises-en-situation.png` : enseigne, cartes de visite, utilitaire, tee-shirt, icône, site web.
- `masters/` : fichiers SVG de référence en couleurs.
  - `horizontal` (version principale), `vertical`, `mot-seul`, `symbole`.
  - `-sur-noir` / `-sur-ivoire` : avec fond.
  - `-transparent-pour-fond-sombre` / `-transparent-pour-fond-clair` : sans fond.
  - `symbole-petite-taille` : coupe simplifiée pour les très petites tailles.
- `monochrome/` : chaque version en noir, blanc ou champagne (tampon, adhésif, dorure, broderie).
- `png/` : les mêmes fichiers en PNG transparent (2400 px de large, symbole 1024 px).
- `web/` : favicon (`.ico`, `.svg`, PNG 16/32/48), icône Apple 180 px, icônes 192 et 512 px, `site.webmanifest` et `head-snippet.html` à coller dans le `<head>` du site.

## Couleurs
| Nom | HEX | RVB | CMJN (indicatif) |
|---|---|---|---|
| Noir | #0D0D0F | 13 13 15 | 75 65 60 90 |
| Champagne | #C8A96A | 200 169 106 | 20 32 66 6 |
| Ivoire | #EDE8DF | 237 232 223 | 6 7 11 0 |
| Gris chaud | #77726A | 119 114 106 | 48 44 50 25 |

Faire valider un BAT par l'imprimeur pour les valeurs CMJN.

## Typographie
Jost (licence SIL OFL, gratuite) : titres 600/700, textes 400/500.

## Pour l'imprimeur, le brodeur ou le poseur d'enseigne
Envoyer les SVG du dossier `masters/` ou `monochrome/`. Si un format PDF ou EPS vectoriel est demandé, il peut être exporté depuis ces SVG (Illustrator, Inkscape).

## Carte de visite
- `carte-de-visite-impression.pdf` : 2 pages (recto, verso), 91 × 61 mm = 85 × 55 mm + 3 mm de fond perdu, texte vectoriel, polices incorporées. Pas de traits de coupe (les imprimeurs en ligne n'en veulent pas).
- `carte-de-visite-apercu.png` : aperçu avec repères (rouge = coupe, bleu = zone de sécurité).
- Coordonnées provisoires (nom, téléphones, e-mail, adresse, site) : à remplacer avant impression.
- Conseil papier : 350 à 400 g, pelliculage mat ou soft-touch ; en option, dorure à chaud champagne sur le logo du recto.

## Papier à en-tête (A4)
- `papier-en-tete-impression.pdf` : page vierge, à faire imprimer ou à imprimer au bureau (aucun élément à fond perdu, donc compatible avec une imprimante classique).
- `papier-en-tete-exemple.pdf` et `papier-en-tete-apercu.png` : exemple avec une lettre type.
- `papier-en-tete-modele.docx` : modèle Word / LibreOffice, en-tête et pied de page déjà en place, texte modifiable. Le bloc destinataire est placé pour une enveloppe à fenêtre (DL, fenêtre à droite).
- Installer la police Jost (gratuite, Google Fonts) sur l'ordinateur pour que le modèle Word s'affiche comme prévu.
- Coordonnées et mentions légales (adresse, SIRET, RCS, TVA, capital) provisoires : à remplacer.

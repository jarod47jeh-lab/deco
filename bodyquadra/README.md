# BodyQuadra

Application web responsive d'entraînement à la maison, issue de l'artefact « Maison 15 ».

## Fonctionnalités

- Création de profil au démarrage : prénom, sexe, objectif, niveau, mesures, rythme, matériel, zones prioritaires, zones sensibles, moment préféré. Plusieurs profils sur un même appareil.
- Programme personnalisé : séances filtrées selon le matériel et les zones sensibles, zones prioritaires intégrées à chaque séance, rotation selon l'objectif, durée de 15 à 45 min.
- Niveau automatique (1 à 4) ajusté selon la régularité et le ressenti après chaque séance.
- Lecteur de séance : minuteur, phases (échauffement, effort, repos, étirements), animation de posture, signaux sonores, écran maintenu allumé, raccourcis clavier.
- Bibliothèque de 35 exercices avec consignes et erreurs à éviter.
- Bilan photo (face, profil, dos) et mensurations, analysés sur l'appareil (MediaPipe Pose, gratuit, hors ligne) : posture (épaules, bassin, tête), proportions, tour de taille / taille, équilibre de l'entraînement, évolution. Les zones prioritaires qui en ressortent ajustent les séances. Aucune photo n'est envoyée.
- Nutrition simple : repères protéines et eau selon l'objectif et le poids, suivi du jour (verres d'eau, protéines par portions courantes, 5 habitudes), assiette type et idées de journée.
- Suivi : séances par semaine, zones travaillées, courbe de poids, historique.
- Export et import des données (JSON). Installable sur mobile (PWA).

Aucun service payant : pas de clé API, pas de serveur. Les données restent dans le navigateur (export / import JSON pour changer d'appareil).

## Développement

```bash
npm install
npm run dev
```

## Déploiement (Vercel)

1. Importer le dépôt dans Vercel (framework : Vite).
2. Aucune variable d'environnement n'est nécessaire (site statique, offre gratuite suffisante).

## Structure

- `src/data/exercises.ts` : exercices, séances, niveaux.
- `src/lib/program.ts` : personnalisation et progression.
- `src/lib/store.ts` : profils et historique (localStorage).
- `src/screens/` : onboarding, accueil, séances, bilan, progrès, profil.
- `src/lib/bodyscan.ts` : analyse locale du bilan.
- `src/screens/Nutrition.tsx`, `src/data/nutrition.ts` : nutrition.
- `public/mediapipe/` : modèle de détection de posture et moteur WebAssembly.

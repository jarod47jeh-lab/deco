# BodyQuadra

Application web responsive d'entraînement à la maison, issue de l'artefact « Maison 15 ».

## Fonctionnalités

- Création de profil au démarrage : prénom, sexe, objectif, niveau, mesures, rythme, matériel, zones prioritaires, zones sensibles, moment préféré. Plusieurs profils sur un même appareil.
- Programme personnalisé : séances filtrées selon le matériel et les zones sensibles, zones prioritaires intégrées à chaque séance, rotation selon l'objectif, durée de 15 à 45 min.
- Niveau automatique (1 à 4) ajusté selon la régularité et le ressenti après chaque séance.
- Lecteur de séance : minuteur, phases (échauffement, effort, repos, étirements), animation de posture, signaux sonores, écran maintenu allumé, raccourcis clavier.
- Bibliothèque de 35 exercices avec consignes et erreurs à éviter.
- Bilan photo (face, profil, dos) analysé par Claude : zones à développer, posture, évolution par rapport au bilan précédent. Photos stockées uniquement sur l'appareil.
- Suivi : séances par semaine, zones travaillées, courbe de poids, historique.
- Export et import des données (JSON). Installable sur mobile (PWA).

La nutrition n'est pas incluse : elle sera repensée.

## Développement

```bash
npm install
cp .env.example .env   # renseigner ANTHROPIC_API_KEY pour l'analyse photo
npm run dev
```

Sans clé, tout fonctionne sauf l'analyse photo (le bilan peut être enregistré sans analyse).

## Déploiement (Vercel)

1. Importer le dépôt dans Vercel (framework : Vite).
2. Ajouter la variable d'environnement `ANTHROPIC_API_KEY`.
3. La fonction `api/analyze.ts` sert l'analyse photo ; la clé reste côté serveur.

## Structure

- `src/data/exercises.ts` : exercices, séances, niveaux.
- `src/lib/program.ts` : personnalisation et progression.
- `src/lib/store.ts` : profils et historique (localStorage).
- `src/screens/` : onboarding, accueil, séances, bilan, progrès, profil.
- `server/analyze-core.ts` : appel à Claude pour le bilan photo.

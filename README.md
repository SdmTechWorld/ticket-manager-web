# Ticket Manager Web

Client React 19 et TypeScript de [Ticket Manager API](https://github.com/SdmTechWorld/codex-api-demo).
Le premier écran permet de parcourir le [plan](docs/TASKS.md). Choisir une phase,
puis ouvrir une tâche pour lire son critère de validation. Cette page de préparation
fonctionne hors connexion au backend. Les écrans métier restent à construire.

## Démarrage

Utiliser Node.js 24 LTS et npm. Depuis la racine du dépôt, exécuter

```sh
npm ci
npm run verify
npm run dev
```

Ouvrir l’adresse affichée par Vite, généralement http://localhost:5173.
Aucun secret ni fichier .env requis. Pour une machine cloud avec un dossier
personnel en lecture seule, définir npm_config_cache dans un dossier accessible.

## Vérification

Exécuter `npm run verify` avant chaque commit. Le premier échec arrête la chaîne.

- `npm run lint` contrôle JavaScript, TypeScript et les hooks React. Les avertissements bloquent la vérification.
- `npm run format:check` vérifie le format sans écrire. `npm run format` applique Prettier.
- `npm run typecheck` exécute TypeScript strict sans produire de fichiers.
- `npm test` contrôle le plan, les critères, les liens et la configuration des outils.

- `npm run build` vérifie les types puis produit dist/.
- `npm run preview` sert le dernier build localement.

Les outils de lint et de formatage ignorent dist/, coverage/ et src/api/generated/.
Prettier laisse npm gérer package-lock.json. Le compilateur utilise TypeScript 6.0
pour respecter la plage de compatibilité de typescript-eslint 8.77.

## Documentation

- [Parcours, design et évolutions](docs/DESIGN.md)
- [Architecture et décisions techniques](docs/ARCHITECTURE.md)
- [Contrat Spring Boot et limites actuelles](docs/API.md)
- [60 tâches et 12 spécifications](docs/TASKS.md)
- [Règles de contribution](AGENTS.md)

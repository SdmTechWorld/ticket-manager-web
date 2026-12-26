# Fondations

Obtenir un socle reproductible sans serveur Spring ni configuration privée.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P1-01 · Initialiser React 19, TypeScript et Vite avec une première page

Depuis un clone propre, npm ci puis npm run verify produisent dist/index.html. Vérifier aussi le rendu mobile.

### P1-02 · Configurer ESLint, Prettier et les contrôles TypeScript stricts

Une erreur de type ou une règle enfreinte fait échouer la vérification. Exclure les fichiers générés.

### P1-03 · Installer Tailwind CSS et shadcn/ui

Compiler un bouton témoin accessible au clavier et vérifier la génération CSS en production.

### P1-04 · Configurer les alias, les variables publiques et les scripts

Aligner Vite et TypeScript sur @/ pour src/. Vérifier le démarrage sans fichier .env.

### P1-05 · Installer Vitest, Testing Library et MSW

Tester un rendu et une requête simulée. Toute requête réseau non prévue fait échouer le test.

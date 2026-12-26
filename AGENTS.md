# Guide de contribution

## Une tâche par branche et par PR

1. Lire README.md, [le plan](docs/TASKS.md), la spécification de la phase, le design et le contrat API. Vérifier git status et préserver les changements locaux. Confirmer sur GitHub que la PR précédente est fusionnée.
2. Exécuter `git fetch origin main` puis `git switch -c p1-02-outillage FETCH_HEAD` en adaptant le nom à la tâche. Vérifier que la base contient les prérequis.
3. Implémenter uniquement la tâche choisie. Mettre à jour la documentation concernée. Garder les dépendances et le lockfile cohérents.
4. Créer ou adapter des tests pour le cas nominal et les erreurs. Tester les permissions et le parcours clavier si concernés. Exécuter les tests ciblés puis `npm run verify`. Pour une interface, vérifier aussi le rendu mobile et desktop. Corriger les échecs avant de cocher la tâche.
5. Indexer les fichiers voulus, relire le diff indexé et lancer `git diff --cached --check`. Créer un commit préfixé par l’identifiant de tâche. Ne publier ni secrets, ni captures sensibles, ni dist/.
6. Pousser la branche et ouvrir une PR vers main. Décrire les critères couverts, commandes, résultats, tests ignorés, captures pertinentes et limites. Communiquer son URL.
7. Relire le diff complet de la PR, contrôler la CI disponible et les commentaires. Corriger sur la même branche, ajouter des tests de régression, revérifier et pousser. Une auto-revue ne vaut pas approbation indépendante.
8. Le mainteneur fusionne par défaut. Avec autorisation explicite, vérifier la révision approuvée et les contrôles requis avant fusion. Respecter les protections. Confirmer MERGED et actualiser origin/main avant la tâche suivante.

Le premier commit initialise le dépôt vide sur main. Les tâches suivantes suivent ce cycle.

## Conventions

TypeScript strict, composants accessibles, logique métier par fonctionnalité.
Conserver les textes français. Respecter les [limites de sécurité](docs/API.md).
Traiter toute donnée utilisateur comme du texte. Ne jamais enregistrer un jeton
dans les journaux, les URL, les fixtures, localStorage ou sessionStorage.

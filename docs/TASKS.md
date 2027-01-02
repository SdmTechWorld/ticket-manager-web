# Plan de développement

Une case cochée indique une tâche vérifiée sur la branche courante. La fusion valide sa livraison.

## 1. [Fondations](specs/01-project-foundation.md)

- [x] P1-01 Initialiser React 19, TypeScript et Vite avec une première page
- [x] P1-02 Configurer ESLint, Prettier et les contrôles TypeScript stricts
- [x] P1-03 Installer Tailwind CSS et shadcn/ui
- [x] P1-04 Configurer les alias, les variables publiques et les scripts
- [x] P1-05 Installer Vitest, Testing Library et MSW

## 2. [Système de design](specs/02-design-system.md)

- [x] P2-01 Définir couleurs, typographie et espacements
- [x] P2-02 Implémenter les thèmes clair et sombre
- [x] P2-03 Créer les champs de formulaire partagés
- [x] P2-04 Créer tableaux, cartes, badges, dialogues et menus
- [x] P2-05 Créer notifications, squelettes et états vides ou en erreur

## 3. [Intégration API](specs/03-api-integration.md)

- [x] P3-01 Configurer Axios et le proxy Vite
- [x] P3-02 Générer les types depuis OpenAPI
- [x] P3-03 Ajouter les intercepteurs HTTP et JWT
- [x] P3-04 Normaliser les erreurs ProblemDetail
- [x] P3-05 Configurer TanStack Query et la politique de cache

## 4. [Authentification](specs/04-authentication.md)

- [x] P4-01 Créer la page de connexion
- [x] P4-02 Créer la page d’inscription
- [x] P4-03 Charger la session et le profil courant
- [x] P4-04 Protéger les routes selon le rôle
- [x] P4-05 Gérer déconnexion et expiration du JWT

## 5. [Navigation](specs/05-navigation.md)

- [x] P5-01 Construire la mise en page responsive
- [x] P5-02 Afficher la navigation selon le rôle
- [x] P5-03 Créer l’en-tête et le menu du compte
- [x] P5-04 Ajouter fil d’Ariane et navigation de retour
- [x] P5-05 Créer le profil et les pages 403 et 404

## 6. [Gestion des tickets](specs/06-ticket-management.md)

- [x] P6-01 Afficher la liste des tickets
- [x] P6-02 Créer un ticket
- [x] P6-03 Afficher le détail d’un ticket
- [x] P6-04 Modifier les informations d’un ticket
- [x] P6-05 Supprimer avec confirmation

## 7. [Cycle de vie](specs/07-ticket-workflow.md)

- [x] P7-01 Affecter ou retirer un agent
- [x] P7-02 Implémenter les transitions de statut
- [x] P7-03 Modifier la priorité
- [x] P7-04 Adapter les actions au rôle et au statut
- [x] P7-05 Synchroniser les vues après mutation

## 8. [Conversations](specs/08-comments.md)

- [x] P8-01 Charger le fil de discussion
- [x] P8-02 Envoyer un commentaire
- [x] P8-03 Afficher auteur et date
- [x] P8-04 Paginer les commentaires
- [x] P8-05 Traiter visibilité, chargement et erreurs

## 9. [Recherche et pagination](specs/09-search-filtering.md)

- [x] P9-01 Temporiser la recherche textuelle
- [x] P9-02 Filtrer par statut et priorité
- [x] P9-03 Filtrer par affectation
- [x] P9-04 Implémenter tri et pagination serveur
- [x] P9-05 Synchroniser filtres et URL

## 10. [Tableau de bord](specs/10-dashboard.md)

- [x] P10-01 Créer les indicateurs synthétiques
- [x] P10-02 Tracer la répartition par statut
- [x] P10-03 Tracer la répartition par priorité
- [x] P10-04 Présenter la charge des agents
- [x] P10-05 Afficher les tickets récents et rafraîchir les données

## 11. [Administration](specs/11-user-management.md)

- [x] P11-01 Afficher les utilisateurs
- [x] P11-02 Paginer les comptes
- [x] P11-03 Changer un rôle
- [x] P11-04 Expliquer les conflits administratifs
- [x] P11-05 Tester la révocation des permissions

## 12. [Qualité et livraison](specs/12-deployment.md)

- [x] P12-01 Auditer accessibilité et responsive
- [x] P12-02 Automatiser les parcours Playwright
- [x] P12-03 Configurer GitHub Actions
- [x] P12-04 Créer l’image Docker et la configuration Nginx
- [x] P12-05 Vérifier le déploiement complet

## 13. [Identités et affectations](specs/13-identities.md)

- [x] P13-01 Sélectionner les agents par nom dans l’affectation et les filtres
- [x] P13-02 Afficher le nom des auteurs dans le fil de discussion
- [x] P13-03 Afficher les noms du créateur et de l’agent dans la liste et le détail des tickets

## 14. [Renouvellement de session](specs/14-session.md)

- [x] P14-01 Intégrer le renouvellement automatique et la restauration de session dans React

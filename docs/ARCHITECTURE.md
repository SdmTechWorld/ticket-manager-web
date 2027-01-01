# Architecture du client

Le socle actuel utilise React, TypeScript strict et Vite. Le composant de
préparation dans src/main.tsx lit les fichiers Markdown via Vite. Le parseur
dans src/roadmap.ts est testé indépendamment. Conserver les titres et cases
du plan. Lors de l’arrivée du routeur, remplacer cet écran temporaire par
les parcours métier et garder le plan consultable dans le dépôt.

## Modules prévus

| Répertoire      | Responsabilité                                        |
| --------------- | ----------------------------------------------------- |
| src/app         | Providers, React Router, gestion des erreurs de route |
| src/components  | Primitives shadcn/ui, layouts, éléments communs       |
| src/features    | auth, profile, tickets, comments, dashboard et users  |
| src/api         | Client Axios, erreurs communes, types générés OpenAPI |
| src/styles      | Tailwind, variables de thèmes et styles globaux       |
| src/test et e2e | MSW, helpers de test et scénarios Playwright          |

Créer les dossiers au besoin. Une fonctionnalité possède pages, composants,
schémas Zod, hooks et appels typés. Le code partagé ne dépend pas des pages.
Installer les bibliothèques à la phase qui les utilise.

## Flux de données

Une page lit les filtres de l’URL puis appelle un hook TanStack Query.
La clé contient l’identité, la ressource, les filtres et la pagination.
Axios envoie la requête relative. Après mutation, invalider les listes
concernées et le dashboard. Un échec laisse la saisie modifiable.
React Hook Form gère les formulaires. Réserver Zustand aux états transversaux
de présentation. TanStack Table pilote les colonnes, Recharts les statistiques
et Lucide les pictogrammes. Éviter de dupliquer les réponses dans un store.

## Livraison

En développement, Vite transmet les requêtes sous `/api/` au service Spring sur le port 8080.
En production, Nginx écoute sans privilèges sur le port 8080 et sert le contenu
de `dist/`. Les liens directs chargent `index.html`. Les fichiers absents sous
`/assets/` renvoient 404. Nginx relaie `/api/` vers `api:8080` via le DNS Docker,
sur la même origine pour le navigateur, en conservant le chemin et les erreurs HTTP.
Seul Spring accède à PostgreSQL. Les variables VITE_
sont publiques. Garder toutes les clés de signature côté serveur.

Vitest et Testing Library couvrent les interactions sous jsdom. MSW simule les
réponses HTTP dans les tests. Playwright teste les parcours réels avec des comptes isolés et une base PostgreSQL temporaire. Sur chaque PR, GitHub Actions exécute les contrôles frontend et le build avant les parcours Playwright.

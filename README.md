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

Depuis le plan, sélectionner « Se connecter » ou ouvrir `/login`. La connexion
nécessite une API active avec un compte existant. Après succès, le jeton reste
en mémoire. La page attend la validation du profil par `GET /auth/me` avant
d’ouvrir la destination interne autorisée, ou par défaut `/tickets` pour un
client et `/dashboard` pour le personnel. Le serveur reste responsable des
autorisations. Sur la liste des utilisateurs et le tableau de bord, le retour sur l’onglet relance les requêtes. Après un refus 403, l’application quitte la page, retire les données interdites du cache et relit le profil avec le même JWT.
Dans l’en-tête, ouvrir le menu du compte avec Entrée. Utiliser les flèches
pour choisir « Mon profil » ou « Se déconnecter ». Échap referme le menu. Par défaut, une
expiration ou un rechargement sur une page privée impose une reconnexion.

Depuis la connexion, choisir « Créer un compte » ou ouvrir `/register`.
Après création du compte client, sélectionner « Se connecter ». En cas de
conflit, le formulaire conserve le nom et l’adresse et efface le mot de passe.

Dans l’espace connecté, le volet latéral se replie sous 64 rem. Le bouton
« Menu » ouvre les liens et la touche Échap les referme. « Nouveau ticket »
reste accessible. Le premier lien au clavier, « Aller au contenu », permet
de passer directement au contenu principal.

Le volet affiche les tickets et le profil pour tous les comptes connectés.
Les agents et administrateurs accèdent aussi au tableau de bord. Le lien
« Utilisateurs » est réservé aux administrateurs.
Sur `/admin/users`, les administrateurs consultent les comptes par pages de 20 via `GET /users`. « Précédent » et « Suivant » conservent l’ordre par UUID fourni par le serveur. Chaque compte affiche le nom, l’adresse e-mail, le rôle et la date de création en UTC.
« Changer » ouvre une confirmation pour le compte choisi. Seul le nouveau rôle est envoyé à `PATCH /users/{id}/role`. Après une modification de son propre rôle, l’administrateur quitte la liste et le profil est relu via `GET /auth/me`.
En cas de conflit HTTP 409, le rôle reste inchangé. Pour changer le rôle du dernier administrateur, nommez d’abord un autre administrateur. Si des tickets sont affectés à un agent, réaffectez-les ou retirez leur affectation avant de changer son rôle.

Une fois l’accès au ticket vérifié, le fil affiche les commentaires par pages de 20, même après clôture. Il conserve l’ordre du serveur par date de création puis UUID croissants.
Chaque commentaire indique « Vous » pour le compte connecté ou le nom actuel de son auteur. Si le nom manque, le fil affiche « Auteur inconnu ». Sa date et son heure utilisent le fuseau local du navigateur.
Un refus de lecture ou d’envoi (403 ou 404) efface le fil et son brouillon et déclenche une nouvelle vérification du ticket. En cas de panne réseau, la saisie reste en mémoire sur le ticket ouvert pour le compte courant. L’envoi doit être relancé manuellement.
Le créateur et le personnel peuvent commenter même après clôture. Le formulaire retire les espaces aux extrémités et préserve les sauts de ligne internes. Il accepte de 1 à 2 000 points de code Unicode et ouvre la dernière page actualisée après confirmation de la création.

Les actions de suivi sont réservées aux agents et administrateurs. Après un conflit HTTP 409, la page recharge le ticket et adapte les actions au statut reçu, sans renvoyer automatiquement la modification.

Depuis le détail, les agents et administrateurs choisissent une nouvelle priorité puis confirment avec « Modifier la priorité ». La requête `PATCH /tickets/{id}/priority` envoie uniquement `priority` et conserve le statut du ticket.

Les agents et administrateurs peuvent faire passer un ticket ouvert à « En cours », puis à « Résolu » et enfin à « Clôturé ». « Rouvrir le ticket » ramène un ticket résolu ou clôturé au statut « Ouvert ». La réponse de `PATCH /tickets/{id}/status` confirme le changement.

Dans le détail, agents et administrateurs peuvent sélectionner un agent par nom pour lui affecter le ticket ou retirer son agent. « M’affecter » est réservé aux agents. Le serveur vérifie le rôle du destinataire sans que le navigateur consulte `/users`.

Seul un administrateur peut supprimer un ticket depuis son détail. Le dialogue rappelle que la suppression inclut les commentaires. Après confirmation et réponse `204`, la liste se rouvre avec ses paramètres.

Depuis le détail, « Modifier le ticket » ouvre `/tickets/:id/edit`. Le client peut modifier ses tickets ouverts. Les agents et administrateurs peuvent intervenir quel que soit le statut. Seuls le titre et la description sont envoyés par `PUT`.

La page `/tickets/:id` affiche la description en texte brut et les dates du ticket en UTC. Une nouvelle vérification de l’accès masque le contenu précédent. Un refus 403 ou 404 affiche « Page introuvable ».

Sur `/tickets/new`, le titre et la description sont obligatoires. La priorité moyenne est appliquée par le serveur. Après confirmation de la création, le détail du ticket s’ouvre avec les paramètres de la liste.

La page `/tickets` présente les résultats de `GET /tickets` en tableau ou en cartes sur mobile. Les dates de création sont en UTC. La liste et le détail indiquent le nom du créateur et de l’agent, « Vous » pour le compte connecté et « Non affecté » en l’absence d’agent.
La recherche envoie `q` après 300 ms sans frappe. Elle accepte jusqu’à 100 caractères après suppression des espaces aux extrémités. Les caractères `%` et `_` sont littéraux. Modifier la recherche ramène à la première page sans perdre les autres filtres.
Les filtres de statut et de priorité se cumulent avec la recherche. Chaque changement revient à la première page. Choisir « Tous les statuts » ou « Toutes les priorités » retire uniquement le filtre concerné.
Le filtre « Affectation » permet de voir les tickets non affectés ou, pour le personnel, de choisir un agent par nom. Les homonymes sont distingués par un suffixe issu de leur identifiant. Les liens conservent le paramètre `assignedTo` avec l’UUID. Les agents disposent aussi de « Mes affectations ». « Tous les tickets » retire uniquement ce filtre.
Le serveur trie les tickets par création (du plus récent au plus ancien par défaut), modification ou titre, dans les deux sens. Les pages commencent à 1 à l’écran et à 0 dans l’API. Un changement de tri ou de taille revient à la première page et conserve les filtres.
Les boutons Précédent et Suivant du navigateur restaurent la recherche validée, les filtres, le tri et la page. La liste retire les paramètres inconnus, répétés ou invalides du lien sans ajouter d’étape à l’historique. L’ancre est conservée.

Dans les pages de tickets, le fil d’Ariane et les liens de retour conservent
les paramètres et l’ancre de la liste. Pour ouvrir un détail depuis la liste,
utiliser `const ticketLocation = useTicketLocation()` de `@/app/ticketLocation`
puis `<Link to={ticketLocation("/tickets/" + id)}>`. Un lien direct sans
paramètres revient à `/tickets`.

Sur `/dashboard`, les agents et administrateurs consultent les indicateurs de `GET /dashboard/stats`. Les cartes présentent le total des tickets, les tickets ouverts, les tickets résolus et les tickets actifs non affectés. Un compteur absent ou invalide affiche « Indisponible ». Un zéro reste affiché.
Les répartitions par statut (`byStatus`) et par priorité (`byPriority`) affichent les effectifs en texte, y compris les zéros. Les priorités suivent l’ordre Basse, Moyenne, Haute et Critique. Si les données sont incomplètes ou si tous les effectifs sont nuls, la légende reste disponible sans diagramme.
Le tableau de charge reprend les identifiants et les compteurs actifs de `workloads`, y compris les agents à zéro. Seuls les tickets ouverts (`OPEN`) ou en cours (`IN_PROGRESS`) comptent.
Les cinq tickets les plus récents proviennent de `GET /tickets?sort=createdAt,desc&size=5`. « Actualiser » recharge les deux sections. En cas d’erreur partielle, « Réessayer » relance uniquement la requête en échec.

Le profil `/profile` affiche en lecture seule les informations du compte validé.
Une route interdite mène à `/403`. Les tickets absents et invisibles affichent
la même page 404, sans données sur le ticket.

## Configuration publique

Sans fichier de configuration, le site utilise les valeurs suivantes.
Pour les adapter, copier [.env.example](.env.example) vers `.env.local`
(ignoré par Git), modifier les valeurs puis redémarrer `npm run dev`.
Pour la production, relancer `npm run build` après toute modification.

| Variable               | Défaut         | Usage                                                    |
| ---------------------- | -------------- | -------------------------------------------------------- |
| `VITE_APP_NAME`        | Ticket Manager | Nom affiché dans l’en-tête et le titre de l’onglet       |
| `VITE_API_BASE_PATH`   | /api/v1        | Préfixe local du client Axios                            |
| `VITE_SESSION_RENEWAL` | false          | Active la restauration HTTPS avec BE-04 si égal à `true` |

Le chemin commence par `/api/` et contient au moins un segment. Utiliser
des lettres ASCII, chiffres, tirets ou traits de soulignement. La barre
finale est facultative. Une URL externe ou un chemin invalide bloque Vite.
Une valeur vide reprend le défaut. Ne placer aucun secret dans les variables
`VITE_`, accessibles au navigateur. Importer `env` depuis `@/config/env`
pour lire `appName`, `sessionRenewal` et `apiBasePath` dans React.

Exécuter `npm run test:config` pour tester les valeurs par défaut, les
surcharges, la validation du chemin et la résolution de l’alias.

## Client HTTP et proxy de développement

Démarrer Spring Boot sur `http://localhost:8080`, puis lancer `npm run dev`.
Importer le client partagé et fournir uniquement le chemin de la ressource.

```ts
import { api } from '@/api/client'

const response = await api.get('/tickets', { params: { page: 0, size: 20 } })
```

Par défaut, le navigateur appelle `/api/v1/tickets?page=0&size=20` sur
l’origine du frontend. Vite relaie les requêtes sous `/api/` sans réécriture.
Le client ajoute le jeton en mémoire aux seules opérations protégées du
[contrat API](docs/API.md#session-et-erreurs).
En production, Nginx conserve ce chemin.

Exécuter `node --test tests/proxy.test.mjs` pour vérifier le transfert avec un
serveur HTTP local temporaire, sans lancer Spring Boot.

## Session persistante facultative

Déployer BE-04 avec la migration V4. Servir React et `/api/v1` sous une seule
origine HTTPS, en conservant l’en-tête Origin. Configurer le serveur avec
`SESSION_ORIGIN=https://tickets.example.org` en adaptant le domaine et le port,
sans barre finale. Utiliser `VITE_SESSION_RENEWAL=true npm run build` ou
`docker build --build-arg VITE_SESSION_RENEWAL=true -t ticket-manager-web:local .`
puis servir le site derrière le point de terminaison TLS. Le navigateur doit
accepter les cookies, le stockage local et Web Locks. Le serveur de développement
HTTP conserve le mode par défaut.

Une nouvelle connexion permet alors de recharger la page sans ressaisir le
mot de passe, dans la limite de huit heures. Voir le [contrat de session](docs/API.md#session-et-erreurs).

## Image Docker et Nginx

Construire depuis la racine du dépôt avec Docker BuildKit. Le réseau Docker
`tickets` doit déjà héberger Spring Boot sous le nom ou alias `api` sur le
port 8080. Seul le port du frontend doit être publié pour le navigateur.

```sh
docker build -t ticket-manager-web:local .
docker run --rm --network tickets -p 127.0.0.1:8081:8080 ticket-manager-web:local
```

Ouvrir `http://localhost:8081`. Nginx sert le build Vite avec les valeurs
publiques par défaut. Les fichiers `.env` locaux sont exclus. Derrière un
proxy TLS interne, ajouter au build l’option
`--secret id=ca,src=/etc/ssl/certs/ca-certificates.crt` pour utiliser
temporairement les certificats de confiance du système pendant `npm ci`.

Exécuter `bash tests/nginx.sh` après la construction pour vérifier les liens
directs, les ressources et le transfert des succès et erreurs HTTP avec une
API simulée sur un réseau Docker temporaire indépendant de `tickets`.

## Types OpenAPI

Le [contrat versionné](openapi/ticket-manager.json) permet de travailler sans
backend actif. Importer les types avec `import type` pour les appels Axios.

```ts
import { api } from '@/api/client'
import type { TicketPage } from '@/api/generated'

const response = await api.get<TicketPage>('/tickets')
```

Pour actualiser le contrat, démarrer
[Spring Boot en profil local](https://github.com/SdmTechWorld/codex-api-demo#explore-the-local-api)
puis exécuter à la racine du frontend sous Bash ou avec un shell POSIX.

```sh
curl -fsS http://localhost:8080/v3/api-docs -o openapi/ticket-manager.json &&
  npx prettier --write openapi/ticket-manager.json &&
  npm run api:generate &&
  npm run api:check
```

Relire et versionner ensemble le JSON et `src/api/generated/`. Ne pas modifier
les types à la main. `npm run api:check`, inclus dans les tests Node de
`npm run verify`, régénère les fichiers dans un dossier temporaire et signale
tout écart sans modifier la copie de travail. Ce contrôle compare les types
au contrat versionné, sans interroger le serveur.

## Tailwind CSS et shadcn/ui

Le plugin Vite de Tailwind CSS 4 compile `src/style.css` et analyse les classes
dans `src/`. Utiliser des noms de classes complets pour permettre leur détection.
Les alias Vite et TypeScript résolvent `@/` vers `src/`.

Le [bouton](src/components/ui/button.tsx) provient de
[shadcn/ui New York](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/button.tsx)
([licence MIT](licenses/shadcn-ui.txt)). Il utilise le paquet Radix Slot individuel
et la fonction `cn` pour fusionner les classes. Les boutons de phases utilisent
la variante ghost, un focus visible et l’attribut aria-pressed.

Pour ajouter une primitive, consulter `components.json`, puis utiliser par exemple
`npx shadcn@latest add input`. Relire les fichiers générés et vérifier les
variables de thème nécessaires avant de lancer `npm run verify`.

## Vérification

Exécuter `npm run verify` avant chaque commit. Le premier échec arrête la chaîne.

- `npm run lint` contrôle JavaScript, TypeScript et les hooks React. Les avertissements bloquent la vérification.
- `npm run format:check` vérifie le format sans écrire. `npm run format` applique Prettier.
- `npm run typecheck` exécute TypeScript strict sans produire de fichiers.
- `npm test` lance les tests Node puis les tests Vitest en une seule passe.

- `npm run build` vérifie les types puis produit dist/.
- `npm run preview` sert le dernier build localement.

Les outils de lint et de formatage ignorent dist/, coverage/ et src/api/generated/.
Prettier laisse npm gérer package-lock.json. Le compilateur utilise TypeScript 6.0
pour respecter la plage de compatibilité de typescript-eslint 8.77.

## Tests frontend

- `npm run test:node` vérifie le plan, les liens, la configuration et le build dans `tests/*.test.mjs`.
- `npm run test:ui` lance Vitest avec jsdom pour les fichiers `.test.ts(x)` et `.spec.ts(x)` sous `src/`.
- `npm run test:ui -- button` cible les tests du bouton.
- `npm run test:watch` relance les tests Vitest pendant le développement.

Importer les fonctions de test depuis Vitest. Pour les composants, privilégier
les rôles accessibles et les interactions de [Testing Library](src/components/ui/button.test.tsx).
Les assertions jest-dom sont disponibles dès le démarrage de chaque suite.

Déclarer les réponses HTTP dans chaque test avec `server.use` comme dans
[les exemples MSW](src/test/server.test.ts). Le serveur de test fonctionne
sans backend. Un appel non simulé échoue même si le composant intercepte
l’erreur. Attendre la fin des appels asynchrones avant de terminer le test.
Le [fichier de préparation](src/test/setup.ts) nettoie le DOM et réinitialise
les simulations entre les tests. Utiliser uniquement des données fictives.

## Parcours Playwright

La commande dédiée utilise Chromium et l’API Spring Boot réelle. Elle est indépendante de `npm run verify`. Prévoir Bash, Docker, Java 21, OpenSSL, curl et les ports locaux 4182 et 18082 libres. Placer le dépôt de l’API à côté de ce dépôt ou indiquer le chemin du JAR avec `E2E_API_JAR`.

```sh
npm ci
npx playwright install chromium
(cd ../codex-api-demo && ./mvnw -DskipTests package)
npm run test:e2e
```

Avec un navigateur déjà installé, remplacer l’installation de Chromium et la dernière commande par `E2E_CHROMIUM=/usr/bin/chromium npm run test:e2e`. Pour sélectionner un parcours, ajouter par exemple `-- -g réouverture`.

Le lanceur compile dans `.e2e-dist/`, démarre PostgreSQL 17 dans un conteneur jetable et lance le JAR local sur le port 18082. L’aperçu Vite en HTTPS avec certificat temporaire sur le port 4182 relaie les requêtes vers cette instance dédiée. Chaque scénario inscrit des comptes aléatoires via l’API et ouvre un contexte de navigateur distinct par personne. Pour préparer le compte agent, le test attribue ce rôle en SQL uniquement dans le conteneur temporaire.

1. Un client se connecte et crée un ticket. Un autre client reçoit une 404 sur le lien direct et retrouve une liste vide.
2. Un agent répond et résout un ticket, puis le rouvre. Le client vérifie les deux statuts et lit la réponse.
3. Deux onglets restaurent le même ticket, puis la déconnexion se propage aux deux.
4. Le navigateur avance son horloge de 14 minutes et une seconde. Le JWT est renouvelé sans perdre le brouillon de création.

Le lanceur arrête le processus Java et le conteneur en fin de test, même en cas d’échec. Les traces, vidéos et captures Playwright sont désactivées. Ne pas publier de données de session.

## Vérifier le déploiement complet

Utiliser Docker Compose v2.24.4 ou supérieur, Java 21, Node 24 et Chromium.
Depuis la racine du frontend, préparer les deux builds puis lancer le test
avec le dépôt `codex-api-demo` voisin. Pour un autre emplacement, définir
`API_DIR` avec le chemin du dépôt avant ces commandes.

```sh
npm ci
npx playwright install chromium
(cd "${API_DIR:-../codex-api-demo}" && ./mvnw -DskipTests package)
docker build -t ticket-manager-web:local .
npm run test:deployment
```

Avec Chromium système, utiliser `E2E_CHROMIUM=/usr/bin/chromium npm run test:deployment`.
Relancer les builds après modification des sources. Ce test est indépendant de
`npm run verify` et des parcours sur l’aperçu Vite.

Le test complète le fichier Compose de l’API avec [la surcharge web](tests/compose.web.yaml).
Il crée un projet isolé avec des secrets aléatoires et publie uniquement Nginx
sur un port local dynamique. Après inscription via le proxy, le client se connecte
dans React et crée un ticket. Le test ferme la session navigateur et recrée les
trois conteneurs en conservant le volume PostgreSQL. Dans une nouvelle session,
le lien direct doit conduire à la connexion puis au même ticket avec son titre
et sa description. Le nettoyage final supprime le volume de test, y compris en
cas d’échec du parcours.

## Intégration continue

À chaque ouverture, réouverture ou mise à jour d’une PR, [GitHub Actions](.github/workflows/verify.yml) exécute `npm ci` sous Node.js 24 puis les étapes de `npm run verify` séparément pour identifier le contrôle en échec. Les tests Node incluent la vérification du contrat OpenAPI. Le build inclut TypeScript.

Après ces contrôles, le même job construit le JAR de l’API publique avec Java 21, installe Chromium et lance `npm run test:e2e` sur PostgreSQL temporaire. La révision de l’API est fixée dans l’étape `api`. Mettre à jour ce SHA lors d’un changement de version de référence du backend. Aucun secret de dépôt n’est requis.

En cas d’échec, télécharger l’artefact `verification` depuis l’exécution GitHub Actions pendant sept jours. Seuls les intitulés fixes et les résultats des étapes sont conservés dans ce rapport. Les journaux bruts, noms de tests, traces et captures en sont exclus.

## Documentation

- [Parcours, design et évolutions](docs/DESIGN.md)
- [Audit du clavier, des thèmes et du responsive](docs/audit/README.md)
- [Architecture et décisions techniques](docs/ARCHITECTURE.md)
- [Contrat Spring Boot et limites actuelles](docs/API.md)
- [64 tâches et 14 spécifications](docs/TASKS.md)
- [Règles de contribution](AGENTS.md)

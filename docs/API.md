# Contrat Spring Boot

[Spécifications du backend](https://github.com/SdmTechWorld/codex-api-demo/tree/main/docs/specs)
· [Exemples HTTP](https://github.com/SdmTechWorld/codex-api-demo/blob/main/docs/API.md)

Préfixe /api/v1. JSON camelCase, UUID et dates UTC ISO 8601.
Le [contrat OpenAPI](../openapi/ticket-manager.json) provient de
`/v3/api-docs` en profil `local` (backend `30386e0`).
Les champs de réponse absents de `required` sont facultatifs en TypeScript.
Vérifier leur présence avant utilisation. Les types ne valident pas les données à l’exécution.
Le déploiement Compose désactive la documentation interactive.

| Méthode | Chemin                 | Accès et réponse                                          |
| ------- | ---------------------- | --------------------------------------------------------- |
| POST    | /auth/register         | Public, CUSTOMER créé, 201                                |
| POST    | /auth/login            | Public, accessToken, tokenType, expiresIn                 |
| POST    | /auth/refresh          | Cookie BE-04, nouveau JWT et rotation du cookie           |
| POST    | /auth/logout           | Révocation et effacement du cookie, 204                   |
| GET     | /auth/me               | Profil courant                                            |
| GET     | /tickets               | Client limité à ses créations, personnel sans restriction |
| POST    | /tickets               | Connecté, 201 avec Location                               |
| GET     | /tickets/{id}          | Créateur ou personnel                                     |
| PUT     | /tickets/{id}          | Créateur client si OPEN ou personnel                      |
| DELETE  | /tickets/{id}          | ADMIN, 204, supprime aussi les commentaires               |
| PATCH   | /tickets/{id}/assign   | Personnel, assignedTo UUID d’agent ou null                |
| PATCH   | /tickets/{id}/status   | Personnel, status                                         |
| PATCH   | /tickets/{id}/priority | Personnel, priority                                       |
| GET     | /tickets/{id}/comments | Créateur ou personnel                                     |
| POST    | /tickets/{id}/comments | Créateur ou personnel, 201                                |
| GET     | /agents                | Personnel, page d’agents avec id et name                  |
| GET     | /dashboard/stats       | Personnel                                                 |
| GET     | /users                 | ADMIN                                                     |
| PATCH   | /users/{id}/role       | ADMIN, role                                               |

## Session et erreurs

Personnel signifie AGENT ou ADMIN. Envoyer Authorization avec Bearer et le
jeton sur les routes protégées. Durée actuelle de 900 secondes. Garder le
jeton en mémoire et reconnecter après rechargement en mode JWT seul. Le serveur relit le rôle
à chaque requête. En cas de 403, réévaluer le profil et les droits, purger les
données devenues invisibles. Les restrictions graphiques complètent les
contrôles du serveur.

Après connexion, `loadSession` demande le profil à `GET /auth/me`. Le serveur
valide le JWT. Le client compare son sujet `sub` à l’UUID du profil et utilise
uniquement le rôle renvoyé par le serveur. `useContext(CurrentUser)` expose le profil
validé depuis le cache TanStack Query. Sans profil, masquer le contenu privé.
Appeler `signOut()` depuis `@/features/auth/renewal` à la déconnexion. Utiliser des chemins de
ressource relatifs comme `/auth/me`, sans remplacer la base ni les en-têtes
d’authentification. Maintenir `protectedRoutes` avec les opérations OpenAPI.

En mode JWT seul, un 401 efface uniquement le jeton utilisé si celui-ci est encore actif.
Un refus 403, une erreur de connexion ou une annulation via `signal` conserve
la session. Les erreurs Axios sont propagées sans nouvelle tentative.
Dans un bloc `catch`, appeler `normalizeApiError(error)` de `@/api/errors`.
Ignorer `null` (annulation). Afficher `message` et les messages de
`fieldErrors.get("title")` comme texte pour le champ concerné. Le statut
HTTP est disponible dans `status` ou vaut `null` sans réponse.
En mode JWT seul, la déconnexion, un 401 de la session active ou l’échéance `exp` du JWT
effacent le jeton et le cache TanStack Query avant le retour à `/login`.
Sans `exp`, le client utilise `expiresIn` en secondes ou, à défaut, 900 secondes.
Le client vérifie aussi l’échéance au retour sur l’onglet et avant chaque requête.

Avec [BE-04 activé](../README.md#session-persistante-facultative), le navigateur
gère le cookie HttpOnly, Secure, SameSite=Strict. Les POST login, refresh et logout
utilisent `X-Session: 1` sans Bearer et un verrou Web Locks commun aux onglets.
Au démarrage et une minute avant expiration, renouveler le JWT et contrôler
`GET /auth/me`. Un rôle modifié entraîne la purge du cache. Une rotation
préventive à rôle constant conserve les formulaires. À échéance ou sur 401,
masquer les routes et purger le cache pendant la reprise. Ne rejouer aucune
mutation. Une reprise refusée ramène à la connexion sur les routes privées.

Le marqueur local `ticket-manager.session-state` contient uniquement une valeur
aléatoire de synchronisation ou `signed-out`. La déconnexion efface immédiatement
les données locales et bloque la restauration même si le serveur est indisponible.
Dans ce cas, un avertissement indique que la révocation reste à confirmer.
Un JWT déjà délivré peut rester valide jusqu’à quinze minutes.

ProblemDetail utilise application/problem+json. Traiter 400 et errors[]
(field, message), 401 (session absente ou expirée), 403 (interdit), 404
(inconnu ou caché), 409 (conflit) et 500 (message générique). Ne pas afficher
de données techniques brutes.

## Validation et pagination

Nom de 1 à 100 caractères, email normalisé de 254 caractères maximum.
Mot de passe non blanc de 12 caractères minimum et 72 octets UTF-8 maximum,
sans supprimer les espaces. Titre de 1 à 150 points de code et description
de 1 à 5000 après retrait des espaces périphériques. Omettre priority pour
MEDIUM. Une priorité nulle est invalide.

Les listes exposent items, page, size, totalElements et totalPages.
Page initiale 0, taille par défaut 20, bornes 1 à 100. Seuls les tickets
acceptent q (1 à 100 caractères, sous-chaîne littérale sans distinction de
casse), status, priority, assignedTo et sort (createdAt,desc par défaut).
Les égalités sont départagées par UUID croissant.

## Limites actuelles

Les tickets fournissent `createdByName` et `assignedToName` depuis BE-03.
La liste et le détail utilisent ces noms sans requête supplémentaire. Les UUID
servent à reconnaître le compte connecté et à effectuer les mutations.
Le personnel
choisit les agents dans le répertoire paginé `GET /agents` de BE-01 sans consulter
`/users`. Les pages de 100 agents sont chargées dans l’ordre nom puis UUID et
mises en cache par compte. Un conflit d’affectation ou un changement de rôle
invalide cette liste. Les clients ne la demandent jamais.

Les réponses GET et POST des commentaires incluent `authorId` et `authorName`
depuis BE-02. Le nom reflète le compte à la dernière lecture, y compris pour les
anciens messages. Seul l’UUID identifie le compte connecté. Le POST envoie
uniquement `content`.

## Cache des lectures

Le fournisseur TanStack Query conserve les données en mémoire. Elles restent
fraîches 30 secondes. Utiliser `queryKeys(userId)` de `@/api/queryKeys` avec
l’identifiant du compte connecté, jamais son jeton. Passer les mêmes paramètres
à `keys.tickets(params)` et à Axios, y compris les filtres, le tri et la page.
Après une mutation de ticket, `refreshTicketSummaries` annule les lectures
en cours pour toutes les listes filtrées du compte et ses statistiques.
Les vues actives sont rechargées et les autres sont invalidées. Une suppression
retire aussi les résultats inactifs, le détail et ses commentaires du cache.
Le préfixe `keys.ticket(id)` inclut les commentaires du ticket.

Une réponse PATCH met à jour le détail uniquement si sa version en cache
est restée inchangée pendant la requête. Sinon, `refreshTicketQueries` relit
le détail sans réinitialiser le formulaire de modification. Pour une mutation
utilisateur, invalider `keys.userLists` et `keys.dashboard`.

Laisser Axios propager ses erreurs jusqu’à TanStack Query. Une lecture peut
être retentée une fois en cas de panne réseau, délai dépassé ou réponse 5xx.
Aucune relance automatique des mutations, annulations ou réponses 4xx.
Appliquer `normalizeApiError` au moment de présenter l’erreur.

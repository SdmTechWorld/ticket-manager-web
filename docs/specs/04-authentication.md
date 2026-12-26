# Authentification

Une session active correspond au profil renvoyé par le serveur. Aucun rôle ne vient du formulaire.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P4-01 · Créer la page de connexion

POST /auth/login reçoit uniquement email et password. Afficher une erreur générique sur 401.

### P4-02 · Créer la page d’inscription

POST /auth/register reçoit name, email et password. Après 201 proposer la connexion. Traiter 409 sans perdre les champs publics.

### P4-03 · Charger la session et le profil courant

GET /auth/me valide la session avant le rendu privé. Vérifier le même UUID après connexion.

### P4-04 · Protéger les routes selon le rôle

Tester les liens directs anonymes et interdits. Restaurer uniquement une destination interne autorisée.

### P4-05 · Gérer déconnexion et expiration du JWT

Tester expiration, rechargement et deux 401 simultanés. Effacer jeton et cache avant une unique redirection.

# Administration

Limiter /admin/users au rôle ADMIN et vérifier les décisions du serveur après mutation.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P11-01 · Afficher les utilisateurs

GET /users présente nom, email, rôle et date. Vérifier le refus pour client et agent.

### P11-02 · Paginer les comptes

Garder l’ordre serveur par UUID et tester page vide, première page et dernière page.

### P11-03 · Changer un rôle

PATCH /users/{id}/role envoie role seul après confirmation. Actualiser le profil après une modification de son propre compte.

### P11-04 · Expliquer les conflits administratifs

Sur 409 conserver le rôle courant. Tester dernier administrateur et agent ayant des affectations.

### P11-05 · Tester la révocation des permissions

Après rétrogradation, purger les données interdites et quitter les routes protégées même avec le même JWT.

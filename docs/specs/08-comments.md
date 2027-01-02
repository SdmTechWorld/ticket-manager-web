# Conversations

Partager le même fil entre propriétaire et personnel, y compris après fermeture.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P8-01 · Charger le fil de discussion

GET /tickets/{id}/comments conserve l’ordre croissant de création puis d’UUID.

### P8-02 · Envoyer un commentaire

POST sur le même chemin avec content seul, de 1 à 2000 points de code après nettoyage des extrémités. Préserver les sauts de ligne.

### P8-03 · Afficher auteur et date

Comparer authorId au profil pour afficher « Vous ». Sinon afficher le nom de l’auteur (P13-02). Tester le fuseau local et le texte HTML inerte.

### P8-04 · Paginer les commentaires

Après 201 atteindre la dernière page actualisée sans ajouter deux fois la réponse.

### P8-05 · Traiter visibilité, chargement et erreurs

Un 404 efface la conversation. Un échec réseau conserve le brouillon pour le même ticket et le même utilisateur.

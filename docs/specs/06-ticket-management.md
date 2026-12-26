# Gestion des tickets

Présenter les données visibles avec leur identifiant et conserver les règles de propriété du serveur.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P6-01 · Afficher la liste des tickets

GET /tickets affiche items, statut, priorité, date et affectation. Tester une liste vide et une erreur.

### P6-02 · Créer un ticket

POST /tickets envoie titre, description et priorité facultative. Vérifier 201, OPEN et la navigation vers l’UUID créé.

### P6-03 · Afficher le détail d’un ticket

GET /tickets/{id} affiche le contenu en texte brut. Traiter assignedTo nul et masquer le cache après 404.

### P6-04 · Modifier les informations d’un ticket

PUT envoie uniquement title et description. Tester le propriétaire en OPEN, le personnel et un refus après changement de statut.

### P6-05 · Supprimer avec confirmation

Seul ADMIN voit DELETE. Annuler sans requête ou confirmer une fois. Après 204 retirer détail et conversation du cache.

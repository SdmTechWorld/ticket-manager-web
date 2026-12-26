# Recherche et pagination

Appliquer les paramètres côté serveur et permettre de partager la vue par URL.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P9-01 · Temporiser la recherche textuelle

Envoyer q après 300 ms de pause. Tester espaces, accents, % et _ littéraux. Ignorer les anciennes réponses.

### P9-02 · Filtrer par statut et priorité

Combiner les critères par ET et revenir à la page zéro à chaque modification.

### P9-03 · Filtrer par affectation

Tester assignedTo absent, unassigned et UUID. Utiliser le profil pour le raccourci « Mes affectations » des agents.

### P9-04 · Implémenter tri et pagination serveur

Tester createdAt, updatedAt et title dans les deux sens. Désactiver Suivant à la dernière page ou sans résultat.

### P9-05 · Synchroniser filtres et URL

Restaurer les contrôles avec précédent et suivant. Écarter paramètres inconnus, répétés ou invalides avant la requête.

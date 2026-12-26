# Cycle de vie

Réserver les mutations de suivi aux rôles AGENT et ADMIN. Utiliser les réponses du serveur pour actualiser la vue.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P7-01 · Affecter ou retirer un agent

PATCH /tickets/{id}/assign envoie assignedTo avec un UUID ou null. Tester l’auto-affectation et le refus d’un non-agent.

### P7-02 · Implémenter les transitions de statut

PATCH /tickets/{id}/status suit OPEN → IN_PROGRESS → RESOLVED → CLOSED. Tester la réouverture vers OPEN depuis les deux derniers états.

### P7-03 · Modifier la priorité

PATCH /tickets/{id}/priority accepte LOW, MEDIUM, HIGH ou CRITICAL. Vérifier que le statut reste identique.

### P7-04 · Adapter les actions au rôle et au statut

Aucune mutation de suivi pour CUSTOMER. Sur 409 recharger la version courante et expliquer le conflit.

### P7-05 · Synchroniser les vues après mutation

Actualiser détail, listes et statistiques. Vérifier qu’une réponse tardive ne restaure pas l’ancien statut.

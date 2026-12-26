# Tableau de bord

Afficher aux agents et administrateurs une photographie des tickets avec GET /dashboard/stats.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P10-01 · Créer les indicateurs synthétiques

Afficher total, OPEN, RESOLVED et unassignedActive. Distinguer zéro et donnée indisponible.

### P10-02 · Tracer la répartition par statut

Lire byStatus, inclure les états à zéro et fournir les valeurs sous forme textuelle.

### P10-03 · Tracer la répartition par priorité

Lire byPriority dans l’ordre LOW à CRITICAL. Prévoir une vue vide sans division par zéro.

### P10-04 · Présenter la charge des agents

Afficher workloads avec agentId et active, y compris les agents sans ticket actif. Seuls OPEN et IN_PROGRESS comptent.

### P10-05 · Afficher les tickets récents et rafraîchir les données

GET /tickets?sort=createdAt,desc&size=5 alimente la liste. Tester les erreurs partielles et la mise à jour après résolution.

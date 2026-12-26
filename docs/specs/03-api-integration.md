# Intégration API

Centraliser les échanges avec Spring Boot. Utiliser le contrat de docs/API.md.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P3-01 · Configurer Axios et le proxy Vite

Une requête relative vers /api/v1 traverse le proxy sans perdre son chemin ni sa query string.

### P3-02 · Générer les types depuis OpenAPI

Exporter /v3/api-docs en profil local. Versionner le schéma et tester une régénération sans différence.

### P3-03 · Ajouter les intercepteurs HTTP et JWT

Envoyer Authorization uniquement à notre API protégée. Tester les appels publics et les requêtes annulées.

### P3-04 · Normaliser les erreurs ProblemDetail

Mapper errors vers les champs, prévoir un message réseau et tester les réponses non JSON.

### P3-05 · Configurer TanStack Query et la politique de cache

Inclure identité et paramètres dans les clés. Ne pas rejouer les mutations ni les erreurs 4xx.

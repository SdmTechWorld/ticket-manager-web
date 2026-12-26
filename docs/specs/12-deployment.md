# Qualité et livraison

Livrer une application statique avec un proxy API sur la même origine.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P12-01 · Auditer accessibilité et responsive

Tester clavier, zoom 200 %, thèmes et largeurs 360, 768 et 1440 px. Documenter les corrections.

### P12-02 · Automatiser les parcours Playwright

Avec des données isolées, tester connexion, création, refus entre clients, réponse agent et réouverture.

### P12-03 · Configurer GitHub Actions

Sur PR exécuter npm ci, contrôles, tests et build. Conserver les rapports sur échec sans jetons ni identifiants.

### P12-04 · Créer l’image Docker et la configuration Nginx

Servir dist, renvoyer index.html pour les liens SPA et transmettre /api/ au backend en conservant les statuts HTTP.

### P12-05 · Vérifier le déploiement complet

Démarrer React, Spring Boot et PostgreSQL. Vérifier un lien direct, l’authentification et la persistance après recréation des conteneurs.

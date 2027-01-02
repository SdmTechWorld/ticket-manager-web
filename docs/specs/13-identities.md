# Identités et affectations

Choisir les agents et identifier les créateurs des tickets, les agents affectés et les auteurs des commentaires par leur nom.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [BE-01](https://github.com/SdmTechWorld/codex-api-demo/blob/main/docs/REACT-BACKLOG.md#be-01)

## Critères de validation

### P13-01 · Sélectionner un agent par nom

Charger toutes les pages de GET /agents pour AGENT et ADMIN uniquement. Distinguer les homonymes. Préserver les raccourcis, les liens et l’historique. Vérifier la sélection au clavier, les erreurs, la liste vide, la perte de droits et la disparition d’un agent lors d’un conflit.

### P13-02 · Afficher le nom des auteurs dans le fil de discussion

Avec [BE-02](https://github.com/SdmTechWorld/codex-api-demo/blob/main/docs/REACT-BACKLOG.md#be-02), comparer les UUID sans tenir compte de la casse. Afficher « Vous » pour le compte connecté et le nom fourni par le serveur pour les autres. Traiter le nom comme du texte et afficher « Auteur inconnu » si le nom manque ou est vide.

### P13-03 · Afficher le créateur et l’agent par nom

Avec [BE-03](https://github.com/SdmTechWorld/codex-api-demo/blob/main/docs/REACT-BACKLOG.md#be-03), afficher les noms comme du texte dans la liste et le détail. Afficher « Vous » si les UUID correspondent sans tenir compte de la casse, « Non affecté » si l’agent est absent et « Non renseigné » si une personne identifiée n’a pas de nom exploitable.

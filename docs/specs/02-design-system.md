# Système de design

Conserver les mêmes interactions au clavier et à la souris dans les deux thèmes.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [Architecture](../ARCHITECTURE.md)

## Critères de validation

### P2-01 · Définir couleurs, typographie et espacements

Mesurer le contraste des textes et des états de focus sur chaque surface.

### P2-02 · Implémenter les thèmes clair et sombre

Suivre le système par défaut puis conserver le choix explicite au rechargement.

### P2-03 · Créer les champs de formulaire partagés

Associer libellé, aide et erreur au champ. Tester les états désactivé et invalide.

### P2-04 · Créer tableaux, cartes, badges, dialogues et menus

Échap ferme la fenêtre et rend le focus au déclencheur. Un badge reste lisible sans couleur.

### P2-05 · Créer notifications, squelettes et états vides ou en erreur

Annoncer les messages une fois. Distinguer absence de données, chargement et échec avec nouvelle tentative.

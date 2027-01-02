# Renouvellement de session

Retrouver son écran après rechargement sans conserver de JWT dans le navigateur au-delà de la page.

[Plan](../TASKS.md) · [Contrat API](../API.md) · [BE-04](https://github.com/SdmTechWorld/codex-api-demo/blob/main/docs/specs/03-authentication.md#optional-browser-session-be-04)

## Critères de validation

### P14-01 · Renouveler et restaurer la session

En mode HTTPS activé, restaurer le compte avant toute route privée, anticiper l’expiration, valider le profil et purger les données en cas de changement de rôle. Coordonner les rotations entre onglets, éviter les boucles sur 401 et ne jamais rejouer une mutation. Révoquer la session à la déconnexion et empêcher une réponse tardive de la rétablir. Conserver le mode JWT seul par défaut.

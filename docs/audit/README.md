# P12-01 · Accessibilité et adaptation aux écrans

**Deux arrêts de tabulation inutiles ont été supprimés sur le tableau de bord.** Les valeurs des graphiques restent disponibles dans les légendes textuelles. Les autres écrans testés ont conservé leur mise en page sans débordement horizontal de la page.

## Reproduire le parcours au clavier

1. Depuis la connexion, appuyer sur Tab puis Entrée sur « Aller au contenu ». Vérifier que le focus rejoint le contenu principal. Saisir les identifiants d’un administrateur de test et valider avec Entrée.
2. Ouvrir le tableau de bord avec des compteurs non nuls et au moins un ticket récent. Placer le focus sur « Voir les tickets » puis appuyer sur Tab.
3. Vérifier le contour de focus autour de « Liste des tickets ». Appuyer encore sur Tab pour atteindre le lien du premier ticket.
4. À 360 px, ouvrir « Menu » avec Entrée, avancer dans la navigation puis appuyer sur Échap. Vérifier le retour au bouton. Répéter avec le menu du compte et la flèche bas.

### Étape 2 · Avant la correction

Les deux anneaux Recharts recevaient le focus malgré leur conteneur masqué aux technologies d’assistance. Il fallait trois pressions sur Tab pour atteindre la liste. La règle axe-core `aria-hidden-focus` signalait les deux graphiques.

![Après une tabulation, le focus encadre le diagramme par statut.](avant.png)

### Étape 3 · Après la correction

Dans `DistributionDonut.tsx`, `rootTabIndex={-1}` retire chaque anneau décoratif de la séquence clavier. Une pression sur Tab suffit. Le test de régression dans `src/app/AppRoutes.test.tsx` vérifie les deux graphiques et la destination du focus.

![Après une tabulation, le focus encadre la liste des tickets récents.](apres.png)

## Matrice de vérification

Build de production dans Chromium 156 sous Linux avec profil administrateur et données fictives. Les captures montrent les vues à 1 440 px avant et après défilement automatique vers le focus.

| Contrôle        | Conditions                                                                            | Résultat                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Mise en page    | 360, 768 et 1 440 px de large, hauteur 800 px, clair et sombre                        | Aucun défilement horizontal de la page. Les lignes des tickets et comptes deviennent des cartes à 360 px. |
| Zoom navigateur | 200 % sur 1 440 × 800, fenêtre utile de 720 × 400 pixels CSS, clair et sombre         | Navigation repliée et contenu accessible par défilement vertical.                                         |
| Clavier         | Étapes 1 à 4                                                                          | Lien d’évitement, ordre de tabulation et retour du focus vérifiés.                                        |
| Thème système   | Préférence du navigateur basculée de sombre à clair                                   | Le thème suit les deux changements.                                                                       |
| axe-core 4.14.1 | 360 px clair et 1 440 px sombre, règles wcag2a, wcag2aa et wcag21aa, contraste inclus | Aucune violation détectée sur les états examinés après correction.                                        |

Écrans vérifiés pour la mise en page, le zoom et les règles automatiques : connexion, inscription, tableau de bord, liste des tickets, détail, création, modification, utilisateurs, profil, erreurs 403 et 404.

## Limites

Les réponses API étaient simulées. Le contrôle clavier porte sur le parcours décrit. Les tests ne couvrent ni les lecteurs d’écran, ni les appareils physiques, ni les autres moteurs de navigateur. Les résultats automatiques ne suffisent pas à certifier la conformité WCAG.

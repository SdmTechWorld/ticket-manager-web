# Expérience cible

Un client signale une panne depuis son téléphone. Il retrouve son ticket dès
la création, lit la réponse de l’agent et répond dans le même fil. L’agent
se l’affecte, passe en cours, résout puis clôture. Si la panne revient,
il rouvre le ticket avec la même conversation et la même affectation.

## Navigation

| Destination                       | Public                        |
| --------------------------------- | ----------------------------- |
| /login et /register               | Visiteurs                     |
| /tickets, /tickets/new, /profile  | Comptes connectés             |
| /tickets/:id et /tickets/:id/edit | Selon propriété, état et rôle |
| /dashboard                        | Agents et administrateurs     |
| /admin/users                      | Administrateurs               |

Après connexion, ouvrir les tickets pour le client, le tableau de bord pour
le personnel. Une route interdite renvoie vers /403. Une route inconnue
ou un ticket masqué donne une vue 404 sans révéler d’information.

## Mise en page

Sur grand écran, placer la navigation à gauche, la recherche et le compte en
haut. Donner la priorité à « Nouveau ticket », aux filtres actifs et au titre.
Sur mobile, rabattre la navigation, transformer chaque ligne en carte et
conserver les actions essentielles sans survol. Dans le détail, regrouper
statut, priorité et affectation près du titre, avec le fil en dessous.
Le tableau de bord présente les indicateurs, les répartitions par statut et
priorité, la charge des agents et les tickets récents.

## Identité et accessibilité

Fond #F8FAFC, navigation #0F172A, action #4F46E5. Accents #16A34A, #D97706
et #DC2626 associés à un libellé. Vérifier les contrastes dans les deux thèmes
avant emploi. Grille de 4 px, texte courant de 16 px, hiérarchie par titres.
Viser WCAG 2.2 AA, focus visible, réduction du mouvement, alternatives textuelles
aux graphiques et conservation des saisies après erreur réseau.

## Évolutions après le MVP

Évaluer Kanban et filtres enregistrés avec les agents. Historique, pièces
jointes, alertes temps réel, SLA et SSO nécessitent des décisions API et
de confidentialité. Prévoir ensuite traduction, export et usage hors ligne
avec une politique de purge des données privées.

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

Les [variables partagées](../src/styles/tokens.css) alimentent Tailwind et les
composants shadcn/ui. Utiliser les rôles sémantiques dans les composants.

| Usage                            | Variables                             | Référence claire          |
| -------------------------------- | ------------------------------------- | ------------------------- |
| Page, carte, texte               | background, card, foreground          | #F8FAFC, #FFFFFF, #0F172A |
| Texte secondaire                 | muted-foreground                      | #475569                   |
| Action, focus                    | primary, ring                         | #4F46E5, #4338CA          |
| Sélection                        | secondary, secondary-foreground       | #E8E6FF, #4232BD          |
| Succès, avertissement, danger    | success, warning, danger              | #16A34A, #D97706, #DC2626 |
| Libellés associés sur fond clair | success-ink, warning-ink, destructive | #166534, #92400E, #B91C1C |

Réserver les accents aux décorations accompagnées d’un libellé. Utiliser
`border` pour les séparateurs décoratifs et `input` pour les contours utiles.
Sur le bandeau sombre, utiliser `inverse-foreground`, `inverse-muted` et
`inverse-ring`. Les tests de contraste exigent 4,5:1 pour les textes et
3:1 pour le focus et les contours utiles. Les deux extrémités du dégradé
sont testées. Le motif assombrit le fond.

### Typographie et rythme

Police système sans empattement, identifiants en monospace. Avec une racine
de 16 px, les tailles label, caption, control, body, brand et section donnent
12, 14, 15, 16, 20 et 30 px. Le titre page varie entre 28 et 42 px.
Interligne de 1,5 pour le corps et de 1,2 pour les titres. Graisses 550
pour les commandes, 600 pour les identifiants et 700 pour les titres.

La grille suit le pas Tailwind de 0,25 rem. Par exemple, `gap-2` et
`gap: --spacing(2)` donnent 8 px à la taille de référence. Préférer
8 à 12 px entre éléments liés, 16 à 24 px dans les groupes et 32 px
entre blocs sur grand écran.

Viser WCAG 2.2 AA, focus visible, réduction du mouvement, alternatives textuelles
aux graphiques et conservation des saisies après erreur réseau.

## Évolutions après le MVP

Évaluer Kanban et filtres enregistrés avec les agents. Historique, pièces
jointes, alertes temps réel, SLA et SSO nécessitent des décisions API et
de confidentialité. Prévoir ensuite traduction, export et usage hors ligne
avec une politique de purge des données privées.

## Choix du thème

Le sélecteur de l’en-tête propose Système, Clair et Sombre. Par défaut,
Système suit la préférence du navigateur, y compris ses changements en
cours de session. Clair et Sombre enregistrent uniquement `light` ou `dark`
dans `localStorage` sous la clé `ticket-manager.theme` pour cette origine.
Revenir à Système supprime la clé. Si le stockage est bloqué, le choix
reste valable sur la page en cours.

Le document applique la classe `dark` avant le premier rendu. Le thème
sombre redéfinit les variables sémantiques et conserve le bandeau inversé.
Utiliser `solid-foreground` sur les fonds success-ink et destructive.

## Champs de formulaire

Utiliser [FormField](../src/components/ui/form-field.tsx) pour les saisies,
les zones de texte et les listes natives. Le formulaire parent fournit
l’erreur de validation et conserve les données. Le champ associe le libellé,
l’aide et l’erreur à un identifiant stable. Un identifiant explicite doit
être unique. Une erreur active `aria-invalid` et apparaît dans une alerte.

```tsx
<FormField label="Titre" name="title" required hint="150 caractères maximum" error={errors.title} />
<FormField as="textarea" label="Description" name="description" rows={5} required />
<FormField as="select" label="Priorité" name="priority" defaultValue="MEDIUM">
  <option value="LOW">Basse</option>
  <option value="MEDIUM">Moyenne</option>
  <option value="HIGH">Haute</option>
  <option value="CRITICAL">Critique</option>
</FormField>
```

Les attributs natifs, événements et références React 19 sont transmis au
contrôle. Un champ `disabled` est exclu de la navigation et de la soumission.
Pour garder une valeur de saisie non modifiable dans le formulaire, utiliser
`readOnly` sur un champ texte. Le symbole * marque les champs obligatoires.

### Tableaux, cartes et interactions

Une `Card` regroupe le contenu d’une section. Lui donner un nom accessible.
`Table` exige une légende et permet le défilement horizontal au clavier.
Les `Badge` affichent toujours un libellé qui indique l’état sans dépendre de la couleur.

Utiliser un bouton comme déclencheur de `Dialog` ou `DropdownMenu`.
Le dialogue possède un titre, une description et un bouton Fermer.
Les flèches parcourent les actions disponibles du menu, Entrée valide et
Échap ferme le menu ou le dialogue en rendant le focus au déclencheur.

### Notifications et états de chargement

Garder `Feedback` monté dès l’état `idle` pour que les lecteurs d’écran
détectent les mises à jour. Un seul message est renseigné à la fois.
`notification` reste visible jusqu’à sa fermeture ou au changement de contexte.
Après fermeture, rendre le focus au déclencheur avec `onDismiss`.

Pendant une requête, utiliser `loading` avec un libellé précis. Les composants
`Skeleton` sont décoratifs et restent fixes si les animations sont réduites.
Réserver `empty` à une réponse réussie sans résultat. Pour `error`, fournir
un message compréhensible sans détail technique et relancer la requête via
`onRetry` en repassant à `loading`. Éviter de doubler cette alerte avec
une notification.

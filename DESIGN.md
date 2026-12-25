# Campus360 : système de design, MVP 2

Statut : proposition, en attente de validation. Rien n'est encore appliqué à l'application.
Contexte et captures : `docs/design/mvp2-proposition.html`.
Prototypes : `prototypes/mvp2`, séparés de l'application.

## Principe

Un moment fort, puis des outils rapides. La maquette 3D de la FPK porte l'accueil. Le billet est le composant commun des autres pages. Aucune 3D WebGL hors de l'accueil.

## Couleur

Valeurs existantes, relevées dans `frontend/src/index.css` et `frontend/src/ui/Premium.css` :

| Nom | Valeur | Rôle |
|---|---|---|
| `--purple` | `#6a4cff` | Actions principales, sélection. 5,13:1 avec du blanc |
| `--lavender` | `#f3f0ff` | Fond des zones mises en avant |
| `--navy` | `#1e284a` | Titres et texte fort. 12,8:1 sur lavande |
| `--canvas` | `#f8f9ff` | Fond de page |
| `--surface` | `#ffffff` | Surfaces |
| `--border` | `#eae7f5` | Séparateurs |
| `--muted` | `#68748d` | Texte secondaire, sur blanc uniquement (4,7:1) |

`index.css` et `Premium.css` définissent deux valeurs pour `--canvas`, `--border` et `--muted`. Celles de `Premium.css` sont appliquées aujourd'hui et sont gardées ici.

Extensions proposées :

| Nom | Valeur | Rôle |
|---|---|---|
| `--purple-deep` | `#4b33c8` | Liens et texte violet. 7,2:1 sur lavande |
| `--purple-ink` | `#2a1c7a` | Vitres de la maquette, aplat sombre |
| `--lavender-2` | `#e9e3ff` | Billets, faces de la maquette |
| `--lavender-3` | `#c9bfff` | Ombres de la maquette, traits |
| `--text` | `#4a5673` | Texte courant |
| `--amber` | `#ffb52e` | Uniquement : « il se passe quelque chose ici ». Repris du logo, jamais utilisé pour du texte |

États existants conservés : succès `#1d6f50` sur `#e1f6eb`, erreur `#a3364a` sur `#fcebed`. Un événement passé n'est pas une erreur : il s'affiche en neutre.

Pas de mode sombre : le site n'en a pas, et le texte bleu nuit du logo y serait illisible.

## Typographie

Inter variable, seule famille. Fichier WOFF2 latin d'environ 65 Ko à la place du TTF de 877 Ko. Les noms de clubs en arabe utilisent la police système.

| Usage | Taille / interligne | Graisse |
|---|---|---|
| Titre d'accueil | 44 à 76 / 1,0 | 750, approche -0,045em |
| Titre de page | 30 à 44 / 1,08 | 720 |
| Titre de section | 26 / 1,2 | 700 |
| Titre de billet | 21 / 1,2 | 700 |
| Introduction | 19 / 1,55 | 400 |
| Texte | 16 / 1,6 | 400 |
| Interface | 15 / 1,4 | 600 |
| Détail | 13 / 1,4 | 500 |

Minimum 13 px. Les dates et les chiffres utilisent `tabular-nums`. Lignes de 66 caractères au plus.

## Espacement et mise en page

Échelle : 4, 8, 12, 16, 24, 32, 48, 64, 96. Contenu : 1180 px au plus. Marges latérales : 20 px sur téléphone, 32 px ensuite. Texte aligné à gauche. Un seul élément principal par page.

## Forme et profondeur

- Arrondis : 12 (boutons, champs), 20 (billets, surfaces), 999 (avatars, étiquettes).
- Ombre : une seule, `0 26px 30px #4b33c82e`, réservée aux objets manipulables comme les billets. Les surfaces fixes utilisent la couleur ou un trait.

## Composants

- **Bouton** : principal violet plein, secondaire bordé, discret en texte. Hauteur minimale 44 px. Focus visible : contour violet de 3 px décalé de 3 px.
- **Billet** : date en grand sur la souche, titre, salle, heure, logo du club, places restantes. Formats grand, compact et souche. États : disponible, inscrit, complet, suspendu, annulé, passé, toujours écrits en toutes lettres.
- **En-tête** : fond uni, identique pour tous les rôles. Sur téléphone, une ligne en haut et la navigation en bas.
- **Assistant** : place fixe dans la navigation, jamais posé sur le contenu.
- **Maquette** : volumes simples, une salle éclairée par lieu d'événement à venir. Version dessinée en SVG sans WebGL.

## Mouvement

- 160 ms pour un retour d'action, 240 ms pour une ouverture, courbe `cubic-bezier(.2,.7,.2,1)` (valeurs existantes).
- L'animation répond à une action ou montre un changement d'état. Pas d'apparition en fondu à chaque section.
- `prefers-reduced-motion` : maquette fixe, aucun retournement, aucun déplacement.

## Images et icônes

Icônes de `frontend/src/ui/Icons.jsx`. Logos réels des clubs. Photo de la faculté sur les pages institutionnelles. Pas d'emoji dans l'interface.

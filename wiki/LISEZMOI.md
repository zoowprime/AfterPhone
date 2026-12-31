# Lore et Hall of Fame du wiki

Les textes et les images de ces deux pages sont dans ce dossier. Le site les affiche dès sa mise en ligne.
Tant qu'un dossier ne contient aucune fiche, sa page affiche « bientôt ».
(Le règlement, lui, est dans `reglement/` d'AfterBot.)

Le texte s'écrit comme sur Discord : `**gras**`, `*italique*`, `### titre`, `- liste`, `> citation`.

## Lore : `lore/`

Le livre d'histoire de Leonida. Un fichier par chapitre, dans l'ordre des numéros : `05-le-refuge.md`.

```
---
titre: Le refuge
dates: 1687 – 1763
style: colonial
---

Le récit, sur la page de gauche.

===

:::lettre
lieu: Fort Mose
date: Juin 1740
signature: Un milicien
cachet: cire
---
Le texte de la lettre.
:::
```

- `===` : page suivante (deux pages côte à côte). `=== double` : une page sur toute la largeur.
- `style` : la direction artistique du chapitre. `atlas`, `origines`, `pirate`, `enluminure`, `colonial`, `registre`,
  `seminole`, `deuil`, `industriel`, `victorien`, `deco`, `pastel`, `cuba`, `neon`, `tabloid`, `street`, `ecran`, `neuf`.
  Elles sont dans `src/panel/portal/book/Book.css`.

Les pièces accrochées aux pages, entre `:::nom` et `:::`. En haut les informations, puis `---`, puis le texte :

| Pièce | Informations |
| --- | --- |
| `lettre` | `lieu`, `date`, `signature`, `cachet` (`cire` ou `fleur`) |
| `memoire` | `titre`, `auteur` |
| `journal` | `nom`, `date`, `prix`, `titre`, `soustitre` |
| `registre` | `titre`, `colonnes` séparées par des barres, puis une ligne de texte par ligne du tableau |
| `rapport` | `titre`, `date`, `tampon` |
| `telegramme` | voir `10-naissance-de-vice-city.md` |
| `photo` | `image`, `forme` (`gravure`, `portulan`, `carte-postale`, `polaroid`, `photo`), `legende` |
| `carte` | voir `00-la-carte.md` |
| `fil` | un message par ligne : qui, quand, texte, séparés par des barres |
| `article` | `source`, `date`, `titre`, `image` |
| `affiche` | aucune : `#` et `##` pour les gros titres |

Les images vont dans `lore/images/`, en `.webp`.

## Hall of Fame : `hall-of-fame/`

Deux fichiers du même nom par personnage, dans l'ordre des numéros :

- `1-prenom-nom.md` : la fiche.
- `1-prenom-nom.webp` (ou `.jpg`, `.png`) : son image, en hauteur de préférence (3:4). Facultative.

```
---
nom: Prénom Nom
fin: Mort RP
---

La description du personnage.
```

`fin` : `Mort RP` ou `Arrêt du personnage`.

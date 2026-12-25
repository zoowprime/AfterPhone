# Carte de Leonida

Fichiers fabriqués par `scripts/carte/preparer.py`, lus par `src/panel/map/leonida.js`.

- `tiles/<niveau>/<x>-<y>.webp` : le fond de carte découpé, huit niveaux de précision. Un morceau de mer sans détail n'a pas de fichier.
- `tiles.json` : la liste des morceaux présents, niveau par niveau.
- `places.json` : les villes et quartiers (`names`) et les lieux du jeu (`places`). Coordonnées de 0 à 1024, y vers le bas.
- `places/<id>.webp` : la photo d'un lieu.

Après un changement d'images, augmenter `MAP_VERSION` dans `src/panel/map/leonida.js`.

## Source et licence

Données : [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (fbritoferreira), licence
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Découpées, réduites et traduites pour After Story.
La mention en bas de la carte est obligatoire : ne pas la retirer.
Les images du jeu appartiennent à Rockstar Games et Take-Two. Usage de fans, non commercial.

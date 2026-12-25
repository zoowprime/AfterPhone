# Carte de Leonida

Fichiers fabriqués par `scripts/carte/preparer.py` (les lieux) puis `scripts/carte/fond.py` (le fond), lus par `src/panel/map/leonida.js`.

- `tiles/<niveau>/<x>-<y>.webp` : la vue aérienne découpée, huit niveaux de précision. Le plus précis (37 cm par pixel) couvre les villes et les alentours des lieux. Un morceau absent est remplacé par celui du dessus, agrandi.
- `tiles.json` : la liste des morceaux présents, niveau par niveau.
- `places.json` : les villes et quartiers (`names`) et les lieux du jeu (`places`). Coordonnées de 0 à 1024, y vers le bas.
- `places/<id>.webp` : la photo d'un lieu.

Après un changement d'images, augmenter `MAP_VERSION` dans `src/panel/map/mapFiles.js`.

## Source et licence

Fond : vue aérienne de [LeonidaPedia](https://leonidapedia.wiki/downloads/maps), faite avec les fichiers du jeu. Le site n'indique pas
de licence. Couleurs retouchées pour After Story.

Lieux et photos : [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (fbritoferreira), licence
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Triés, réduits et traduits pour After Story.
Les trajets des taxis viennent des routes de la même source (AfterBot `scripts/carte/routes.py`).
La mention « Lieux et routes » en bas de la carte est obligatoire : ne pas la retirer.
Les images du jeu appartiennent à Rockstar Games et Take-Two. Usage de fans, non commercial.

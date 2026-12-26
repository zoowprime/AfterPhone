# Carte de Leonida

Lus par `src/panel/map/leonida.js`. Fabriqués par `scripts/carte/` : `plan.py` (la carte), `zones.py` (les quartiers),
`preparer.py` (les lieux) et `fond.py` (la vue aérienne).

- `plan/<niveau>/<x>-<y>.pbf` : la carte en formes (eau, verdure, routes, bâtiments avec leur vraie hauteur), six niveaux. Un morceau absent est la pleine mer.
- `plan.json` : la liste des morceaux présents. Aucun autre n'est demandé.
- `zones.json` : les noms des comtés, villes et quartiers, avec leurs contours. Les noms viennent du jeu, les contours sont calculés et donc approximatifs.
- `tiles/<niveau>/<x>-<y>.webp` : la vue aérienne découpée, qui ne sert plus qu'aux petits aperçus (points GPS dans Messages, contacts), huit niveaux de précision. Le plus précis (37 cm par pixel) couvre les villes et les alentours des lieux. Un morceau absent est remplacé par celui du dessus, agrandi.
- `tiles.json` : la liste des morceaux présents, niveau par niveau.
- `places.json` : les lieux du jeu (`places`). Coordonnées de 0 à 1024, y vers le bas.
- `places/<id>.webp` : la photo d'un lieu.

Après un changement d'images, augmenter `MAP_VERSION` dans `src/panel/map/mapFiles.js`.

## Source et licence

Plan et vue aérienne : [LeonidaPedia](https://leonidapedia.wiki/downloads/maps), faits avec les fichiers du jeu. Le site n'indique pas
de licence. Couleurs retouchées pour After Story.

Lieux, photos et hauteurs des bâtiments : [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (fbritoferreira), licence
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Triés, réduits et traduits pour After Story.
Les trajets des taxis viennent des routes de la même source (AfterBot `scripts/carte/routes.py`).
La mention « Lieux » en bas de la carte est obligatoire : ne pas la retirer.
Les images du jeu appartiennent à Rockstar Games et Take-Two. Usage de fans, non commercial.

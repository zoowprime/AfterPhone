"""Photos vues du ciel envoyées par les contacts (cambriolages et vols de véhicules).

    python3 scripts/carte/contacts.py ../AfterBot/src/heist/targets.json

Découpe la vue aérienne de la carte (public/map/tiles) autour de chaque lieu de targets.json
et écrit public/contacts/<id>.webp. Le lieu est toujours au centre de l'image.
"""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / "public/map/tiles"
OUT = ROOT / "public/contacts"
SIDE = 512
LEVEL = 7
WHOLE = SIDE * 2**LEVEL
# Largeur visible, dans les unités de la carte (une unité : environ 32 m)
WIDTH = {"home": 3.2, "villa": 4.4}
PIXELS = 440


def pixel(value, start):
    """Même calcul que GROUND dans src/panel/map/mapFiles.js."""
    return (value / 1024 / 0.75 - start) * WHOLE


def tile(x, y):
    """Le morceau le plus précis, ou celui du dessus agrandi."""
    for up in range(LEVEL + 1):
        path = TILES / str(LEVEL - up) / f"{x >> up}-{y >> up}.webp"
        if not path.exists():
            continue
        image = Image.open(path).convert("RGB")
        if not up:
            return image
        part = SIDE / 2**up
        left, top = (x % 2**up) * part, (y % 2**up) * part
        return image.resize((SIDE, SIDE), Image.LANCZOS, box=(left, top, left + part, top + part))
    raise FileNotFoundError(f"{x}-{y}")


def photo(place):
    half = WIDTH.get(place.get("type"), 5) / 2
    left, right = (round(pixel(place["x"] + d, 1 / 12)) for d in (-half, half))
    top, bottom = (round(pixel(place["y"] + d, 1 / 8)) for d in (-half, half))
    image = Image.new("RGB", (right - left, bottom - top))
    for x in range(left // SIDE, right // SIDE + 1):
        for y in range(top // SIDE, bottom // SIDE + 1):
            image.paste(tile(x, y), (x * SIDE - left, y * SIDE - top))
    return image.resize((PIXELS, PIXELS), Image.LANCZOS)


def main():
    OUT.mkdir(exist_ok=True)
    places = [p for group in json.loads(Path(sys.argv[1]).read_text()).values() for p in group]
    for place in places:
        photo(place).save(OUT / f"{place['id']}.webp", quality=76)
    print(f"{len(places)} photos dans {OUT.relative_to(ROOT)}")


main()

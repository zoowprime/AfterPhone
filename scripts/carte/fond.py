"""CARTE DE LEONIDA : prépare le fond en couleur, public/map/tiles, à partir de la vue aérienne de LeonidaPedia.

    git clone --depth 1 https://github.com/fbritoferreira/gta6 /tmp/gta6
    python3 scripts/carte/fond.py /tmp/gta6/public /tmp/aerien

Le deuxième dossier garde les images téléchargées (environ 200 Mo) : relancer ne retélécharge rien.
- public/map/tiles/<z>/<x>-<y>.webp : 512 px par tuile, 8 niveaux. Le niveau 7 (37 cm par pixel) couvre
  les villes et les alentours de tous les lieux, le niveau 6 (75 cm) tout le reste de l'État.
- public/map/tiles.json : la liste des tuiles présentes. Pour les autres, la carte agrandit le niveau du dessus.
- Couleurs : terre plus claire et plus vive, mer bleu lagon, toits gris là où l'image a un trou.
La carte du jeu (même cadrage) dit où est l'eau. Demande curl, numpy et Pillow. À lancer après preparer.py.
"""

import json
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
SITE = "https://leonidapedia.wiki/media/"
AERIAL = "map-aerial/poster/leonida-aerial-1.5m.jpg"
GAME_MAP = "downloads/maps/leonida-pause-map-14336x16384-22fd22b068.png"
OUT = Path(__file__).resolve().parents[2] / "public" / "map"
SRC, CACHE = (Path(a) for a in sys.argv[1:3]) if len(sys.argv) == 3 else (None, None)
SIDE = 512
COLS, ROWS = 14336 // SIDE, 16384 // SIDE  # tuiles du niveau 5, celui de la grande image
DEEP = (12, 34, 47)  # haute mer dans l'image d'origine
# Mer : luminosité d'origine -> couleur
SEA_L = [0, 25, 60, 110, 170, 255]
SEA = np.array([[6, 62, 108], [8, 78, 128], [22, 118, 160], [58, 170, 190], [150, 214, 210], [250, 250, 240]], np.float32)
GREY = np.array([0.3, 0.59, 0.11], np.float32)


def fetch(files):
    """Télécharge ce qui manque : { adresse : fichier }."""
    todo = {url: f for url, f in files.items() if not f.exists()}
    for f in todo.values():
        f.parent.mkdir(parents=True, exist_ok=True)
    config = "".join(f'url="{SITE}{url}"\noutput="{f}"\n' for url, f in todo.items())
    if config:
        subprocess.run(["curl", "-sSf", "--parallel", "--parallel-max", "6", "--retry", "3", "-K", "-"], input=config, text=True, check=True)


def grade(image, game_map):
    """Les couleurs. game_map : le même endroit sur la carte du jeu, même taille."""
    a = np.asarray(image.convert("RGB")).astype(np.float32)
    m = np.asarray(game_map.convert("RGB")).astype(np.int16)
    water = Image.fromarray(((m[..., 2] - m[..., 0] > 30) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(2))
    light = a @ GREY
    blue = a[..., 2] - a[..., 0]
    land = 255 * (a / 255) ** 0.82
    grey = (land @ GREY)[..., None]
    land = (grey + (land - grey) * 1.36) * np.array([0.965, 1.015, 1], np.float32)
    # Toit absent de l'image : on voit la mer au travers
    hole = (np.clip((blue - 13) / 8, 0, 1) * np.clip((62 - light) / 12, 0, 1))[..., None]
    land += (np.array([150, 151, 155], np.float32) + (light[..., None] - 31) * 1.2 - land) * hole
    sea = np.stack([np.interp(light, SEA_L, SEA[:, c]) for c in range(3)], -1) * 0.8 + a * 0.2
    # Les pontons, les bateaux et la végétation ne deviennent pas bleus
    wet = (np.asarray(water).astype(np.float32) / 255 * np.clip((blue + 4) / 14, 0, 1))[..., None]
    return Image.fromarray(np.clip(land + (sea - land) * wet, 0, 255).astype(np.uint8))


def choose(aerial):
    """Tuiles des niveaux 6 et 7 qui valent la peine, en grilles vrai / faux."""
    small = np.asarray(aerial.resize((3584, 4096), Image.BOX)).astype(np.int16)
    seen = np.abs(small - np.array(DEEP)).max(2) > 14
    # Les villes sont en mauve sur le plan d'Open GTA 6 Map (son carré de 1024 fait les 3/4 du nôtre)
    plan = Image.new("RGB", (4096, 4096), (1, 90, 144))
    for f in (SRC / "tiles" / "day" / "1").glob("*.webp"):
        _, y, x = map(int, f.stem.split(","))
        plan.paste(Image.open(f).convert("RGB").resize((512, 512), Image.BOX), (x * 512, y * 512))
    plan = np.asarray(plan.transform((3584, 4096), Image.AFFINE, (0.75, 0, 256, 0, 0.75, 384))).astype(np.int16)
    city = (plan[..., 2] - plan[..., 1] > 8) & (plan[..., 0] > 190)
    cells = lambda mask, n: mask.reshape(n, 4096 // n, n * 7 // 8, 4096 // n).mean((1, 3))
    fine, wide = cells(city, 128) > 0.06, cells(seen, 64) > 0.02
    for p in json.loads((OUT / "places.json").read_text())["places"]:
        fx, fy = p["x"] / 768 - 1 / 12, p["y"] / 768 - 1 / 8
        for dx, dy in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            fine[int((fy + dy * 0.004) * 128), int((fx + dx * 0.004) * 128)] = True
    wide |= fine.reshape(64, 2, 56, 2).any((1, 3))
    # Une tuile de marge autour, sur la terre seulement
    p = np.pad(fine, 1)
    around = np.any([p[i : i + 128, j : j + 112] for i in range(3) for j in range(3)], axis=0)
    fine |= around & np.kron(wide, np.ones((2, 2), bool))
    return wide, fine


def path(z, x, y):
    return OUT / "tiles" / str(z) / f"{x}-{y}.webp"


def save(image, z, x, y):
    image.save(path(z, x, y), quality=74, method=5)


def fine_tile(job):
    z, x, y, corner = job  # corner : la carte du jeu au même endroit, avec 8 px de marge
    up = 2 ** (z - 5)
    game = corner.resize((corner.width * up, corner.height * up), Image.BICUBIC).crop((8 * up, 8 * up, 8 * up + SIDE, 8 * up + SIDE))
    save(grade(Image.open(CACHE / str(z) / f"{x}-{y}.webp"), game), z, x, y)


def main():
    fetch({AERIAL: CACHE / "aerien.jpg", GAME_MAP: CACHE / "jeu.png"})
    aerial = Image.open(CACHE / "aerien.jpg").convert("RGB")
    game = Image.open(CACHE / "jeu.png").convert("RGB")
    wide, fine = choose(aerial)
    picks = {6: wide, 7: fine}
    fetch({f"map-aerial/tiles512/{z}/{x}/{y}.webp?v=2": CACHE / str(z) / f"{x}-{y}.webp" for z, m in picks.items() for y, x in np.argwhere(m)})

    shutil.rmtree(OUT / "tiles", ignore_errors=True)
    names = [[] for _ in range(8)]
    for z in range(8):
        (OUT / "tiles" / str(z)).mkdir(parents=True)

    # Niveaux 0 à 5 : la grande image, réduite de moitié à chaque fois
    sea = grade(Image.new("RGB", (8, 8), DEEP), Image.new("RGB", (8, 8), (134, 182, 211))).getpixel((4, 4))
    print("couleur de la haute mer : #%02x%02x%02x" % sea)
    level = Image.new("RGB", (16384, 16384), sea)
    for y in range(ROWS):
        box = (0, y * SIDE, COLS * SIDE, (y + 1) * SIDE)
        level.paste(grade(aerial.crop(box), game.crop(box)), box[:2])
    for z in range(5, -1, -1):
        for y in range(2**z):
            for x in range(2**z):
                tile = level.crop((x * SIDE, y * SIDE, (x + 1) * SIDE, (y + 1) * SIDE))
                if z < 3 or max(abs(v - s) for band, s in zip(tile.getextrema(), sea) for v in band) > 12:
                    save(tile, z, x, y)
                    names[z].append(f"{x}-{y}")
        level = level.resize((level.width // 2, level.height // 2), Image.BOX)

    def jobs():
        for z, mask in picks.items():
            part = SIDE // 2 ** (z - 5)
            for y, x in np.argwhere(mask).tolist():
                names[z].append(f"{x}-{y}")
                yield z, x, y, game.crop((x * part - 8, y * part - 8, (x + 1) * part + 8, (y + 1) * part + 8))

    with ProcessPoolExecutor() as pool:
        for _ in pool.map(fine_tile, jobs(), chunksize=16):
            pass
    (OUT / "tiles.json").write_text(json.dumps(names, separators=(",", ":")))
    print("tuiles :", [len(n) for n in names])


if __name__ == "__main__":
    if not CACHE or not (SRC / "tiles" / "day").exists() or not (OUT / "places.json").exists():
        sys.exit(__doc__)
    main()

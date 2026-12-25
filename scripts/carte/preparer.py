"""CARTE DE LEONIDA : prépare public/map/ à partir du projet « Open GTA 6 Map » (CC BY 4.0).

    git clone --depth 1 https://github.com/fbritoferreira/gta6 /tmp/gta6
    python3 scripts/carte/preparer.py /tmp/gta6/public

- public/map/tiles/<z>/<x>-<y>.webp : le fond de carte (1024 px par tuile, 8 niveaux, 0 = tout Leonida).
  Une tuile vide (mer, plaine) n'est pas copiée : la carte agrandit alors celle du niveau du dessus.
- public/map/tiles.json : la liste des tuiles présentes.
- public/map/places.json : boutiques, banques, services publics… et les noms des lieux.
- public/map/places/<id>.webp : la photo du bâtiment dans le jeu, quand il y en a une.
Les coordonnées vont de 0 à 1024 (x vers la droite, y vers le bas).
Demande Pillow (pip install pillow).
"""

import json
import re
import shutil
import statistics
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else None
OUT = Path(__file__).resolve().parents[2] / "public" / "map"
MAX_Z = 7  # chez Open GTA 6 Map, nos niveaux 0 à 7 s'appellent -2 à 5
FLAT = 6  # écart de couleur (sur 255) sous lequel une tuile n'apporte rien de plus que sa mère

# type de lieu chez Open GTA 6 Map -> catégorie de la carte (src/panel/map/categories.js)
TYPES = {
    "Bank": "bank",
    "Hospital": "hospital",
    "Police station": "police",
    "Fire station": "fire",
    "Clothes shop": "clothes",
    "Clothing Souvenir": "clothes",
    "Clothing Sportswear": "clothes",
    "Shoe shop": "shoes",
    "Hair salon": "hair",
    "Tattoo parlour": "tattoo",
    "Gym": "gym",
    "Ammu-Nation": "guns",
    "Convenience store": "grocery",
    "Liquor store": "liquor",
    "Gas station": "gas",
    "Food and drink": "food",
    "Café and takeout": "food",
    "Cafe Takeout": "food",
    "Bar": "bar",
    "Nightclub": "bar",
    "Car Dealership": "cars",
    "Mod shop": "garage",
    "Pay 'n' Spray": "garage",
    "Car wash": "garage",
    "Electronics": "electronics",
    "Phone Store": "electronics",
    "Airport": "transport",
    "Station": "transport",
    "Ferry": "transport",
    "Marina": "transport",
    "Landmark": "landmark",
    "Golf": "leisure",
    "Cinema": "leisure",
    "ATM": "atm",
}
# Bijouteries et prêteurs sur gages portent le même type : on les sépare par le nom
PAWN = re.compile(r"pawn|empe[nñ]o|fast cash", re.I)
# Dans places.json, seulement ce que locations.json n'a pas
EXTRA = {
    "Vice City Hall": "government",
    "J.C. Anglin United States Courthouse": "government",
    "Rockridge Neighborhood Service Center": "government",
    "Reynold's Pharmacy": "hospital",
}
# Noms laissés en anglais faute de mieux : on les écrit en français
FRENCH = {"Police Station": "Poste de police", "Hair salon": "Salon de coiffure", "Clothes shop": "Magasin de vêtements", "Gas Station": "Station-service",
          "ATM": "Distributeur", "Cafe": "Café", "Mod shop": "Garage custom"}
# Lieux classés ailleurs, ou qui n'ont rien à faire sur la carte de la ville
MOVED = {"Vice City Courthouse": "government", "Leonida Penitentiary": "police"}
SKIP = re.compile(r"dilapidated|cal's house|isolated|trash island|wavy|sandbar|nudist|dexter|garage$|lighthouse \(north\)|underwater|secret|mandy|psychic|roadhouse sign|leonida keys$", re.I)

# Noms écrits sur la carte : [nom, x, y, rang]. Rang 1 : villes ; 2 : quartiers et petites villes ; 3 : îles, clés, lieux.
# None : position calculée (milieu des lieux connus de ce quartier).
NAMES = [
    ("Vice City", 478, 498, 1), ("Vice Beach", 557, 478, 1), ("Port Gellhorn", 305.8, 379.8, 1),
    ("Ambrosia", 415.8, 380.8, 1), ("Hamlet", 421.4, 610.6, 1), ("Key Lento", 437, 700.4, 1),
    ("Capri", 289.3, 506.8, 1), ("Watson Bay", 358.9, 619.5, 1), ("Waning Sands", 503.1, 387.4, 1),
    ("Gloriana Key", 533.3, 557, 1),
    ("Downtown", None, None, 2), ("Crosstown", None, None, 2), ("Rockridge", None, None, 2),
    ("Southside", None, None, 2), ("Stockyard", None, None, 2), ("Salton", None, None, 2),
    ("Tequesta", None, None, 2), ("Decor District", 504.5, 442.7, 2), ("Little Cuba", None, None, 2),
    ("La Perle", None, None, 2), ("Bayside", 499.4, 479, 2), ("Shoreline", None, None, 2),
    ("Balsero", None, None, 2), ("Peacock Bay", 472.6, 568.7, 2), ("Tisha-Wocka", None, None, 2),
    ("Ocean Beach", 565, 493, 2), ("Washington Beach", 563.8, 449.4, 2), ("Leaf Links", None, None, 2),
    ("Rialto Islands", None, None, 2), ("Port Vice City", None, None, 2), ("Catalan Key", None, None, 2),
    ("Vice City International Airport", 436.2, 528.8, 2),
    ("Belville", 469.7, 421, 2), ("Millport", 485, 311, 2), ("Draper Island", None, None, 2),
    ("Redhill", None, None, 2), ("Buckskin", None, None, 2), ("Emerald Springs", 384.6, 431.1, 2),
    ("Yorktown", None, None, 3), ("Moreau", None, None, 3), ("Bluegrass", None, None, 3),
    ("Goose Key", None, None, 3), ("Maroon Key", None, None, 3), ("Bobcat Key", None, None, 3),
    ("Abismo Key", None, None, 3), ("Starfish Island", None, None, 3), ("Tequesta Retreat", None, None, 3),
    ("Peregrine Bay", None, None, 3),
]


def tile(z, x, y):
    z -= 2
    return SRC / ("tiles" if z >= 0 else "tiles-low") / "day" / str(z) / f"{z},{y},{x}.webp"


def keep(job):
    """Vrai si la tuile montre autre chose que sa mère agrandie."""
    z, x, y = job
    parent = tile(z - 1, x // 2, y // 2)
    if z == 0 or not parent.exists():
        return job, True
    small = Image.open(tile(z, x, y)).convert("RGB").resize((256, 256), Image.BOX)
    corner = (x % 2 * 512, y % 2 * 512)
    big = Image.open(parent).convert("RGB").crop((*corner, corner[0] + 512, corner[1] + 512)).resize((256, 256), Image.BOX)
    return job, max(high for _, high in ImageChops.difference(small, big).getextrema()) > FLAT


def make_tiles():
    jobs = []
    for z in range(MAX_Z + 1):
        for f in tile(z, 0, 0).parent.glob("*.webp"):
            _, y, x = map(int, f.stem.split(","))
            jobs.append((z, x, y))
    with ProcessPoolExecutor() as pool:
        kept = {job for job, ok in pool.map(keep, jobs, chunksize=32) if ok}
    # Une tuile gardée garde toutes ses mères : on remonte toujours d'un seul niveau à la fois
    for z, x, y in list(kept):
        while z:
            z, x, y = z - 1, x // 2, y // 2
            if tile(z, x, y).exists():
                kept.add((z, x, y))
    shutil.rmtree(OUT / "tiles", ignore_errors=True)
    names = [[] for _ in range(MAX_Z + 1)]
    for z, x, y in sorted(kept):
        (OUT / "tiles" / str(z)).mkdir(parents=True, exist_ok=True)
        shutil.copyfile(tile(z, x, y), OUT / "tiles" / str(z) / f"{x}-{y}.webp")
        names[z].append(f"{x}-{y}")
    (OUT / "tiles.json").write_text(json.dumps(names, separators=(",", ":")))
    print("tuiles :", len(kept), "sur", len(jobs))


def make_places():
    locations = json.loads((SRC / "data" / "locations.json").read_text())
    extra = json.loads((SRC / "data" / "places.json").read_text())
    names = []
    for name, x, y, rank in NAMES:
        if x is None:
            spots = [p for p in locations + extra if name in [a.strip() for a in (p.get("area") or "").split(",")]]
            x = statistics.median(p["x"] for p in spots)
            y = statistics.median(p["y"] for p in spots)
        names.append({"name": name, "x": round(x, 2), "y": round(y, 2), "rank": rank})

    ranks = {n["name"]: n["rank"] for n in names}

    def area(p):
        """Quartier ou ville écrit par Open GTA 6 Map : le plus précis d'abord, vide si inconnu."""
        parts = [a.strip().replace("Vice Decor District", "Decor District") for a in (p.get("area") or "").split(",")]
        known = sorted((a for a in parts if a in ranks), key=lambda a: -ranks[a])
        # « Lombank - Bayside » : le quartier est dans le nom
        return next((n for n in ranks if ranks[n] > 1 and n in p["name"]), known[0] if known else "")

    out = []
    shutil.rmtree(OUT / "places", ignore_errors=True)
    (OUT / "places").mkdir(parents=True)

    def add(p, cat):
        name = re.sub(r"\s*\(GTA\+\)", "", p["name"]).strip()
        name = FRENCH.get(name, name)
        item = {"id": p["id"], "cat": cat, "name": name, "x": round(p["x"], 2), "y": round(p["y"], 2), "area": area(p)}
        shot = p.get("screenshot")
        if shot and (SRC / shot).exists():
            im = Image.open(SRC / shot).convert("RGB")
            im.thumbnail((1280, 1280))
            im.save(OUT / "places" / f"{p['id']}.webp", quality=80, method=4)
            item["photo"] = True
        out.append(item)

    for p in locations:
        cat = TYPES.get(p["type"])
        if p["type"] == "Smash 'n' Grab":
            cat = "pawn" if PAWN.search(p["name"]) else "jewelry"
        cat = MOVED.get(p["name"], cat)
        if cat and not SKIP.search(p["name"]):
            add(p, cat)
    for p in extra:
        if EXTRA.get(p["name"]):
            add(p, EXTRA[p["name"]])
        elif p["kind"] == "hotel" and p["name"] != "Fence":
            add(p, "hotel")
    # Deux fiches pour le même endroit : on garde celle qui a une photo
    unique = []
    for p in sorted(out, key=lambda p: not p.get("photo")):
        if not any(u["cat"] == p["cat"] and abs(u["x"] - p["x"]) < 0.6 and abs(u["y"] - p["y"]) < 0.6 and u["name"] == p["name"] for u in unique):
            unique.append(p)
    unique.sort(key=lambda p: (p["cat"], p["name"]))
    ids = {p["id"] for p in unique}
    for f in (OUT / "places").glob("*.webp"):
        if f.stem not in ids:
            f.unlink()
    (OUT / "places.json").write_text(json.dumps({"names": names, "places": unique}, ensure_ascii=False, separators=(",", ":")))
    print("lieux :", len(unique), "dont avec photo :", sum(1 for p in unique if p.get("photo")))


if __name__ == "__main__":
    if not SRC or not (SRC / "tiles" / "day").exists():
        sys.exit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    make_places()
    make_tiles()

"""CARTE DE LEONIDA : prépare les lieux de public/map/ à partir du projet « Open GTA 6 Map » (CC BY 4.0).

    git clone --depth 1 https://github.com/fbritoferreira/gta6 /tmp/gta6
    python3 scripts/carte/preparer.py /tmp/gta6/public

- public/map/places.json : boutiques, banques, services publics… Le quartier de chacun est trouvé par le site, avec zones.json.
- public/map/places/<id>.webp : la photo du bâtiment dans le jeu, quand il y en a une.
Les coordonnées vont de 0 à 1024 (x vers la droite, y vers le bas).
Demande Pillow (pip install pillow). Le fond de carte est fait par fond.py.
"""

import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else None
OUT = Path(__file__).resolve().parents[2] / "public" / "map"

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

def make_places():
    locations = json.loads((SRC / "data" / "locations.json").read_text())
    extra = json.loads((SRC / "data" / "places.json").read_text())
    out = []
    shutil.rmtree(OUT / "places", ignore_errors=True)
    (OUT / "places").mkdir(parents=True)

    def add(p, cat):
        name = re.sub(r"\s*\(GTA\+\)", "", p["name"]).strip()
        name = FRENCH.get(name, name)
        item = {"id": p["id"], "cat": cat, "name": name, "x": round(p["x"], 2), "y": round(p["y"], 2)}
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
    (OUT / "places.json").write_text(json.dumps({"places": unique}, ensure_ascii=False, separators=(",", ":")))
    print("lieux :", len(unique), "dont avec photo :", sum(1 for p in unique if p.get("photo")))


if __name__ == "__main__":
    if not SRC or not (SRC / "tiles" / "day").exists():
        sys.exit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    make_places()

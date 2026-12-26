"""CARTE DE LEONIDA : les noms officiels et les contours des zones, public/map/zones.json. À lancer après plan.py.

    python3 scripts/carte/zones.py /tmp/gta6/public /tmp/plan

- Noms, positions et zooms : ceux de la carte du menu pause du jeu (LeonidaPedia, map-layers.zip).
- Contours : le jeu ne les donne pas dans ces fichiers. On les retrouve en faisant grandir chaque zone depuis
  son nom et depuis les lieux connus de ce quartier (Open GTA 6 Map), en s'arrêtant sur les autoroutes et
  l'eau, comme le fait le jeu. Ils sont donc approchés.
Coordonnées de 0 à 1024, comme places.json.
"""

import heapq
import io
import json
import subprocess
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np

OUT = Path(__file__).resolve().parents[2] / "public" / "map" / "zones.json"
LAYERS = "https://leonidapedia.wiki/media/downloads/data/map-layers-0121494c38.zip"
CELL = 8  # pixels de la carte du jeu, soit 12 m
REACH = 45  # une zone déborde en mer de 45 cases au plus
# Comme dans le jeu en français ; les autres noms ne changent pas
FRENCH = {"Downtown": "Centre-ville", "VCIA": "Aéroport de Vice City", "Atlantic Ocean": "Océan Atlantique", "Gulf of Leonida": "Golfe de Leonida",
          "Leonida Straits": "Détroit de Leonida"}
# Noms des lieux d'Open GTA 6 Map -> nom officiel
SAME = {"Vice Decor District": "Decor District", "Vice City International Airport": "VCIA", "Buckskin": "Buckskin Swamp", "Shoreline": "Downtown"}
# Trois découpages : de loin les comtés, puis les villes, puis les quartiers
LEVELS = {
    "county": ["county"],
    "town": ["subcounty", "city", "town"],
    "district": ["district", "area", "town", "city"],
}
SPLIT = {"Vice City", "Vice Beach"}  # au niveau des quartiers, ces villes laissent la place aux leurs


def cell(x, y):
    """Mètres du jeu -> case (colonne, ligne)."""
    return int((x + 14336) / 1.5 / CELL), int((13312 - y) / 1.5 / CELL)


def to_unit(col, row):
    """Case -> coordonnées de la carte du panel."""
    return [round((v * CELL / 16384 + start) * 768, 2) for v, start in ((col, 1 / 12), (row, 1 / 8))]


def grow(job):
    level, seeds, cost = job
    height, width = cost.shape
    flat = cost.ravel().tolist()
    best, owner = [1e9] * len(flat), [-1] * len(flat)
    heap = []
    for i, (_, spots) in enumerate(seeds):
        for (c, r), start in spots:
            if 0 <= c < width and 0 <= r < height:
                heapq.heappush(heap, (start, r * width + c, i))
    around = [(1, 1), (-1, 1), (width, 1), (-width, 1), (width + 1, 1.41), (width - 1, 1.41), (1 - width, 1.41), (-width - 1, 1.41)]
    while heap:
        d, k, i = heapq.heappop(heap)
        if best[k] <= d:
            continue
        best[k], owner[k] = d, i
        for step, far in around:
            n = k + step
            if 0 <= n < len(flat) and flat[n]:
                total = d + flat[n] * far
                if total < best[n]:
                    heapq.heappush(heap, (total, n, i))
    owner = np.array(owner, np.int16).reshape(height, width)
    zones = []
    for i, (name, _) in enumerate(seeds):
        mask = cv2.morphologyEx((owner == i).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        found, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        found = [ring for ring in found if cv2.contourArea(ring) > 150]
        if found:
            ring = cv2.approxPolyDP(max(found, key=cv2.contourArea), 5 if level == "county" else 2.2, True)[:, 0]
            zones.append({"name": FRENCH.get(name, name), "level": level, "ring": [to_unit(c + 0.5, r + 0.5) for c, r in ring.tolist()]})
    return zones


def main(source, cache):
    pack = cache / "map-layers.zip"
    if not pack.exists():
        subprocess.run(["curl", "-sSf", "-o", pack, LAYERS], check=True)
    files = zipfile.ZipFile(io.BytesIO(pack.read_bytes()))
    labels = json.loads(files.read("map.json"))["labels"]
    rows = [json.loads(line) for name in ("map_shops", "map_objects") for line in files.read(f"{name}.jsonl").splitlines()]

    # Une case : terre 1, eau 5, autoroute 9 ; 0 = trop loin en mer
    sys.path.insert(0, str(Path(__file__).parent))
    sys.argv = [""]
    from plan import ID

    kinds = np.load(cache / "kinds.npy")
    share = lambda mask: cv2.resize(mask.astype(np.uint8) * 255, (kinds.shape[1] // CELL, kinds.shape[0] // CELL), interpolation=cv2.INTER_AREA)
    water = share(kinds < ID["land"]) > 100
    fast = share(kinds == ID["highway"]) > 40
    land = (~water).astype(np.uint8)
    _, parts, stats, _ = cv2.connectedComponentsWithStats(land)
    solid = land & (stats[:, 4] > 30)[parts]
    near = cv2.distanceTransform((1 - solid).astype(np.uint8), cv2.DIST_L2, 5) < REACH
    cost = np.where(near, np.where(fast, 9, np.where(water, 5, 1)), 0)

    places = {}
    for file in ("locations", "places"):
        for p in json.loads((source / "data" / f"{file}.json").read_text()):
            for area in (p.get("area") or "").split(","):
                area = SAME.get(area.strip(), area.strip())
                places.setdefault(area, set()).add((int((p["x"] / 768 - 1 / 12) * 16384 / CELL), int((p["y"] / 768 - 1 / 8) * 16384 / CELL)))
    jobs = []
    for level, wanted in LEVELS.items():
        seeds = []
        for l in labels:
            if l["kind"] in wanted and not (level == "district" and l["name"] in SPLIT):
                spots = [(cell(l["x"], l["y"]), 0)]
                if level == "district" or l["name"] in SPLIT:
                    spots += [(at, 6) for at in places.get(l["name"], ())]
                if level == "county":
                    spots += [(cell(r["x"], r["y"]), 0) for r in rows if r.get("county") == l["name"] and r.get("x") is not None]
                seeds.append((l["name"], spots))
        jobs.append((level, seeds, cost))
    with ProcessPoolExecutor(3) as pool:
        zones = [z for found in pool.map(grow, jobs) for z in found]

    names = []
    for l in labels:
        x, y = to_unit((l["x"] + 14336) / 1.5 / CELL, (13312 - l["y"]) / 1.5 / CELL)
        names.append({"name": FRENCH.get(l["name"], l["name"]), "kind": l["kind"], "x": x, "y": y} | ({"also": l["name"]} if l["name"] in FRENCH else {}))
    OUT.write_text(json.dumps({"names": names, "zones": zones}, ensure_ascii=False, separators=(",", ":")))
    print(len(names), "noms,", len(zones), "contours,", OUT.stat().st_size // 1000, "ko")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))

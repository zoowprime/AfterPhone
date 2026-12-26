"""CARTE DE LEONIDA : le plan dessiné, public/map/plan, à partir de la carte du menu pause du jeu.

    git clone --depth 1 https://github.com/fbritoferreira/gta6 /tmp/gta6
    pip install numpy pillow opencv-python-headless contourpy
    npm install --prefix /tmp/plan meshoptimizer
    python3 scripts/carte/plan.py /tmp/gta6/public /tmp/plan

Le deuxième dossier garde les fichiers téléchargés (environ 280 Mo) : relancer ne retélécharge rien.
- La carte du menu pause (LeonidaPedia, 1,5 m par pixel, une couleur par type de sol) devient des formes
  nettes à tous les zooms : mer, terre, parcs, sable, ville, routes, bâtiments.
- Les hauteurs des bâtiments et des autoroutes viennent des modèles 3D du jeu (LeonidaPedia aussi).
- public/map/plan/<z>/<x>-<y>.pbf : des tuiles vectorielles (MVT), 6 niveaux. Le même carré que tiles/.
  La hauteur « h » est déjà dans l'unité que MapLibre attend.
- public/map/plan.json : la liste des tuiles. Les autres sont en pleine mer.
Les couleurs ne sont pas ici : elles sont dans src/panel/map/mapStyle.js (jour et nuit).
"""

import json
import math
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import contourpy
import cv2
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
cv2.setNumThreads(1)
HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "public" / "map"
SITE = "https://leonidapedia.wiki/media/"
GAME_MAP = "downloads/maps/leonida-pause-map-14336x16384-22fd22b068.png"
TILESET = "world3d/tileset.json"

SIDE = 512  # pixels de la carte du jeu par tuile du niveau 5
LAST = 5
WHOLE = SIDE * 2**LAST
METRES = 1.5  # par pixel
WEST, NORTH = -14336, 13312  # coin de l'image, en mètres du jeu
EXTENT = 4096
EDGE = 8  # pixels en plus autour de chaque tuile

# Couleur de la carte du jeu -> type de sol
COLORS = {
    "86b6d3": "sea", "8ebbd6": "shelf", "9cc4dd": "shallow", "acd0e5": "shore",
    "ebe6d6": "land", "cfdfb4": "green", "e4d8ac": "field", "e1dccb": "park", "f2e4b8": "sand", "e2ded6": "urban", "d9d4cc": "paved",
    "cdc5b9": "building", "c4b9aa": "building", "ada395": "building", "a8a196": "edge",
    "ffffff": "street", "fbfaf6": "lot", "f7c66b": "highway", "eeb24a": "highway",
}
KINDS = list(dict.fromkeys(COLORS.values()))
GROUND = KINDS[: KINDS.index("building")]
WATER = ["sea", "shelf", "shallow", "shore"]
ID = {name: i for i, name in enumerate(KINDS)}
# Hauteurs (mètres au-dessus du sol) où un bâtiment est coupé en plusieurs volumes
STEPS = np.array([7, 12, 18, 26, 38, 55, 75, 100, 130, 170, 220, 280, 340], np.float32)
DECK = 3.5  # une autoroute plus haute que ça est un pont


def world_metres(y):
    """MapLibre croit dessiner la Terre entière : un mètre du jeu en vaut beaucoup plus, et moins loin de l'équateur."""
    middle = math.pi * (1 - 2 * (y + 0.5) / 2**LAST)
    return 40075016.686 / (WHOLE * METRES) / math.cosh(middle)



# ---------- Écrire une tuile vectorielle (format MVT de Mapbox) ----------


def varint(n):
    out = bytearray()
    while n > 127:
        out.append(n & 127 | 128)
        n >>= 7
    out.append(n)
    return bytes(out)


def field(number, data):
    return varint(number << 3 | 2) + varint(len(data)) + data


def geometry(rings, line=False):
    out, x, y = bytearray(), 0, 0
    zigzag = lambda n: varint(n << 1 if n >= 0 else (-n << 1) - 1)
    for ring in rings:
        out += varint(1 | 1 << 3)
        for i, (px, py) in enumerate(ring):
            if i == 1:
                out += varint(2 | (len(ring) - 1) << 3)
            out += zigzag(px - x) + zigzag(py - y)
            x, y = px, py
        if not line:
            out += varint(7 | 1 << 3)
    return bytes(out)


def layer(name, features):
    """features : [(rings, {clé: texte ou nombre}, ligne ?)]"""
    keys, values, body = [], [], b""
    for rings, tags, line in features:
        pairs = b""
        for key, value in tags.items():
            if key not in keys:
                keys.append(key)
            if value not in values:
                values.append(value)
            pairs += varint(keys.index(key)) + varint(values.index(value))
        body += field(2, field(2, pairs) + varint(3 << 3) + varint(2 if line else 3) + field(4, geometry(rings, line)))
    encode = lambda v: field(1, v.encode()) if isinstance(v, str) else varint(5 << 3) + varint(int(v))
    meta = b"".join(field(3, k.encode()) for k in keys) + b"".join(field(4, encode(v)) for v in values)
    return field(3, field(1, name.encode()) + body + meta + varint(5 << 3) + varint(EXTENT) + varint(15 << 3) + varint(2))


# ---------- Des pixels aux formes ----------


def shapes(mask, tolerance=0.3, smallest=3):
    """Le contour lissé d'un masque (0 à 255, avec EDGE pixels autour), en unités de tuile."""
    if mask.max() < 128:
        return []
    if mask.min() > 127:
        side = EXTENT + 64
        return [[(-64, -64), (side, -64), (side, side), (-64, side)]]
    points, offsets = contourpy.contour_generator(z=mask.astype(np.float32), fill_type="OuterOffset").filled(127.5, 1e9)
    rings = []
    for group, cuts in zip(points, offsets):
        for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
            ring = group[a : b - 1].astype(np.float32)
            if len(ring) < 3 or cv2.contourArea(ring) < smallest:
                if i == 0:
                    break  # trop petit : ses trous aussi
                continue
            ring = cv2.approxPolyDP(ring, tolerance, True)[:, 0]
            ring = np.round((ring + 0.5 - EDGE) * EXTENT / SIDE).astype(int)
            x, y = ring[:, 0], ring[:, 1]
            area = int((x * np.roll(y, -1) - np.roll(x, -1) * y).sum())
            if len(ring) < 3 or not area:
                if i == 0:
                    break
                continue
            # Contour extérieur dans un sens, trous dans l'autre
            rings.append((ring if (area > 0) == (i == 0) else ring[::-1]).tolist())
    return rings


soft = lambda mask, blur: cv2.GaussianBlur(mask.astype(np.uint8) * 255, (0, 0), blur) if mask.any() else mask.astype(np.uint8)


def window(a, x, y, edge, fill):
    """La tuile x, y du niveau 5 dans une grande image, avec une marge."""
    top, left = y * SIDE - edge, x * SIDE - edge
    side = SIDE + 2 * edge
    out = np.full((side, side), fill, a.dtype)
    r0, r1, c0, c1 = max(top, 0), min(top + side, a.shape[0]), max(left, 0), min(left + side, a.shape[1])
    if r1 > r0 and c1 > c0:
        out[r0 - top : r1 - top, c0 - left : c1 - left] = a[r0:r1, c0:c1]
    return out


def nearest(values, known):
    """Chaque pixel inconnu prend la valeur du pixel connu le plus proche."""
    if known.all() or not known.any():
        return values
    _, labels = cv2.distanceTransformWithLabels((~known).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros(labels.max() + 1, values.dtype)
    table[labels[known]] = values[known]
    return table[labels]


def floor_height(high, open_ground):
    """La hauteur du sol, lue autour des bâtiments."""
    cell = 16
    h = np.where(open_ground, high, np.nan)
    n = h.shape[0] // cell
    blocks = h[: n * cell, : n * cell].reshape(n, cell, n, cell).transpose(0, 2, 1, 3).reshape(n, n, -1)
    known = np.isfinite(blocks).sum(2) > 12
    low = np.zeros((n, n), np.float32)
    low[known] = np.nanpercentile(blocks[known], 20, axis=1)
    low = cv2.blur(nearest(low, known), (3, 3))
    return cv2.resize(low, (h.shape[1], h.shape[0]), interpolation=cv2.INTER_LINEAR)


def volumes(inside, above, steps, smallest):
    """Découpe un masque en volumes de hauteur à peu près égale : [(masque, hauteur)]."""
    level = np.digitize(cv2.medianBlur(above.astype(np.float32), 5), steps).astype(np.uint8)
    # Les miettes rejoignent leur voisin
    keep = np.zeros(inside.shape, bool)
    for n in np.unique(level[inside]):
        _, parts, stats, _ = cv2.connectedComponentsWithStats((inside & (level == n)).astype(np.uint8), connectivity=4)
        big = stats[:, 4] >= smallest
        big[0] = False
        keep |= big[parts]
    if not keep.any():
        keep = inside
    level = np.where(inside, nearest(level, keep), 255)
    out = []
    for n in np.unique(level[inside]):
        _, parts, stats, _ = cv2.connectedComponentsWithStats((level == n).astype(np.uint8), connectivity=4)
        for i in range(1, len(stats)):
            x, y, w, h, _ = stats[i]
            part = parts[y : y + h, x : x + w] == i
            out.append(((x, y, w, h), part, float(np.median(above[y : y + h, x : x + w][part]))))
    return out


def extrusions(found, tolerance, blur=0.6):
    """Volumes -> formes de même hauteur réunies : [(rings, hauteur)]."""
    byheight = {}
    for (x, y, w, h), part, height in found:
        mask = np.zeros((SIDE + 2 * EDGE,) * 2, np.uint8)
        # found est mesuré avec une marge de 32 pixels, la tuile en garde EDGE
        cut = 32 - EDGE
        full = np.zeros((SIDE + 64,) * 2, bool)
        full[y : y + h, x : x + w] = part
        mask[:] = full[cut : cut + SIDE + 2 * EDGE, cut : cut + SIDE + 2 * EDGE]
        rings = shapes(soft(mask, blur), tolerance, 4)
        if rings:
            byheight.setdefault(max(1, round(height)), []).extend(rings)
    return sorted(byheight.items())


def detail(job):
    """Une tuile du niveau 5, le plus précis. Rend aussi le sol sans routes, pour les niveaux au-dessus."""
    x, y = job
    kinds, heights = np.load(CACHE / "kinds.npy", mmap_mode="r"), np.load(CACHE / "heights.npy", mmap_mode="r")
    wide = window(kinds, x, y, 32, ID["sea"])
    ground = nearest(wide, wide <= ID["paved"]) if (wide <= ID["paved"]).any() else np.full_like(wide, ID["land"])
    core = slice(32, 32 + SIDE)
    scale = world_metres(y)
    if (wide == ID["sea"]).all():
        return x, y, None
    cut = slice(32 - EDGE, 32 + SIDE + EDGE)
    layers = ground_layers(lambda name: soft(ground[cut, cut] == ID[name], 0.8), lambda: soft(ground[cut, cut] >= ID["land"], 0.8),
                           lambda i: soft(ground[cut, cut] >= i, 0.8))
    tight = wide[cut, cut]
    road = (tight == ID["street"]) | (tight == ID["highway"])
    ways = [(shapes(soft(road | (tight == ID["lot"]), 0.75)), {"kind": "lot"}, False), (shapes(soft(road, 0.75)), {"kind": "street"}, False),
            (shapes(soft(tight == ID["highway"], 0.75)), {"kind": "highway"}, False)]
    layers.append(("road", ways))

    high = window(heights, x, y, 32, np.nan)
    homes, fast = wide == ID["building"], wide == ID["highway"]
    known = np.isfinite(high)
    if known.any():
        low = floor_height(high, known & ~homes & ~fast & (wide != ID["edge"]))
        above = np.where(known, high - low, 5)
    else:
        above = np.full(high.shape, 5, np.float32)
    above = np.maximum(above, 3.5)
    if homes.any():
        layers.append(("building", [(rings, {"h": round(h * scale)}, False) for h, rings in extrusions(volumes(homes, above, STEPS, 14), 1, 0.5)]))
    if known.any() and fast.any():
        lifted = fast & known & (high - low > DECK)
        if lifted.any():
            found = volumes(lifted, high - low, np.arange(4, 40, 0.75, np.float32), 30)
            layers.append(("deck", [(rings, {"h": round(h * scale), "low": round((h - 2) * scale)}, False) for h, rings in extrusions(found, 0.3)]))
    write(LAST, x, y, layers)
    return x, y, ground[core, core]


def ground_layers(mask, land, from_water):
    out = [("water", [(shapes(from_water(i)), {"depth": 4 - i}, False) for i in (1, 2, 3)]), ("land", [(shapes(land()), {}, False)])]
    out.append(("cover", [(shapes(mask(name)), {"kind": name}, False) for name in ("urban", "field", "green", "park", "sand", "paved")]))
    return out


def write(z, x, y, layers):
    data = b"".join(layer(name, kept) for name, features in layers if (kept := [f for f in features if f[0]]))
    if data:
        (OUT / "plan" / str(z) / f"{x}-{y}.pbf").write_bytes(data)


# ---------- Les niveaux au-dessus ----------


def roads(source):
    """Les routes en lignes, pour la carte vue de loin. Coordonnées de 0 à 1 dans le carré des tuiles."""
    out = []
    for f in json.loads(source.read_text())["features"]:
        kind = f["properties"]["kind"]
        if kind != "minor":
            p = np.array(f["geometry"]["coordinates"], np.float32) / 1024 / 0.75 - np.array([1 / 12, 1 / 8], np.float32)
            out.append((kind, p))
    return out


def far(z, small, lines):
    n = 2**z
    padded = {name: cv2.copyMakeBorder(a, EDGE, EDGE, EDGE, EDGE, cv2.BORDER_REPLICATE) for name, a in small.items()}
    for y in range(n):
        for x in range(n):
            part = {name: a[y * SIDE : (y + 1) * SIDE + 2 * EDGE, x * SIDE : (x + 1) * SIDE + 2 * EDGE] for name, a in padded.items()}
            if not part["w1"].any():
                continue
            layers = ground_layers(lambda name: part[name], lambda: part["w4"], lambda i: part[f"w{i}"])
            if z == LAST - 1:
                layers.append(("road", [(shapes(part[k]), {"kind": k}, False) for k in ("lot", "street", "highway")]))
                layers.append(("building", [(shapes(part["building"]), {"h": 0}, False)]))
            else:
                kept = {}
                for kind, p in lines:
                    if kind == "street" and z < 3:
                        continue
                    q = (p * n - (x, y)) * EXTENT
                    if (q.max(0) < -100).any() or (q.min(0) > EXTENT + 100).any():
                        continue
                    q = np.round(cv2.approxPolyDP(q.astype(np.float32), 5, False)[:, 0]).astype(int).tolist()
                    if len(q) > 1:
                        kept.setdefault(kind, []).append(q)
                layers.append(("way", [(v, {"kind": k}, True) for k, v in kept.items()]))
            write(z, x, y, layers)


# ---------- Préparation ----------


def fetch(files):
    todo = [(url, f) for url, f in files.items() if not f.exists()]
    for _, f in todo:
        f.parent.mkdir(parents=True, exist_ok=True)
    if todo:
        config = "".join(f'url="{SITE}{url}"\noutput="{f}"\n' for url, f in todo)
        subprocess.run(["curl", "-sSf", "--parallel", "--parallel-max", "6", "--retry", "3", "-K", "-"], input=config, text=True, check=True)


def prepare():
    fetch({GAME_MAP: CACHE / "jeu.png", TILESET: CACHE / "tileset.json"})
    image = np.asarray(Image.open(CACHE / "jeu.png").convert("RGB")).astype(np.uint32)
    code = (image[..., 0] << 16) | (image[..., 1] << 8) | image[..., 2]
    kinds = np.zeros(code.shape, np.uint8)
    for color, kind in COLORS.items():
        kinds[code == int(color, 16)] = ID[kind]
    np.save(CACHE / "kinds.npy", kinds)

    # Les morceaux de 384 m du monde en 3D où il y a des bâtiments
    wanted, todo = [], [json.loads((CACHE / "tileset.json").read_text())["root"]]
    while todo:
        node = todo.pop()
        todo += node.get("children", [])
        uri = node.get("content", {}).get("uri", "")
        if uri.startswith("tiles/t6_"):
            x, y, _, half = node["boundingVolume"]["box"][:4]
            col, row = round((x - half - WEST) / METRES), round((NORTH - y - half) / METRES)
            if (kinds[max(row, 0) : row + 256, max(col, 0) : col + 256] == ID["building"]).sum() > 150:
                wanted.append({"name": Path(uri.split("?")[0]).stem, "uri": uri, "west": x - half, "south": y - half, "col": col, "row": row})
    fetch({f"world3d/{w['uri']}": CACHE / "monde" / f"{w['name']}.glb" for w in wanted})
    (CACHE / "monde.json").write_text(json.dumps(wanted))
    shutil.copy(HERE / "hauteurs.mjs", CACHE / "hauteurs.mjs")  # à côté de node_modules
    jobs = [subprocess.Popen(["node", str(CACHE / "hauteurs.mjs"), str(CACHE), str(i), "4"]) for i in range(4)]
    if any([job.wait() for job in jobs]):
        sys.exit("hauteurs.mjs a échoué")
    heights = np.full(kinds.shape, np.nan, np.float32)
    for w in wanted:
        a = np.fromfile(CACHE / "monde" / f"{w['name']}.f32", np.float32).reshape(256, 256)
        heights[w["row"] : w["row"] + 256, w["col"] : w["col"] + 256] = np.where(a < -900, np.nan, a)
    np.save(CACHE / "heights.npy", heights)


def main():
    if not (CACHE / "heights.npy").exists():
        prepare()
    shutil.rmtree(OUT / "plan", ignore_errors=True)
    for z in range(LAST + 1):
        (OUT / "plan" / str(z)).mkdir(parents=True)
    ground = np.zeros((WHOLE, WHOLE), np.uint8)
    n = 2**LAST
    with ProcessPoolExecutor(4) as pool:
        for x, y, part in pool.map(detail, [(x, y) for y in range(n) for x in range(n)], chunksize=4):
            if part is not None:
                ground[y * SIDE : (y + 1) * SIDE, x * SIDE : (x + 1) * SIDE] = part
    kinds = np.zeros((WHOLE, WHOLE), np.uint8)
    raw = np.load(CACHE / "kinds.npy")
    kinds[: raw.shape[0], : raw.shape[1]] = raw
    road = (kinds == ID["street"]) | (kinds == ID["highway"])
    masks = {f"w{i}": ground >= i for i in (1, 2, 3, 4)}
    masks |= {name: ground == ID[name] for name in ("urban", "field", "green", "park", "sand", "paved")}
    masks |= {"lot": road | (kinds == ID["lot"]), "street": road, "highway": kinds == ID["highway"], "building": kinds == ID["building"]}
    small = {name: cv2.resize(m.astype(np.uint8) * 255, (WHOLE // 2,) * 2, interpolation=cv2.INTER_AREA) for name, m in masks.items()}
    lines = roads(SRC / "data" / "roads.json")
    for z in range(LAST - 1, -1, -1):
        far(z, small, lines)
        small = {name: cv2.resize(a, (a.shape[0] // 2,) * 2, interpolation=cv2.INTER_AREA) for name, a in small.items()}
    names = [sorted(f.stem for f in (OUT / "plan" / str(z)).glob("*.pbf")) for z in range(LAST + 1)]
    (OUT / "plan.json").write_text(json.dumps(names, separators=(",", ":")))
    print("tuiles :", [len(v) for v in names], "Mo :", round(sum(f.stat().st_size for f in (OUT / "plan").rglob("*.pbf")) / 1e6, 1))


if __name__ == "__main__":
    if len(sys.argv) != 3 or not (Path(sys.argv[1]) / "data" / "roads.json").exists():
        sys.exit(__doc__)
SRC, CACHE = (Path(a) for a in sys.argv[1:3]) if len(sys.argv) == 3 else (None, None)
if __name__ == "__main__":
    CACHE.mkdir(exist_ok=True)
    main()

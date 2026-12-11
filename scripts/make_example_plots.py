"""Write app/data/example-plots.geojson: synthetic plots for trying the app.

The plots are invented. Each is a small irregular polygon centred on an H3
resolution-8 cell chosen from the catalog's Hansen layers so that the example
covers each outcome of the screen: tree cover lost after 2020, intact tree
cover, loss before 2020 and land with little tree cover in 2000. The cells and
the SQL that chose them are recorded in app/data/README.md.

Each plot also has an invented annual volume, `tonnes`: its declared area
times a typical yield (YIELD_T_PER_HA) times a random factor between 0.8 and
1.2. Cocoa is dry beans and oil palm is fresh fruit bunches.
"""
import json
import math
import random
from pathlib import Path

# (plot id, supplier, commodity, country, lat, lng, hectares, expected outcome)
PLOTS = [
    ("CI-01", "Cooperative Soubré", "cocoa", "CIV", 5.69344, -6.28145, 3.5, "loss after 2020"),
    ("CI-02", "Cooperative Soubré", "cocoa", "CIV", 5.53263, -6.53834, 2.0, "loss after 2020"),
    ("CI-03", "Cooperative Soubré", "cocoa", "CIV", 5.81959, -6.37909, 6.0, "loss before 2020"),
    ("CI-04", "Cooperative Soubré", "cocoa", "CIV", 5.78680, -6.57858, 4.0, "little tree cover"),
    ("ID-01", "Riau Mill A", "oil palm", "IDN", 0.60343, 101.56585, 25.0, "loss after 2020"),
    ("ID-02", "Riau Mill A", "oil palm", "IDN", 0.50012, 101.20305, 12.0, "loss after 2020"),
    ("ID-03", "Riau Mill A", "oil palm", "IDN", 0.46425, 101.27135, 30.0, "loss before 2020"),
    ("ID-04", "Riau Mill A", "oil palm", "IDN", 0.50530, 101.44058, 18.0, "little tree cover"),
    ("ID-05", "Riau Mill A", "oil palm", "IDN", 0.67061, 101.38865, 8.0, "intact tree cover"),
    ("PE-01", "Ucayali Cacao", "cocoa", "PER", -8.50575, -74.56412, 3.0, "loss after 2020"),
    ("PE-02", "Ucayali Cacao", "cocoa", "PER", -8.28813, -74.50090, 5.0, "loss before 2020"),
    ("PE-03", "Ucayali Cacao", "cocoa", "PER", -8.41187, -74.56478, 2.5, "little tree cover"),
    ("PE-04", "Ucayali Cacao", "cocoa", "PER", -8.25362, -74.46841, 4.0, "intact tree cover"),
]


# Typical yields in tonnes per hectare per year, by commodity and country:
# dry cocoa beans in Côte d'Ivoire and Peru, oil palm fresh fruit bunches in Indonesia.
YIELD_T_PER_HA = {("cocoa", "CIV"): 0.5, ("cocoa", "PER"): 0.8, ("oil palm", "IDN"): 17.0}


def polygon(lat, lng, ha, rng):
    """An irregular heptagon of about `ha` hectares centred on (lat, lng)."""
    r_m = math.sqrt(ha * 1e4 / math.pi)
    n = 7
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n + rng.uniform(-0.2, 0.2)
        r = r_m * rng.uniform(0.85, 1.15)
        dy = r * math.cos(a) / 111_320
        dx = r * math.sin(a) / (111_320 * math.cos(math.radians(lat)))
        pts.append([round(lng + dx, 6), round(lat + dy, 6)])
    pts.append(pts[0])
    return {"type": "Polygon", "coordinates": [pts]}


def main():
    rng = random.Random(2020)
    volume_rng = random.Random(2021)
    feats = []
    for pid, sup, com, iso, lat, lng, ha, outcome in PLOTS:
        feats.append({
            "type": "Feature",
            "properties": {"plot_id": pid, "supplier": sup, "commodity": com, "country": iso,
                           "declared_ha": ha,
                           "tonnes": round(ha * YIELD_T_PER_HA[(com, iso)] * volume_rng.uniform(0.8, 1.2), 1),
                           "example_outcome": outcome},
            "geometry": polygon(lat, lng, ha, rng),
        })
    out = Path(__file__).resolve().parent.parent / "app" / "data" / "example-plots.geojson"
    out.write_text(json.dumps({"type": "FeatureCollection", "name": "Synthetic example plots", "features": feats}, indent=1))
    print(f"wrote {len(feats)} plots to {out}")


if __name__ == "__main__":
    main()

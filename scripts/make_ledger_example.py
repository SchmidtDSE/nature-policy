"""Write app/data/ucayali-ledger-example.geojson, farms and invented conservation actions.

The farms are the 20 real cocoa fields of app/data/ucayali-cocoa-fields.geojson
(written by scripts/make_ucayali_examples.py). The six conservation actions are
invented: squares placed about 2 km from six of the fields, each chosen to
exercise one rule of the gains ledger. Their properties follow the ledger's
input columns (action, class_before, class_after, converted_to, evidence,
commitment_years, conversion_probability, consent), which the Gains ledger tab
describes. Running the script again gives the same file.

Run from the repository root: python3 scripts/make_ledger_example.py
"""

import json
import math

FIELDS = "app/data/ucayali-cocoa-fields.geojson"
OUT = "app/data/ucayali-ledger-example.geojson"

# Each action: the field it sits near, its offset in km (east, north), its
# side in m and its properties.
ACTIONS = [
    (0, (2.0, 0.0), 400, {"name": "Invented restoration with evidence", "action": "restoration",
                          "class_before": "Cropland_Minimal", "evidence": True, "commitment_years": 30}),
    (4, (0.0, 2.0), 350, {"name": "Invented restoration without evidence", "action": "restoration",
                          "class_before": "Pasture_Minimal", "evidence": False, "commitment_years": 30}),
    (8, (-2.0, 0.0), 300, {"name": "Invented change to shaded cocoa", "action": "management",
                           "class_before": "Plantation_Intense", "class_after": "Plantation_Minimal",
                           "evidence": True, "commitment_years": 30}),
    (12, (0.0, -2.0), 300, {"name": "Invented change with a short commitment", "action": "management",
                            "class_before": "Plantation_Intense", "class_after": "Plantation_Minimal",
                            "evidence": True, "commitment_years": 10}),
    (16, (2.0, 2.0), 800, {"name": "Invented reserve without a counterfactual", "action": "protection",
                           "converted_to": "Pasture_Intense", "evidence": False, "commitment_years": 30}),
    (19, (-2.0, -2.0), 600, {"name": "Invented reserve with an evidenced threat", "action": "protection",
                             "converted_to": "Pasture_Intense", "evidence": True, "commitment_years": 30,
                             "conversion_probability": 0.3, "consent": True}),
]


def centroid(geom):
    ring = geom["coordinates"][0] if geom["type"] == "Polygon" else geom["coordinates"][0][0]
    xs = [p[0] for p in ring[:-1]]
    ys = [p[1] for p in ring[:-1]]
    return sum(xs) / len(xs), sum(ys) / len(ys)


def square(lon, lat, side_m):
    dlat = side_m / 2 / 111_320
    dlon = side_m / 2 / (111_320 * math.cos(math.radians(lat)))
    r = lambda v: round(v, 6)
    return {"type": "Polygon", "coordinates": [[
        [r(lon - dlon), r(lat - dlat)], [r(lon + dlon), r(lat - dlat)],
        [r(lon + dlon), r(lat + dlat)], [r(lon - dlon), r(lat + dlat)],
        [r(lon - dlon), r(lat - dlat)]]]}


fields = json.load(open(FIELDS))["features"]
features = [{"type": "Feature", "properties": f["properties"], "geometry": f["geometry"]} for f in fields]
for i, (field, (east, north), side, props) in enumerate(ACTIONS, start=1):
    lon, lat = centroid(fields[field]["geometry"])
    lat += north / 111.32
    lon += east / (111.32 * math.cos(math.radians(lat)))
    features.append({"type": "Feature", "properties": {"plot_id": f"Action {i}", **props},
                     "geometry": square(lon, lat, side)})

with open(OUT, "w") as f:
    json.dump({"type": "FeatureCollection", "features": features}, f, indent=1)
print(f"wrote {OUT}: {len(fields)} farms and {len(ACTIONS)} actions")

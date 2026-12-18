"""Write app/data/ucayali-cocoa-fields.geojson, a sample of real cocoa fields.

The source is the lab catalog's copy of the cacao reference polygons of
Becerra, Rivera, Pawlak, Crocker and Pinto, "Base de datos de cobertura de
cultivos de cacao en la Amazonia Peruana", Harvard Dataverse,
doi:10.7910/DVN/XMQNC2, version 3.0, CC BY 4.0. SERVIR-Amazonia, Conservación
Amazónica (ACCA) and the Alliance of Bioversity International and CIAT traced
the 462 polygons from 50 cm satellite imagery of 2019 to 2022 to train crop
maps. Each outlines a patch of cacao, not a farm.

A demo needs a handful of fields, not all 462, so this script keeps 20: the
same share of each district and cover class, rounded up, chosen by a hash of
the plot id and trimmed to 20 in hash order. Running the script again gives the
same file.

Run from the repository root: python3 scripts/make_ucayali_examples.py
"""

import hashlib
import json
import math
import os
import tempfile
from collections import defaultdict

import duckdb

SOURCE = "s3://public-commodities/cacao-ucayali.parquet"
OUT = "app/data/ucayali-cocoa-fields.geojson"
TMP = os.path.join(tempfile.gettempdir(), "ucayali-cocoa-fields-all.geojson")

con = duckdb.connect()
for stmt in [
    "INSTALL httpfs", "LOAD httpfs", "INSTALL spatial", "LOAD spatial",
    "SET geometry_always_xy = true",
    "CREATE SECRET (TYPE S3, ENDPOINT 's3-west.nrp-nautilus.io', URL_STYLE 'path', USE_SSL true, KEY_ID '', SECRET '')",
]:
    con.sql(stmt)

con.sql(f"""COPY (
  SELECT PLOT_ID AS plot_id,
         'cocoa' AS commodity,
         CASE WHEN lower(COBERTURA) = 'cacao_puro' THEN 'Pure cacao' ELSE 'Cacao with other trees' END AS cover,
         CASE DIST WHEN 'ALEXANDER VON HUMBOLDT' THEN 'Alexander von Humboldt'
                   WHEN 'CURIMANA' THEN 'Curimaná'
                   WHEN 'PUERTO INCA' THEN 'Puerto Inca'
                   ELSE concat(upper(DIST[1]), lower(DIST[2:])) END AS district,
         CASE PROV WHEN 'PADRE ABAD' THEN 'Padre Abad'
                   WHEN 'CORONEL PORTILLO' THEN 'Coronel Portillo'
                   WHEN 'PUERTO INCA' THEN 'Puerto Inca' ELSE PROV END AS province,
         FECHA AS image_year,
         round(AREA, 2) AS mapped_ha,
         geom
  FROM read_parquet('{SOURCE}')
) TO '{TMP}' WITH (FORMAT GDAL, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=6')""")

d = json.load(open(TMP))
strata = defaultdict(list)
for f in d["features"]:
    strata[(f["properties"]["district"], f["properties"]["cover"])].append(f)
N = 20
total = sum(len(fs) for fs in strata.values())
h = lambda f: hashlib.md5(f["properties"]["plot_id"].encode()).hexdigest()
keep = []
for _, fs in sorted(strata.items()):
    fs.sort(key=h)
    keep += fs[: math.ceil(len(fs) * N / total)]
keep = sorted(keep, key=h)[:N]
keep.sort(key=lambda f: f["properties"]["plot_id"])


def rnd(c):
    return [rnd(x) for x in c] if isinstance(c[0], list) else [round(c[0], 6), round(c[1], 6)]


for f in keep:
    f["geometry"]["coordinates"] = rnd(f["geometry"]["coordinates"])
out = {"type": "FeatureCollection", "name": "ucayali-cocoa-fields", "features": keep}
with open(OUT, "w") as fh:
    fh.write(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
print(f"Wrote {len(keep)} of {len(d['features'])} fields to {OUT}")

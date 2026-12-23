"""Write the Wallacea comparison baselines as one parquet file.

The Wallacea comparison explorer (SchmidtDSE/wallacea, explorer/) precomputes
each comparison unit's value on every metric, per ecoregion, with
`glen-charts precompute baselines`, into
explorer/data/baselines/<country>/<preset>.json. This script reads those files
and writes them as one long table, so the app's SQL can rank plots against
them on the query server.

The floor preset is cocoa pseudo-farms (H3 resolution 9 cells with FDAP cocoa
probability of at least 0.5 in 2024) and the ceiling preset is WDPA protected
areas. Only themes computed from public catalog data are kept: the species
theme reads area of habitat from the private bucket private-wallacea and is
left out.

Usage: python3 scripts/make_wallacea_baselines.py <wallacea repo> <out.parquet>
"""
import json
import pathlib
import sys

import duckdb

PUBLIC_THEMES = ["condition", "context", "carbon", "covariates"]


def rows(path):
    d = json.loads(path.read_text())
    strata = {s["stratum"]: s["name"] for s in d["strata"]}
    cols = d["columns"]
    assert cols == ["id", "stratum", "variable", "value", "w"], cols
    for theme in PUBLIC_THEMES:
        for uid, stratum, variable, value, w in d["results"].get(theme, []):
            unit = d["units"].get(str(uid), {})
            yield (d["country"], d["role"], d["preset"], str(uid), unit.get("name"),
                   stratum, strata.get(stratum), theme, variable, value, w)


def main(repo, out):
    base = pathlib.Path(repo) / "explorer" / "data" / "baselines"
    data = [r for f in sorted(base.glob("*/*.json")) for r in rows(f)]
    con = duckdb.connect()
    con.execute("""CREATE TABLE b (country VARCHAR, role VARCHAR, preset VARCHAR, id VARCHAR,
        name VARCHAR, eco_id INTEGER, eco_name VARCHAR, theme VARCHAR, variable VARCHAR,
        value DOUBLE, w DOUBLE)""")
    con.executemany("INSERT INTO b VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", data)
    con.execute(f"COPY (SELECT * FROM b ORDER BY country, role, variable, eco_id, id) "
                f"TO '{out}' (FORMAT parquet, COMPRESSION zstd)")
    print(con.execute("SELECT country, role, preset, theme, count(DISTINCT id) units, count(*) n "
                      "FROM b GROUP BY ALL ORDER BY ALL").fetchall())


if __name__ == "__main__":
    main(*sys.argv[1:3])

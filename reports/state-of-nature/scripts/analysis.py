"""Read the result files in data/, write build/values.json and the figures.

Usage: python3 -I scripts/analysis.py <report dir>
"""
import csv
import json
import os
import re
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

root = sys.argv[1] if len(sys.argv) > 1 else "."
data = os.path.join(root, "data")
build = os.path.join(root, "build")
figs = os.path.join(root, "figures")
os.makedirs(build, exist_ok=True)
os.makedirs(figs, exist_ok=True)

# ---------- style ----------
if any("Inter" in f.name for f in font_manager.fontManager.ttflist):
    plt.rcParams["font.family"] = "Inter"
plt.rcParams.update({
    "font.size": 9, "axes.edgecolor": "#b0b0b0", "axes.linewidth": 0.6,
    "axes.labelcolor": "#191919", "xtick.color": "#666666", "ytick.color": "#666666",
    "text.color": "#191919", "axes.spines.top": False, "axes.spines.right": False,
    "savefig.dpi": 300, "figure.dpi": 150,
})
TEXT2 = "#666666"
GRID = "#e6e6e6"
COL = {"open": "#9a9a9a", "cocoa": "#f47230", "wdpa": "#257de0"}
LABEL = {"open": "Open land", "cocoa": "Cocoa", "wdpa": "Protected areas"}


def save(fig, name):
    fig.savefig(os.path.join(figs, name + ".pdf"), bbox_inches="tight")
    fig.savefig(os.path.join(figs, name + ".png"), bbox_inches="tight")
    plt.close(fig)


# ---------- explorer medians by ecoregion ----------
eco = {}
cur = None
for line in open(os.path.join(data, "floor-lumbierres-class40.txt")):
    m = re.match(r"## (.+?): units lumb40 (\d+), cocoa (\d+), wdpa (\d+)", line)
    if m:
        cur = m.group(1)
        eco[cur] = {"n": dict(zip(["open", "cocoa", "wdpa"], map(int, m.groups()[1:])))}
        continue
    parts = line.split()
    if cur and len(parts) == 4 and parts[0] != "variable":
        eco[cur][parts[0]] = dict(zip(["open", "cocoa", "wdpa"], map(float, parts[1:])))

U = eco["Ucayali moist forests"]

# ---------- GBIF birds ----------
gb = open(os.path.join(data, "gbif-birds-ucayali.txt")).read()
samples = {m.group(1): (int(m.group(2)), int(m.group(3)))
           for m in re.finditer(r"^(cocoa|protected|ecoregion)\s+records\s+(\d+)\s+species\s+(\d+)", gb, re.M)}
cells = [(int(a), int(b)) for a, b in
         re.findall(r"\((\d+), (\d+)\)", re.search(r"cocoa cells \(records, elevation m\): (.+)", gb).group(1))]
cell_records = sorted((c[0] for c in cells), reverse=True)
m100 = re.search(r"within 100 m: protected-area species ([\d.]+) \(95% ([\d.]+)-([\d.]+)\)", gb)

# ---------- pilots ----------
pilots = list(csv.DictReader(open(os.path.join(data, "pilots.csv"))))
COLS = [("global_layers", "Global open layers"),
        ("national_maps", "National or regional maps"),
        ("existing_monitoring", "Existing surveys or monitoring"),
        ("field_work_in_pilot", "Field work during the pilot"),
        ("licensed_tools", "Licensed or proprietary tools"),
        ("external_experts", "Consultants or academic partners"),
        ("species_populations_from_field", "Species populations from field data")]
count = {k: sum(int(p[k]) for p in pilots) for k, _ in COLS}

# ---------- values for the text ----------
v = {
    "n_cocoa_units": f"{U['n']['cocoa']:,}",
    "n_wdpa_units": U["n"]["wdpa"],
    "n_open_units": f"{U['n']['open']:,}",
    "canopy_cocoa": f"{U['canopy_height']['cocoa']:.1f}",
    "canopy_wdpa": f"{U['canopy_height']['wdpa']:.1f}",
    "canopy_open": f"{U['canopy_height']['open']:.1f}",
    "msa_cocoa": f"{U['msa']['cocoa']:.2f}",
    "msa_wdpa": f"{U['msa']['wdpa']:.2f}",
    "msa_open": f"{U['msa']['open']:.2f}",
    "aoh_amph_cocoa": f"{100 * U['aoh_amphibia']['cocoa']:.0f}",
    "aoh_amph_wdpa": f"{100 * U['aoh_amphibia']['wdpa']:.0f}",
    "aoh_mamm_cocoa": f"{100 * U['aoh_mammalia']['cocoa']:.0f}",
    "aoh_mamm_wdpa": f"{100 * U['aoh_mammalia']['wdpa']:.0f}",
    "aoh_mamm_open": f"{100 * U['aoh_mammalia']['open']:.0f}",
    "forest_cocoa": f"{100 * U['forest_share']['cocoa']:.0f}",
    "forest_wdpa": f"{100 * U['forest_share']['wdpa']:.0f}",
    "canopy_gap_min": f"{min(e['canopy_height']['wdpa'] - e['canopy_height']['cocoa'] for e in eco.values()):.0f}",
    "canopy_gap_max": f"{max(e['canopy_height']['wdpa'] - e['canopy_height']['cocoa'] for e in eco.values()):.0f}",
    "n_ecoregions": len(eco),
    "gbif_cocoa_records": f"{samples['cocoa'][0]:,}",
    "gbif_cocoa_species": samples["cocoa"][1],
    "gbif_wdpa_records": f"{samples['protected'][0]:,}",
    "gbif_cells_with_records": len(cells),
    "gbif_share_cells": f"{100 * len(cells) / U['n']['cocoa']:.1f}",
    "gbif_top_cell": cell_records[0],
    "gbif_top_share": f"{100 * cell_records[0] / samples['cocoa'][0]:.0f}",
    "gbif_matched_species": f"{float(m100.group(1)):.0f}",
    "gbif_matched_lo": f"{float(m100.group(2)):.0f}",
    "gbif_matched_hi": f"{float(m100.group(3)):.0f}",
    "n_pilots": len(pilots),
}
WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
word = lambda n: WORDS[n] if n <= 10 else f"{n:,}"
v["n_pilots"] = word(len(pilots))
v["n_ecoregions"] = word(len(eco))
v.update({f"pilots_{k}": word(n) for k, n in count.items()})
rows = ["| Company | Site | Area in hectares |", "|:--|:--|--:|"]
for p in pilots:
    area = f"{int(float(p['area_ha'])):,}" if p["area_ha"] else "linear"
    rows.append(f"| {p['company']} | {p['site']} | {area} |")
tex = ["```{=latex}", "\\begin{table}[tbp]", "\\centering",
       "\\caption{Sites of the ten published pilot case studies, from Appendix A of the Technical Output Report.}",
       "\\begin{tabular}{llr}", "\\toprule", "Company & Site & Area in hectares \\\\", "\\midrule"]
for p in pilots:
    area = f"{int(float(p['area_ha'])):,}" if p["area_ha"] else "linear"
    tex.append(f"{p['company'].replace('&', chr(92) + '&')} & {p['site']} & {area} \\\\")
tex += ["\\bottomrule", "\\end{tabular}", "\\end{table}", "```"]
v["pilot_table"] = "\n".join(tex)
areas = [float(p["area_ha"]) for p in pilots if p["area_ha"]]
v["pilot_area_min"] = f"{min(areas):,.0f}"
v["pilot_area_max"] = f"{max(areas):,.0f}"
json.dump(v, open(os.path.join(build, "values.json"), "w"), indent=1)

# ---------- figure 1: four layers in the Ucayali moist forests ----------
panels = [("canopy_height", "Canopy height in metres", 1, (0, 35)),
          ("msa", "Mean species abundance", 1, (0, 1)),
          ("aoh_amphibia", "Habitat share for amphibians", 100, (0, 100)),
          ("aoh_mammalia", "Habitat share for mammals", 100, (0, 100))]
fig, axes = plt.subplots(len(panels), 1, figsize=(6.2, 3.6), sharex=False)
order = ["open", "cocoa", "wdpa"]
for ax, (key, title, scale, lim) in zip(axes, panels):
    vals = {s: U[key][s] * scale for s in order}
    ax.hlines(0, lim[0], lim[1], color=GRID, lw=1, zorder=0)
    for s in order:
        ax.plot(vals[s], 0, "o", ms=8, color=COL[s], mec="white", mew=1.5, zorder=3)
    ax.set_xlim(*lim)
    ax.set_ylim(-1, 1)
    ax.set_yticks([])
    ax.spines["left"].set_visible(False)
    ax.set_title(title, loc="left", fontsize=9, color="#191919", pad=2)
    ax.tick_params(axis="x", length=2, labelsize=8)
handles = [plt.Line2D([], [], marker="o", ls="", ms=7, color=COL[s], mec="white", label=LABEL[s]) for s in order]
fig.legend(handles=handles, loc="upper center", ncol=3, frameon=False, bbox_to_anchor=(0.5, 1.04), fontsize=8.5)
fig.tight_layout(h_pad=0.9)
save(fig, "fig1-ucayali-layers")

# ---------- figure 2: canopy height by ecoregion ----------
names = sorted(eco, key=lambda k: eco[k]["canopy_height"]["wdpa"] - eco[k]["canopy_height"]["cocoa"])
fig, ax = plt.subplots(figsize=(6.2, 2.2))
for i, name in enumerate(names):
    e = eco[name]["canopy_height"]
    ax.hlines(i, e["cocoa"], e["wdpa"], color="#c8c8c8", lw=2, zorder=1)
    for s in order:
        ax.plot(e[s], i, "o", ms=8, color=COL[s], mec="white", mew=1.5, zorder=3)
ax.set_yticks(range(len(names)), names)
ax.set_xlim(0, 35)
ax.set_xlabel("Median canopy height in metres", color=TEXT2)
ax.xaxis.grid(True, color=GRID, lw=0.6)
ax.set_axisbelow(True)
ax.spines["left"].set_visible(False)
ax.tick_params(axis="y", length=0)
fig.legend(handles=handles, loc="upper center", ncol=3, frameon=False, bbox_to_anchor=(0.55, 1.13), fontsize=8.5)
fig.tight_layout()
save(fig, "fig2-canopy-ecoregions")

# ---------- figure 3: bird records per cocoa cell ----------
fig, ax = plt.subplots(figsize=(6.2, 2.3))
x = range(1, len(cell_records) + 1)
ax.bar(x, cell_records, width=0.7, color=COL["cocoa"], edgecolor="white", linewidth=0.8)
ax.set_xlim(0.3, len(cell_records) + 0.7)
ax.set_xticks([1, 5, 10, 15, 20, len(cell_records)])
ax.set_xlabel("Rank of cocoa cells with any bird record", color=TEXT2)
ax.set_ylabel("Bird records", color=TEXT2)
ax.yaxis.grid(True, color=GRID, lw=0.6)
ax.set_axisbelow(True)
ax.text(len(cell_records) + 0.4, cell_records[0] * 0.92,
        f"{U['n']['cocoa'] - len(cells):,} of {U['n']['cocoa']:,} cocoa cells have no record",
        ha="right", va="top", fontsize=8.5, color="#191919")
fig.tight_layout()
save(fig, "fig3-gbif-cocoa-cells")

# ---------- figure 4: data used by the pilots ----------
fig, ax = plt.subplots(figsize=(6.2, 3.1))
comp = [p["company"] for p in pilots]
for i, (k, _) in enumerate(COLS):
    for j, p in enumerate(pilots):
        if int(p[k]):
            ax.plot(j, i, "o", ms=9, color=COL["wdpa"], mec="white", mew=1.2)
        else:
            ax.plot(j, i, "o", ms=9, mfc="white", mec="#c8c8c8", mew=1.0)
ax.set_yticks(range(len(COLS)), [lbl for _, lbl in COLS], fontsize=8)
ax.set_xticks(range(len(comp)), comp, rotation=40, ha="right", fontsize=8)
ax.invert_yaxis()
ax.set_xlim(-0.6, len(comp) - 0.4)
ax.set_ylim(len(COLS) - 0.5, -0.5)
for sp in ("left", "bottom"):
    ax.spines[sp].set_visible(False)
ax.tick_params(length=0)
fig.tight_layout()
save(fig, "fig4-pilot-data")

print(json.dumps(v, indent=1))

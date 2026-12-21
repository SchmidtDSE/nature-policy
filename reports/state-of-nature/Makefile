# Build the State of Nature report: data -> values and figures -> report.pdf
PY = python3 -I
FIGS = figures/fig1-ucayali-layers.pdf figures/fig2-canopy-ecoregions.pdf figures/fig3-gbif-cocoa-cells.pdf figures/fig4-pilot-data.pdf
DATA = data/floor-lumbierres-class40.txt data/gbif-birds-ucayali.txt data/pilots.csv

all: report.pdf

build/values.json $(FIGS): scripts/analysis.py $(DATA)
	$(PY) scripts/analysis.py . > /dev/null

build/report.md: report.md build/values.json scripts/render.py
	$(PY) scripts/render.py report.md build/values.json $@

report.pdf: build/report.md references.bib $(FIGS)
	pandoc build/report.md --citeproc --bibliography=references.bib --pdf-engine=xelatex -o $@

clean:
	rm -rf build figures report.pdf

.PHONY: all clean

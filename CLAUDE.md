# Working on this repository

This is an academic prototype for screening plots of land against open global maps (see `README.md` and `plan.md`). The app in `app/` is a GLEN v5.1.1 application: configuration, SQL and one plugin, `app/eudr.js`.

## Layout

- `app/layers-input.json` holds the report: settings (controls), sections, cards, tokens and map layers. Edit it with a short Python script that loads and dumps the JSON, so the file stays valid.
- `app/sql/` holds every query. `*_plots.sql` files are tokens (`{{SCREEN}}`, `{{CONTEXT}}`, `{{CARBON}}`, `{{FOOTPRINT}}`) that the `*_table.sql` section queries select from. A section's number cards read window totals from its table query, so each section runs one query.
- `app/eudr.js` builds the per-plot tokens (`{{PLOTS}}`, `{{PLOT_ATTRS}}`, `{{H0}}`), the notice and footer, the map of plots coloured by status (card type `plot-status`), and the GLAM factor table.
- `scripts/make_example_plots.py` writes `app/data/example-plots.geojson`, which is invented data.

## Conventions

- Queries run in the browser with DuckDB WebAssembly and may read only the catalog's buckets. Every read of an `h0=*` hex dataset needs `WHERE {{H0}}` after its `SEMI JOIN`, or the browser opens every partition and a screen takes minutes.
- Every assumption a result depends on is a setting, a row of `app/sql/assumptions.sql` and a sentence in its section's method text. Keep the three in step.
- The app never says a plot or supplier is "compliant" or "deforestation-free". It is not a compliance certification.
- Headings, titles and labels are plain noun phrases with no commas, colons or parentheticals. Text is in complete sentences.
- No Claude co-author trailers or "Generated with" lines in commits. Tool use is disclosed in `DISCLOSURE.md`.

## Testing

Serve `app/` with `python3 -m http.server` and load it in a headless browser (Playwright). Accept the notice, upload `app/data/example-plots.geojson` through the Screen tab, and wait for every card to leave "Loading…". The 13 example plots take about two minutes with the Metric setting on all metrics. Check that no card says "This did not load".

## Deployment

The live app is https://eudr.nrp-nautilus.io, in the `biodiversity` namespace on NRP. After a change to `app/`:

```sh
bash scripts/generate-configmap.sh
kubectl apply -f k8s/content-configmap.yaml
kubectl rollout restart deployment/eudr -n biodiversity
```

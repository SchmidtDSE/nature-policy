# Working on this repository

This is an academic prototype for screening plots of land against open global maps (see `README.md` and `plan.md`). The app in `app/` is a GLEN v5.1.2 application: configuration, SQL and one plugin, `app/eudr.js`.

## Layout

- `app/layers-input.json` holds the report: settings (controls), sections, cards, tokens and map layers. Edit it with a short Python script that loads and dumps the JSON, so the file stays valid.
- `app/sql/` holds every query. `*_plots.sql` files are tokens (`{{SCREEN}}`, `{{SLUC}}`, `{{CONTEXT}}`, `{{CARBON}}`, `{{FOOTPRINT}}`) that the `*_table.sql` section queries select from. A section's number cards read window totals from its table query, so each section runs one query.
- `app/eudr.js` builds the per-plot tokens (`{{PLOTS}}`, `{{PLOT_ATTRS}}`, `{{H0}}`, and `{{H0_50KM}}` for the landscape attribution's 50 km) from an upload or from the areas drawn so far, which it makes the report's subject itself because glen's draw tool keeps one polygon, the notice and footer, the `{{METRICS}}` token that filters the assumptions to the sections on show in the Metrics menu (`report.section_menu`), the map of plots coloured by one metric (card type `plot-colour`, one per metric section, naming its `section`), and the GLAM factor table.
- `scripts/make_example_plots.py` writes `app/data/example-plots.geojson`, which is invented data. `scripts/make_ucayali_examples.py` writes `app/data/ucayali-cocoa-fields.geojson`, 20 real cocoa fields.
- Each metric section opens with a text card giving its question, its framework and its data. The About card's table sums these up. The app's aim is to show how the frameworks ask different questions of the same maps.

## Conventions

- Queries run on the lab's geo-query server in the `schmidtdse` namespace, through the app's own `/api/mcp` route, which attaches the server's token. The plots travel inside the SQL (`{{PLOTS}}`), and the uploaded file stays in the browser in a geo-query-wasm worker that runs no queries. Every read of an `h0=*` hex dataset needs `WHERE {{H0}}` (or `{{H0_50KM}}` for reads around the plots) after its `SEMI JOIN`, so that only the plots' partitions are opened.
- Every assumption a result depends on is a setting, a row of `app/sql/assumptions.sql` and a sentence in its section's method text. Keep the three in step.
- The app never says a plot or supplier is "compliant" or "deforestation-free". It is not a compliance certification.
- Headings, titles and labels are plain noun phrases with no commas, colons or parentheticals. Text is in complete sentences.
- No Claude co-author trailers or "Generated with" lines in commits. Tool use is disclosed in `DISCLOSURE.md`.

## Testing

Serve `app/` with `python3 -m http.server` and load it in a headless browser (Playwright). Accept the notice, upload `app/data/example-plots.geojson` through the Screen tab, and wait for every card to leave "Loading…". The 13 example plots take about 12 seconds with every metric on. A local copy queries the live server's `/api/mcp`, so deploy before testing a change to the deployment itself. Check that no card says "This did not load".

## Deployment

The live app is https://nature-policy.nrp-nautilus.io, in the `schmidtdse` namespace on NRP. After a change to `app/`:

```sh
bash scripts/generate-configmap.sh
kubectl apply -f k8s/content-configmap.yaml
kubectl rollout restart deployment/nature-policy -n schmidtdse
```

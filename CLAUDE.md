# Working on this repository

This is an academic prototype for screening plots of land against open global maps (see `README.md` and `plan.md`). The app in `app/` is a GLEN v5.7.0 application: configuration, SQL and one plugin, `app/eudr.js`. The site serves the landing page in `landing/` at its root and the app at `/screen/`.

## Layout

- `app/layers-input.json` holds the report: settings (controls), sections, cards, tokens and map layers. Edit it with a short Python script that loads and dumps the JSON, so the file stays valid.
- `app/sql/` holds every query. `*_plots.sql` files are tokens (`{{SCREEN}}`, `{{SLUC}}`, `{{CONTEXT}}`, `{{CARBON}}`, `{{FOOTPRINT}}`) that the `*_table.sql` section queries select from. A section's number cards read window totals from its table query, so each section runs one query.
- `app/eudr.js` builds the per-plot tokens (`{{PLOTS}}`, `{{PLOT_ATTRS}}`, `{{H0}}`, and `{{H0_50KM}}` for the landscape attribution's 50 km) from an upload or from the areas drawn so far, which it makes the report's subject itself because glen's draw tool keeps one polygon, the notice and footer, the `{{METRICS}}` token that filters the assumptions to the sections on show in the Metrics menu (`report.section_menu`), the map of plots coloured by one metric (card type `plot-colour`, one per metric section, naming its `section`), and the GLAM factor table.
- `scripts/make_example_plots.py` writes `app/data/example-plots.geojson`, which is invented data. `scripts/make_ucayali_examples.py` writes `app/data/ucayali-cocoa-fields.geojson`, 20 real cocoa fields.
- Each metric section opens with a text card giving its measure, method, framework and the decision it supports, and ends with its own assumptions (the token `{{ASSUMPTIONS}}`, filtered by metric). The metrics follow the steps of an assessment: screen, locate, footprint, disclose. Reference material (frameworks, units, commercial use) is in `app/guide.html`, linked from the header, not in the report. The card types `metric-picker` and `metric-compare` in `app/eudr.js` show one metric at a time, by hiding the other sections while all of them run, and draw the Comparison of metrics from the rows of each section's `plot-colour` card, so it runs no query of its own. The About card's table sums these up. The app's aim is to show how the frameworks ask different questions of the same maps.
- `landing/` is the landing page and its film. `landing/blocks.js` holds the shared maps (blocks) and the methods that use them, which both the page's scroll section and the film show. `landing/film.html` plays `landing/storyboard.json` on the MapLibre map of `landing/stage.js`, as a tour readers can stop to explore the map or leave for the app, and for glen-videos' recorder, and reads the example plots from `/screen/data/`. `landing/README.md` explains the rest.

## Conventions

- Queries run on the lab's geo-query server in the `schmidtdse` namespace, through the app's own `/api/mcp` route, which attaches the server's token. The plots travel inside the SQL (`{{PLOTS}}`). The uploaded file is stored in geo-query's private bucket through the app's `/api/uploads` route (uploads plugin `storage: "server"`), and the app runs no SQL in the browser: do not add a geo-query-wasm worker server, which loads about 11 MB of WASM before the page is ready. Every read of an `h0=*` hex dataset needs `WHERE {{H0}}` (or `{{H0_50KM}}` for reads around the plots) after its `SEMI JOIN`, so that only the plots' partitions are opened.
- Every assumption a result depends on is a setting, a row of `app/sql/assumptions.sql` and a sentence in its section's method text. Keep the three in step.
- The app never says a plot or supplier is "compliant" or "deforestation-free". It is not a compliance certification.
- Headings, titles and labels are plain noun phrases with no commas, colons or parentheticals. Text is in complete sentences.
- No Claude co-author trailers or "Generated with" lines in commits. Tool use is disclosed in `DISCLOSURE.md`.

## Testing

Assemble the site as it is deployed, with `landing/` at the root and `app/` under `screen/` (`mkdir -p /tmp/site && cp -r landing/. /tmp/site/ && cp -r app/. /tmp/site/screen/`), serve it with `python3 -m http.server --bind 127.0.0.1`, and load `/screen/` in a headless browser (Playwright). Accept the notice (`.eudr-notice-ok`). The example plots load on arrival through glen's upload path (`ctx.uploads.handleFile`), and the Plots menu (`#eudr-plots`) switches sets. The metric buttons are `.eudr-metrics button[data-view]`, and the Overview's grid is `table.eudr-compare`. Wait for every card to leave "Loading…". The 13 example plots take about 12 seconds with every metric on once the server is warm, and up to 90 seconds on a cold first run. A local copy queries the live server's `/api/mcp`, so deploy before testing a change to the deployment itself. Check that no card says "This did not load".

## Deployment

The live site is https://nature-policy.nrp-nautilus.io, with the app at https://nature-policy.nrp-nautilus.io/screen/, in the `schmidtdse` namespace on NRP. The pod clones this repository from GitHub when it starts, so after a change to `app/` or `landing/` is merged to `main`:

```sh
kubectl rollout restart deployment/nature-policy -n schmidtdse
```

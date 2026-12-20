# Working on this repository

This is an academic prototype for screening plots of land against open global maps (see `README.md` and `plan.md`). The app in `app/` is a GLEN v5.9.0 application: configuration, SQL and one plugin, `app/eudr.js`. The site serves the landing page in `landing/` at its root and the app at `/screen/`.

## Layout

- `app/layers-input.json` holds the report: settings (controls), sections, cards, tokens and map layers. Edit it with a short Python script that loads and dumps the JSON, so the file stays valid.
- `app/sql/` holds every query. `*_plots.sql` files are tokens (`{{SCREEN}}`, `{{SLUC}}`, `{{CONTEXT}}`, `{{CARBON}}`, `{{FOOTPRINT}}`) that the `*_table.sql` section queries select from. A section's number cards read window totals from its table query, so each section runs one query.
- `app/eudr.js` builds the per-plot tokens (`{{PLOTS}}`, `{{PLOT_ATTRS}}`, `{{H0}}`, and `{{H0_50KM}}` for the landscape attribution's 50 km) from an upload or from the areas drawn so far, which it makes the report's subject itself because glen's draw tool keeps one polygon, the notice and footer, the `{{METRICS}}` token that filters the assumptions to the sections on show (`report.section_menu`), the framework tabs (`VIEWS`, card type `metric-picker`), the map of plots coloured by one section (card type `plot-colour`, naming its `section`), and the GLAM factor table.
- `scripts/make_example_plots.py` writes `app/data/example-plots.geojson`, which is invented data. `scripts/make_ucayali_examples.py` writes `app/data/ucayali-cocoa-fields.geojson`, 20 real cocoa fields.
- The app explains frameworks, not data layers (#24). The Explore tab shows one framework at a time as tabs: Overview, EUDR, TNFD LEAP, ESRS E4, UN SEEA, GLOBIO MSA, UN GLAM and GHG land sector. `VIEWS` in `app/eudr.js` lists each tab's sections, and a tab hides every other section while all of them run. Tree cover loss, carbon and species are inputs a framework uses, never tabs of their own; their ecology belongs to the global app. Each tab opens with a text card that says what the framework asks, what kind of thing it is (a rule, a reporting standard or a metric model), what was observed, modelled and assumed, what it cannot tell you and where the result goes. `esrs_table.sql` and `seea_table.sql` build their rows from the other tabs' tokens. The card type `metric-compare` draws the Overview's comparison from the rows of each section's `plot-colour` card, so it runs no query of its own. The tabs move to glen's one-at-a-time section menu when SchmidtDSE/glen#651 ships. Reference material (commercial use, limits) is in `app/guide.html`, linked from the header.
- `landing/` is the landing page and its film. `landing/blocks.js` holds the shared maps (blocks) and the methods that use them, which both the page's scroll section and the film show. `landing/film.html` plays `landing/storyboard.json` on the MapLibre map of `landing/stage.js`, as a tour readers can stop to explore the map or leave for the app, and for glen-videos' recorder, and reads the example plots from `/screen/data/`. `landing/README.md` explains the rest.

## Conventions

- Queries run on the lab's geo-query server in the `schmidtdse` namespace, through the app's own `/api/mcp` route, which attaches the server's token. The plots travel inside the SQL (`{{PLOTS}}`). The uploaded file is stored in geo-query's private bucket through the app's `/api/uploads` route (uploads plugin `storage: "server"`), and the app runs no SQL in the browser: do not add a geo-query-wasm worker server, which loads about 11 MB of WASM before the page is ready. Every read of an `h0=*` hex dataset needs `WHERE {{H0}}` (or `{{H0_50KM}}` for reads around the plots) after its `SEMI JOIN`, so that only the plots' partitions are opened.
- Every assumption a result depends on is a setting, a row of `app/sql/assumptions.sql` and a sentence in its section's method text. Keep the three in step.
- The app never says a plot or supplier is "compliant" or "deforestation-free". It is not a compliance certification.
- Headings, titles and labels are plain noun phrases with no commas, colons or parentheticals. Text is in complete sentences. Follow the writing-voice skill: name a section by its conventional term (Limitations, not "What it cannot tell you"), and put units in parentheses or after "in" (Area (ha) or Area in ha), but never nested parentheses. Each framework tab's paragraphs are headed Question, Type, Observations, Model, Assumptions, Limitations, Reporting uses and State of nature, as they apply.
- No Claude co-author trailers or "Generated with" lines in commits. Tool use is disclosed in `DISCLOSURE.md`.

## Testing

Assemble the site as it is deployed, with `landing/` at the root and `app/` under `screen/` (`mkdir -p /tmp/site && cp -r landing/. /tmp/site/ && cp -r app/. /tmp/site/screen/`), serve it with `python3 -m http.server --bind 127.0.0.1`, and load `/screen/` in a headless browser (Playwright). Accept the notice (`.eudr-notice-ok`). The example plots load on arrival through glen's upload path (`ctx.uploads.handleFile`), and the Plots menu (`#eudr-plots`) switches sets. The framework tabs are `.eudr-metrics button[data-view]`, and the Overview's grid is `table.eudr-compare`. Wait for every card to leave "Loading…". The 13 example plots take about 15 seconds with every tab on once the server is warm, and up to 90 seconds on a cold first run. A local copy queries the live server's `/api/mcp`, so deploy before testing a change to the deployment itself. Check that no card says "This did not load".

## Deployment

The live site is https://nature-policy.nrp-nautilus.io, with the app at https://nature-policy.nrp-nautilus.io/screen/, in the `schmidtdse` namespace on NRP. The pod clones this repository from GitHub when it starts, so after a change to `app/` or `landing/` is merged to `main`:

```sh
kubectl rollout restart deployment/nature-policy -n schmidtdse
```

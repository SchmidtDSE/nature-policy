# Open plot screen

This repository holds an academic prototype for screening plots of land against open global maps, and the plan it comes from. A user uploads plot polygons and gets, for each plot, tree cover loss after the EU Deforestation Regulation cutoff of 31 December 2020, the deforestation in its landscape that LandGriffon's method would attribute to it, overlap with protected areas, Key Biodiversity Areas and Indigenous and community lands, carbon stock, and two biodiversity footprints (GLOBIO mean species abundance and UNEP GLAM 1.0). Every query, dataset and assumption is shown in the app, and the assumptions can be changed there. Each section is one framework for reporting on nature, and states the question it answers, so the app shows how the frameworks ask different questions of the same maps.

The results are not a compliance certification, an audit or legal advice. `plan.md` sets out why we are building this, what it covers and what it does not yet cover.

## Application

`app/` is a GLEN v5 application (SchmidtDSE/glen v5.7.0). It is configuration only: `index.html` loads GLEN from a CDN, `layers-input.json` defines the report, its settings and the map layers, `sql/` holds the queries, `system-prompt.md` guides the optional chat assistant, and `eudr.js` adds the notice, the per-plot tokens, the map of plots coloured by the chosen metric and the GLAM factor table.

The queries run on the lab's geo-query server on NRP, and they read public H3-indexed parquet files from the lab's data catalog. The uploaded file is stored in the query server's private bucket (geo-query's `/uploads` route), never in public storage, and the plots' coordinates also travel inside the SQL of each query.

The site serves the landing page in `landing/` at its root and the app at `/screen/` (see `landing/README.md`). To run it locally, assemble the two as they are deployed:

```sh
mkdir -p /tmp/site && cp -r landing/. /tmp/site/ && cp -r app/. /tmp/site/screen/
cd /tmp/site && python3 -m http.server 8000
```

Then open http://localhost:8000/screen/, and accept the notice. The 13 invented example plots load on arrival, as if they were uploaded, so they are on the layer list, the Results tab runs on them and the chat can read them. The Plots menu switches to 20 real cocoa fields in Ucayali (see `app/data/README.md`); `?plots=ucayali` opens on them and `?plots=none` on no plots. The 13 example plots take about 12 seconds. A local copy sends its queries to the deployed app's `/api/mcp` route.

## Methods

| Metric | Data | Resolution |
|---|---|---|
| Deforestation since 2020 | Hansen Global Forest Change v1.13 | H3 resolution 8, about 74 ha |
| Land rights check, with Deforestation since 2020 | WDPA, LandMark | H3 resolutions 9 and 10 |
| Deforestation in the landscape | Hansen Global Forest Change v1.13 and Copernicus land cover 2019 | H3 resolution 6 to 9, over about 50 km |
| Biodiversity intactness | GLOBIO 4 MSA 2015 | H3 resolution 8 |
| Potential species loss | RESOLVE ecoregions 2017 and GLAM 1.0 factors from Zenodo record 10114493 | H3 resolution 8 |
| Carbon emissions | Conservation International vulnerable, irrecoverable and manageable carbon 2018 | H3 resolution 8 |

Areas drawn on the map are kept as Area 1, Area 2 and so on, so several drawn areas can be compared like plots. The Results tab opens on an Overview that compares every metric on each plot, and shows one metric at a time when one is chosen; `?metric=msa` opens on one. The map colours the plots by the metric on view. Every metric runs, unless the reader leaves out the land rights check and Carbon, which use data licensed for non-commercial use only. Each metric's text sets out what it asks, what was observed, what was modelled, what was assumed, what it cannot tell you and where it goes in a disclosure, and the Overview says which kind of framework each is and where its number goes (#24). `app/guide.html` covers getting started, commercial use and limits. If the upload has an annual volume per plot, in a column such as `tonnes`, every section also reports results per tonne. Loss after 2020 and its carbon are spread over an amortisation period, 20 years by default as in the GHG Protocol, before dividing by volume.

Each section's Method panel in the app shows its SQL with the current settings filled in. The forest layers stand in for the EU reference map (JRC Global Forest Cover 2020) until it is in the catalog (boettiger-lab/geo-workflows#1152).

## Data terms

Carbon (CC BY-NC 4.0) and WDPA data are licensed for non-commercial use. LandMark is CC BY-SA 4.0. Hansen, Copernicus land cover, GLOBIO, the ecoregions, the GLAM factors and the cocoa reference polygons are CC BY 4.0.

## Deployment

The landing page is served at https://nature-policy.nrp-nautilus.io and the app at https://nature-policy.nrp-nautilus.io/screen/, from the `schmidtdse` namespace on NRP Nautilus. The pod is nginx with GLEN's shared snippets. It proxies `/api/mcp` to the `duckdb-mcp` query server in the same namespace and attaches the `public` token from the `duckdb-mcp-tokens` Secret. It proxies `/api/llm` to `open-llm-proxy` in the same namespace with the namespace's public-tier key, so the chat offers the proxy's public models and visitors need no key of their own. The repository is private, so the site's files reach the pod in the `nature-policy-content` ConfigMap. After a change to `app/` or `landing/`:

```sh
bash scripts/generate-configmap.sh
kubectl apply -f k8s/content-configmap.yaml
kubectl rollout restart deployment/nature-policy -n schmidtdse
```

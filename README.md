# Open plot screen

This repository holds an academic prototype that explains the frameworks banks, investors and companies use to report on nature, one framework at a time, on a set of farm plots, and the plan it comes from. The frameworks are the EU Deforestation Regulation (EUDR), the TNFD's LEAP approach, ESRS E4, the UN System of Environmental-Economic Accounting (SEEA), GLOBIO mean species abundance (MSA), UNEP GLAM and the GHG Protocol's land sector guidance. Each has its own tab, which says what the framework asks, which data it draws on, how it turns them into its numbers for the plots, what it assumes, what it cannot tell you and where the result goes. The data layers themselves, such as tree cover loss, species and protected areas, are explored in the lab's global app (https://global.nrp-nautilus.io); here they are inputs that a framework uses. Every query, dataset and assumption is shown in the app, and the assumptions can be changed there.

The technical guidance the app follows is the Nature Positive Initiative's State of Nature Indicators and Metrics (2026, CC BY 4.0). The framework, the Initial Measurement Guidance and the Technical Output Report are in `sources/nature-positive/`, with their text by page and `NOTES.md`, which sets out what they require and what that means for this app.

The results are not a compliance certification, an audit or legal advice. `plan.md` sets out why we are building this, what it covers and what it does not yet cover.

## Application

`app/` is a GLEN v5 application (SchmidtDSE/glen v5.12.0). It is configuration only: `index.html` loads GLEN from a CDN, `layers-input.json` defines the report, its settings and the map layers, `sql/` holds the queries, `system-prompt.md` guides the optional chat assistant, and `eudr.js` adds the notice, the per-plot tokens, the framework tabs, the map of plots coloured by the framework on view and the GLAM factor table.

The queries run on the lab's geo-query server on NRP, and they read public H3-indexed parquet files from the lab's data catalog. The uploaded file is stored in the query server's private bucket (geo-query's `/uploads` route), never in public storage, and the plots' coordinates also travel inside the SQL of each query.

The site serves the landing page in `landing/` at its root and the app at `/screen/` (see `landing/README.md`). To run it locally, assemble the two as they are deployed:

```sh
mkdir -p /tmp/site && cp -r landing/. /tmp/site/ && cp -r app/. /tmp/site/screen/
cd /tmp/site && python3 -m http.server 8000
```

Then open http://localhost:8000/screen/, and accept the notice. The 13 invented example plots load on arrival, as if they were uploaded, so they are on the layer list, the Explore tab runs on them and the chat can read them. The Plots menu switches to 20 real cocoa fields in Ucayali (see `app/data/README.md`); `?plots=ucayali` opens on them and `?plots=none` on no plots. The 13 example plots take about 12 seconds. A local copy sends its queries to the deployed app's `/api/mcp` route.

## Methods

| Tab | Kind | Data | Resolution |
|---|---|---|---|
| EUDR | Compliance | Hansen Global Forest Change v1.13; WDPA and LandMark for the land rights check | H3 resolution 8, about 74 ha; 9 and 10 for land rights |
| TNFD LEAP | Voluntary disclosure | The land rights check for Locate; ENCORE dependency and pressure ratings (May 2026, CC BY-SA 4.0) and the other tabs for Evaluate | As the tabs it draws on; ENCORE rates activities, not places |
| ESRS E4 | Compliance | Datapoints from the EUDR, GLOBIO MSA and UNEP GLAM tabs | As those tabs |
| UN SEEA | Accounting standard | Hansen tree canopy cover as a structural condition variable, GLOBIO MSA as a compositional condition indicator | H3 resolution 8 |
| GLOBIO MSA | Measurement tool | GLOBIO 4 MSA 2015 | H3 resolution 8 |
| UNEP GLAM | Measurement tool | RESOLVE ecoregions 2017 and GLAM 1.0 factors from Zenodo record 10114493 | H3 resolution 8 |
| GHG Protocol | Accounting standard | Direct land use change: Conservation International vulnerable, irrecoverable and manageable carbon 2018. Statistical land use change: Hansen Global Forest Change v1.13 and Copernicus land cover 2019 | H3 resolution 8; 6 to 9 over about 50 km for the landscape |

Areas drawn on the map are kept as Area 1, Area 2 and so on, so several drawn areas can be compared like plots. The Explore tab shows one framework at a time, as tabs. The Overview tab comes first: it defines the kinds of framework and the terms after the Nature Positive Initiative's State of Nature Indicators and Metrics, and compares their numbers on each plot. `?metric=leap` opens on one tab. The map colours the plots by the number of the tab on view. Every tab's queries run, unless the reader leaves out the land rights check and Carbon, which use data licensed for non-commercial use only. The design is in #24. `app/guide.html` covers getting started, commercial use and limits. If the upload has an annual volume per plot, in a column such as `tonnes`, the EUDR, GLOBIO MSA, UNEP GLAM and GHG Protocol tabs also report results per tonne. Loss after 2020 and its carbon are spread over an amortisation period, 20 years by default as in the GHG Protocol, before dividing by volume.

Each section's Method panel in the app shows its SQL with the current settings filled in. The forest layers stand in for the EU reference map (JRC Global Forest Cover 2020) until it is in the catalog (boettiger-lab/geo-workflows#1152).

## Data terms

Carbon (CC BY-NC 4.0) and WDPA data are licensed for non-commercial use. LandMark and the ENCORE knowledge base are CC BY-SA 4.0. Hansen, Copernicus land cover, GLOBIO, the ecoregions, the GLAM factors and the cocoa reference polygons are CC BY 4.0.

## Deployment

The landing page is served at https://nature-policy.nrp-nautilus.io and the app at https://nature-policy.nrp-nautilus.io/screen/, from the `schmidtdse` namespace on NRP Nautilus. The pod is nginx with GLEN's shared snippets. It proxies `/api/mcp` to the `duckdb-mcp` query server in the same namespace and attaches the `public` token from the `duckdb-mcp-tokens` Secret. It proxies `/api/llm` to `open-llm-proxy` in the same namespace with the namespace's public-tier key, so the chat offers the proxy's public models and visitors need no key of their own. The pod clones this repository when it starts, so a change merged to `main` goes live with a restart. After a change to `app/` or `landing/` is merged:

```sh
kubectl rollout restart deployment/nature-policy -n schmidtdse
```

### Partner flavour

`k8s/wallacea/` holds the manifests of a second deployment behind a shared password, for partner farms that must not reach the public app. It is served at https://nature-policy-wallacea.nrp-nautilus.io and holds no partner data yet. See `k8s/wallacea/README.md`.

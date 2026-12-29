# Plan for open nature-finance assessments on GLEN

**Date:** 2026-12-11. **Status:** scoping plan; nothing here is built. This plan asks whether we could build an EU Deforestation Regulation (EUDR) compliance tool like LandGriffon on the GLEN platform and its data catalog. It then widens the scope to the nature-finance metrics that firms, lenders and investors are asked to report: GLAM land use footprints, GLOBIO mean species abundance (MSA), conversion attribution, carbon and sensitive-location screens. Facts that we have not checked are marked [verify].

## Summary

**We can build it, and most of the pieces already exist in our repositories.** Three of our projects already cover the methods behind LandGriffon and the corporate footprint products:

- `nature-finance/` (NatureTrace) has tested SQL templates for tree cover loss, direct and landscape attribution to a commodity, carbon on lost land and MSA of lost land. These run in 2–12 s on the shared query server.
- `wallacea/glam/` is a GLEN app that computes a GLAM 1.0 footprint in PDF·yr from farm polygons and keeps a ledger of losses and gains.
- `wallacea/explorer/` scores farms against a local floor of typical production and a ceiling of protected areas, and its notes document GLOBIO MSA and GLAM in enough detail to reimplement them.

**GLEN v5 now has the abstraction this needs.** The v5 report is built around a *subject*: an area chosen from a list, drawn, or uploaded as GeoJSON or a CSV of points (v5.1.0, released today). Every section's SQL is written once over `{{CELLS}}` and runs for any subject. A user's sourcing plots are a subject. Each assessment, such as EUDR, GLAM or MSA, is a set of report sections over that subject.

**The main gaps are data and an explicit record of assumptions.** The catalog lacks the EU's own forest map for 2020, the JRC Tropical Moist Forest record, natural land maps, commodity extent layers beyond Peruvian cocoa, near-real-time deforestation alerts and the EU's country risk list. On the platform side, the agent's choices (which method, which baseline, which factor version, which land use class) are not yet shown to the user as a list they can read and change.

**EUDR is the right first module because it is the narrowest and the most urgent.** It applies to large and medium operators from 30 December 2026 and to micro and small operators from 30 June 2027 ([EC simplification review](https://trade.ec.europa.eu/access-to-markets/en/news/delay-until-december-2026-and-other-developments-implementation-eudr-regulation), [Hogan Lovells](https://www.hoganlovells.com/en/publications/eu-deforestation-regulation-commission-publishes-simplification-package-ahead-of-december-2026)). Its question is per plot and binary: was there forest on this plot on 31 December 2020, and has it been lost since? The broader footprint metrics then reuse the same subject, upload path and report.

**What we offer that others do not is openness of the whole calculation.** LandGriffon publishes its code and layers but works at landscape scale, and its EUDR alerts are computed in a private warehouse. Iceberg Data Lab publishes methodology guides but sells proprietary scores at company level. We would show every number with the SQL that produced it, the dataset versions it read and each assumption the agent made, and let the user change any of them and rerun. The rationale is set out in the next section.

## Rationale

**Claims about deforestation, biodiversity footprints and biodiversity credits are now checked mostly by trust in an expert or a brand.** A firm pays a provider to run its plots or its portfolio through proprietary models and data, and receives a score or a certificate that no one outside the provider can recompute. A buyer, a regulator or the public can only accept or reject the provider's reputation.

**The calculations themselves are simple.** Most are spatial joins and sums over a small number of public global layers: Hansen forest loss, the JRC forest maps, GLOBIO MSA, the GLAM factors, protected areas and species ranges. Each provider rebuilds the same pipeline over the same layers. This duplication has lasted because querying global layers was tedious with the infrastructure available, and because the market was small.

**We propose open and verifiable calculations as the alternative.** Every number comes with the SQL that computed it, the versions of the datasets it read and the assumptions behind it, so that anyone can rerun it and get the same answer. GLEN is built from small open parts (a STAC catalog of cloud-native layers, a DuckDB query server and report configuration in JSON and SQL) that anyone can inspect and reassemble. An assessment method is then an open protocol that others can read, test and dispute.

**The aim is to lower the cost of checking a claim.** When an independent check takes minutes on public infrastructure, public agencies, NGOs, journalists, researchers and smaller firms can audit claims as well as firms with large budgets.

**Open code does not require that every dataset is open.** Where a method reads restricted data, we carry the data's terms into the app and its exports, and we will add the option to drop that data or to point users to the licensed product. Because the code is open, a licensee can run the same method on their own licensed copy, and anyone holding the same licence can replicate the result.

**This is an academic project. It does not certify compliance.** The disclaimers below make this plain to every user and in every output.

## Reviewed tools

### LandGriffon

**LandGriffon is an open-source supply chain impact tool by Vizzuality, funded under Horizon 2020 and validated with SEI and Trase.** Its home page describes four steps: import materials, volumes and sources; map suppliers at one of five levels (unknown, country, region, facility, farm); calculate impacts; and explore pathways such as changing source locations or recipes.

- **Indicators.** Deforestation (Hansen loss, annualised over 2002–2022, with plantation rotation and fire removed), carbon emissions from that deforestation, net cropland expansion into natural ecosystems (2020–2022), and the forest landscape integrity (FLII) loss of converted land, with a BII loss layer published alongside. The app's biodiversity indicator uses FLII. Water uses WRI Aqueduct and the Water Footprint Network (Gassert et al. 2023; our notes in `wallacea/explorer/notes/supply-chain-approaches.md`).
- **Allocation.** Production of each commodity is distributed with MapSPAM and EarthStat, and imports with FAOSTAT trade data. Impact within 50 km of each pixel is divided by the human land use area in that radius, a spatial version of the GHG Protocol's statistical land use change (sLUC) method. The method page states $I_{\mathrm{deforestation}}(c, g) = F_{\mathrm{deforestation/ha}}(c, g) \times I_{\mathrm{land\ footprint}}(c, g)$ for commodity $c$ and location $g$.
- **Resolution.** Rasters at 100 m, allocation at 1 km. The paper says the method works without farm boundaries. Consequently two neighbouring farms get nearly the same value.
- **EUDR.** The landscape attribution answers "how much conversion pressure is in this sourcing area". It does not answer the EUDR question for a plot. A separate EUDR module in the code does, and it is described below.
- **Openness.** Code on GitHub under MIT, layers under CC BY 4.0 on Source Cooperative (`vizzuality/lg-land-carbon-data`, Zenodo 10048050). Methodology technical note v02, October 2023. Ingest of the layers is geo-workflows#824 (data-workflows#824).

**The code is a conventional web stack and has been dormant since August 2025.** We reviewed a shallow clone of the `dev` branch.

- **Architecture.** A Next.js client with deck.gl and MapLibre, a NestJS API with Redis job queues, PostGIS with the `h3-pg` extension, TiTiler for contextual rasters, Python data pipelines and Terraform for GCP. Every layer is a Postgres table keyed by H3 index at resolution 6 (about 36 km²).
- **Activity.** The last commit on `dev` is from 2025-08-25 and the last push from 2025-09-08. Many READMEs are stubs. We read it as unmaintained.
- **Formulas.** Each indicator is a production-weighted mean over the sourcing region's cells times the land footprint, `(Σ indicator × production / Σ production) × land footprint`, in `api/src/modules/impact/calculation/strategies/`. Land footprint is harvested area over production times tonnage, from MapSPAM 2020. Water uses Water Footprint Network coefficients and an Aqueduct 4.0 water gap with a stress threshold of 0.4. These port directly to DuckDB over our H3 parquet.
- **Location types.** A point, a 50 km buffer around a point ("aggregation point"), a GADM admin region, a country or unknown. Addresses are geocoded with Google Maps.
- **Missing pieces.** The Earth Engine scripts that make the landscape layers are not in the repository; only their download and resampling are.
- **EUDR module.** Users import a CSV of plots with WKT geometry, area, country and tonnage by year. Each plot becomes a region, with no checks of geometry validity, size or the point-or-polygon rule. The map shows RADD alerts after 2020-12-31 within JRC Global Forest Cover 2020 forest, "following the Whisp methodology", with Hansen loss and Planet imagery for checking. Alerts per plot are precomputed outside the repository and read from a private CARTO BigQuery table. The dashboard reports the share of plots with and without alerts per supplier.

**Little of the code is worth reusing, but its method choices are.** We would port the formulas, the location taxonomy and the dataset list (MapSPAM, CROPGRIDS, GLW3, Aqueduct 4.0, SBTN nutrient layers), and treat RADD within GFC2020 as the established default for the EUDR alert check.

### Iceberg Data Lab

**Iceberg Data Lab (IDL) sells company-level climate, biodiversity and regulatory data to financial institutions.** Its clients listed on the site include Amundi, BNP Paribas AM, HSBC AM and Generali.

- **Corporate Biodiversity Footprint (CBF).** An MSA-based footprint of a company, broken down by pressure, commodity and value chain stage, from revenue through sector and commodity models to pressures. The site does not name GLOBIO, but the MSA·km² unit and the pressure chain follow it [verify against the "Client Guide - Nature and Biodiversity", July 2026].
- **Other products.** Dependency scores aligned with ENCORE and IBAT, carbon footprint from LCA of about 2,300 products, a 2 °C alignment score, physical and transition risk, a deforestation impact tool, SFDR principal adverse impact indicators, EU Taxonomy alignment and TNFD metrics.
- **Location.** Most products use sector and country averages. The exception is an asset-based physical risk product launched in November 2026, which starts from each company's geolocated assets and tests four hazards under RCP 8.5.
- **Openness.** Methodology guides are downloadable from the learning hub. The data, the "Wunderpus" core model and the scores are proprietary and reached through a login console or API.

### Other open tools

**Several open tools address parts of this space, and a credible plan has to position against them.** We have not reviewed these in depth.

- **Whisp** ("What is in that plot"), from FAO and the Forest Data Partnership, checks plots against many forest and commodity maps for EUDR, on Google Earth Engine, under a "convergence of evidence" approach [verify current licence and datasets]. It is the closest open comparator to an EUDR module, and its outputs are a natural benchmark.
- **Global Forest Watch** offers forest loss, integrated alerts and area summaries for uploaded shapes [verify current EUDR features].
- **The EU Observatory on deforestation** publishes the JRC Global Forest Cover 2020 map, which the Commission describes as non-binding but which operators are likely to be checked against [verify].
- **Brightway** (BSD) and **EXIOBASE** (CC BY-SA) are the open LCA engine and input–output tables that GLAM footprints for unknown origins would need. Our `wallacea/glam/brightway/` already exports the GLAM factors as Brightway methods.
- **ENCORE** and **IBAT**. ENCORE's dependency and impact ratings are public. IBAT's STAR metric and KBA data are licensed, and our KBA layer is held under restricted terms.

### Our prior work

| Repository | What it does | State |
|---|---|---|
| `nature-finance/` (NatureTrace) | Tree cover loss by year, direct and landscape attribution to a commodity, carbon and MSA of lost land, by ecoregion, country or region; summary tables for sub-second charts | Live behind a password on glen v4.0.6; SQL templates in `sql/templates/` |
| `wallacea/glam/` | GLAM 1.0 footprint in PDF·yr for farm polygons, ledger of losses and gains, netting by ecosystem type within ecoregion, LandMark flags | Live behind a password on glen-charts; Brightway export |
| `wallacea/explorer/` | Site condition score between a production floor and a protected-area ceiling | Live behind a password |
| `wallacea/explorer/notes/` | Method notes on GLOBIO MSA, GLAM, LCA and PDF, supply chain approaches, offsets | Written October–November 2026 |
| `cacao-demo`, `cacao-internal` | Cocoa in Peru | Earlier apps |

## Feasibility of a LandGriffon equivalent

**Each LandGriffon component has a GLEN equivalent, and only the trade allocation is far from existing.**

| LandGriffon component | GLEN equivalent | State |
|---|---|---|
| Import of sourcing records | Subject upload (GeoJSON, CSV of points) in glen v5.1 | Built; attributes such as commodity and volume are kept as columns |
| Supplier mapping at five levels | Subject kinds: country, admin region and ecoregion from the catalog; facility and farm from upload | Country and ecoregion lists exist; facility catchments need geo-workflows#979 |
| Production allocation with MapSPAM | Commodity extent layers on H3 | Peru cocoa only; geo-workflows#977 |
| Import allocation with FAOSTAT and trade data | None | Not started; Trase and FAOSTAT detailed trade matrix are candidates |
| Deforestation and carbon layers | Hansen v1.13 on H3, irrecoverable carbon | Live |
| Landscape attribution (sLUC within 50 km) | `attr_landscape_hex.sql` with an h6 summary | Built; divides by all land, not agricultural land |
| Natural ecosystem conversion | SBTN natural lands | geo-workflows#978 |
| BII and FLII | BII ingest | geo-workflows#435; FLII not requested |
| Water risk | WRI Aqueduct | Not in catalog |
| Scenarios and interventions | GLOBIO 2050 scenarios; ledger of actions in `wallacea/glam` | Partial |
| Web app, API and database | glen, geo-query (DuckDB over H3 parquet on S3), open-llm-proxy | Built and running on NRP |

**Our architecture is simpler to keep running.** LandGriffon is a full web stack with its own database, job queues, private CARTO warehouse and data pipelines, and it stopped being maintained within two years. GLEN apps are configuration over static cloud-native files, so a new indicator is a dataset in the catalog plus a SQL section, and no server code changes.

## Scope

**We define an analysis as a named method with fixed inputs, stated parameters with defaults, SQL over the subject's cells, outputs, citations and known limitations.** Each analysis below gives the question it answers, what it needs, and the choices a user may change. Analyses share one subject, so a user who uploads plots once can run any of them.

### EUDR plot screen

**The question is whether each plot was forest on 31 December 2020 and lost tree cover after that date.** The result is evidence for an operator's due diligence, not a legal determination of compliance.

- **Geometry checks.** Valid geometry, polygons for plots of 4 ha or more and points allowed below, area plausibility against declared area, overlaps and duplicates between plots, and coordinates in the declared country.
- **Forest in 2020.** JRC Global Forest Cover 2020 as the default, with Hansen tree cover 2000 minus loss to 2020, the JRC Tropical Moist Forest record and natural forest maps as alternatives. Showing agreement among maps follows Whisp's convergence of evidence.
- **Loss after the cutoff.** Hansen annual loss for 2021–2025 by default, with TMF degradation and deforestation, and alerts for the most recent months. LandGriffon and Whisp use RADD alerts within GFC2020 forest, and GLAD and DIST-ALERT are alternatives.
- **Context flags.** Overlap with protected areas (WDPA and OECMs), KBAs, Indigenous and community lands (LandMark, ICCA), and the country's EUDR risk category. The legality requirement cannot be checked from maps. The flags tell the user where documents about land rights and free, prior and informed consent are needed.
- **Choices.** Forest map, canopy threshold (10% under the FAO definition used by the regulation [verify]), minimum mapping unit, loss source and buffer around a point.
- **Output.** A table of plots with a status (no forest in 2020; forest and no loss; loss after cutoff; maps disagree), the evidence for each and a map. The export lists every dataset version.

### Conversion attribution

**The question is how much recent deforestation and conversion the user's sourcing carries.** This is LandGriffon's method, and it is in `nature-finance/sql/templates/`.

- **Direct attribution** counts loss on the plots themselves.
- **Landscape attribution** spreads loss within a radius (50 km by default) over the agricultural land in that radius and charges each plot its share, following sLUC.
- **Choices.** Radius, period (20 years by default, per the GHG Protocol land sector guidance [verify]), denominator (all land or agricultural land), natural ecosystem baseline and whether plantation rotation is excluded.

### Carbon

**The question is the carbon emitted by loss on or around the plots, and the carbon at stake on them.**

- Carbon on lost land from the irrecoverable carbon layers, in the same direct and landscape forms.
- A carbon stock profile of the plots, for removal and restoration claims.
- **Choices.** Carbon layer and year, biomass or total carbon, attribution form.

### GLAM land use footprint

**The question is the potential species loss from occupying the plots, in PDF·yr, by the UNEP GLAM 1.0 method.** This is the land use part of a regionalised life cycle assessment and the unit BioPrint and similar projects use.

- Footprint $I = \sum_f A_f\, t_f\, \mathrm{CF}_{j(f), c(f)}$ over plots $f$ in ecoregion $j$ with land use class and intensity $c$, as in `wallacea/glam`.
- **Choices.** Land use class and intensity per plot (the largest single source of uncertainty in our Peru test), average or marginal factors, regional or global factors, ecoregion or country factors.
- **Defaults.** The agent proposes a class from the commodity, such as plantation in minimal use for shade cocoa and plantation in intense use for oil palm, and shows the alternatives and how much each changes the result.
- **Known limits.** Factors are always positive, 52% of them are proxies, and GLAM uses the 2001 ecoregions where we hold the 2017 update (`glam-land-use.md`).

### MSA footprint

**The question is the loss of mean species abundance on the plots, in MSA·km², in the form used by the Global Biodiversity Score and, it appears, by IDL's CBF.**

- Footprint $\sum_f A_f (1 - \mathrm{MSA}_f)$ from the GLOBIO 4 2015 map, with plants and warm-blooded vertebrates separately.
- The 2050 scenarios (SSP1, SSP3, SSP5) give the trajectory of each plot's landscape.
- **Choices.** Overall, plant or vertebrate MSA; baseline year; scenario.
- **Known limits.** Mapped MSA sees a farm only through its land use class and its distance to roads, settlements and edges, and the climate term is the same in every cell (`globio-msa.md`). A per-pressure breakdown needs a rerun of GLOBIO, which needs inputs we do not hold.

### Sensitive locations

**The question is whether plots lie in or near places that frameworks treat as sensitive.** This is the "Locate" step of TNFD's LEAP approach and the core of an IBAT screen.

- Distance to and overlap with protected areas, KBAs, Indigenous and community lands, and ranges of threatened species (IUCN ranges and Red List status).
- Range-rarity weighted threatened species richness as an open proxy for STAR, which is licensed.
- **Choices.** Buffer distances and which threat categories count.

### Site condition

**The question is how the user's farms compare with typical production of the same commodity in the same ecoregion.** This is the Wallacea explorer's score, and it is the only analysis here that can show a farm doing better than typical.

- It needs a floor of typical production, which needs a commodity extent layer, so it is available only where we hold one.
- The Wallacea Trust tab (December 2026) scores each plot on six site condition maps against the explorer's precomputed Peru baselines, read as parquet from `s3://public-nature-policy/wallacea-baselines/`. The explorer's strip chart of the floor and ceiling distributions is still to come, as are floors for other countries and commodities, which need extent layers in the catalog.

### Partner flavour

**Partner farms must never reach the public app, so a second deployment of the same repository serves them behind a sign-in.** It would let wallacea-internal's `/explorer/` and `/glam/` retire and forward to it (glen-ops#382).

- **Deployment.** A second Deployment, `nature-policy-wallacea`, clones this repository like the public one. Its manifests are in `k8s/wallacea/`, and the first version holds only the public example plots. A small overlay to `layers-input.json` then adds partner farm sets as presets beside the example plots, and the species habitat metrics that read `private-wallacea`. The overlay is proposed for the private wallacea repository, cloned with a read-only deploy key, so no partner data is in this public repository.
- **Sign-in.** Google sign-in through oauth2-proxy with an email allowlist, as coasts uses now. The allowlist is kept in a Secret, because this repository is public. wallacea-internal has one shared username and password instead, so its readers need a Google account on the allowlist before its pages forward here.
- **Queries.** `/api/mcp` goes to the shared `schmidtdse/duckdb-mcp`, since wallacea-internal's own server, `wallacea-mcp`, was retired on 2026-12-28 (glen-ops#376). On the shared server only wallacea-internal's token may read `private-wallacea`. The first version uses the public token, which cannot. Partner data needs a token of this app's own with the same grant, after the sign-in is checked.
- **Query logs.** The shared server writes the full SQL of each query to its pod log, and that SQL contains the plots' outlines when a file is not stored. The log is lost when the pod restarts. Whether that is acceptable for partner farms is to be settled before they are loaded.
- **Uploads.** The upload route is closed, so an uploaded file stays in the page. Storing files would need a private bucket or a token of this app's own.
- **Chat.** The chat is off. The LLM proxy logs chat requests and their tool results, so whether partner data may go through the chat is Carl's decision with the partner.
- **Open questions.** Whether partner farms are presets loaded from the bucket or uploaded each time; and whether the overlay belongs in glen as a supported way for one app to serve a public and a private flavour, which would be a SchmidtDSE/glen issue.

### Gains and offsets

**The question is how restoration and changes of management offset the footprint.** The Gains ledger tab brings the `wallacea/glam` ledger here. It nets losses and gains in PDF·yr, with GLAM marginal factors on both sides, only within one ecosystem type in one ecoregion, following Cavender-Bares et al. (2026), and admits a gain only under the Biodiversity Credit Alliance's definition of a credit.

- **GLAM choices.** The GLAM tab has average or marginal factors, transformation and recovery time as settings (#51). The ledger's own rules are settings on its tab: crediting period, admission of gains, netting, the land around for ecosystem type and the GLOBIO 2050 stand-in for protection. Carl decided in December 2026 that these go into the public app.
- **Conservation actions as input.** A feature with an `action` property in the uploaded file is a conservation action, so the app keeps one subject kind and one file. The other tabs leave actions out.
- **Still open.** The range of a plot's loss over the classes it could plausibly take, observed conversion around protected sites in place of the GLOBIO stand-in, and measured gains from surveys, as the `wallacea` ledger plan lists.

### Exclusions

- **Company and portfolio scores from revenue,** as IDL computes them. They need sector models and input–output tables and are not location-specific. EXIOBASE with GLAM factors could fill in sourcing with no known origin later.
- **Physical climate risk to assets.** Our hazard layers are mostly for the United States.
- **Water risk,** until Aqueduct is in the catalog.

## Platform design

**The user brings a subject and a goal, and the agent chooses everything else and says what it chose.** A typical session is: upload a file of plots; say "I import cocoa from these farms and need to prepare an EUDR due diligence statement", or "what is the biodiversity footprint of these farms"; read the report; change any assumption; export.

### Subject

**The subject is a set of plots, not one polygon.** glen v5's drawn and uploaded kind turns a polygon into H3 cells, and `{{SHAPE_GROUPS}}` keeps uploaded features apart.

- Each analysis reports per plot and in total, weighted by area or by declared volume.
- Plot attributes (commodity, volume, declared area, supplier, land use class) are columns that analyses read and filters break down by.
- A point gets a buffer set by its declared area, or 4 ha by default under the EUDR rule for small plots.
- Very small plots need finer cells: an H3 res-8 cell is about 74 ha, so plot screens should read res-10 or res-11 (about 1.5 ha and 0.2 ha) or the source rasters [verify the catalog's finest resolution for Hansen].

### Assumptions

**Every analysis declares its assumptions as controls, and the agent's choices set them.** This builds on glen's controls plugin and its tokens.

- An *Assumptions* card at the top of each analysis lists each choice, its value, who set it (default, agent or user), the agent's one-sentence reason and the alternatives.
- An agent tool, for example `set_assumption(analysis, id, value, reason)`, changes a control and records the reason. The user changes the same control directly, and the report reruns.
- A sensitivity view reruns an analysis over the alternatives of one assumption and shows the range. For GLAM the class choice moves the result by 3–5 times, and the user should see that before relying on one number.
- The export carries the assumptions table, the SQL of every section, the STAC id and version of every dataset, and the glen and method versions, so a third party can rerun it.

### Method registry

**Each analysis lives in an open repository as configuration: its sections, SQL, assumption controls, citations and a method page.** Apps list the analyses they offer.

- One app could offer all analyses, and partner apps could offer a subset under their own name.
- Methods are versioned. A result names the method version that produced it.
- Each method has a test set with known answers, for example the Peru cocoa footprint in `wallacea` and the San Martín attribution in `nature-finance`, run against each new dataset or glen release.

### Data privacy

**Supplier plot locations are commercially sensitive, so the default should keep them out of our server logs.**

- geo-query-wasm runs the same SQL in the browser, so uploaded plots need never leave it. The v5.1 release notes say drawn and uploaded areas work there. Heavy statewide reports run out of browser memory, but a few thousand plots should not [verify with a test].
- When the query server is used, an app-specific server with logging limited to timing would serve users who cannot run in the browser.
- The model sees summaries and plot ids, not coordinates, unless the user allows it. Open-weight models on NRP avoid sending data to a commercial provider.

### Disclaimers

**Every app shows a notice on first visit, and the same statement stays attached to every result.** A user must acknowledge the notice before uploading plots, and it appears again when the notice's version changes.

The notice reads:

> This is an academic research tool. It is not a compliance certification, an audit or legal advice, and it does not determine whether any product, plot or company complies with the EU Deforestation Regulation or any other law or standard. Its results are calculations from global maps, each of which has known errors, and from the choices listed under Assumptions. Every calculation, dataset and assumption is shown so that you, or anyone else, can check it. Some datasets have their own terms of use, which are listed under Data and apply to your use of the results.

**The durable statements sit where a result can travel without the app.**

- **Footer** of every page, in one sentence, with a link to the full notice.
- **Head of every report and export,** printed or saved, with the date, the method versions and the dataset versions.
- **Metadata of every data export** (CSV, GeoJSON and parquet), as a `disclaimer` field beside the dataset licences.
- **Method pages,** with the known limitations of the method and of each layer it reads.
- **Wording of results.** A plot status says what the maps show, such as "no tree cover loss detected after 2020 in the maps used". No result is labelled "compliant" or "deforestation-free". The system prompt tells the agent to use the same wording and never to state that a product complies.
- **Repository README and the app's About page,** with the same statement as the notice.

**Restricted datasets bring their own notices.** Each analysis declares the datasets it reads. The app takes each dataset's licence and required attribution from its STAC record and shows them under Data, in the report and in exports. A dataset whose terms forbid commercial use carries that restriction into every result that used it.

**Users will be able to drop restricted data.** A setting runs each analysis on openly licensed data only, and the report says which sections change or disappear. Where a restricted layer has a licensed source, such as IBAT for KBAs and STAR or IUCN for Red List data, the method page links to it. A licensee can then run the open code on their own copy.

## Data needs

**The catalog already holds most of the layers the footprint analyses need.** Held: Hansen loss 2001–2025 and tree cover 2000, GLOBIO 4 MSA for 2015 and 2050, irrecoverable carbon, WDPA and OECMs, KBAs, LandMark, ICCA, IUCN ranges and habitat codes, the Lumbierres habitat map, ecoregions 2017, canopy height 2020, Copernicus land cover 2019, human modification, GHS population and the corruption perceptions index.

**The EUDR screen needs new layers before it is credible.**

| Layer | Used by | Issue | Priority |
|---|---|---|---|
| JRC Global Forest Cover 2020 | EUDR forest in 2020 | geo-workflows#1152 | First |
| JRC Tropical Moist Forest | EUDR, attribution | geo-workflows#823 | First |
| EU country risk benchmarking list | EUDR | geo-workflows#1153; a small table | First |
| Natural forest and natural lands 2020 (SBTN, WRI) | EUDR, attribution | geo-workflows#978 | First |
| Deforestation alerts (RADD, GFW integrated alerts, OPERA DIST) | EUDR recent loss | geo-workflows#1154 and #736; updated weekly, so it needs a refresh job | Second |
| Commodity extent: oil palm, soy, cocoa, coffee, rubber, cattle; MapSPAM | Attribution, site condition, agent's class choice | geo-workflows#977 and #501 | Second |
| LandGriffon layers | Benchmark for attribution | geo-workflows#824 | Second |
| BII | Biodiversity alternative to MSA | geo-workflows#435 | Second |
| GLAM 1.0 factors and Olson 2001 ecoregions | GLAM footprint | geo-workflows#1155 | Second |
| Facilities and trade flows | Supplier mapping above farm level | geo-workflows#979 | Third |
| WRI Aqueduct | Water risk | geo-workflows#433 | Third |
| FAOSTAT trade, EXIOBASE | Sourcing with no known origin | To file | Third |

**Licences limit who may use some results.** Hansen, GLOBIO and the GLAM factors are CC BY. IUCN ranges, KBA data and PREDICTS are non-commercial or restricted [verify each], so analyses that read them cannot serve commercial users without a licence. Each method's page should state the licences of what it reads, and the export should repeat them.

## Platform work

**Most of the work is configuration and data, but several glen features are needed.** These would be filed in SchmidtDSE/glen after discussion.

- A subject of many features with per-feature tables and totals, building on `{{SHAPE_GROUPS}}`.
- The Assumptions card, the `set_assumption` tool and a record of who set each value.
- A sensitivity card that reruns one section over a control's options.
- Analyses loaded from another repository as section bundles, so one method serves several apps.
- An export with a methods appendix: assumptions, SQL, dataset versions and licences.
- Finer H3 resolution or raster reads for plots of a few hectares, in geo-query.
- A first-visit notice that the user must acknowledge, versioned in the app's config, and a footer line.
- Dataset licences and attributions read from STAC into the Data panel, the report and every export.
- A setting that excludes restricted datasets and marks the sections that depend on them.

## Phases

**Phase 1 is the EUDR plot screen in January–February 2027.**

- Ingest JRC GFC2020 (geo-workflows#1152), TMF (#823), natural lands (#978) and the country risk list (#1153).
- Build the screen as v5 sections over uploaded plots, with the geometry checks and the context flags.
- Add the first-visit notice, the footer and the disclaimer in every report and export before anyone outside the lab uses it.
- Test it against Whisp on a shared set of plots, including plots on cocoa in Peru and oil palm in Sumatra.
- Deliverable: a private app on NRP and a method page.

**Phase 2 joins the existing analyses into one app in March–April 2027.**

- Move the NatureTrace templates, the GLAM footprint and the MSA footprint into v5 sections over the same subject.
- Add the Assumptions card and the agent's tool, and write the system prompt that maps a user's goal to analyses and defaults.
- Benchmark the agent's choices with glen-benchmark question banks: given a goal and a file, does it pick the right analyses and defensible defaults, and does it state them?

**Phase 3 widens the scope from mid-2027.**

- Sensitive locations, site condition where commodity layers exist, and the gains ledger.
- Commodity extent layers beyond Peru, facility catchments and trade allocation for sourcing above farm level.
- TNFD and ESRS E4 report templates that cite our outputs.

## Open questions

1. **Who the first users are.** An EUDR screen serves importers and their suppliers; the footprints serve LCA practitioners and investors. NatureTrace and BioPrint are candidate partners for the second.
2. **Liability.** A free EUDR screen may still be read as a compliance certificate despite the disclaimers. The notice and the wording of results should be reviewed by the university's counsel before a public release.
3. **Restricted layers.** Which analyses still work on open data alone, and whether any restricted layer can be replaced by an open one, such as range-rarity richness from open species data in place of STAR.
4. **Alerts.** Whether weekly alerts justify a standing refresh job, or whether annual Hansen and TMF updates suffice for a first version.
5. **Hosting user data.** Browser-only queries, a private query server per partner, or both.
6. **Agreement with LandGriffon.** Whether to adopt its layers as they are, or to recompute attribution from our own SQL and use its layers as a check.

## Sources

- Gassert, F., Stela, B., Palao, E. and Harfoot, M. (2023). Land, carbon and biodiversity data for supply chain impact calculations. bioRxiv. doi:10.1101/2023.11.01.565036.
- Scherer, L. et al. (2023). Biodiversity impact assessment considering land use intensities and fragmentation. *Environmental Science & Technology* 57, 19612–19623. doi:10.1021/acs.est.3c04191.
- Schipper, A. M. et al. (2020). Projecting terrestrial biodiversity intactness with GLOBIO 4. *Global Change Biology* 26, 760–771. doi:10.1111/gcb.14848.
- LandGriffon: https://landgriffon.com/ and https://landgriffon.com/methodology; code at https://github.com/Vizzuality/landgriffon.
- Iceberg Data Lab: https://www.icebergdatalab.com/solutions/biodiversity, /solutions/deforestation and /solutions/regulatory; guides at /learning-hub/documents.
- glen v5 design notes: SchmidtDSE/glen `docs/design/v5-subjects.md` and `v5-blocks.md`; release v5.1.0.
- Our notes: `wallacea/explorer/notes/` (globio-msa.md, glam-land-use.md, supply-chain-approaches.md, footprint-ledger-plan.md) and `nature-finance/notes/`.

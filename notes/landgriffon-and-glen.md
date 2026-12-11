# LandGriffon and GLEN: compare, contrast, and can we GLENify it?

Kristin Davis, 2026-12-11. A copy of a shared doc, kept here with the plan it informed.

LandGriffon is a company-footprint tool: a company brings the tons of crops it buys and gets back its share of the harm around the places those crops were probably grown. Our goal for GLEN is a place-assessment tool: someone brings a polygon and leaves with scores. LandGriffon's open data and formulas can be brought into GLEN; its app can't be, and isn't worth trying.

Sources read: the LandGriffon paper (Gassert et al. 2023, bioRxiv preprint), the LandGriffon Methodology Technical Note v0.2 (Oct 2023), the two Vizzuality repos, and the Zenodo data record. Links are under Sources at the end.

## What LandGriffon is

LandGriffon is two things: a commercial software service, and an open dataset published from it under a Creative Commons Attribution (CC-BY) license.

- **The service.** In its own words: "LandGriffon is a commercial service… However, the LandGriffon methodology and software source code are published openly to foster trust." Corporate sustainability teams upload procurement data, get estimated impacts, and test scenarios: switch supplier, switch material, or improve yields.
- **The dataset.** The paper publishes, as CC-BY 4.0 global maps, the land-use-change layers the service uses internally. Anyone can use them without the service.

### Procurement data

Procurement is a company's purchasing: what raw materials it buys, how much, and from whom. A typical record reads "in 2024 we bought 1,000 t of cocoa beans from Supplier X, delivered from Côte d'Ivoire." It rarely says which farms the material came from, and LandGriffon is designed around that gap.

### Inputs, and how tons alone produce numbers

The only required input is a **material and a volume per year**, such as "1,000 t cocoa". Location is optional, at one of six levels:

| Location given | What LandGriffon assumes |
| --- | --- |
| Unknown | Grown anywhere in the world that grows the crop, in proportion to each place's production |
| Country of delivery | Grown in any country that exports the crop to that country (trade data, e.g. EXIOBASE) |
| Country of production | Grown anywhere in that country that grows the crop |
| Admin region | Grown anywhere in that region that grows the crop |
| Aggregation point (mill, silo, warehouse) | Grown within 50 km of that point |
| Point of production (farm) | Grown at that point |

With no location, LandGriffon assumes the crop came from *everywhere it is grown*, weighted by a global production map (MapSPAM). So "1,000 t cocoa, location unknown" returns **the world-average footprint of 1,000 t of cocoa**, which says nothing specific about that company.

**MapSPAM** is the Spatial Production Allocation Model (SPAM) from the International Food Policy Research Institute (IFPRI). It maps crop area, yield and production on a 5-arc-minute grid, about 10 km at the equator. It is a model, not an observation: it spreads crop statistics reported for countries and their regions across grid cells, so it shows where a crop is *probably* grown. Editions cover 2000, 2005, 2010 and 2020, under CC-BY 4.0 ([SPAM 2020 on Harvard Dataverse](https://doi.org/10.7910/DVN/SWPENT)). The method below is from the SPAM 2010 paper ([Yu et al. 2020](https://essd.copernicus.org/articles/12/3545/2020/)).

Its inputs, as the SPAM 2010 paper names them:

| Input | Dataset and who makes it | Year and resolution | What the model uses it for |
| --- | --- | --- | --- |
| Crop statistics: area, production, yield | FAOSTAT, from the Food and Agriculture Organization of the United Nations (FAO); also EUROSTAT (the EU's statistics office), CountrySTAT (FAO's platform for national statistics), the Regional Strategic Analysis and Knowledge Support System (ReSAKSS, IFPRI-led, Africa), national statistics offices, agriculture ministries and household surveys | 2009–2011 average; by country, and by state or district where reported | The totals each region's crops must add up to |
| Region boundaries | Global Administrative Unit Layers (GAUL), FAO; the Database of Global Administrative Areas (GADM) for China | — | Which cells belong to which region |
| Cropland extent | Global cropland "synergy" map, Chinese Academy of Agricultural Sciences (CAAS) and IFPRI. It merges five satellite land-cover maps (GlobeLand30; the European Space Agency (ESA) Climate Change Initiative Land Cover; GlobCover 2009; NASA's Moderate Resolution Imaging Spectroradiometer (MODIS) Collection 5; the Unified Cropland Layer) with national and subnational cropland statistics | About 2010; 500 m, averaged up to about 10 km | The most crop area a cell can hold |
| Irrigated area | Global Map of Irrigation Areas (GMIA) v5.0, FAO and the University of Bonn | About 2005; about 10 km | The most irrigated crop area a cell can hold |
| Share of each crop by farming system | AQUASTAT (FAO's water and agriculture database), MIRCA2000 (Monthly Irrigated and Rainfed Crop Areas, Goethe University Frankfurt), national statistics, expert opinion | — | How much of a region's crop is irrigated, rainfed high-input, rainfed low-input or subsistence |
| Suitability and potential yield | Global Agro-Ecological Zones (GAEZ) v3.0, FAO and the International Institute for Applied Systems Analysis (IIASA) | About 10 km; 49 crops | Where each crop can grow, the first guess of where it does, and the scaling of yield from cell to cell |
| Rural population | Gridded Population of the World (GPW) v4, Center for International Earth Science Information Network (CIESIN), Columbia University | About 1 km, averaged up to about 10 km | The first guess for subsistence crops, and a stand-in for market access |
| Crop prices | FAO producer prices, from FAOSTAT's gross production value | One price per crop, the same everywhere | The first guess: higher-value crops go where they would earn most |
| Protected areas | World Database on Protected Areas (WDPA), UN Environment Programme World Conservation Monitoring Centre and the International Union for Conservation of Nature (IUCN) | — | Cropland may not expand into them |

These inputs are not independent. The cropland map was built partly from the same crop statistics the model allocates, and FAO is behind the statistics, boundaries, irrigation map, suitability layers and prices. The irrigation map is about five years older than the other inputs.

![Several MapSPAM inputs shape both the first guess and the limits](img/mapspam-inputs.png)

Read it left to right: each input sets the regional totals, the first guess, the per-cell limits, or several of these, and the fit reconciles them into the map. Cropland, irrigation and GAEZ each feed more than one role.

- **How it decides where crops go.** It first makes a best guess for each cell: crops go where they grow well and earn the most, irrigated crops where there is irrigation, subsistence crops where rural people live. It then changes that guess as little as possible (a cross-entropy optimization) until the numbers add up: each region's total matches its statistics, no cell holds more crops than its cropland, and no crop lands where it can't grow.
- **Outputs.** For each cell, 42 crops or crop groups, each split into four farming systems (irrigated, rainfed high-input, rainfed low-input, subsistence): physical area, harvested area, production and yield. A cell's yield is its region's reported yield, scaled up or down by the cell's potential yield from GAEZ.

The map is only as sharp as the statistics behind it. Where a country reports only a national total, the cropland and suitability layers decide almost everything about where its crops appear.

The methodology says vague locations give large under- or over-estimates. Its own example of 1,000 t of palm oil from Aceh, Indonesia gives deforestation of **0.25 ha** when the farm is known, **0.53 ha** when only the mill is known, and **1.15 ha** when only the region is known: a 4.6× spread for the same purchase. Greater precision changes the answer, and that is meant to reward traceability.

### The calculation

1. **Where it was grown.** Spread the tons over the sourcing area in proportion to production. Crops use MapSPAM; the app's repo now downloads a SPAM 2020 file, while the 2023 methodology used 2010. Livestock uses Gridded Livestock of the World.
2. **Land footprint.** Tons ÷ yield = hectares needed to grow them.
3. **Impact factor (the paper's data).** For each 1 km pixel: all deforestation or natural-land conversion within **50 km**, divided by all human land use within 50 km, capped at 1. This is a spatial version of the Greenhouse Gas (GHG) Protocol's *statistical land-use change* (sLUC) method, sharing each neighborhood's conversion across that neighborhood's farmland instead of a whole country's. Deforestation is averaged per year over 2002–2022; cropland expansion over 2020–2022.
4. **Average** the impact factor over the sourcing area, weighted by production.
5. **Impact** = land footprint × average impact factor.

The app runs this on H3 hexagons at resolution 6, about 36 km² each, fixed in its code. MapSPAM itself is about 10 km.

### Indicators

| Indicator | Inputs | Where it comes from |
| --- | --- | --- |
| Deforestation | Hansen tree-cover loss, minus plantation harvest, rotational disturbance, and fire outside the tropics | Paper (open) |
| GHG from deforestation | Deforestation × vulnerable carbon (Noon et al. 2021, 2010 baseline) | Paper (open) |
| Net cropland expansion into natural land | Esri 10 m cropland inside the Science Based Targets Network (SBTN) Natural Lands map, 2020→2022 | Paper (open) |
| Loss of forest integrity | Forest Landscape Integrity Index (FLII; Grantham et al. 2020) on land converted to cropland | Paper (open) |
| Loss of biodiversity intactness | Biodiversity Intactness Index (BII; Impact Observatory, 100 m) on land converted to cropland | Paper (open) |
| Water use and unsustainable water use | Water Footprint Network (1996–2005) + Aqueduct | Service only |
| Nutrient load, land footprint, on-farm GHG | National and life-cycle assessment (LCA) style factors | Service only |

### Validation

Against FAO deforestation statistics for 118 tropical countries, the paper reports r² = 0.95 for area and 0.93 for emissions. Across all 189 countries the fit falls below r² = 0.3, mostly because it overestimates deforestation in the US and Canada by counting rotational logging. It underestimates dry and sparse forest, as in Botswana and Pakistan. The biodiversity indicators are **not validated**.

## A worked example

![1,000 t of cocoa from Region A is attributed about 32 ha of deforestation a year](img/landgriffon-worked-example.png)

Read it top to bottom: the purchase is split like the region's harvest, each cell brings its land and its neighborhood's factor, and the two combine into one number. The tables below hold the same figures.

In this made-up case, a chocolate company's 1,000 t of cocoa from "Region A" is attributed **about 32 ha of deforestation a year**. Region A has three grid cells that grow cocoa:

| Cell | Cocoa produced (t) | Yield (t/ha) | Cocoa area (ha) | Deforestation within 50 km (ha/yr) | Human land use within 50 km (ha) | Impact factor (ha deforested per ha of land use per yr) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 600 | 0.5 | 1,200 | 1,000 | 100,000 | 0.010 |
| 2 | 300 | 0.4 | 750 | 3,000 | 100,000 | 0.030 |
| 3 | 100 | 0.6 | 167 | 0 | 100,000 | 0.000 |
| Region | 1,000 |  | 2,117 |  |  |  |

1. **Where it was grown.** The 1,000 t is split like the region's output: 60% from cell 1, 30% from cell 2, 10% from cell 3.
2. **Land footprint.** 1,000 t needs 2,117 ha, or 2.12 ha per ton.
3. **Impact factor, weighted by production.** 0.6 × 0.010 + 0.3 × 0.030 + 0.1 × 0.000 = 0.015 ha deforested per ha of cocoa per year.
4. **Impact.** 2,117 ha × 0.015 ≈ 32 ha of deforestation per year.

The same purchase scores very differently depending on what the company knows:

| Cocoa known to come from | Land needed (ha) | Impact factor | Deforestation attributed (ha/yr) |
| --- | --- | --- | --- |
| Region A, farm unknown | 2,117 | 0.015 | ≈ 32 |
| Cell 2 only | 2,500 | 0.030 | 75 |
| Cell 3 only | 1,667 | 0.000 | 0 |
| Nowhere specific | Same arithmetic over every cocoa cell on Earth |  | World-average cocoa footprint |

What the example shows:

- **The number belongs to the neighborhood, not the farm.** A cell-2 farm that cleared nothing still carries 0.03 ha/yr per hectare, because its neighbors within 50 km are clearing.
- **Restoration barely moves the score.** The factor counts conversion, not recovery, and one farm is a tiny part of a 50 km circle.
- **Vague locations average good and bad places together.**

## How open LandGriffon is

LandGriffon is open for inspection but not practically reusable, except for its data.

| Part | License | Usable by an outsider |
| --- | --- | --- |
| Paper's data (Zenodo / source.coop) | CC-BY 4.0 | **Yes.** A file downloaded fine on 2026-12-11. The genuinely reusable part. |
| Data processing scripts (lg-landscape-indicators-processing) | MIT | Probably. Notebooks on Google Earth Engine, which needs an account. Not tested. |
| Methodology | Published PDFs | Readable, but formulas are in prose and equations, not runnable. |
| App code (landgriffon) | MIT | **Not in practice** (below). |
| The service | Commercial | Built for companies with procurement data, not for anyone with a polygon. |

Why the app code can't realistically be reused:

- It needs NestJS, Postgres with PostGIS and h3-pg, Redis, TiTiler, and Terraform on Amazon Web Services' Elastic Kubernetes Service (AWS EKS).
- Its data loader pulls from `s3://landgriffon-raw-data`, which refuses public access (HTTP 403).
- The data docs are mostly "TODO".
- The last work (Aug 2025) is a half-finished refactor, with commits like "tmp: skip failing impact" and tests commented out.
- The repo has 19 stars and no pushes since September 2025.

## LandGriffon compared with GLEN

LandGriffon measures harm attached to purchases; what GLEN can add for a supplier is the state of a place and the opportunities in it.

|  | LandGriffon | GLEN |
| --- | --- | --- |
| Question it answers | What harm is attributable to what my company buys? | Goal: what is the state of this place, and what could be done here? |
| Who it is for | Corporate sustainability and procurement teams | Goal: anyone with a polygon |
| Input | Material + tons, with a location as vague as you like | Goal: a polygon, via glen-charts |
| Output | Impact totals per indicator; scenario comparisons | Goal: scores for the polygon |
| Architecture | App server, database, cloud infrastructure | Static H3 parquet, Cloud-Optimized GeoTIFF (COG) and PMTiles files in S3-compatible object storage, listed in a SpatioTemporal Asset Catalog (STAC) and queried with DuckDB; glen-charts runs fixed SQL (Structured Query Language) queries with no backend |
| Where the method lives | PDFs and database code | Runnable SQL in a glen-charts report |
| Biodiversity | BII and FLII loss on land converted to cropland | Many biodiversity layers in STAC (below), not yet combined into scores |
| Openness | Open data; open but impractical code; commercial service | Open data and open code, meant to be used directly |

**Biodiversity and related layers in our STAC catalog** (checked 2026-12-11):

- **Biodiversity state:** GLOBIO 4 (Global Biodiversity Model for Policy Support) Mean Species Abundance (MSA); International Union for Conservation of Nature (IUCN) species ranges 2025 (H3) and species richness; IUCN habitat map, 100 m (Lumbierres et al. 2021); Nature's Contributions to People biodiversity indicators; Global Biodiversity Information Facility (GBIF) occurrences; iNaturalist species ranges.
- **Places that matter:** Key Biodiversity Areas (KBAs); World Database on Protected Areas (WDPA); Indigenous and community conserved areas (ICCAs); LandMark Indigenous and community lands.
- **Pressures and land:** forest change; land cover; Global Human Modification; irrecoverable carbon v2 (2025), from the same research line as LandGriffon's vulnerable-carbon input (Noon et al. 2021); agricultural commodity probability layers for cocoa (Forest Data Partnership), a more current alternative to MapSPAM.

**Shared ground.** Both work on H3 grids, use cloud-hosted global data, claim alignment with SBTN and the Taskforce on Nature-related Financial Disclosures (TNFD), and draw on similar sources: Global Forest Watch (GFW) forest loss, intactness or integrity indices, and vulnerable or irrecoverable carbon.

**The gap for nature-positive work.** LandGriffon answers "how much harm is attached to my purchases?", not "where could my sourcing do good?". As the worked example shows, the sLUC factor:

- doesn't reward a deforestation-free farm on an active frontier;
- barely responds to restoration;
- isn't limited to areas of human land use, so, per the paper, 1 ha in remote forest scores the maximum.

That works for screening risk. A supplier looking for nature-positive opportunities also needs restoration potential, connectivity, overlap with KBAs and species ranges, and the condition of the land they manage. Those are the layers GLEN already holds.

## Bringing LandGriffon into GLEN

LandGriffon's data and method can be brought into GLEN; its app should be left out.

1. **Import the CC-BY layers** through geo-workflows (dataset-import request): the five 1 km per-hectare-of-land-use layers and the 100 m impact layers, as H3 parquet plus COG.
2. **Write their formula as one glen-charts query.** Polygon → hexes → production-weighted average impact factor × land area. Their method becomes visible, editable SQL instead of a PDF.
3. **Show it next to place-based scores.** For a supplier's polygon, show the LandGriffon-style attributed harm beside what is in and around the polygon (MSA, species ranges, KBAs, forest change, carbon). That separates the neighborhood's pressure from the land's own state and opportunity.
4. **Optional: a tonnage input** using LandGriffon's location levels, so a supplier with only volumes still gets a number, clearly labeled as an area average. For cocoa, the commodity probability layers could replace MapSPAM.

**Leave out** the NestJS app, and the water indicators (1996–2005 data, scored by admin region rather than per grid cell). Their scenario engine could be rebuilt later as glen-charts parameters and compare mode if wanted.

**Weigh before adopting sLUC:**

- It assigns responsibility for the neighborhood's land conversion; it does not measure a farm's own impact.
- Its biodiversity indicators are unvalidated.
- It overcounts deforestation in temperate regions with rotational forestry.
- The data stops at 2022. The paper calls it "designed to be updated", but no update has been published.

## Open questions

- Licenses of the upstream inputs (Hansen, BII, FLII, SBTN Natural Lands, Esri land cover). MapSPAM is CC-BY 4.0 under IFPRI's terms. CC-BY on the outputs doesn't settle these; check before republishing anything derived.
- Whether the LandGriffon service is still sold, and what it costs. The site responds, but app commits stopped in September 2025.
- Whether lg-landscape-indicators-processing reproduces the Zenodo files. Not run.
- Exact H3 resolutions of our STAC layers relative to LandGriffon's res 6. Not checked per dataset.

## Sources

- [Gassert, Stela, Palao & Harfoot (2023), "Land, carbon and biodiversity data for supply chain impact calculations"](https://www.biorxiv.org/content/10.1101/2023.11.01.565036v1.full), bioRxiv preprint, not peer reviewed
- [LandGriffon methodology](https://landgriffon.com/methodology): Technical Note v0.2 and Executive Summary, Oct 2023
- [Vizzuality/landgriffon](https://github.com/Vizzuality/landgriffon) (app code)
- [Vizzuality/lg-landscape-indicators-processing](https://github.com/Vizzuality/lg-landscape-indicators-processing) (dataset scripts)
- [Zenodo 10048050](https://doi.org/10.5281/zenodo.10048050) and [source.coop mirror](https://source.coop/repositories/vizzuality/lg-land-carbon-data/description) (data)
- [Yu et al. (2020), "A cultivated planet in 2010 – Part 2: The global gridded agricultural-production maps"](https://essd.copernicus.org/articles/12/3545/2020/), Earth System Science Data (the SPAM 2010 method)
- [GLEN STAC catalog](https://radiantearth.github.io/stac-browser/#/external/s3-west.nrp-nautilus.io/public-data/stac/catalog.json)

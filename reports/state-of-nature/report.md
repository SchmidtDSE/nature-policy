---
title: State of Nature metrics on cocoa supplier plots
subtitle: An open test of the preparatory metrics in the Peruvian Amazon
author: Carl Boettiger, University of California, Berkeley
date: December 2026
abstract: |
  The Nature Positive Initiative has published four State of Nature indicators, which TNFD and SBTN have adopted. The entry level of measurement, called preparatory, is meant to be calculated from free global data and the location of a site. We assembled the same kinds of global layers independently to screen cocoa supplier plots, and we tested whether they can tell cocoa farms from protected forest in four ecoregions of Peru. Only canopy height separated them. Ecosystem extent and the species metrics built from area of habitat scored cocoa and protected areas alike, because the land cover maps class shaded cocoa as forest. Mean species abundance differed slightly, because it responds to roads and settlements near the farms. Public species occurrence records were too sparse to fill the gap: {{gbif_cells_with_records}} of {{n_cocoa_units}} cocoa cells hold any bird record. We also reviewed the {{n_pilots}} pilot case studies that the Initiative published. All of them measured land the company owned or operated, most drew on existing field monitoring, consultants and licensed tools, and none reported metric values or compared the preparatory level with field-based results. We conclude that the preparatory metrics locate a plot and describe its landscape, but they cannot describe the condition of a farm under tree cover. That requires measurements on the farm.
geometry: margin=1in
mainfont: Inter
fontsize: 10pt
linestretch: 1.2
colorlinks: true
link-citations: true
header-includes: |
  \makeatletter\def\fps@figure{tbp}\makeatother
  \raggedbottom
---

# Introduction

Companies and lenders are now asked to report the state of nature at the places they operate and source from. On 13 October 2026 the Nature Positive Initiative (NPI) published the State of Nature Indicators and Metrics, the result of a two-year consensus process among 27 conservation, business and standards organisations [@NPI_2026]. The framework reduces more than 600 existing metrics to four indicators. The Taskforce on Nature-related Financial Disclosures (TNFD) and the Science Based Targets Network (SBTN) have incorporated it, and the Global Reporting Initiative is moving to do so.

The framework sets out what to measure. It does not supply new data. Its guidance offers three granularity levels, and the lowest, called preparatory, is designed as an on-ramp that companies can calculate from "freely accessible global or national datasets" and the location of their sites [@NPI_2026_guidance]. The Technical Output Report calls for tools that automate preparatory metrics [@NPI_2026_technical]. Whether these metrics describe a particular site is therefore central to how they will be used.

Our group builds open tools that screen plots of land against public global maps, with every query, dataset and assumption shown to the user. In autumn 2026 we assembled a set of metrics to compare cocoa farms in Peru with typical production and with protected forest. We drew them from the methods that TNFD, IBAT's STAR metric, the UN System of Environmental-Economic Accounting and the Wallacea Trust methodology already use. The result is the same family of layers that the NPI guidance lists as examples at the preparatory level. This report describes what those layers can and cannot distinguish on cocoa supplier plots, and what the NPI pilot programme did to calculate the metrics.

This is academic research. It is not a compliance certification or an audit, and nothing here states that any farm or company meets any standard.

# State of Nature framework

The framework has four indicators, each measured at the site and in the surrounding landscape or seascape (Table 1). The site is the area under the company's direct control. The landscape provides context, and NPI recommends it where a supply chain cannot be traced to individual sites.

| Indicator | Site metric | Landscape context metric | Preparatory specification |
|:--|:--|:--|:--|
| Ecosystem extent | Area, losses and gains of natural and semi-natural ecosystems by type | The same | Natural or non-natural land at 30 m or finer |
| Ecosystem condition | Area, losses and gains in each condition class by ecosystem type | Change in structural and functional connectivity | One of composition, structure or function; layers modelled from pressures only as a last resort |
| Species extinction risk | Contribution of the site to global extinction risk | Contribution of the landscape | Share of each species' global area of habitat, weighted by threat, at 5 km for a site |
| Species populations | Share of priority species with declining, stable or increasing populations | The same, where feasible | Area of habitat or range as a proxy |

: The six State of Nature metrics and their preparatory specifications, summarised from the framework and the Initial Measurement Guidance.

Medium and high granularity require finer ecosystem classification, ground-truthing at the site, and species abundance from surveys. The guidance states that preparatory metrics "are unlikely to be sufficiently detailed to be credible" for claims of nature-positive outcomes, and it asks companies to spend no more than two years at that level.

# Methods

## Comparison sets

We compared three sets of land in four ecoregions of the Peruvian Amazon and Andean foothills, where most of Peru's cocoa grows.

- **Cocoa.** H3 cells of about 10 ha where the Forest Data Partnership cocoa model gives a probability of at least 0.5. These stand in for supplier plots. A supplier's own polygons identify its cocoa directly, so the question we ask is what the global layers report about land known to be cocoa. The Ucayali moist forests hold {{n_cocoa_units}} such cells.
- **Protected areas.** Sites in the World Database on Protected Areas within the same ecoregion, {{n_wdpa_units}} of them in the Ucayali moist forests.
- **Open land.** Cells mapped as grassland, wetland, arable land or pasture in the habitat map of @Lumbierres_2021, as an illustrative low reference.

Each unit's value on a layer is the area-weighted mean over its cells, and we report the median over the units of each set.

## Layers

We tested four layers that correspond to preparatory metrics.

- **Canopy height** at 10 m for 2020 from Sentinel-2 calibrated with GEDI lidar [@Lang_2023]. It measures structure, which qualifies as a preparatory condition metric.
- **Mean species abundance** from GLOBIO 4 for 2015 at about 300 m [@Schipper_2019]. The NPI guidance lists it as an example condition layer with modelled components.
- **Area of habitat** for 684 amphibian, 540 mammal and 431 reptile species in Peru, built from IUCN range maps, habitat codes and elevation limits with the habitat map of @Lumbierres_2021, following @Brooks_2019. We report the share of the local species pool for which a unit is habitat. Area of habitat underlies STAR [@Mair_2021] and LIFE [@Eyres_2025], the examples NPI gives for extinction risk, and it is the preparatory proxy for species populations.
- **Forest share** from the same land cover, which stands in for natural extent at the preparatory level.

We did not compute connectivity, STAR itself, which is licensed through IBAT, or the SBTN Natural Lands map, which is not yet in our catalog.

## Species occurrence records

We took bird records from the September 2026 GBIF snapshot in the Ucayali moist forests, kept records with a coordinate uncertainty of 1 km or less or none stated, and labelled each as on a cocoa cell, in a protected area or elsewhere. We compared species richness at equal sampling by rarefaction, by sample coverage [@Chao_2012] and by drawing protected-area cells matched to each cocoa cell on its number of records and its elevation.

## Pilot programme

We read the ten case studies in Appendix A of the Technical Output Report, the only published accounts of how companies calculated the metrics. For each, we recorded the site, its area and the kinds of data used. The coding and the evidence for each entry are in the repository.

# Results

## Global layers on cocoa

**Canopy height was the only layer that separated cocoa from protected forest** (Figure 1). In the Ucayali moist forests the median canopy was {{canopy_cocoa}} m on cocoa and {{canopy_wdpa}} m in protected areas, against {{canopy_open}} m on open land. The gap held in all {{n_ecoregions}} ecoregions, at {{canopy_gap_min}} to {{canopy_gap_max}} m (Figure 2). Canopy height responds to the thinner and lower shade canopy of cocoa agroforestry. It is a measure of structure and says nothing directly about species. The cocoa model may select cells partly on canopy features, which could widen the gap, and a supplier's own polygons would avoid that bias.

![Median values of four global layers on open land, cocoa and protected areas in the Ucayali moist forests of Peru. Canopy height separates cocoa from protected areas, mean species abundance differs slightly, and the habitat share for amphibians and mammals is the same on cocoa and in protected areas.](figures/fig1-ucayali-layers.pdf){width=100%}

**Extent and the species layers scored cocoa as forest.** Forest share was {{forest_cocoa}}% on cocoa and {{forest_wdpa}}% in protected areas. A natural or non-natural base map therefore counts a cocoa farm under shade as natural ecosystem unless the user overrides the classification, and either choice is a decision written into the base map and not a measurement of the farm. Area of habitat inherits the same classification. The habitat share was {{aoh_amph_cocoa}}% on cocoa and {{aoh_amph_wdpa}}% in protected areas for amphibians, and {{aoh_mamm_cocoa}}% and {{aoh_mamm_wdpa}}% for mammals, while open land scored {{aoh_mamm_open}}% for mammals. The habitat map has no plantation class, so shaded cocoa can only fall in forest. Coarse range maps add a second limit: species weights for neighbouring plots come from the same range cells, so the site value varies mainly with the land cover class.

**Mean species abundance differed only slightly,** at {{msa_cocoa}} on cocoa and {{msa_wdpa}} in protected areas. GLOBIO calculates it from response curves fitted to field studies elsewhere, evaluated at each cell's land use class, distance to roads and settlements, patch size and nitrogen deposition [@Schipper_2019]. Because cocoa under shade is mapped as forest, the difference comes from the farms' proximity to roads and villages. It describes pressure in the farm's setting.

![Median canopy height on open land, cocoa and protected areas in four ecoregions of Peru. The grey bar spans the gap between cocoa and protected areas.](figures/fig2-canopy-ecoregions.pdf){width=100%}

## Species occurrence records

Public occurrence records cannot score cocoa farms (Figure 3). Of the {{n_cocoa_units}} cocoa cells in the Ucayali moist forests, {{gbif_cells_with_records}} ({{gbif_share_cells}}%) hold any bird record. Those cells hold {{gbif_cocoa_records}} records, {{gbif_top_share}}% of them from a single cell that is almost certainly a birding hotspot, against {{gbif_wdpa_records}} records in protected areas. Matched on sites, records per site and elevation, protected-area samples held {{gbif_matched_species}} bird species (95% interval {{gbif_matched_lo}} to {{gbif_matched_hi}}) against {{gbif_cocoa_species}} on cocoa. That difference rests on a handful of sites that birders chose, so it cannot describe typical cocoa, still less an individual farm. Mammal records were too few for any analysis.

![Number of GBIF bird records in each cocoa cell of the Ucayali moist forests that has any record, ranked from most to fewest.](figures/fig3-gbif-cocoa-cells.pdf){width=100%}

## Pilot programme

**Every pilot measured land the company owned or operated** (Table 2). Sites ranged from a {{pilot_area_min}} ha restored wetland to a plantation estate of {{pilot_area_max}} ha. They included quarries, a mine, a railway project, a restored ash pond, plantation forests and prospective biofuel land. No pilot screened supplier plots that the company did not control, and none involved smallholders.

{{pilot_table}}

**Most pilots relied on field data and expertise that already existed** (Figure 4). Of the {{n_pilots}} pilots, {{pilots_existing_monitoring}} drew on existing surveys or monitoring, such as environmental impact assessments, quarry biodiversity assessments, or long-term company monitoring programmes. Licensed or proprietary tools appear in {{pilots_licensed_tools}} of them, most often IBAT's STAR layer, and consultants or university partners in {{pilots_external_experts}}. Only {{pilots_species_populations_from_field}} estimated species populations from field data: Oji Holdings, with acoustic sensors, camera traps and eDNA across 1,244 ha with university researchers, and MS&AD, with mark-recapture models on a 2 ha wetland. The others used habitat change as a proxy or did not pilot the metric.

![Kinds of data and support used in each of the ten pilot case studies, as described in the case studies. A filled circle marks use.](figures/fig4-pilot-data.pdf){width=100%}

**The one pilot built mainly on global layers met the problem we found.** New Forests used SBTN Natural Lands, Dynamic World, the Biodiversity Intactness Index and STAR across plantation estates. It reported that satellite data "could not reliably differentiate plantation forestry from other forest types," so that all forests were classed as natural. NPI responded by removing the requirement to separate natural from semi-natural ecosystems. Vale found that the recommended forest integrity layers misclassified its forests and built its own condition index. New Forests concluded that the global layers help with screening and that "on-ground data remains essential."

The case studies report data sources and lessons but no metric values. Three pilots calculated more than one granularity level, but none reports how the preparatory results compared with the field-based results.

# Conclusions

**The metrics NPI selected are the ones we selected.** Both efforts started from the best existing methods and arrived at canopy structure, intactness and mean species abundance for condition, natural land for extent, and area of habitat for species. Our disagreement is with the claim that these layers, calculated from location alone, describe a site.

**At the preparatory level the global layers cannot describe a cocoa farm under tree cover.** On land known to be cocoa, extent, extinction risk and the population proxy return the values of forest, and mean species abundance reflects the farm's setting. Canopy height is the one layer that measures the farm itself, and it measures structure. Finer grids do not change this, because the limit is the thematic content of the source maps.

**What the global layers do well is locate a plot and describe its context.** They show conversion of forest since the 2020 baseline from annual loss maps [@Hansen_2013], overlap with protected areas, Key Biodiversity Areas and Indigenous lands, and the condition of the surrounding landscape. These are the landscape context metrics of the framework and the screening uses that the New Forests pilot found practical.

**The condition of a farm requires measurements on the farm.** The pilots that reached medium and high granularity did so with site access, existing monitoring, field surveys and expert partners. For supply chains of many small farms, that means a monitoring design with a common protocol at farms and at reference sites. Public occurrence records do not substitute for it.

**Preparatory metrics should be reported with a test of what they can distinguish.** NPI's pilots did not publish such a comparison. A preparatory value calculated openly for each plot, shown beside the separation between typical production and a reference on the same layer, would let users see which numbers describe their land and which describe its setting. Our tools compute these layers in public queries over open data, so anyone can rerun the comparison for another commodity or region.

# Data and code

The queries, figures and text of this report are in the `reports/state-of-nature` folder of the `SchmidtDSE/nature-policy` repository and rebuild with `make`. The layer medians and occurrence analysis come from the Wallacea explorer's result files (`wallacea/explorer/notes/results`, commit a153d15), produced by scripts in the same folder. GBIF records are licensed for non-commercial use in aggregate, and the IUCN range data are restricted, so no extracted records are kept in either repository. Portions of the text and code were drafted with a large language model coding tool, as disclosed in the repository's `DISCLOSURE.md`.

# References

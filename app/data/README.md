# Example plots

`example-plots.geojson` holds 13 invented plots for trying the app. No real supplier, cooperative or farm is described. `scripts/make_example_plots.py` writes the file, and running it again gives the same polygons because the random seed is fixed.

Each plot is an irregular seven-sided polygon of 1.7 to 30 ha. It is centred on an H3 resolution-8 cell that we chose by querying the catalog's Hansen Global Forest Change layers (tree cover in 2000 and loss year at resolution 8) in three commodity regions: cocoa near Soubré in Côte d'Ivoire, oil palm in Riau in Indonesia, and cocoa in Ucayali in Peru. We looked for cells with a large share lost after 2020, cells lost before 2020, cells with little tree cover in 2000 and cells with dense cover and no loss, so that the example covers each outcome of the screen.

Each plot also has an invented annual volume, `tonnes`: its declared area times a typical yield of 0.5 t/ha of dry cocoa beans in Côte d'Ivoire, 0.8 t/ha in Peru, or 17 t/ha of oil palm fresh fruit bunches in Indonesia, times a random factor between 0.8 and 1.2.

The table gives the outcome each centre was chosen for, and the status the app reports with its default settings. The two differ for CI-03, CI-04 and PE-02 because the polygon covers only part of the resolution-8 cells around it, and because the app reads every cell the plot touches.

| Plot | Commodity | Chosen for | Status with default settings |
|---|---|---|---|
| CI-01 | cocoa | loss after 2020 | Tree cover loss after 2020 |
| CI-02 | cocoa | loss after 2020 | Tree cover loss after 2020 |
| CI-03 | cocoa | loss before 2020 | Little tree cover in 2020 |
| CI-04 | cocoa | little tree cover | No loss after 2020 detected |
| ID-01 | oil palm | loss after 2020 | Tree cover loss after 2020 |
| ID-02 | oil palm | loss after 2020 | Tree cover loss after 2020 |
| ID-03 | oil palm | loss before 2020 | Little tree cover in 2020 |
| ID-04 | oil palm | little tree cover | Little tree cover in 2020 |
| ID-05 | oil palm | intact tree cover | No loss after 2020 detected |
| PE-01 | cocoa | loss after 2020 | Tree cover loss after 2020 |
| PE-02 | cocoa | loss before 2020 | No loss after 2020 detected |
| PE-03 | cocoa | little tree cover | Little tree cover in 2020 |
| PE-04 | cocoa | intact tree cover | No loss after 2020 detected |

## Landscape attribution compared with LandGriffon

The landscape deforestation attribution rebuilds LandGriffon's deforestation factor from the catalog's layers. The table compares it with LandGriffon's own published layer, `deforest_by_human_lu_50km_1000m_cog.tif` (Zenodo record 10048050, CC BY 4.0), sampled on 2026-12-14 at the centre of each plot. The rebuild uses the default settings: loss 2002–2022 and all land except water and built-up land. Both are in hectares deforested per hectare of land use per year.

| Plot | LandGriffon | This rebuild |
|---|---|---|
| CI-01 | 0.0047 | 0.0087 |
| CI-02 | 0.0036 | 0.0072 |
| CI-03 | 0.0033 | 0.0071 |
| CI-04 | 0.0026 | 0.0062 |
| ID-01 | 0.0098 | 0.0253 |
| ID-02 | 0.0055 | 0.0198 |
| ID-03 | 0.0065 | 0.0208 |
| ID-04 | 0.0074 | 0.0235 |
| ID-05 | 0.0059 | 0.0229 |
| PE-01 | 0.0278 | 0.0119 |
| PE-02 | 0.0298 | 0.0095 |
| PE-03 | 0.0282 | 0.0126 |
| PE-04 | 0.0305 | 0.0083 |

The two agree in order of magnitude, and they differ where their inputs differ. In Riau the rebuild is about three times higher, because it counts all tree cover loss and LandGriffon removes harvest in plantations and rotational forestry. In Ucayali the rebuild is two to three times lower, because it divides by all land, and LandGriffon divides only by the non-natural land in the SBTN Natural Lands map, which is a small share of a landscape that is still mostly forest. The SBTN map is not yet in the catalog (geo-workflows#978). Dividing by the cropland and herbaceous cover in Copernicus land cover 2019 instead gives factors of 0.16 to 0.61, six to more than a hundred times LandGriffon's, because Copernicus maps most cocoa, agroforestry and pasture as forest.

# Cocoa fields in Ucayali

`ucayali-cocoa-fields.geojson` holds 20 real cocoa fields in Ucayali and Huánuco, Peru. `scripts/make_ucayali_examples.py` writes it from the catalog's copy of the 462 cacao reference polygons of Becerra, Rivera, Pawlak, Crocker and Pinto ([Harvard Dataverse, doi:10.7910/DVN/XMQNC2](https://doi.org/10.7910/DVN/XMQNC2), version 3.0, CC BY 4.0).

SERVIR-Amazonia, Conservación Amazónica (ACCA) and the Alliance of Bioversity International and CIAT located cacao plantings from Alianza Cacao Perú's field points, polygons and photographs, then traced uniform patches of cacao on 50 cm Maxar imagery of 2019 to 2022 to train crop maps. Each polygon outlines a patch of cacao, not a farm or a property, and none was supplied by a farmer or a supplier. The fields have no supplier or volume, so the per-tonne results are empty for them.

The 13 invented plots were each chosen to show one outcome of the EUDR screen. The cocoa fields were not chosen for any outcome, so they show what the frameworks say about ordinary cocoa in one landscape. The file keeps the same share of each district and cover class, chosen by a hash of the plot id, so running the script again gives the same file.

Columns: `plot_id`, `commodity` (cocoa), `cover` (pure cacao, or cacao with other trees), `district`, `province`, `image_year` and `mapped_ha`, the source's own area.

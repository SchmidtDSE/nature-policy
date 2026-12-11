# Example plots

`example-plots.geojson` holds 13 invented plots for trying the app. No real supplier, cooperative or farm is described. `scripts/make_example_plots.py` writes the file, and running it again gives the same polygons because the random seed is fixed.

Each plot is an irregular seven-sided polygon of 1.7 to 30 ha. It is centred on an H3 resolution-8 cell that we chose by querying the catalog's Hansen Global Forest Change layers (tree cover in 2000 and loss year at resolution 8) in three commodity regions: cocoa near Soubré in Côte d'Ivoire, oil palm in Riau in Indonesia, and cocoa in Ucayali in Peru. We looked for cells with a large share lost after 2020, cells lost before 2020, cells with little tree cover in 2000 and cells with dense cover and no loss, so that the example covers each outcome of the screen.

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

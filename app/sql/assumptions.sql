-- Every choice the results depend on, with its current value and its basis.
-- The values come from the app's settings, so this table changes with them.
-- Each row lists the metrics it applies to, and each metric's section shows
-- its own rows, through the assumptions query of each section.
SELECT * FROM (VALUES
  ('Cutoff date', '31 December {{CUTOFF}}', 'Set by the EU Deforestation Regulation (Article 2). Not adjustable.', 'eudr carbon'),
  ('Forest in {{CUTOFF}}', 'Hansen tree cover in 2000 less loss 2001–{{CUTOFF}}', 'A stand-in. The EU reference map, JRC Global Forest Cover 2020, is not yet in the catalog (geo-workflows#1152). Hansen counts shaded cocoa and other agroforestry as tree cover, while the regulation does not count land under agricultural use as forest, so the screen can read agroforestry as forest in {{CUTOFF}} and its renovation as loss.', 'eudr carbon'),
  ('Tree cover threshold', '{{TC_MIN}}% mean canopy cover', 'Plots below it are reported as having little tree cover in {{CUTOFF}}. The FAO forest definition the regulation uses is 10% canopy cover on more than 0.5 ha.', 'eudr carbon'),
  ('Loss threshold', '{{LOSS_LABEL}}', 'Loss after the cutoff at or above this share of the plot cells flags the plot.', 'eudr carbon'),
  ('Loss record', 'Hansen Global Forest Change v1.13, loss years 2021–2025', 'Annual. Alerts for recent months (RADD) are not yet in the catalog (geo-workflows#1154).', 'eudr carbon'),
  ('Spatial resolution', 'H3 resolution 8, about 74 ha, and 9 to 10 for the land rights check', 'Plots take the values of the cells they fall in, so a small plot reports conditions in its surroundings. Finer cells are requested.', 'eudr sluc rights carbon msa glam'),
  ('Land rights and protected areas', 'WDPA protected areas and LandMark Indigenous and community lands', 'Boundaries mapped by governments and communities. Both maps are incomplete, so no overlap is not proof that no protected area or customary claim exists. WDPA is licensed for non-commercial use only.', 'rights'),
  ('Landscape around a plot', 'About 50 km: H3 resolution-6 cells within 8 rings of the plot', 'LandGriffon shares conversion over a 50 km radius around each 1 km pixel.', 'sluc'),
  ('Loss in the landscape', 'Hansen tree cover loss, {{SLUC_WINDOW_LABEL}}', 'LandGriffon removes loss in plantations, rotational forestry and fires outside the tropics. This rebuild counts all tree cover loss, so it attributes more where plantations are harvested.', 'sluc'),
  ('Land use in the landscape', '{{SLUC_LU_LABEL}}', 'LandGriffon divides by non-natural land in the SBTN Natural Lands map, which is not yet in the catalog (geo-workflows#978). Copernicus maps most cocoa and pasture as forest or herbaceous cover, so cropland alone gives factors many times too high.', 'sluc'),
  ('Cap on the attribution factor', 'One hectare deforested per hectare of land use per year', 'As in LandGriffon, so that a hectare of land use is never charged more than a hectare of conversion.', 'sluc'),
  ('Land footprint for attribution', 'The area of the plot', 'LandGriffon estimates land from volume and a yield map when the farm is unknown. A known plot is its own land footprint.', 'sluc'),
  ('Land use class for GLAM', '{{CLASS_LABEL}}', 'Sets the GLAM occupation factor. The class changes the footprint by up to five times in our tests.', 'glam'),
  ('Species group for MSA', '{{MSA_LABEL}}', 'GLOBIO 4 mean species abundance in 2015. The map predates the cutoff, so it does not show loss after {{CUTOFF}}.', 'msa'),
  ('Carbon layer', '{{CARBON_LABEL}}', 'Conservation International carbon density 2018, licensed for non-commercial use only.', 'carbon'),
  ('ENCORE activity for each commodity', 'Growing of perennial crops for cocoa, coffee, oil palm and rubber; cereals, leguminous crops and oil seeds for soy; raising of cattle and buffaloes for cattle; logging for wood', 'ENCORE rates activities by ISIC class and gives perennial crops one group rating, so four commodities share it. The ratings are for the activity anywhere, not for these plots.', 'leap'),
  ('ENCORE edition', 'Knowledge base, May 2026', 'Global Canopy, UNEP FI and UNEP-WCMC, doi:10.34892/dz3x-y059, CC BY-SA 4.0. Ratings marked not applicable are left out.', 'leap'),
  ('Volume', 'Tonnes per year from each plot, read from the upload', 'Read from a column named tonnes, tonnage, volume_t, quantity_t, volume or quantity. Plots without one have no per-tonne results and are left out of per-tonne totals.', 'eudr sluc carbon msa glam'),
  ('Allocation', 'All of a plot''s results go to its volume', 'Each plot is taken to produce one commodity. Co-products and intercropping are not split.', 'eudr sluc carbon msa glam'),
  ('Amortisation of loss', '{{AMORT_LABEL}}', 'Loss after the cutoff and its carbon are divided by this many years before dividing by annual volume. The GHG Protocol Land Sector and Removals Guidance spreads land use change over 20 years. MSA and GLAM are footprints of one year of occupation and are not amortised.', 'eudr carbon')
) t(assumption, value, basis, metrics)

-- Every choice the results depend on, with its current value and its basis.
-- The values come from the app's settings, so this table changes with them.
-- Each row lists the metrics it applies to, and only the rows of the metrics on
-- show in the Metrics menu appear ({{METRICS}}, from app/eudr.js).
SELECT assumption, value, basis FROM (VALUES
  ('Cutoff date', '31 December {{CUTOFF}}', 'Set by the EU Deforestation Regulation (Article 2). Not adjustable.', 'eudr carbon'),
  ('Forest in {{CUTOFF}}', 'Hansen tree cover in 2000 less loss 2001–{{CUTOFF}}', 'A stand-in. The EU reference map, JRC Global Forest Cover 2020, is not yet in the catalog (geo-workflows#1152).', 'eudr carbon'),
  ('Tree cover threshold', '{{TC_MIN}}% mean canopy cover', 'Plots below it are reported as having little tree cover in {{CUTOFF}}. The FAO forest definition the regulation uses is 10% canopy cover on more than 0.5 ha.', 'eudr carbon'),
  ('Loss threshold', '{{LOSS_LABEL}}', 'Loss after the cutoff at or above this share of the plot cells flags the plot.', 'eudr carbon'),
  ('Loss record', 'Hansen Global Forest Change v1.13, loss years 2021–2025', 'Annual. Alerts for recent months (RADD) are not yet in the catalog (geo-workflows#1154).', 'eudr carbon'),
  ('Spatial resolution', 'H3 resolution 8, about 74 ha, and 9 to 10 for protected and community lands', 'Plots take the values of the cells they fall in, so a small plot reports conditions in its surroundings. Finer cells are requested.', 'eudr sites carbon msa glam'),
  ('Land use class for GLAM', '{{CLASS_LABEL}}', 'Sets the GLAM occupation factor. The class changes the footprint by up to five times in our tests.', 'glam'),
  ('Species group for MSA', '{{MSA_LABEL}}', 'GLOBIO 4 mean species abundance in 2015.', 'msa'),
  ('Carbon layer', '{{CARBON_LABEL}}', 'Conservation International carbon density 2018, licensed for non-commercial use only.', 'carbon'),
  ('Volume', 'Tonnes per year from each plot, read from the upload', 'Read from a column named tonnes, tonnage, volume_t, quantity_t, volume or quantity. Plots without one have no per-tonne results and are left out of per-tonne totals.', 'eudr carbon msa glam'),
  ('Allocation', 'All of a plot''s results go to its volume', 'Each plot is taken to produce one commodity. Co-products and intercropping are not split.', 'eudr carbon msa glam'),
  ('Amortisation of loss', '{{AMORT_LABEL}}', 'Loss after the cutoff and its carbon are divided by this many years before dividing by annual volume. The GHG Protocol Land Sector and Removals Guidance spreads land use change over 20 years. MSA and GLAM are footprints of one year of occupation and are not amortised.', 'eudr carbon')
) t(assumption, value, basis, metrics)
WHERE list_has_any(string_split(metrics, ' '), {{METRICS}})

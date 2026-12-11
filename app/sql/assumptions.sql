-- Every choice the results depend on, with its current value and its basis.
-- The values come from the app's settings, so this table changes with them.
SELECT * FROM (VALUES
  ('Cutoff date', '31 December {{CUTOFF}}', 'Set by the EU Deforestation Regulation (Article 2). Not adjustable.'),
  ('Forest in {{CUTOFF}}', 'Hansen tree cover in 2000 less loss 2001–{{CUTOFF}}', 'A stand-in. The EU reference map, JRC Global Forest Cover 2020, is not yet in the catalog (geo-workflows#1152).'),
  ('Tree cover threshold', '{{TC_MIN}}% mean canopy cover', 'Plots below it are reported as having little tree cover in {{CUTOFF}}. The FAO forest definition the regulation uses is 10% canopy cover on more than 0.5 ha.'),
  ('Loss threshold', '{{LOSS_LABEL}}', 'Loss after the cutoff at or above this share of the plot cells flags the plot.'),
  ('Loss record', 'Hansen Global Forest Change v1.13, loss years 2021–2025', 'Annual. Alerts for recent months (RADD) are not yet in the catalog (geo-workflows#1154).'),
  ('Spatial resolution', 'H3 resolution 8, about 74 ha', 'Plots take the values of the cells they fall in, so a small plot reports loss in its surroundings. Finer cells are requested.'),
  ('Land use class for GLAM', '{{CLASS_LABEL}}', 'Sets the GLAM occupation factor. The class changes the footprint by up to five times in our tests.'),
  ('Species group for MSA', '{{MSA_LABEL}}', 'GLOBIO 4 mean species abundance in 2015.'),
  ('Carbon layer', '{{CARBON_LABEL}}', 'Conservation International carbon density 2018, licensed for non-commercial use only.')
) t(assumption, value, basis)

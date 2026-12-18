-- Carbon stock on each plot, and on the land the screen estimates was lost
-- after the cutoff. The carbon layer holds tonnes of carbon per resolution-9
-- cell, and some resolution-9 cells hold no source pixel, so density is the
-- carbon summed over each resolution-8 cell (about 74 ha) divided by its area.
-- A plot takes the mean density of its mapped cells, weighted by its share in
-- each. Conservation International maps carbon in natural ecosystems only, and
-- the hex layer stores 0 where the source raster has no value, so a cell whose
-- resolution-9 cells are all 0 counts as not mapped, and a plot with no mapped
-- cell has no carbon value (NULL, shown as a dash) rather than zero carbon.
WITH p AS MATERIALIZED ({{PLOTS}}),
p8 AS (SELECT grp AS plot, h0, h8, count(*) AS n FROM p GROUP BY ALL),
c AS (
  SELECT h0, h8, sum(carbon) / (h3_cell_area(h8, 'km^2') * 100) AS t_per_ha
  FROM read_parquet('s3://public-carbon/{{CARBON_LAYER}}/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN p8 USING (h0, h8)
  WHERE {{H0}} AND carbon IS NOT NULL AND NOT isnan(carbon)
  GROUP BY h0, h8
  HAVING sum(carbon) > 0
),
d AS (
  SELECT p8.plot,
         sum(p8.n * c.t_per_ha) / nullif(sum(p8.n) FILTER (WHERE c.t_per_ha IS NOT NULL), 0) AS t_per_ha,
         coalesce(sum(p8.n) FILTER (WHERE c.t_per_ha IS NOT NULL), 0) / sum(p8.n) AS mapped_share
  FROM p8 LEFT JOIN c USING (h0, h8)
  GROUP BY p8.plot
),
s AS (SELECT plot, polygon_ha, loss_after_cutoff_ha, tonnes, status FROM ({{SCREEN}}))
SELECT s.plot,
       round(d.t_per_ha, 0) AS carbon_t_per_ha,
       round(100 * d.mapped_share, 0) AS carbon_mapped_pct,
       round(d.t_per_ha * s.polygon_ha, 0) AS carbon_t,
       round(d.t_per_ha * s.loss_after_cutoff_ha, 0) AS carbon_on_loss_t,
       s.tonnes,
       -- Carbon on land lost after the cutoff as CO2 (44/12 of carbon), in kg
       -- per tonne of annual volume, spread over the amortisation period.
       round(d.t_per_ha * s.loss_after_cutoff_ha * 44 / 12 * 1000 / {{AMORT}} / s.tonnes, 1) AS co2_kg_per_t,
       s.status
FROM s JOIN d USING (plot)
ORDER BY carbon_on_loss_t DESC, s.plot

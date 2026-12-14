-- Landscape attribution of deforestation, the spatial statistical land use
-- change (sLUC) method of LandGriffon (Gassert et al. 2023), rebuilt from the
-- catalog's layers. Each plot's neighbourhood is every H3 resolution-6 cell
-- (about 36 km²) within 8 rings of the resolution-6 cells it touches, which
-- reaches about 50 km from the plot. The factor is the hectares of tree cover
-- lost in the neighbourhood per year of the window, divided by the hectares
-- of land use in the neighbourhood, capped at 1. The attributed deforestation
-- is the factor times the plot's area. Tree cover loss on the plot itself
-- over the same window is shown beside it.
WITH p AS MATERIALIZED ({{PLOTS}}),
a AS ({{PLOT_ATTRS}}),
w AS (SELECT grp AS plot, h0, h8, count(*) AS n FROM p GROUP BY ALL),
wt AS (SELECT *, n / sum(n) OVER (PARTITION BY plot) AS wt FROM w),
nb AS MATERIALIZED (
  SELECT DISTINCT plot, unnest(h3_grid_disk(h3_cell_to_parent(h8, 6), 8)) AS h6 FROM w
),
n6 AS MATERIALIZED (SELECT DISTINCT h6 FROM nb),
n8 AS MATERIALIZED (
  SELECT DISTINCT h3_cell_to_parent(h6, 0)::BIGINT AS h0, unnest(h3_cell_to_children(h6, 8)) AS h8 FROM n6
),
-- Tree cover loss in the window, in hectares per resolution-8 cell.
ls AS MATERIALIZED (
  SELECT l.h8, sum(l.frac) * h3_cell_area(l.h8, 'km^2') * 100 AS loss_ha
  FROM read_parquet('s3://public-forest-change/tree-cover-loss/loss-year/hex/h0=*/data_0.parquet', hive_partitioning = true) l
  SEMI JOIN n8 USING (h0, h8)
  WHERE {{H0_50KM}} AND l.loss_year BETWEEN {{SLUC_FROM}} - 2000 AND {{SLUC_TO}} - 2000
  GROUP BY l.h8
),
loss6 AS (SELECT h3_cell_to_parent(h8, 6) AS h6, sum(loss_ha) AS loss_ha FROM ls GROUP BY 1),
-- Land use in hectares per resolution-6 cell, from Copernicus land cover
-- 2019: all land, or only cropland, herbaceous cover and built-up land.
lu6 AS (
  SELECT f.h6, sum(f.frac * h3_cell_area(f.h9, 'km^2') * 100) AS lu_ha
  FROM read_parquet('s3://public-land-cover/cgls-lc100-2019/hex-fractions/h0=*/data_0.parquet', hive_partitioning = true) f
  SEMI JOIN n6 USING (h6)
  WHERE {{H0_50KM}} AND list_contains({{SLUC_CLASSES}}, f.lc_class)
  GROUP BY f.h6
),
f AS (
  SELECT nb.plot,
         sum(coalesce(loss6.loss_ha, 0)) / ({{SLUC_TO}} - {{SLUC_FROM}} + 1) AS loss_ha_yr,
         sum(coalesce(lu6.lu_ha, 0)) AS lu_ha
  FROM nb LEFT JOIN loss6 USING (h6) LEFT JOIN lu6 USING (h6)
  GROUP BY nb.plot
),
own AS (
  SELECT wt.plot, sum(wt.wt * coalesce(ls.loss_ha / (h3_cell_area(wt.h8, 'km^2') * 100), 0)) AS share
  FROM wt LEFT JOIN ls USING (h8)
  GROUP BY wt.plot
)
SELECT a.plot,
       a.commodity,
       round(a.polygon_ha, 1) AS polygon_ha,
       round(f.loss_ha_yr, 0) AS landscape_loss_ha_yr,
       round(f.lu_ha, 0) AS landscape_land_use_ha,
       round(least(f.loss_ha_yr / nullif(f.lu_ha, 0), 1), 4) AS factor,
       (f.loss_ha_yr / nullif(f.lu_ha, 0) > 1) AS capped,
       round(least(f.loss_ha_yr / nullif(f.lu_ha, 0), 1) * a.polygon_ha, 3) AS attributed_ha_yr,
       -- Tree cover loss on the plot's own cells over the same window, per
       -- year, assuming the loss is spread evenly over each cell.
       round(own.share * a.polygon_ha / ({{SLUC_TO}} - {{SLUC_FROM}} + 1), 3) AS own_loss_ha_yr,
       a.tonnes,
       -- Attributed deforestation per tonne of annual volume, in square metres.
       -- The factor is already per year, so nothing is amortised.
       round(least(f.loss_ha_yr / nullif(f.lu_ha, 0), 1) * a.polygon_ha * 1e4 / a.tonnes, 2) AS attributed_m2_per_t
FROM a JOIN f USING (plot) JOIN own USING (plot)
ORDER BY factor DESC, a.plot

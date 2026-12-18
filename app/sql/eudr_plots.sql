-- EUDR screen, one row per plot. Hansen tree cover 2000 and annual loss are
-- read at H3 resolution 8 (about 74 ha), so a plot gets the values of the
-- cells it falls in, weighted by the share of the plot in each cell. Loss is
-- the share of those cells lost, and the hectares lost on the plot assume the
-- loss is spread evenly over each cell.
WITH p AS MATERIALIZED ({{PLOTS}}),
w AS (
  SELECT grp AS plot, h0, h8, count(*) AS n FROM p GROUP BY ALL
),
wt AS (
  SELECT *, n / sum(n) OVER (PARTITION BY plot) AS wt FROM w
),
tc AS (
  SELECT t.h0, t.h8, t.tree_cover_2000 AS tc
  FROM read_parquet('s3://public-forest-change/tree-cover-loss/tree-cover-2000/hex/h0=*/data_0.parquet', hive_partitioning = true) t
  SEMI JOIN w USING (h0, h8)
  WHERE {{H0}}
),
ls AS (
  SELECT l.h0, l.h8,
         sum(l.frac) FILTER (WHERE l.loss_year <= {{CUTOFF}} - 2000) AS pre,
         sum(l.frac) FILTER (WHERE l.loss_year > {{CUTOFF}} - 2000) AS post,
         max(l.loss_year) FILTER (WHERE l.loss_year > {{CUTOFF}} - 2000) AS last_year
  FROM read_parquet('s3://public-forest-change/tree-cover-loss/loss-year/hex/h0=*/data_0.parquet', hive_partitioning = true) l
  SEMI JOIN w USING (h0, h8)
  WHERE {{H0}} AND l.loss_year BETWEEN 1 AND 25
  GROUP BY ALL
),
s AS (
  SELECT wt.plot,
         sum(wt.wt * coalesce(tc.tc, 0)) AS tc2000,
         sum(wt.wt * coalesce(ls.pre, 0)) AS pre,
         sum(wt.wt * coalesce(ls.post, 0)) AS post,
         max(ls.last_year) + 2000 AS last_year,
         -- the area of the resolution-8 cells the plot touches
         sum(h3_cell_area(wt.h8, 'km^2') * 100) AS cells_ha
  FROM wt LEFT JOIN tc USING (h0, h8) LEFT JOIN ls USING (h0, h8)
  GROUP BY wt.plot
),
a AS ({{PLOT_ATTRS}})
SELECT s.plot,
       a.supplier,
       a.commodity,
       round(a.polygon_ha, 1) AS polygon_ha,
       -- The plot's share of the cells its results describe. A small share
       -- means the results describe the plot's surroundings more than the plot.
       round(100 * a.polygon_ha / s.cells_ha, 1) AS plot_cell_share_pct,
       round(s.tc2000, 0) AS tree_cover_2000_pct,
       round(s.tc2000 * greatest(1 - s.pre, 0), 0) AS tree_cover_2020_pct,
       round(s.post, 3) AS loss_after_cutoff_share,
       round(s.post * a.polygon_ha, 1) AS loss_after_cutoff_ha,
       a.tonnes,
       -- Loss after the cutoff per tonne of annual volume, in square metres,
       -- spread over the amortisation period.
       round(s.post * a.polygon_ha * 1e4 / {{AMORT}} / a.tonnes, 2) AS loss_m2_per_t,
       CAST(s.last_year AS VARCHAR) AS last_year,
       CASE
         WHEN s.post >= {{LOSS_MIN}} THEN 'Tree cover loss after {{CUTOFF}}'
         WHEN s.tc2000 * greatest(1 - s.pre, 0) < {{TC_MIN}} THEN 'Little tree cover in {{CUTOFF}}'
         ELSE 'No loss after {{CUTOFF}} detected'
       END AS status
FROM s LEFT JOIN a USING (plot)
ORDER BY CASE WHEN s.post >= {{LOSS_MIN}} THEN 0 ELSE 1 END, s.post DESC, s.plot

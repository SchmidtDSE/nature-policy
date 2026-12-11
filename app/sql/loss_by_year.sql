-- Tree cover loss on the plots by year, in hectares. Each plot takes the
-- share of its resolution-8 cells lost in a year, times the plot's area,
-- which assumes loss is spread evenly over each cell.
WITH p AS MATERIALIZED ({{PLOTS}}),
w AS (SELECT grp AS plot, h0, h8, count(*) AS n FROM p GROUP BY ALL),
wt AS (SELECT *, n / sum(n) OVER (PARTITION BY plot) AS wt FROM w),
a AS ({{PLOT_ATTRS}}),
ls AS (
  SELECT l.h0, l.h8, l.loss_year, l.frac
  FROM read_parquet('s3://public-forest-change/tree-cover-loss/loss-year/hex/h0=*/data_0.parquet', hive_partitioning = true) l
  SEMI JOIN w USING (h0, h8)
  WHERE {{H0}} AND l.loss_year BETWEEN 1 AND 25
)
SELECT (2000 + ls.loss_year)::VARCHAR AS year,
       sum(ls.frac * wt.wt * a.polygon_ha) FILTER (WHERE ls.loss_year <= {{CUTOFF}} - 2000) AS before,
       sum(ls.frac * wt.wt * a.polygon_ha) FILTER (WHERE ls.loss_year > {{CUTOFF}} - 2000) AS after
FROM wt JOIN ls USING (h0, h8) JOIN a USING (plot)
GROUP BY ls.loss_year
ORDER BY ls.loss_year

-- The screen rolled up by supplier: plots and hectares by status. A plot with
-- no supplier in the upload is counted under "No supplier given".
WITH s AS ({{SCREEN}})
SELECT coalesce(nullif(supplier, ''), 'No supplier given') AS supplier,
       string_agg(DISTINCT nullif(commodity, ''), ', ') AS commodities,
       count(*) AS plots,
       round(sum(polygon_ha), 1) AS area_ha,
       count(*) FILTER (WHERE status LIKE 'Tree cover loss%') AS plots_loss,
       count(*) FILTER (WHERE status LIKE 'No loss%') AS plots_clear,
       count(*) FILTER (WHERE status LIKE 'Little tree cover%') AS plots_open,
       round(100.0 * count(*) FILTER (WHERE status LIKE 'Tree cover loss%') / count(*), 0) AS pct_plots_loss,
       round(sum(polygon_ha) FILTER (WHERE status LIKE 'Tree cover loss%'), 1) AS area_loss_ha,
       round(sum(loss_after_cutoff_ha), 1) AS loss_ha
FROM s
GROUP BY ALL
ORDER BY pct_plots_loss DESC, plots DESC, supplier

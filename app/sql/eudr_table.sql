-- The screen's rows, with the totals over all plots on every row for the
-- number cards, so the section runs the screen once. Volume totals count only
-- plots with a volume in the upload.
SELECT *,
       count(*) OVER () AS plots,
       count(*) FILTER (WHERE status LIKE 'Tree cover loss%') OVER () AS plots_loss,
       count(*) FILTER (WHERE status LIKE 'No loss%') OVER () AS plots_clear,
       count(*) FILTER (WHERE status LIKE 'Little tree cover%') OVER () AS plots_open,
       sum(loss_after_cutoff_ha) OVER () AS loss_ha,
       sum(tonnes) OVER () AS total_tonnes,
       round(100 * sum(tonnes) FILTER (WHERE status LIKE 'Tree cover loss%') OVER ()
             / nullif(sum(tonnes) OVER (), 0), 0) AS pct_tonnes_loss,
       round(sum(loss_after_cutoff_ha) FILTER (WHERE tonnes IS NOT NULL) OVER () * 1e4 / {{AMORT}}
             / nullif(sum(tonnes) OVER (), 0), 2) AS total_loss_m2_per_t
FROM ({{SCREEN}})
ORDER BY CASE WHEN status LIKE 'Tree cover loss%' THEN 0 ELSE 1 END, loss_after_cutoff_share DESC, plot

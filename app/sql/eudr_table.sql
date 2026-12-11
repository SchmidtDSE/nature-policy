-- The screen's rows, with the totals over all plots on every row for the
-- number cards, so the section runs the screen once.
SELECT *,
       count(*) OVER () AS plots,
       count(*) FILTER (WHERE status LIKE 'Tree cover loss%') OVER () AS plots_loss,
       count(*) FILTER (WHERE status LIKE 'No loss%') OVER () AS plots_clear,
       count(*) FILTER (WHERE status LIKE 'Little tree cover%') OVER () AS plots_open,
       sum(loss_after_cutoff_ha) OVER () AS loss_ha
FROM ({{SCREEN}})
ORDER BY CASE WHEN status LIKE 'Tree cover loss%' THEN 0 ELSE 1 END, loss_after_cutoff_share DESC, plot

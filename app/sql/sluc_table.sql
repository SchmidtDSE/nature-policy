-- The attribution's rows, with totals over all plots on every row for the
-- number cards. Per-tonne totals count only plots with a volume in the upload.
SELECT *,
       sum(attributed_ha_yr) OVER () AS total_attributed_ha_yr,
       sum(own_loss_ha_yr) OVER () AS total_own_loss_ha_yr,
       round(sum(attributed_ha_yr) FILTER (WHERE tonnes IS NOT NULL) OVER () * 1e4
             / nullif(sum(tonnes) OVER (), 0), 2) AS total_attributed_m2_per_t
FROM ({{SLUC}})
ORDER BY factor DESC, plot

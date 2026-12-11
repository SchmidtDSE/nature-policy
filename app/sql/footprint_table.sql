SELECT *,
       sum(msa_loss_ha) OVER () AS total_msa_loss_ha,
       sum(glam_regional_updf) OVER () AS total_glam_regional_updf,
       sum(glam_global_npdf) OVER () AS total_glam_global_npdf,
       round(sum(msa_loss_ha) FILTER (WHERE tonnes IS NOT NULL) OVER () * 1e4 / nullif(sum(tonnes) OVER (), 0), 1) AS total_msa_m2_per_t,
       round(sum(glam_regional_updf) FILTER (WHERE tonnes IS NOT NULL) OVER () * 1e3 / nullif(sum(tonnes) OVER (), 0), 2) AS total_glam_regional_npdf_per_t
FROM ({{FOOTPRINT}})
ORDER BY plot

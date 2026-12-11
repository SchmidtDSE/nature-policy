SELECT *,
       sum(msa_loss_ha) OVER () AS total_msa_loss_ha,
       sum(glam_regional_updf) OVER () AS total_glam_regional_updf,
       sum(glam_global_npdf) OVER () AS total_glam_global_npdf
FROM ({{FOOTPRINT}})
ORDER BY plot

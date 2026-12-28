-- Two biodiversity footprints for one year of occupying each plot.
-- MSA loss: the plot's area times one minus GLOBIO 4 mean species abundance
-- in 2015, in hectare-equivalents of intact land lost (MSA.ha).
-- GLAM 1.0: the plot's area times the occupation factor for its ecoregion
-- and land use class (Scherer et al. 2023), joined to the 2017 ecoregions by
-- name. The factors are average or marginal ({{GLAM_ALLOC}}). When
-- transformation is counted, its factor is spread over {{GLAM_TRA_YEARS}}
-- years and added to one year of occupation; with a recovery time t set
-- ({{GLAM_RECOVERY}} > 0) it is the occupation factor times t / 2, the debt
-- of linear recovery, in place of GLAM's own transformation factor. Regional results are millionths of the ecoregion's species times
-- years (micro PDF.yr); global results billionths of all species (nano PDF.yr).
WITH p AS MATERIALIZED ({{PLOTS}}),
w AS (SELECT grp AS plot, h0, h8, count(*) AS n FROM p GROUP BY ALL),
wt AS (SELECT *, n / sum(n) OVER (PARTITION BY plot) AS wt FROM w),
a AS ({{PLOT_ATTRS}}),
cls AS (
  SELECT plot, commodity, polygon_ha, tonnes,
         CASE WHEN '{{CLASS}}' <> 'auto' THEN '{{CLASS}}'
              ELSE CASE lower(coalesce(commodity, ''))
                     WHEN 'oil palm' THEN 'Plantation_Intense'
                     WHEN 'rubber' THEN 'Plantation_Intense'
                     WHEN 'cocoa' THEN 'Plantation_Light'
                     WHEN 'coffee' THEN 'Plantation_Light'
                     WHEN 'soy' THEN 'Cropland_Intense'
                     WHEN 'cattle' THEN 'Pasture_Intense'
                     WHEN 'wood' THEN 'Managed_forest_Light'
                     ELSE 'Cropland_Light' END
         END AS class
  FROM a
),
msa AS (
  SELECT m.h0, m.h8, m.msa
  FROM read_parquet('s3://public-globio/globio-msa-2015-{{MSA_GROUP}}/hex/h0=*/data_0.parquet', hive_partitioning = true) m
  SEMI JOIN w USING (h0, h8)
  WHERE {{H0}} AND m.msa BETWEEN 0 AND 1
),
eco AS (
  SELECT e.h0, e.h8, any_value(e.ECO_NAME) AS eco
  FROM read_parquet('s3://public-ecoregion/ecoregion/hex/h0=*/data_0.parquet', hive_partitioning = true) e
  SEMI JOIN w USING (h0, h8)
  WHERE {{H0}}
  GROUP BY ALL
),
cf0 AS (
  SELECT eco_name, habitat, quality_reg,
         CF_occ_{{GLAM_ALLOC}}_reg AS occ_reg, CF_occ_{{GLAM_ALLOC}}_glo AS occ_glo,
         CASE WHEN {{GLAM_RECOVERY}} > 0 THEN CF_occ_{{GLAM_ALLOC}}_reg * {{GLAM_RECOVERY}} / 2 ELSE CF_tra_{{GLAM_ALLOC}}_reg END AS tra_reg,
         CASE WHEN {{GLAM_RECOVERY}} > 0 THEN CF_occ_{{GLAM_ALLOC}}_glo * {{GLAM_RECOVERY}} / 2 ELSE CF_tra_{{GLAM_ALLOC}}_glo END AS tra_glo
  FROM {{GLAM_CF}}
  WHERE habitat IN (SELECT class FROM cls)
),
-- Per year of occupation: occupation, plus transformation spread over the years.
cf AS (
  SELECT eco_name, habitat, quality_reg,
         occ_reg + CASE WHEN {{GLAM_TRA_YEARS}} > 0 THEN tra_reg / {{GLAM_TRA_YEARS}} ELSE 0 END AS CF_reg,
         occ_glo + CASE WHEN {{GLAM_TRA_YEARS}} > 0 THEN tra_glo / {{GLAM_TRA_YEARS}} ELSE 0 END AS CF_glo,
         CASE WHEN {{GLAM_TRA_YEARS}} > 0 THEN tra_reg / {{GLAM_TRA_YEARS}} ELSE 0 END AS CF_tra_reg_yr
  FROM cf0
),
pe AS (
  SELECT wt.plot, wt.wt, msa.msa, eco.eco
  FROM wt LEFT JOIN msa USING (h0, h8) LEFT JOIN eco USING (h0, h8)
)
SELECT c.plot, c.commodity, c.class,
       arg_max(pe.eco, pe.wt) AS ecoregion,
       round(sum(pe.wt * pe.msa) / nullif(sum(pe.wt) FILTER (WHERE pe.msa IS NOT NULL), 0), 2) AS msa,
       round(1 - sum(pe.wt * pe.msa) / nullif(sum(pe.wt) FILTER (WHERE pe.msa IS NOT NULL), 0), 2) AS msa_loss_share,
       round(c.polygon_ha * (1 - sum(pe.wt * pe.msa) / nullif(sum(pe.wt) FILTER (WHERE pe.msa IS NOT NULL), 0)), 2) AS msa_loss_ha,
       round(sum(pe.wt * f.CF_reg) * c.polygon_ha * 1e4 * 1e6, 3) AS glam_regional_updf,
       -- Per hectare, for comparing plots of different sizes on the map.
       round(sum(pe.wt * f.CF_reg) * 1e4 * 1e6, 4) AS glam_regional_updf_per_ha,
       round(sum(pe.wt * f.CF_glo) * c.polygon_ha * 1e4 * 1e9, 4) AS glam_global_npdf,
       -- The part of the regional footprint that is transformation.
       round(sum(pe.wt * f.CF_tra_reg_yr) * c.polygon_ha * 1e4 * 1e6, 3) AS glam_regional_tra_updf,
       CASE WHEN bool_or(f.quality_reg IS NULL) THEN 'No factor'
            WHEN bool_or(f.quality_reg <> 'original') THEN 'Proxy'
            ELSE 'Original' END AS glam_factor,
       c.tonnes,
       -- Per tonne of annual volume: MSA loss in square metres, GLAM regional
       -- in nano PDF.yr and GLAM global in pico PDF.yr.
       round(c.polygon_ha * (1 - sum(pe.wt * pe.msa) / nullif(sum(pe.wt) FILTER (WHERE pe.msa IS NOT NULL), 0)) * 1e4 / c.tonnes, 1) AS msa_m2_per_t,
       round(sum(pe.wt * f.CF_reg) * c.polygon_ha * 1e4 * 1e9 / c.tonnes, 2) AS glam_regional_npdf_per_t,
       round(sum(pe.wt * f.CF_glo) * c.polygon_ha * 1e4 * 1e12 / c.tonnes, 1) AS glam_global_ppdf_per_t
FROM cls c
JOIN pe USING (plot)
LEFT JOIN cf f ON lower(strip_accents(trim(pe.eco))) = lower(strip_accents(trim(f.eco_name))) AND f.habitat = c.class
GROUP BY c.plot, c.commodity, c.class, c.polygon_ha, c.tonnes
ORDER BY c.plot

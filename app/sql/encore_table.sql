-- ENCORE ratings for the commodities of the plots: how much the farming activity
-- depends on each ecosystem service and how much it drives each pressure on nature.
-- ENCORE rates economic activities (ISIC), not places, so every plot of a commodity
-- gets the same ratings. Ratings are ordinal and are never added or averaged.
-- ENCORE knowledge base, May 2026 edition (doi:10.34892/dz3x-y059), CC BY-SA 4.0,
-- as published on NRP by SchmidtDSE/geo-workflows#1190.
WITH a AS ({{PLOT_ATTRS}}),
c AS (
  SELECT CASE lower(trim(coalesce(commodity, '')))
           WHEN 'cocoa' THEN 'A_1_12' WHEN 'coffee' THEN 'A_1_12'
           WHEN 'oil palm' THEN 'A_1_12' WHEN 'rubber' THEN 'A_1_12'
           WHEN 'soy' THEN 'A_1_11_111'
           WHEN 'cattle' THEN 'A_1_14_141'
           WHEN 'wood' THEN 'A_2_22'
         END AS code,
         lower(trim(commodity)) AS commodity
  FROM a
),
acts AS (
  SELECT code, string_agg(DISTINCT commodity, ', ' ORDER BY commodity) AS commodities, count(*) AS plots
  FROM c WHERE code IS NOT NULL GROUP BY code
),
r AS (
  SELECT 'Dependency' AS kind, isic_unique_code AS code, coalesce(isic_class, isic_group) AS activity,
         ecosystem_service AS item, materiality
  FROM read_parquet('https://s3-west.nrp-nautilus.io/public-encore/knowledge-base-2026-05/dependency_materiality.parquet')
  UNION ALL
  SELECT 'Pressure', isic_unique_code, coalesce(isic_class, isic_group), pressure, materiality
  FROM read_parquet('https://s3-west.nrp-nautilus.io/public-encore/knowledge-base-2026-05/pressure_materiality.parquet')
)
SELECT acts.commodities AS commodity, r.activity, r.kind, r.item,
       CASE r.materiality WHEN 'VH' THEN 'Very high' WHEN 'H' THEN 'High' WHEN 'M' THEN 'Medium'
                          WHEN 'L' THEN 'Low' WHEN 'VL' THEN 'Very low' WHEN 'ND' THEN 'No data' END AS rating,
       CASE r.materiality WHEN 'VH' THEN 1 WHEN 'H' THEN 2 WHEN 'M' THEN 3 WHEN 'L' THEN 4 WHEN 'VL' THEN 5 ELSE 6 END AS rank,
       acts.plots
FROM r JOIN acts USING (code)
WHERE r.materiality <> 'N/A'

-- ESRS E4 datapoints for the plots, each taken from the tab that computes it.
-- The datapoint names are our reading of disclosure E4-5, not its wording.
WITH s AS (SELECT * FROM ({{SCREEN}})),
f AS (SELECT * FROM ({{FOOTPRINT}}))
SELECT disclosure, datapoint, value, unit, source FROM (
  SELECT 1 AS k, 'E4-5' AS disclosure, 'Land area of the plots' AS datapoint,
         round(sum(polygon_ha), 1)::DOUBLE AS value, 'ha' AS unit, 'EUDR' AS source FROM s
  UNION ALL
  SELECT 2, 'E4-5', 'Tree cover lost on the plots after {{CUTOFF}}',
         round(sum(loss_after_cutoff_ha), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 3, 'E4-5', 'Plots with tree cover loss after {{CUTOFF}}',
         count(*) FILTER (WHERE status LIKE 'Tree cover loss%'), 'plots', 'EUDR' FROM s
  UNION ALL
  SELECT 4, 'Entity-specific', 'Intact land lost as mean species abundance',
         round(sum(msa_loss_ha), 1), 'ha', 'GLOBIO MSA' FROM f
  UNION ALL
  SELECT 5, 'Entity-specific', 'Potential species loss in the region',
         round(sum(glam_regional_updf), 2), 'µPDF·yr', 'UN GLAM' FROM f
)
ORDER BY k

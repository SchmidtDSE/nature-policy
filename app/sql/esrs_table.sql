-- ESRS E4 datapoints for the plots, each taken from the tab that computes it.
-- The paragraphs follow the Nature Positive Initiative's mapping to the revised
-- ESRS E4 (Delegated Act of 3 July 2026), which shows overlapping data needs only.
WITH s AS (SELECT * FROM ({{SCREEN}})),
f AS (SELECT * FROM ({{FOOTPRINT}}))
SELECT disclosure, datapoint, value, unit, source FROM (
  SELECT 1 AS k, 'Para 20, AR 10–11' AS disclosure, 'Land area of the plots' AS datapoint,
         round(sum(polygon_ha), 1)::DOUBLE AS value, 'ha' AS unit, 'EUDR' AS source FROM s
  UNION ALL
  SELECT 2, 'Para 20, AR 10–11', 'Tree cover lost on the plots after {{CUTOFF}}',
         round(sum(loss_after_cutoff_ha), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 3, 'Para 20, AR 10–11', 'Plots with tree cover loss after {{CUTOFF}}',
         count(*) FILTER (WHERE status LIKE 'Tree cover loss%'), 'plots', 'EUDR' FROM s
  UNION ALL
  SELECT 4, 'Not in the mapping', 'Intact land lost as mean species abundance',
         round(sum(msa_loss_ha), 1), 'ha', 'GLOBIO MSA' FROM f
  UNION ALL
  SELECT 5, 'Not in the mapping', 'Potential species loss in the region',
         round(sum(glam_regional_updf), 2), 'µPDF·yr', 'UNEP GLAM' FROM f
)
ORDER BY k

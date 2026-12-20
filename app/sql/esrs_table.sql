-- ESRS E4 datapoints for the plots, each taken from the tab that computes it.
-- The paragraphs are those of the revised ESRS E4, Delegated Regulation (EU)
-- 2026/1563 (OJ L 21.9.2026): paragraph 19 for locations, paragraph 20 with
-- AR 10 for metrics by sub-topic, and AR 11 for estimates from impact drivers.
WITH s AS (SELECT * FROM ({{SCREEN}})),
f AS (SELECT * FROM ({{FOOTPRINT}}))
SELECT disclosure, datapoint, value, unit, source FROM (
  SELECT 1 AS k, 'Para 19(a)' AS disclosure, 'Land area of the plots' AS datapoint,
         round(sum(polygon_ha), 1)::DOUBLE AS value, 'ha' AS unit, 'EUDR' AS source FROM s
  UNION ALL
  SELECT 2, 'Para 20, AR 10(a)', 'Tree cover lost on the plots after {{CUTOFF}}',
         round(sum(loss_after_cutoff_ha), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 3, 'Para 20, AR 10(a)', 'Plots with tree cover loss after {{CUTOFF}}',
         count(*) FILTER (WHERE status LIKE 'Tree cover loss%'), 'plots', 'EUDR' FROM s
  UNION ALL
  SELECT 4, 'Para 20, AR 10(c) and AR 11', 'Intact land lost as mean species abundance',
         round(sum(msa_loss_ha), 1), 'ha', 'GLOBIO MSA' FROM f
  UNION ALL
  SELECT 5, 'Para 20, AR 10(b) and AR 11', 'Potential species loss in the region',
         round(sum(glam_regional_updf), 2), 'µPDF·yr', 'UNEP GLAM' FROM f
)
ORDER BY k

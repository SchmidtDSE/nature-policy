-- ESRS E4 datapoints for the plots, each taken from the tab that computes it.
-- The paragraphs are those of the revised ESRS E4, Delegated Regulation (EU)
-- 2026/1563 (OJ L 21.9.2026): paragraph 19 for locations, paragraph 20 with
-- AR 10 for metrics by sub-topic, and AR 11 for estimates from impact drivers.
-- Paragraph 19 rows come from {{SENSITIVE}}: the count of plots in or near a
-- biodiversity-sensitive area, then one row per area with its name and type.
WITH s AS (SELECT * FROM ({{SCREEN}})),
f AS (SELECT * FROM ({{FOOTPRINT}})),
b AS (SELECT * FROM ({{SENSITIVE}})),
-- The plots in each area, and the plots near it.
a AS (
  SELECT area, area_type, relation, count(DISTINCT plot) AS plots
  FROM b GROUP BY area, area_type, relation
)
SELECT disclosure, datapoint, value, unit, source FROM (
  SELECT 1 AS k, 'Para 19(a)' AS disclosure, 'Land area of the plots' AS datapoint,
         round(sum(polygon_ha), 1)::DOUBLE AS value, 'ha' AS unit, 'EUDR' AS source FROM s
  UNION ALL
  SELECT 1.1, 'Para 19(a)', 'Plots in a biodiversity-sensitive area',
         count(DISTINCT plot) FILTER (WHERE relation = 'in'), 'plots', 'ESRS E4' FROM b
  UNION ALL
  SELECT 1.2, 'Para 19(a)', 'Plots in or within {{NEAR_LABEL}} of a biodiversity-sensitive area',
         count(DISTINCT plot), 'plots', 'ESRS E4' FROM b
  UNION ALL
  SELECT 1.3 + row_number() OVER (ORDER BY relation, plots DESC, area) / 1000.0, 'Para 19(b)',
         CASE relation WHEN 'in' THEN 'In ' ELSE 'Within {{NEAR_LABEL}} of ' END
           || area || ' (' || area_type || ')',
         plots, 'plots', 'ESRS E4' FROM a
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

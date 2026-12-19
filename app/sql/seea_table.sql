-- SEEA ecosystem extent and condition entries for the plots. These are our
-- reading of the accounts' terms applied to a set of plots, not a compiled
-- SEEA account, which covers a whole area by ecosystem type.
WITH s AS (SELECT * FROM ({{SCREEN}})),
f AS (SELECT * FROM ({{FOOTPRINT}}))
SELECT account, entry, value, unit, source FROM (
  SELECT 1 AS k, 'Extent' AS account, 'Land area of the plots' AS entry,
         round(sum(polygon_ha), 1)::DOUBLE AS value, 'ha' AS unit, 'EUDR' AS source FROM s
  UNION ALL
  SELECT 2, 'Extent', 'Tree canopy area in 2000',
         round(sum(polygon_ha * tree_cover_2000_pct / 100), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 3, 'Extent', 'Tree canopy area at the end of {{CUTOFF}}',
         round(sum(polygon_ha * tree_cover_2020_pct / 100), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 4, 'Extent change', 'Tree cover lost after {{CUTOFF}}',
         round(sum(loss_after_cutoff_ha), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 5, 'Condition', 'Mean species abundance remaining, area weighted',
         round(1 - sum(f.msa_loss_ha) / nullif(sum(s.polygon_ha) FILTER (WHERE f.msa_loss_ha IS NOT NULL), 0), 2),
         'share of intact', 'GLOBIO MSA' FROM s JOIN f USING (plot)
)
ORDER BY k

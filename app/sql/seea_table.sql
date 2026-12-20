-- SEEA Ecosystem Accounting entries for the plots, read in SEEA's own terms
-- (SEEA EA 2024 edition). The plots are treated together as an ecosystem
-- accounting area (§3.2.3). Tree canopy cover is a structural condition
-- variable in the SEEA Ecosystem Condition Typology (Table 5.1, class B2), not
-- an extent, because extent is the area of each ecosystem type (§4.1) and
-- canopy cover cannot tell natural forest from plantation (§5.119). Mean
-- species abundance is a compositional condition indicator (class B1) against
-- an undisturbed reference. This is not a compiled account, which covers a
-- whole area by ecosystem type.
WITH s AS (SELECT * FROM ({{SCREEN}})),
f AS (SELECT * FROM ({{FOOTPRINT}}))
SELECT account, entry, value, unit, source FROM (
  SELECT 1 AS k, 'Ecosystem accounting area' AS account, 'Land area of the plots' AS entry,
         round(sum(polygon_ha), 1)::DOUBLE AS value, 'ha' AS unit, 'EUDR' AS source FROM s
  UNION ALL
  SELECT 2, 'Condition variable, structural', 'Mean tree canopy cover in 2000',
         round(sum(polygon_ha * tree_cover_2000_pct) / nullif(sum(polygon_ha), 0), 1), '%', 'EUDR' FROM s
  UNION ALL
  SELECT 3, 'Condition variable, structural', 'Mean tree canopy cover at the end of {{CUTOFF}}',
         round(sum(polygon_ha * tree_cover_2020_pct) / nullif(sum(polygon_ha), 0), 1), '%', 'EUDR' FROM s
  UNION ALL
  SELECT 4, 'Condition variable, structural', 'Tree canopy area lost after {{CUTOFF}}',
         round(sum(loss_after_cutoff_ha), 1), 'ha', 'EUDR' FROM s
  UNION ALL
  SELECT 5, 'Condition indicator, compositional', 'Area-weighted mean species abundance',
         round(1 - sum(f.msa_loss_ha) / nullif(sum(s.polygon_ha) FILTER (WHERE f.msa_loss_ha IS NOT NULL), 0), 2),
         'share of the undisturbed reference', 'GLOBIO MSA' FROM s JOIN f USING (plot)
)
ORDER BY k

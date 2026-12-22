-- Biodiversity-sensitive areas in or near each plot, for paragraph 19 of the
-- revised ESRS E4. The areas are protected areas in WDPA, which include
-- Ramsar sites and natural World Heritage sites, and Key Biodiversity Areas.
-- A plot is in an area when any of its resolution-10 cells falls in a cell of
-- the area: a WDPA cell at resolution 9, or a KBA cell at resolution 8, the
-- KBA layer's own resolution. A plot is near an area that is within
-- {{NEAR_K}} rings of resolution-8 cells of the plot's cells, about
-- {{NEAR_LABEL}}, and that it is not in. The ring cells can lie in other h0
-- partitions, so their h0 comes from the cell, and the reads use {{H0_50KM}}.
-- One row per plot and area.
WITH p AS MATERIALIZED ({{PLOTS}}),
p8 AS (SELECT DISTINCT grp AS plot, h0, h8 FROM p),
p9 AS (SELECT DISTINCT grp AS plot, h0, h3_cell_to_parent(h10, 9) AS h9 FROM p),
ring AS MATERIALIZED (
  SELECT DISTINCT plot, h3_cell_to_parent(c, 0)::BIGINT AS h0, c AS h8
  FROM (SELECT plot, unnest(h3_grid_disk(h8, {{NEAR_K}})) AS c FROM p8)
),
ring_cells AS MATERIALIZED (SELECT DISTINCT h0, h8 FROM ring),
pa_hex AS MATERIALIZED (
  SELECT h0, h8, h9, _cng_fid
  FROM read_parquet('s3://public-wdpa/wdpa/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN ring_cells USING (h0, h8)
  WHERE {{H0_50KM}} AND cover_frac > 0
),
kba_hex AS MATERIALIZED (
  SELECT h0, h8, _cng_fid
  FROM read_parquet('s3://public-kba/kba-2026-03/sites/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN ring_cells USING (h0, h8)
  WHERE {{H0_50KM}}
),
hits AS (
  SELECT DISTINCT p9.plot, 'pa' AS layer, d._cng_fid, 'in' AS relation
  FROM p9 JOIN pa_hex d USING (h0, h9)
  UNION ALL
  SELECT DISTINCT ring.plot, 'pa', d._cng_fid, 'near'
  FROM ring JOIN pa_hex d USING (h0, h8)
  UNION ALL
  SELECT DISTINCT p8.plot, 'kba', d._cng_fid, 'in'
  FROM p8 JOIN kba_hex d USING (h0, h8)
  UNION ALL
  SELECT DISTINCT ring.plot, 'kba', d._cng_fid, 'near'
  FROM ring JOIN kba_hex d USING (h0, h8)
),
-- 'in' sorts before 'near', so each plot and area keeps its closer relation.
best AS (SELECT plot, layer, _cng_fid, min(relation) AS relation FROM hits GROUP BY ALL),
names AS (
  SELECT 'pa' AS layer, _cng_fid, NAME AS area, DESIG_ENG AS area_type
  FROM read_parquet('s3://public-wdpa/wdpa.parquet')
  WHERE _cng_fid IN (SELECT _cng_fid FROM best WHERE layer = 'pa')
  UNION ALL
  SELECT 'kba', _cng_fid, IntName, 'Key Biodiversity Area'
  FROM read_parquet('s3://public-kba/kba-2026-03/sites.parquet')
  WHERE _cng_fid IN (SELECT _cng_fid FROM best WHERE layer = 'kba')
)
SELECT best.plot, names.area, names.area_type, best.relation
FROM best JOIN names USING (layer, _cng_fid)

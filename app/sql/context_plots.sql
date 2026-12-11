-- Plots that overlap protected areas (WDPA, resolution 9), Key Biodiversity
-- Areas (resolution 8) or Indigenous and community lands (LandMark,
-- resolution 10). A plot overlaps a layer when any of its resolution-10
-- cells falls in a cell of that layer. The hex files are matched on cell and
-- feature ids only, and the names are then read from each dataset's
-- attribute file by feature id, which reads far less data.
WITH p AS MATERIALIZED ({{PLOTS}}),
p9 AS (SELECT DISTINCT grp AS plot, h0, h3_cell_to_parent(h10, 9) AS h9 FROM p),
p8 AS (SELECT DISTINCT grp AS plot, h0, h8 FROM p),
p10 AS (SELECT DISTINCT grp AS plot, h0, h10 FROM p),
pa_ids AS MATERIALIZED (
  SELECT DISTINCT p9.plot, d._cng_fid
  FROM p9 JOIN (
    SELECT h0, h9, _cng_fid
    FROM read_parquet('s3://public-wdpa/wdpa/hex/h0=*/data_0.parquet', hive_partitioning = true)
    SEMI JOIN p9 USING (h0, h9)
    WHERE {{H0}} AND cover_frac > 0
  ) d USING (h0, h9)
),
kba_ids AS MATERIALIZED (
  SELECT DISTINCT p8.plot, k._cng_fid
  FROM p8 JOIN (
    SELECT h0, h8, _cng_fid
    FROM read_parquet('s3://public-kba/kba-2026-03/sites/hex/h0=*/data_0.parquet', hive_partitioning = true)
    SEMI JOIN p8 USING (h0, h8)
    WHERE {{H0}}
  ) k USING (h0, h8)
),
lm_ids AS MATERIALIZED (
  SELECT DISTINCT p10.plot, l._cng_fid
  FROM p10 JOIN (
    SELECT h0, h10, _cng_fid
    FROM read_parquet('s3://public-indigenous/landmark/iplc-poly/hex/h0=*/data_0.parquet', hive_partitioning = true)
    SEMI JOIN p10 USING (h0, h10)
    WHERE {{H0}}
  ) l USING (h0, h10)
),
pa AS (
  SELECT i.plot, string_agg(DISTINCT w.NAME || ' (' || w.DESIG_ENG || ')', '; ') AS protected_area
  FROM pa_ids i JOIN (
    SELECT _cng_fid, NAME, DESIG_ENG FROM read_parquet('s3://public-wdpa/wdpa.parquet')
    WHERE _cng_fid IN (SELECT _cng_fid FROM pa_ids)
  ) w USING (_cng_fid)
  GROUP BY i.plot
),
kba AS (
  SELECT i.plot, string_agg(DISTINCT k.IntName, '; ') AS kba
  FROM kba_ids i JOIN (
    SELECT _cng_fid, IntName FROM read_parquet('s3://public-kba/kba-2026-03/sites.parquet')
    WHERE _cng_fid IN (SELECT _cng_fid FROM kba_ids)
  ) k USING (_cng_fid)
  GROUP BY i.plot
),
lm AS (
  SELECT i.plot, string_agg(DISTINCT coalesce(l.name, l.category), '; ') AS community_land
  FROM lm_ids i JOIN (
    SELECT _cng_fid, name, category FROM read_parquet('s3://public-indigenous/landmark/iplc-poly.parquet')
    WHERE _cng_fid IN (SELECT _cng_fid FROM lm_ids)
  ) l USING (_cng_fid)
  GROUP BY i.plot
),
plots AS (SELECT DISTINCT plot FROM p8)
SELECT plots.plot,
       coalesce(pa.protected_area, '') AS protected_area,
       coalesce(kba.kba, '') AS kba,
       coalesce(lm.community_land, '') AS community_land,
       (pa.plot IS NOT NULL)::INT + (kba.plot IS NOT NULL)::INT + (lm.plot IS NOT NULL)::INT AS flags
FROM plots LEFT JOIN pa USING (plot) LEFT JOIN kba USING (plot) LEFT JOIN lm USING (plot)

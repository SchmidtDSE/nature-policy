-- The EUDR land rights check: plots that overlap protected areas (WDPA,
-- resolution 9), Indigenous and community lands (LandMark, resolution 10) or
-- Peru's reserves for Indigenous peoples in isolation and initial contact
-- (Ministry of Culture, resolution 10). Reserves that have only been requested
-- have no reserve status, so they have their own column.
-- A plot overlaps a layer when any of its resolution-10 cells falls in a cell
-- of that layer. The hex files are matched on cell and
-- feature ids only, and the names are then read from each dataset's
-- attribute file by feature id, which reads far less data.
WITH p AS MATERIALIZED ({{PLOTS}}),
p9 AS (SELECT DISTINCT grp AS plot, h0, h3_cell_to_parent(h10, 9) AS h9 FROM p),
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
lm_ids AS MATERIALIZED (
  SELECT DISTINCT p10.plot, l._cng_fid
  FROM p10 JOIN (
    SELECT h0, h10, _cng_fid
    FROM read_parquet('s3://public-indigenous/landmark/iplc-poly/hex/h0=*/data_0.parquet', hive_partitioning = true)
    SEMI JOIN p10 USING (h0, h10)
    WHERE {{H0}}
  ) l USING (h0, h10)
),
rs_ids AS MATERIALIZED (
  SELECT DISTINCT p10.plot, r._cng_fid
  FROM p10 JOIN (
    SELECT h0, h10, _cng_fid
    FROM read_parquet('s3://public-indigenous/peru-piaci-reserves/hex/h0=*/data_0.parquet', hive_partitioning = true)
    SEMI JOIN p10 USING (h0, h10)
    WHERE {{H0}}
  ) r USING (h0, h10)
),
pa AS (
  SELECT i.plot, string_agg(DISTINCT w.NAME || ' (' || w.DESIG_ENG || ')', '; ') AS protected_area
  FROM pa_ids i JOIN (
    SELECT _cng_fid, NAME, DESIG_ENG FROM read_parquet('s3://public-wdpa/wdpa.parquet')
    WHERE _cng_fid IN (SELECT _cng_fid FROM pa_ids)
  ) w USING (_cng_fid)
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
rs AS (
  SELECT i.plot,
         string_agg(DISTINCT r.nombre, '; ') FILTER (WHERE r.categoria <> 'Solicitud de creación de Reserva Indígena') AS isolation_reserve,
         string_agg(DISTINCT r.nombre, '; ') FILTER (WHERE r.categoria = 'Solicitud de creación de Reserva Indígena') AS requested_reserve
  FROM rs_ids i JOIN (
    SELECT _cng_fid, nombre, categoria FROM read_parquet('s3://public-indigenous/peru-piaci-reserves.parquet')
    WHERE _cng_fid IN (SELECT _cng_fid FROM rs_ids)
  ) r USING (_cng_fid)
  GROUP BY i.plot
),
plots AS (SELECT DISTINCT grp AS plot FROM p)
SELECT plots.plot,
       coalesce(pa.protected_area, '') AS protected_area,
       coalesce(lm.community_land, '') AS community_land,
       coalesce(rs.isolation_reserve, '') AS isolation_reserve,
       coalesce(rs.requested_reserve, '') AS requested_reserve,
       (pa.plot IS NOT NULL)::INT + (lm.plot IS NOT NULL)::INT + (rs.plot IS NOT NULL)::INT AS flags
FROM plots LEFT JOIN pa USING (plot) LEFT JOIN lm USING (plot) LEFT JOIN rs USING (plot)

-- Site condition of each plot against a floor and a ceiling, after the
-- Wallacea comparison explorer (SchmidtDSE/wallacea, explorer/DESIGN.md) and
-- the scoring of glen-charts' compare mode (core/score.js).
-- The floor is cocoa pseudo-farms: H3 resolution-9 cells where the Forest
-- Data Partnership model gives a cocoa probability of at least 0.5 in 2024.
-- The ceiling is WDPA protected areas. Both are precomputed per country and
-- ecoregion ({{WALLACEA_BASE}}) and exist for Peru only.
-- A plot's value on a metric is the area-weighted mean over its resolution-10
-- cells. A comparison unit's value is the area-weighted mean over its cells in
-- the plot's landscape: the ecoregions the plot touches, or the whole country.
-- Values are rounded to six significant digits before ranking, the precision
-- of the baselines, so that ties are not broken by rounding noise.
WITH p AS MATERIALIZED ({{PLOTS}}),
u AS MATERIALIZED (
  SELECT DISTINCT grp AS plot, h0, h8, h3_cell_to_parent(h10, 9) AS h9, h10, h3_cell_area(h10, 'km^2') AS a
  FROM p
),
cells8 AS (SELECT DISTINCT h0, h8 FROM u),
-- GLOBIO 4 mean species abundance, 2015, and Global Human Modification (resolution 8).
g AS (
  SELECT 'msa' AS variable, h0, h8, msa AS v
  FROM read_parquet('s3://public-globio/globio-msa-2015-overall/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
  UNION ALL
  SELECT 'msa_plants', h0, h8, msa
  FROM read_parquet('s3://public-globio/globio-msa-2015-plants/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
  UNION ALL
  SELECT 'msa_wbvert', h0, h8, msa
  FROM read_parquet('s3://public-globio/globio-msa-2015-wbvert/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
  UNION ALL
  SELECT 'ghm', h0, h8, ghm
  FROM read_parquet('s3://public-human-modification/ghm/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
),
-- Copernicus CGLS-LC100 2019 class fractions (resolution 9). Forest is classes
-- 111 to 126; land excludes no data (0, 255), permanent water (80) and open sea (200).
lc AS (
  SELECT h0, h9, lc_class, frac
  FROM read_parquet('s3://public-land-cover/cgls-lc100-2019/hex-fractions/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
),
-- ETH global canopy height, 2020 (Lang et al. 2023), resolution 9.
ch AS (
  SELECT h0, h9, canopy_height_m
  FROM read_parquet('s3://public-land-cover/canopy-height-2020/height/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
),
eco AS (
  SELECT h0, h8, any_value(ECO_ID) AS eco_id, any_value(ECO_NAME) AS eco_name
  FROM read_parquet('s3://public-ecoregion/ecoregion/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
  GROUP BY ALL
),
ctry AS (
  SELECT h0, h8, any_value(country) AS country
  FROM read_parquet('s3://public-overturemaps/2026-02-18.0/countries/hex/h0=*/data_0.parquet', hive_partitioning = true)
  SEMI JOIN cells8 USING (h0, h8) WHERE {{H0}}
  GROUP BY ALL
),
pinfo AS (
  SELECT u.plot,
         mode(e.eco_name) AS ecoregion,
         list(DISTINCT e.eco_id) FILTER (WHERE e.eco_id IS NOT NULL) AS ecos,
         mode(c.country) AS country
  FROM u LEFT JOIN eco e USING (h0, h8) LEFT JOIN ctry c USING (h0, h8)
  GROUP BY u.plot
),
raw AS (
  SELECT u.plot, g.variable, sum(g.v * u.a) / sum(u.a) AS value
  FROM u JOIN g USING (h0, h8)
  WHERE g.v BETWEEN 0 AND 1
  GROUP BY ALL
  UNION ALL
  SELECT plot, 'forest_share',
         coalesce(sum(frac * a) FILTER (WHERE lc_class BETWEEN 111 AND 126), 0)
           / nullif(sum(frac * a) FILTER (WHERE lc_class NOT IN (0, 80, 200, 255)), 0)
  FROM u JOIN lc USING (h0, h9)
  GROUP BY ALL
  UNION ALL
  SELECT plot, 'canopy_height', sum(canopy_height_m * a) / sum(a)
  FROM u JOIN ch USING (h0, h9)
  GROUP BY ALL
),
-- The basket: the six site condition metrics, with dir = -1 where lower is better.
m(variable, dir) AS (VALUES
  ('msa', 1), ('msa_plants', 1), ('msa_wbvert', 1), ('ghm', -1), ('forest_share', 1), ('canopy_height', 1)
),
pv AS (
  SELECT plot, variable,
         CASE WHEN value = 0 THEN 0.0 ELSE round(value, 5 - floor(log10(abs(value)))::INTEGER) END AS value
  FROM raw WHERE value IS NOT NULL
),
b AS (
  SELECT country, role, id, eco_id, variable, value, w
  FROM {{WALLACEA_BASE}}
  WHERE theme = 'condition' AND ((role = 'floor' AND preset = 'cocoa') OR (role = 'ceiling' AND preset = 'wdpa'))
    AND value IS NOT NULL AND w > 0
),
bu AS (
  SELECT pi.plot, b.role, b.id, b.variable,
         sum(b.value * b.w) / sum(b.w) AS bv
  FROM pinfo pi
  JOIN b ON b.country = pi.country
        AND ('{{WALLACEA_LANDSCAPE}}' = 'country' OR list_contains(pi.ecos, b.eco_id))
  GROUP BY ALL
),
bu6 AS (
  SELECT plot, role, id, variable,
         CASE WHEN bv = 0 THEN 0.0 ELSE round(bv, 5 - floor(log10(abs(bv)))::INTEGER) END AS bv
  FROM bu
),
st AS (
  SELECT plot, variable,
         count(DISTINCT id) FILTER (WHERE role = 'floor') AS n_floor,
         count(DISTINCT id) FILTER (WHERE role = 'ceiling') AS n_ceiling,
         median(bv) FILTER (WHERE role = 'floor') AS fm,
         median(bv) FILTER (WHERE role = 'ceiling') AS cm,
         min(bv) AS lo, max(bv) AS hi
  FROM bu6 GROUP BY ALL
),
-- Mid-rank percentiles: the share of the set below plus half the ties.
rk AS (
  SELECT pv.plot, pv.variable,
         100 * (count(*) FILTER (WHERE b.role = 'floor' AND b.bv < pv.value)
                + 0.5 * count(*) FILTER (WHERE b.role = 'floor' AND b.bv = pv.value))
             / nullif(count(*) FILTER (WHERE b.role = 'floor'), 0) AS floor_rank,
         100 * (count(*) FILTER (WHERE b.role = 'ceiling' AND b.bv < pv.value)
                + 0.5 * count(*) FILTER (WHERE b.role = 'ceiling' AND b.bv = pv.value))
             / nullif(count(*) FILTER (WHERE b.role = 'ceiling'), 0) AS ceiling_rank
  FROM pv JOIN bu6 b USING (plot, variable)
  GROUP BY ALL
),
-- Direction-adjusted so that higher is better. Position is 0 at the floor
-- median and 1 at the ceiling median, and only defined when the two medians
-- are apart by at least 5% of the spread of both sets and of their size.
sc AS (
  SELECT pv.plot, pv.variable, pv.value, st.n_floor, st.n_ceiling, st.fm, st.cm,
         CASE WHEN m.dir = 1 THEN rk.floor_rank ELSE 100 - rk.floor_rank END AS floor_pct,
         CASE WHEN m.dir = 1 THEN rk.ceiling_rank ELSE 100 - rk.ceiling_rank END AS ceiling_pct,
         100 * m.dir * (pv.value - st.fm) / nullif(st.fm, 0) AS contrast,
         CASE WHEN m.dir = 1 THEN pv.value / nullif(st.cm, 0) ELSE st.cm / nullif(pv.value, 0) END AS retention,
         CASE WHEN (st.cm - st.fm) * m.dir > 0
                   AND abs(st.cm - st.fm) >= 0.05 * (st.hi - st.lo)
                   AND abs(st.cm - st.fm) >= 0.05 * greatest(abs(st.fm), abs(st.cm))
              THEN (pv.value - st.fm) / (st.cm - st.fm) END AS position
  FROM pv JOIN m USING (variable)
  LEFT JOIN st USING (plot, variable)
  LEFT JOIN rk USING (plot, variable)
),
-- The basket median over the metrics, and the range of that median when each
-- metric in turn is left out (with at least three metrics).
loo AS (
  SELECT a.plot, a.variable,
         median(o.floor_pct) AS floor_pct, median(o.position) AS position
  FROM sc a JOIN sc o ON o.plot = a.plot AND o.variable <> a.variable
  GROUP BY ALL
),
bk AS (
  SELECT sc.plot,
         median(floor_pct) AS basket_floor_pct,
         median(ceiling_pct) AS basket_ceiling_pct,
         median(contrast) AS basket_contrast,
         median(retention) AS basket_retention,
         median(position) AS basket_position,
         count(floor_pct) AS n_metrics,
         max(n_floor) AS n_floor, max(n_ceiling) AS n_ceiling
  FROM sc GROUP BY sc.plot
),
lr AS (
  SELECT plot, min(floor_pct) AS loo_lo, max(floor_pct) AS loo_hi
  FROM loo GROUP BY plot
),
w AS (
  SELECT plot,
    max(value) FILTER (WHERE variable = 'msa') AS msa,
    max(value) FILTER (WHERE variable = 'msa_plants') AS msa_plants,
    max(value) FILTER (WHERE variable = 'msa_wbvert') AS msa_wbvert,
    max(value) FILTER (WHERE variable = 'ghm') AS ghm,
    max(value) FILTER (WHERE variable = 'forest_share') AS forest_share,
    max(value) FILTER (WHERE variable = 'canopy_height') AS canopy_height,
    round(max(floor_pct) FILTER (WHERE variable = 'msa'))::INTEGER AS msa_floor_pct,
    round(max(floor_pct) FILTER (WHERE variable = 'msa_plants'))::INTEGER AS msa_plants_floor_pct,
    round(max(floor_pct) FILTER (WHERE variable = 'msa_wbvert'))::INTEGER AS msa_wbvert_floor_pct,
    round(max(floor_pct) FILTER (WHERE variable = 'ghm'))::INTEGER AS ghm_floor_pct,
    round(max(floor_pct) FILTER (WHERE variable = 'forest_share'))::INTEGER AS forest_share_floor_pct,
    round(max(floor_pct) FILTER (WHERE variable = 'canopy_height'))::INTEGER AS canopy_height_floor_pct,
    round(max(ceiling_pct) FILTER (WHERE variable = 'msa'))::INTEGER AS msa_ceiling_pct,
    round(max(ceiling_pct) FILTER (WHERE variable = 'msa_plants'))::INTEGER AS msa_plants_ceiling_pct,
    round(max(ceiling_pct) FILTER (WHERE variable = 'msa_wbvert'))::INTEGER AS msa_wbvert_ceiling_pct,
    round(max(ceiling_pct) FILTER (WHERE variable = 'ghm'))::INTEGER AS ghm_ceiling_pct,
    round(max(ceiling_pct) FILTER (WHERE variable = 'forest_share'))::INTEGER AS forest_share_ceiling_pct,
    round(max(ceiling_pct) FILTER (WHERE variable = 'canopy_height'))::INTEGER AS canopy_height_ceiling_pct,
    round(max(contrast) FILTER (WHERE variable = 'msa'))::INTEGER AS msa_contrast,
    round(max(contrast) FILTER (WHERE variable = 'msa_plants'))::INTEGER AS msa_plants_contrast,
    round(max(contrast) FILTER (WHERE variable = 'msa_wbvert'))::INTEGER AS msa_wbvert_contrast,
    round(max(contrast) FILTER (WHERE variable = 'ghm'))::INTEGER AS ghm_contrast,
    round(max(contrast) FILTER (WHERE variable = 'forest_share'))::INTEGER AS forest_share_contrast,
    round(max(contrast) FILTER (WHERE variable = 'canopy_height'))::INTEGER AS canopy_height_contrast,
    round(max(retention) FILTER (WHERE variable = 'msa'), 2) AS msa_retention,
    round(max(retention) FILTER (WHERE variable = 'msa_plants'), 2) AS msa_plants_retention,
    round(max(retention) FILTER (WHERE variable = 'msa_wbvert'), 2) AS msa_wbvert_retention,
    round(max(retention) FILTER (WHERE variable = 'ghm'), 2) AS ghm_retention,
    round(max(retention) FILTER (WHERE variable = 'forest_share'), 2) AS forest_share_retention,
    round(max(retention) FILTER (WHERE variable = 'canopy_height'), 2) AS canopy_height_retention
  FROM sc GROUP BY plot
)
SELECT pi.plot, pi.ecoregion, pi.country,
       coalesce(bk.n_floor, 0) AS n_floor, coalesce(bk.n_ceiling, 0) AS n_ceiling,
       CASE WHEN coalesce(bk.n_floor, 0) = 0 AND pi.country IS DISTINCT FROM 'PE'
              THEN 'No cocoa floor outside Peru'
            WHEN coalesce(bk.n_floor, 0) = 0 THEN 'No cocoa farms in the landscape'
            WHEN coalesce(bk.n_ceiling, 0) = 0 THEN 'No protected areas in the landscape'
            ELSE 'Scored' END AS status,
       round(bk.basket_floor_pct)::INTEGER AS basket_floor_pct,
       CASE WHEN bk.n_metrics >= 3 AND bk.n_floor > 0
            THEN round(lr.loo_lo)::INTEGER || ' to ' || round(lr.loo_hi)::INTEGER END AS basket_floor_pct_loo,
       round(bk.basket_ceiling_pct)::INTEGER AS basket_ceiling_pct,
       round(bk.basket_contrast)::INTEGER AS basket_contrast,
       round(bk.basket_retention, 2) AS basket_retention,
       round(bk.basket_position, 2) AS basket_position,
       -- Rank 1 to 5: the median position in five equal bands from floor to
       -- ceiling, below the floor counting as 1 and beyond the ceiling as 5.
       CASE WHEN bk.basket_position IS NOT NULL
            THEN least(5, greatest(1, floor(bk.basket_position * 5) + 1))::INTEGER END AS rank,
       w.* EXCLUDE (plot)
FROM pinfo pi
LEFT JOIN bk USING (plot)
LEFT JOIN lr USING (plot)
LEFT JOIN w USING (plot)
ORDER BY pi.plot

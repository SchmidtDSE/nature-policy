-- The gains ledger's values, the LEDGER token, after the GLAM ledger of the Wallacea
-- project. One row per item (plot or conservation action), netting group and
-- status, with its area and its value over the crediting period in regional
-- micro PDF·yr and global nano PDF·yr. Both sides use GLAM 1.0 marginal
-- occupation factors, so losses and gains follow one convention.
--
-- Plots (the PLOTS token) are losses: area × CF(class) × the crediting period, with
-- the class from the GLAM tab's rule (the GLAM_CLASS token). Actions (the ACTIONS token,
-- attributes in the LEDGER_ATTRS token) are gains:
--   restoration avoids area × CF(class_before) × (T − t/2), or T²/(2t) when
--     T < t, with linear recovery over t years: {{GLAM_RECOVERY}}, or when 0
--     GLAM's ratio of transformation to occupation factors;
--   a change of management gains area × (CF(class_before) − CF(class_after)) × T;
--   protection avoids p × area × CF(converted_to) × T, where p is the evidenced
--     probability of conversion or a stand-in: the share of the area whose
--     GLOBIO 4 mean species abundance falls by more than 0.05 from 2015 to 2050
--     under {{LEDGER_SCENARIO}} (none gives 0).
-- T is {{LEDGER_PERIOD}} years.
--
-- Admission ({{LEDGER_ADMIT}}) follows the Biodiversity Credit Alliance's
-- definition of a credit by default (evidence_commitment): restoration and
-- management need evidence of the change and a commitment at least as long as
-- the crediting period; protection needs an evidenced probability of conversion
-- as well, and is otherwise stewardship, reported beside the ledger.
-- "evidence" drops the commitment test and "all" admits every gain.
--
-- Ecosystem type is the most common natural class of the Lumbierres et al.
-- (2022) habitat map in the H3 cell of resolution {{LEDGER_ECORES}} around each
-- cell, leaving out arable, urban and artificial aquatic land, so a farm takes
-- the type of the land around it. Losses and gains are netted within one
-- ecosystem type in one ecoregion, or within the ecoregion ({{LEDGER_NETTING}}).
WITH p AS MATERIALIZED (
  SELECT h0, h8, h10, grp AS item FROM ({{PLOTS}})
  UNION ALL
  SELECT h0, h8, h10, grp AS item FROM ({{ACTIONS}})
),
la AS ({{LEDGER_ATTRS}}),
fc AS ({{GLAM_CLASS}}),
items AS (
  SELECT la.*,
    CASE la.kind WHEN 'farm' THEN fc.class WHEN 'protection' THEN la.converted_to ELSE la.class_before END AS class_a,
    CASE WHEN la.kind = 'management' THEN la.class_after END AS class_b
  FROM la LEFT JOIN fc ON fc.plot = la.item
),
-- Each cell carries its share of the item's own area, as the GLAM tab uses
-- the plot's area, so cells of about 1.5 ha do not misstate small plots.
cells AS MATERIALIZED (
  SELECT p.h0, p.h8, p.h10, i.* EXCLUDE (ha),
    h3_cell_area(p.h10, 'm^2') / sum(h3_cell_area(p.h10, 'm^2')) OVER (PARTITION BY p.item) * i.ha * 1e4 AS m2,
    h3_cell_to_parent(p.h10, {{LEDGER_ECORES}}) AS hood
  FROM p JOIN items i USING (item)
),
eco AS (
  SELECT e.h0, e.h8, any_value(e.ECO_NAME) AS ecoregion
  FROM read_parquet('s3://public-ecoregion/ecoregion/hex/h0=*/data_0.parquet', hive_partitioning = true) e
  SEMI JOIN cells USING (h0, h8)
  WHERE {{H0}}
  GROUP BY ALL
),
hab AS (
  SELECT h3_cell_to_parent(h.h9, {{LEDGER_ECORES}}) AS hood,
    CASE WHEN h.habitat_class IN (100, 110, 120) THEN 'Forest'
         WHEN h.habitat_class = 70 THEN 'Savanna'
         WHEN h.habitat_class IN (20, 60) THEN 'Shrubland and desert'
         WHEN h.habitat_class = 30 THEN 'Grassland'
         WHEN h.habitat_class = 80 THEN 'Wetland' END AS ecosystem,
    sum(h.frac) AS w
  FROM read_parquet('s3://public-iucn/lumbierres-habitat-2021/fractions/hex/h0=*/data_0.parquet', hive_partitioning = true) h
  WHERE {{H0}} AND h3_cell_to_parent(h.h9, {{LEDGER_ECORES}}) IN (SELECT DISTINCT hood FROM cells)
    AND h.habitat_class IN (20, 30, 60, 70, 80, 100, 110, 120)
  GROUP BY ALL
),
etype AS (SELECT hood, arg_max(ecosystem, w) AS ecosystem FROM hab GROUP BY hood),
cf AS (
  SELECT lower(strip_accents(trim(eco_name))) AS key, habitat, CF_occ_mar_reg, CF_occ_mar_glo, CF_tra_mar_reg, quality_reg
  FROM {{GLAM_CF}}
),
classes AS (SELECT DISTINCT habitat FROM cf),
prot AS (SELECT DISTINCT h0, h8 FROM cells WHERE kind = 'protection'),
msa AS (
  SELECT a.h0, a.h8, a.msa - b.msa > 0.05 AS falls
  FROM (SELECT m.h0, m.h8, m.msa
        FROM read_parquet('s3://public-globio/globio-msa-2015-overall/hex/h0=*/data_0.parquet', hive_partitioning = true) m
        SEMI JOIN prot USING (h0, h8)
        WHERE {{H0}} AND '{{LEDGER_SCENARIO}}' <> 'none') a
  -- With no scenario the path still names a file, but the filter above leaves nothing to join.
  JOIN (SELECT m.h0, m.h8, m.msa
        FROM read_parquet('s3://public-globio/globio-msa-' || replace('{{LEDGER_SCENARIO}}', 'none', 'ssp3rcp60') || '-2050-overall/hex/h0=*/data_0.parquet', hive_partitioning = true) m
        SEMI JOIN prot USING (h0, h8)
        WHERE {{H0}} AND '{{LEDGER_SCENARIO}}' <> 'none') b
    ON b.h0 = a.h0 AND b.h8 = a.h8
),
standin AS (
  SELECT c.item, coalesce(sum(c.m2) FILTER (WHERE m.falls), 0) / sum(c.m2) AS p
  FROM cells c LEFT JOIN msa m ON m.h0 = c.h0 AND m.h8 = c.h8
  WHERE c.kind = 'protection' GROUP BY c.item
),
iplc AS (
  SELECT DISTINCT l.h10
  FROM read_parquet('s3://public-indigenous/landmark/iplc-poly/hex/h0=*/data_0.parquet', hive_partitioning = true) l
  WHERE {{H0}} AND l.h10 IN (SELECT h10 FROM cells)
),
indicative AS (
  SELECT DISTINCT l.h8
  FROM read_parquet('s3://public-indigenous/landmark/indicative-poly/hex/h0=*/data_0.parquet', hive_partitioning = true) l
  WHERE {{H0}} AND l.h8 IN (SELECT h8 FROM cells)
),
v AS (
  SELECT c.*, e.ecoregion, coalesce(t.ecosystem, 'Unknown') AS ecosystem,
    fa.CF_occ_mar_reg AS a_reg, fa.CF_occ_mar_glo AS a_glo, fb.CF_occ_mar_reg AS b_reg, fb.CF_occ_mar_glo AS b_glo,
    CASE WHEN {{GLAM_RECOVERY}} = 0 THEN fa.CF_tra_mar_reg / nullif(fa.CF_occ_mar_reg, 0) ELSE {{GLAM_RECOVERY}} END AS t,
    coalesce(fa.quality_reg <> 'original', false) OR coalesce(fb.quality_reg <> 'original', false) AS proxy,
    fa.habitat IS NOT NULL AND (c.kind <> 'management' OR fb.habitat IS NOT NULL) AS matched,
    CASE WHEN c.conversion_probability BETWEEN 0 AND 1 THEN c.conversion_probability END AS p_evidenced,
    coalesce(s.p, 0) AS p_standin,
    c.h10 IN (SELECT h10 FROM iplc) AS on_iplc,
    c.h8 IN (SELECT h8 FROM indicative) AS on_indicative
  FROM cells c
  LEFT JOIN eco e ON e.h0 = c.h0 AND e.h8 = c.h8
  LEFT JOIN etype t ON t.hood = c.hood
  LEFT JOIN cf fa ON fa.key = lower(strip_accents(trim(e.ecoregion))) AND fa.habitat = c.class_a
  LEFT JOIN cf fb ON fb.key = lower(strip_accents(trim(e.ecoregion))) AND fb.habitat = c.class_b
  LEFT JOIN standin s ON s.item = c.item
),
r AS (
  SELECT *,
    kind IN ('farm', 'restoration', 'management', 'protection') AS known_kind,
    class_a IN (SELECT habitat FROM classes) AND (kind <> 'management' OR class_b IN (SELECT habitat FROM classes)) AS known_class,
    evidence AND (kind <> 'protection' OR p_evidenced IS NOT NULL) AS evidenced,
    '{{LEDGER_ADMIT}}' <> 'evidence_commitment' OR coalesce(commitment_years, 0) >= {{LEDGER_PERIOD}} AS committed
  FROM v
),
w AS (
  SELECT *,
    CASE WHEN NOT known_kind OR NOT known_class THEN 0
         ELSE CASE kind
           WHEN 'farm' THEN {{LEDGER_PERIOD}}
           WHEN 'restoration' THEN CASE WHEN {{LEDGER_PERIOD}} >= t THEN {{LEDGER_PERIOD}} - t / 2 ELSE {{LEDGER_PERIOD}} * {{LEDGER_PERIOD}} / (2 * t) END
           WHEN 'management' THEN {{LEDGER_PERIOD}}
           WHEN 'protection' THEN coalesce(p_evidenced, p_standin) * {{LEDGER_PERIOD}} END
    END AS factor_years,
    CASE
      WHEN kind = 'farm' THEN 'Loss'
      WHEN NOT known_kind OR NOT known_class THEN 'Not admitted'
      WHEN '{{LEDGER_ADMIT}}' = 'all' OR (evidenced AND committed) THEN 'Admitted gain'
      WHEN kind = 'protection' THEN 'Stewardship'
      ELSE 'Not admitted' END AS status,
    CASE
      WHEN NOT known_kind THEN 'Action type not recognised: use restoration, management or protection'
      WHEN NOT known_class THEN CASE kind
        WHEN 'farm' THEN 'Land use class not recognised'
        WHEN 'management' THEN 'class_before or class_after missing or not a GLAM class'
        WHEN 'protection' THEN 'converted_to missing or not a GLAM class'
        ELSE 'class_before missing or not a GLAM class' END
      WHEN kind = 'farm' THEN NULL
      WHEN '{{LEDGER_ADMIT}}' = 'all' AND kind = 'protection' AND p_evidenced IS NULL THEN 'Admitted with the stand-in probability of conversion'
      WHEN '{{LEDGER_ADMIT}}' = 'all' OR (evidenced AND committed) THEN NULL
      WHEN kind = 'protection' AND p_evidenced IS NULL THEN CASE WHEN '{{LEDGER_SCENARIO}}' = 'none'
        THEN 'No evidenced probability of conversion and no stand-in scenario'
        ELSE 'No evidenced probability of conversion; valued with the GLOBIO stand-in' END
      WHEN NOT evidenced THEN 'No evidence of the change'
      WHEN NOT committed THEN 'Commitment shorter than the crediting period'
    END AS reason
  FROM r
)
SELECT item, kind, coalesce(ecoregion, 'Outside the ecoregion map') AS ecoregion, ecosystem,
  CASE WHEN '{{LEDGER_NETTING}}' = 'ecoregion' THEN coalesce(ecoregion, 'Outside the ecoregion map')
       ELSE coalesce(ecoregion, 'Outside the ecoregion map') || ' · ' || ecosystem END AS net_group,
  status, any_value(reason) AS reason,
  replace(any_value(class_a), '_', ' ') AS class_a, replace(any_value(class_b), '_', ' ') AS class_b,
  sum(m2) / 1e4 AS ha,
  coalesce(sum(m2 * factor_years * CASE WHEN kind = 'management' THEN a_reg - b_reg ELSE a_reg END), 0) * 1e6 AS value_reg,
  coalesce(sum(m2 * factor_years * CASE WHEN kind = 'management' THEN a_glo - b_glo ELSE a_glo END), 0) * 1e9 AS value_glo,
  coalesce(sum(m2) FILTER (WHERE matched), 0) / 1e4 AS matched_ha,
  coalesce(sum(m2) FILTER (WHERE proxy), 0) / 1e4 AS proxy_ha,
  CASE WHEN any_value(kind) = 'protection' THEN coalesce(any_value(p_evidenced), any_value(p_standin)) END AS p,
  bool_or(on_iplc) AS on_iplc, bool_or(on_indicative) AS on_indicative, bool_or(consent) AS consent
FROM w
GROUP BY item, kind, ecoregion, ecosystem, status

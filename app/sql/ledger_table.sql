-- One row per plot and conservation action: its status in the gains ledger,
-- its value and its flags, with the ledger's totals as window columns for the
-- number cards. See ledger_plots.sql. The shortfall is summed over netting
-- groups, never netted across them; global losses and gains are never netted.
WITH l AS MATERIALIZED ({{LEDGER}}),
g AS (
  SELECT net_group,
    coalesce(sum(value_reg) FILTER (WHERE status = 'Loss'), 0) AS loss,
    coalesce(sum(value_reg) FILTER (WHERE status = 'Admitted gain'), 0) AS gain
  FROM l GROUP BY net_group
),
t AS (
  SELECT sum(loss) AS total_loss, sum(gain) AS total_gain,
    sum(greatest(loss - gain, 0)) AS total_shortfall,
    count(*) FILTER (WHERE loss > gain) AS total_short_groups
  FROM g
),
i AS (
  SELECT item, any_value(kind) AS kind,
    arg_max(ecoregion, ha) AS ecoregion, arg_max(ecosystem, ha) AS ecosystem,
    string_agg(DISTINCT net_group, '; ' ORDER BY net_group) AS net_groups,
    any_value(status) AS status, any_value(reason) AS reason,
    any_value(class_a) AS class_a, any_value(class_b) AS class_b,
    round(sum(ha), 2) AS ha,
    round(sum(value_reg), 3) AS value_reg, round(sum(value_glo), 4) AS value_glo,
    round(any_value(p), 3) AS p,
    CASE WHEN bool_or(on_iplc) THEN 'Documented' WHEN bool_or(on_indicative) THEN 'Indicative' END AS community_land,
    bool_or(consent) AS consent
  FROM l GROUP BY item
)
SELECT i.item AS plot,
  CASE i.kind WHEN 'farm' THEN 'Plot' ELSE upper(i.kind[1]) || i.kind[2:] END AS kind,
  i.ecoregion, i.ecosystem, i.net_groups, i.status,
  CASE i.status WHEN 'Loss' THEN 1 WHEN 'Admitted gain' THEN 2 WHEN 'Stewardship' THEN 3 ELSE 4 END AS status_code,
  i.reason, i.class_a, i.class_b, i.ha, i.value_reg, i.value_glo, i.p, i.community_land,
  CASE WHEN i.community_land IS NULL THEN NULL WHEN i.consent THEN 'Documented' ELSE 'Not documented' END AS consent,
  round(t.total_loss, 2) AS total_loss, round(t.total_gain, 2) AS total_gain,
  round(t.total_shortfall, 2) AS total_shortfall, t.total_short_groups,
  round((SELECT coalesce(sum(value_reg), 0) FROM l WHERE status = 'Stewardship'), 2) AS total_stewardship,
  round((SELECT coalesce(sum(value_glo), 0) FROM l WHERE status = 'Loss'), 3) AS total_loss_glo,
  round((SELECT coalesce(sum(value_glo), 0) FROM l WHERE status = 'Admitted gain'), 3) AS total_gain_glo,
  count(*) FILTER (WHERE i.community_land IS NOT NULL AND NOT coalesce(i.consent, false)) OVER () AS total_community_unconsented
FROM i CROSS JOIN t
ORDER BY CASE i.kind WHEN 'farm' THEN 0 ELSE 1 END, i.item

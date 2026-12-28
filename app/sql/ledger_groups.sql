-- The gains ledger by netting group, in regional micro PDF·yr over the
-- crediting period. See ledger_plots.sql. A group's shortfall is the loss its
-- admitted gains leave uncovered; a surplus in one group never covers another.
-- Gains not admitted and stewardship are shown beside the ledger.
WITH l AS MATERIALIZED ({{LEDGER}})
SELECT net_group AS grp, any_value(ecoregion) AS ecoregion,
  string_agg(DISTINCT ecosystem, ', ' ORDER BY ecosystem) AS ecosystems,
  round(coalesce(sum(value_reg) FILTER (WHERE status = 'Loss'), 0), 2) AS loss,
  round(coalesce(sum(value_reg) FILTER (WHERE status = 'Admitted gain'), 0), 2) AS gain,
  round(coalesce(sum(value_reg) FILTER (WHERE status = 'Admitted gain'), 0) - coalesce(sum(value_reg) FILTER (WHERE status = 'Loss'), 0), 2) AS net,
  round(greatest(coalesce(sum(value_reg) FILTER (WHERE status = 'Loss'), 0) - coalesce(sum(value_reg) FILTER (WHERE status = 'Admitted gain'), 0), 0), 2) AS shortfall,
  round(coalesce(sum(value_reg) FILTER (WHERE status = 'Not admitted'), 0), 2) AS not_admitted,
  round(coalesce(sum(value_reg) FILTER (WHERE status = 'Stewardship'), 0), 2) AS stewardship,
  round(coalesce(sum(value_glo) FILTER (WHERE status = 'Loss'), 0), 3) AS loss_glo,
  round(coalesce(sum(value_glo) FILTER (WHERE status = 'Admitted gain'), 0), 3) AS gain_glo
FROM l
GROUP BY net_group
ORDER BY loss DESC, gain DESC

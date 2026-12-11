SELECT *,
       sum(carbon_t) OVER () AS total_carbon_t,
       sum(carbon_on_loss_t) OVER () AS total_carbon_on_loss_t,
       round(sum(carbon_on_loss_t) FILTER (WHERE tonnes IS NOT NULL) OVER () * 44 / 12 * 1000 / {{AMORT}}
             / nullif(sum(tonnes) OVER (), 0), 1) AS total_co2_kg_per_t
FROM ({{CARBON}})
ORDER BY carbon_on_loss_t DESC, plot

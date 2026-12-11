SELECT *,
       sum(carbon_t) OVER () AS total_carbon_t,
       sum(carbon_on_loss_t) OVER () AS total_carbon_on_loss_t
FROM ({{CARBON}})
ORDER BY carbon_on_loss_t DESC, plot

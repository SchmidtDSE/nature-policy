SELECT *,
       count(*) FILTER (WHERE status = 'Scored') OVER () AS total_scored,
       count(*) OVER () AS total_plots,
       median(basket_floor_pct) OVER () AS total_median_floor_pct,
       count(*) FILTER (WHERE basket_floor_pct > 50) OVER () AS total_above_floor_median
FROM ({{WALLACEA}})
ORDER BY plot

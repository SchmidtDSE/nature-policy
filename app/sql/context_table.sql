SELECT *,
       count(*) FILTER (WHERE protected_area <> '') OVER () AS plots_pa,
       count(*) FILTER (WHERE community_land <> '') OVER () AS plots_lm
FROM ({{CONTEXT}})
ORDER BY flags DESC, plot

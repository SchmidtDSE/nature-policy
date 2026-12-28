-- Each plot's GLAM 1.0 land use class, the GLAM_CLASS token, shared by the GLAM tab
-- and the gains ledger: the Land use class setting, or by commodity.
SELECT plot, commodity, polygon_ha, tonnes,
       CASE WHEN '{{CLASS}}' <> 'auto' THEN '{{CLASS}}'
            ELSE CASE lower(coalesce(commodity, ''))
                   WHEN 'oil palm' THEN 'Plantation_Intense'
                   WHEN 'rubber' THEN 'Plantation_Intense'
                   WHEN 'cocoa' THEN 'Plantation_Light'
                   WHEN 'coffee' THEN 'Plantation_Light'
                   WHEN 'soy' THEN 'Cropland_Intense'
                   WHEN 'cattle' THEN 'Pasture_Intense'
                   WHEN 'wood' THEN 'Managed_forest_Light'
                   ELSE 'Cropland_Light' END
       END AS class
FROM ({{PLOT_ATTRS}})

# El Kantara — Field Operations

This branch adds a field-first interface to the existing QGIS2Web/OpenLayers map.

## Building identity and source-data preservation

- All 6,540 source features are retained, including records with null source attributes.
- Original attributes `ID_Batie`, `ID_Quartie`, and `ID_Rue` are read as-is and are never overwritten or normalized.
- `ID_Batie` is **not unique** and is not used as a database primary key.
- A separate runtime key is generated from the stable feature order: `elkantara:batie_1:00000` etc. It is stored only in Supabase as `building_key`; it is not written into or substituted for `ID_Batie`.
- Because this key depends on feature order, do not reorder or insert/remove features in `layers/Batie_1.js` after field work begins without a migration plan.

## Included
- Fixed, high-contrast **تحديد موقعي** control using browser geolocation.
- Building selection from the existing clustered building layer.
- Central installation status read/write through Supabase.
- Green symbology for buildings whose plate installation is recorded.
- Public read access; authenticated contractor/admin write access.
- SQL audit trail for status changes.

## Hidden-street spatial field workflow

- `resources/streets/Rue.geojson` is loaded as WGS84/CRS84 GeoJSON for spatial selection only. Street geometries are not rendered on the map and are not exposed in the layer switcher.
- A worker selects a street by clicking near its location on the map. The nearest street geometry within a 35 m click tolerance is selected; the map then shows the building entrance plates in that street's working area.
- The selected set is the union of (a) points whose composite `ID_Quartie + ID_Rue` matches the selected street and (b) all loaded points within 25 ground metres of its geometry. `ID_Rue` alone is never treated as unique.
- Spatial proximity is only a candidate inclusion rule. Original IDs and attributes are never changed; the worker visually decides which nearby entrance plates belong to the selected street. The feature popup identifies exact ID matches separately from proximity-only candidates.
- Proximity is calculated using Web Mercator coordinates with local latitude scale correction; no external projection definition is required.
- The building-point source remains viewport-loaded and clustered. Only matching and nearby points are styled and selectable; cluster positions are recalculated from filtered members.
- The **لوحات غير مرتبطة بشارع** mode exposes points without a valid matching street feature, including missing/zero IDs and points whose street pair has no usable line geometry. These records remain available even if they are not within 25 m of the selected street.
- Street progress reports only currently loaded points in the viewport, not a complete street-wide denominator. The global installed count remains independent and covers all 6,540 features.
- If street GeoJSON loading fails, the interface falls back to showing all building points. It must never leave the map empty or hide points because street data is unavailable.
- Do not edit source point ordering or regenerate `building_key` values after field work begins without a migration mapping.

## Deployment requirements

1. Create a Supabase project.
2. Run `supabase/schema.sql` in its SQL Editor.
3. Create the first user in Supabase Authentication.
4. Insert that user's UUID into `public.profiles` with role `admin` using the example at the end of the schema.
5. Create contractor users in Authentication, then add their UUIDs to `public.profiles` with role `contractor`.
6. Copy the project URL and the **anon/publishable key** into `resources/field-config.js`. Never use a service_role/secret key in this public repository.
7. Enable GitHub Pages from the repository's `main` branch / root after merging this branch.

## Important scope boundary

This integration does not create users from the browser. Supabase Auth admin operations require a trusted server/Edge Function; a service-role key must never be shipped to GitHub Pages. For now, the administrator creates accounts in the Supabase Dashboard.

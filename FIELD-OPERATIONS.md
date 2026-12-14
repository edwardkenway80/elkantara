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

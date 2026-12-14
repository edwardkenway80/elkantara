# El Kantara — Field Operations

This branch adds a field-first interface to the existing QGIS2Web/OpenLayers map.

## Included
- Fixed, high-contrast **تحديد موقعي** control using browser geolocation.
- Large touch controls for field use.
- Building selection from the existing clustered building layer.
- Central installation status read/write through Supabase.
- Green symbology for buildings whose plate installation is recorded.
- Public read access; authenticated contractor/admin write access.
- SQL audit trail for status changes.

## Deployment requirements
The GitHub Pages site is static. Central persistence and authentication require a Supabase project.

1. Create a Supabase project.
2. Run `supabase/schema.sql` in its SQL Editor.
3. Create the first user in Supabase Authentication.
4. Insert/promote that user in `public.profiles` as `admin` using the SQL comments at the end of the schema.
5. Create contractor users in Authentication, then add their UUIDs to `public.profiles` with role `contractor`.
6. Copy the project URL and the **anon/publishable key** into `resources/field-config.js`. Never use a service_role/secret key in this public repository.
7. Enable GitHub Pages from the repository's `main` branch / root after merging this branch.

## Important scope boundary
This first integration does not create users from the browser. Supabase Auth admin operations require a trusted server/Edge Function; a service-role key must never be shipped to GitHub Pages. For now, the administrator creates accounts in the Supabase Dashboard. The next secure increment can add an Edge Function for user provisioning and an admin panel for importing/editing buildings and managing thematic layers.

## Data integrity
Building IDs are read from the existing `ID_Batie` attribute. No original building geometry or attributes are modified. The central table stores only installation status and audit metadata. Building geometries remain in the existing public map files.

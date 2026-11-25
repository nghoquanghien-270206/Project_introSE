# SQL Migration File Names

Use `YYYYMMDDHHMMSS_description.sql` with a unique UTC timestamp and a short lowercase description in snake_case.

Example: `20261116093000_create_tutor_profiles.sql`.

Migrations run in timestamp order. A migration that references a table must come after the migration that creates it. See the [PA3 migration workflow](../../README.md#5-pa3-sql-migration-workflow) for ownership and local replay.

PR22 is held for shared X1 consolidation per Hiển's review. Its standalone replay is documented in [Tuition database verification](TUITION_DATABASE_VERIFICATION.md); the agreed Insurance references, private-address release boundary and pending X1/X2 checks are in the [Tuition–Insurance integration contract](TUITION_INSURANCE_INTEGRATION.md). These documents do not authorize deployment to the shared Supabase database.

For the four-part X1 handoff requested before 27/11, see [Võ's schema handoff](TUITION_X1_HANDOFF.md): final tables/columns, keys, shared status codes and PA4 Storage/X4/X5 requirements.

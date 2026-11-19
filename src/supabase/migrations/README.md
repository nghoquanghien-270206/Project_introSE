# SQL Migration File Names

Use `YYYYMMDDHHMMSS_description.sql` with a unique UTC timestamp and a short lowercase description in snake_case.

Example: `20261116093000_create_tutor_profiles.sql`.

Migrations run in timestamp order. A migration that references a table must come after the migration that creates it. See the [PA3 migration workflow](../../README.md#5-pa3-sql-migration-workflow) for ownership and local replay.

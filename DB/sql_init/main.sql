DO $$ BEGIN raise notice 'Clear whole public schema (will delete everything, even things not created by this script).'; END $$;
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA IF NOT EXISTS public;
DO $$ BEGIN raise notice 'Clear whole public schema (will delete everything, even things not created by this script) done.'; END $$;

DO $$ BEGIN raise notice 'Enable the pg_cron extension.'; END $$;
DROP EXTENSION IF EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $$ BEGIN raise notice 'Enable the pg_cron extension done.'; END $$;

DO $$ BEGIN raise notice 'Enable PL/pgSQL Debugger API.'; END $$;
DROP SCHEMA IF EXISTS debugger CASCADE;
CREATE SCHEMA IF NOT EXISTS debugger;
CREATE EXTENSION IF NOT EXISTS pldbgapi SCHEMA debugger;
DO $$ BEGIN raise notice 'Enable PL/pgSQL Debugger API done.'; END $$;

DO $$ BEGIN raise notice 'Enable btree_gist for reservation overlap exclusion.'; END $$;
CREATE EXTENSION IF NOT EXISTS btree_gist;
DO $$ BEGIN raise notice 'Enable btree_gist done.'; END $$;


DO $$ BEGIN raise notice 'Define all table structures.'; END $$;
\ir user/table.sql
\ir charger/table.sql
\ir reservation/table.sql
\ir session/table.sql
\ir generation/table.sql
DO $$ BEGIN raise notice 'Define all table structures done.'; END $$;


DO $$ BEGIN raise notice 'Insert initial global settings and utility functions.'; END $$;
\ir session/functions.sql
DO $$ BEGIN raise notice 'Insert initial global settings and utility functions done.'; END $$;


DO $$ BEGIN raise notice 'Additional utility components.'; END $$;
\ir session/cron.sql
DO $$ BEGIN raise notice 'Additional utility components done.'; END $$;


DO $$ BEGIN raise notice 'Insert initial data.'; END $$;
\ir charger/data.sql
DO $$ BEGIN raise notice 'Insert initial data done.'; END $$;
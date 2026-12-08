-- READ-ONLY. Run this in Supabase → SQL Editor to see what your database currently contains.
-- It changes nothing. Useful before (and after) running the migrations.

-- 1. Tables and columns
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

-- 2. Foreign keys and their delete behaviour
select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where contype = 'f' and connamespace = 'public'::regnamespace
order by 1, 2;

-- 3. Check constraints
select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition, convalidated
from pg_constraint
where contype = 'c' and connamespace = 'public'::regnamespace
order by 1, 2;

-- 4. Row Level Security status
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
order by 1;

-- 5. Policies
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by tablename, policyname;

-- 6. Views and functions
select table_name as view_name from information_schema.views where table_schema = 'public' order by 1;
select p.proname as function_name, pg_get_function_arguments(p.oid) as args
from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1;

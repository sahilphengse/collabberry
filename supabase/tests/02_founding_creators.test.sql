begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
truncate brands, creators, profiles, waitlist cascade;  -- ignore seeded rows; rolled back at the end
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'Second@test.dev'), ('00000000-0000-0000-0000-0000000000f2', 'fresh@test.dev'),
  ('00000000-0000-0000-0000-0000000000f3', 'brandy@test.dev');
insert into profiles (id, role) select id, 'creator' from auth.users where id::text like '%0000f_';

-- a CSV import: one statement, several rows, in signup order
insert into waitlist (email, role) values ('first@test.dev', 'creator'), ('brandy@test.dev', 'brand'), ('second@test.dev', 'creator');
select results_eq($$select email, creator_number from waitlist order by creator_number nulls last$$, $$values ('first@test.dev', 1), ('second@test.dev', 2), ('brandy@test.dev', null)$$, 'waitlisted creators are numbered in order, brands are not');
insert into waitlist (email, role) values ('first@test.dev', 'creator') on conflict do nothing;

insert into creators (user_id, display_name, handle) values ('00000000-0000-0000-0000-0000000000f2', 'Fresh', 'fresh');
select is((select number from creators where handle = 'fresh'), 3, 'a new creator gets the next number, with no gap from the duplicate signup');
insert into creators (user_id, display_name, handle) values ('00000000-0000-0000-0000-0000000000f1', 'Second', 'second');
select is((select number from creators where handle = 'second'), 2, 'someone from the waitlist gets the number reserved for them');
insert into creators (user_id, display_name, handle, number) values ('00000000-0000-0000-0000-0000000000f3', 'Brandy', 'brandy', 1);
select is((select number from creators where handle = 'brandy'), 4, 'nobody can choose a number');
insert into waitlist (email, role) values ('fresh@test.dev', 'creator');
select is((select creator_number from waitlist where email = 'fresh@test.dev'), null, 'an existing creator does not use up a second number');

select is(has_column_privilege('anon', 'public.waitlist', 'creator_number', 'insert'), false, 'visitors cannot set a waitlist number');
select is(has_column_privilege('authenticated', 'public.creators', 'number', 'insert'), false, 'creators cannot insert a number');
select is(has_column_privilege('authenticated', 'public.creators', 'number', 'update'), false, 'creators cannot change their number');
select is(has_column_privilege('authenticated', 'public.creators', 'invited_by', 'insert'), false, 'creators cannot claim an inviter');
select is(has_column_privilege('authenticated', 'public.creators', 'invited_by', 'update'), false, 'creators cannot change their inviter');
select is(has_column_privilege('authenticated', 'public.creators', 'invited_by', 'select'), false, 'creators cannot see who invited others');
set local role anon;
select lives_ok($$insert into waitlist (email, role) values ('visitor@test.dev', 'creator')$$, 'a visitor can still join');
reset role;

select * from finish();
rollback;

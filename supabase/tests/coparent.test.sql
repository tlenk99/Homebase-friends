-- Run by coparent.test.sh. Each check runs as a signed-in person (or not) with only what the app's own key allows.
create schema t;
create table t.results (id serial, name text, ok boolean, info text);
create table t.people (k text primary key, id uuid);
create function t.uid(p text) returns uuid language sql stable as $$ select id from t.people where k = p $$;

/** Run some SQL as someone ('' = signed out) and give its one answer as text, or 'ERR <code> <message>'. */
create function t.as(p text, q text) returns text language plpgsql as $$
declare r text; n int;
begin
  perform set_config('request.jwt.claims', case when p in ('', 'server') then '' else jsonb_build_object('sub', t.uid(p))::text end, true);
  begin
    execute 'set local role ' || case when p = '' then 'anon' when p = 'server' then 'service_role' else 'authenticated' end;
    if q ~* '^\s*(select|with)' then execute q into r; else execute q; get diagnostics n = row_count; r := n::text; end if;
  exception when others then r := 'ERR ' || sqlstate || ' ' || sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return r;
end $$;
create function t.note(n text, ok boolean, info text) returns void language sql as $$ insert into t.results (name, ok, info) values (n, coalesce(ok, false), info) $$;
create function t.yes(p text, n text, q text) returns void language plpgsql as $$ declare r text := t.as(p, q); begin perform t.note(p || ' can ' || n, r is null or r not like 'ERR%', r); end $$;
-- the pattern at the end keeps a typing mistake in a test from passing as a refusal
create function t.no(p text, n text, q text, why text default '') returns void language plpgsql as $$ declare r text := t.as(p, q); begin perform t.note(p || ' can''t ' || n, r like 'ERR%' and position(why in r) > 0 and r !~ '^ERR (42601|42703|42883|42P)', r); end $$;
create function t.eq(p text, n text, q text, want text) returns void language plpgsql as $$ declare r text := t.as(p, q); begin perform t.note(p || ': ' || n, r is not distinct from want, 'got ' || coalesce(r, 'null') || ', wanted ' || coalesce(want, 'null')); end $$;
/** What is really in the table, whoever may see it. */
create function t.is(n text, q text, want text) returns void language plpgsql as $$ declare r text; begin execute q into r; perform t.note(n, r is not distinct from want, 'got ' || coalesce(r, 'null') || ', wanted ' || coalesce(want, 'null')); end $$;
create function t.row(p text) returns jsonb language sql stable as $$ select data from public.docs where path = p and household = (select household from public.members where user_id = t.uid('A')) $$;
create function t.set(p text, d text) returns text language sql immutable as $$ select format('select doc_set(%L, %L)', p, d) $$;
create function t.upd(p text, d text) returns text language sql immutable as $$ select format('select doc_update(%L, %L)', p, d) $$;
create function t.del(p text) returns text language sql immutable as $$ select format('select doc_delete(%L)', p) $$;

\o /dev/null
insert into t.people select k, gen_random_uuid() from unnest(array['A', 'B', 'out', 'third', 'late', 'kid', 'kid2', 'ca', 'cb', 'cc', 'ce']) k;
insert into t.people values ('host', '00000000-0000-0000-0000-0000000000f1'), ('sam', '00000000-0000-0000-0000-0000000000f2');
insert into auth.users (id, email) select id, k || '@example.com' from t.people where k not in ('kid', 'kid2', 'host', 'sam');
insert into public.site_admins select t.uid('host') on conflict do nothing;
select vault.create_secret('https://x.test/functions/v1/notify', 'notify_url');

-- ===== a normal home works as before =====
select t.is('normal home kept its kind', $$ select mode || role || coalesce(side, '-') from households h join members m on m.household = h.id where m.name = 'Sam' $$, 'homeparent-');
select t.yes('sam', 'write a note', t.set('notes/1', '{"text":"hi","by":"x"}'));
select t.eq('sam', 'the note is as written', $$ select data::text from docs where path = 'notes/1' $$, '{"by": "x", "text": "hi"}');
select t.yes('sam', 'even use a co-parenting name', t.set('cp_messages/1', '{"text":"hi","at":"mine"}'));
select t.yes('host', 'change it', t.upd('cp_messages/1', '{"text":"ho"}'));
select t.yes('host', 'delete it', t.del('cp_messages/1'));
select t.yes('sam', 'write a private row', format('select doc_set(%L, %L)', 'data/users/' || t.uid('sam') || '/x/1', '{}'));
select t.eq('host', 'cannot see that row', $$ select count(*) from docs where path like 'data/users/%' $$, '0');
select t.yes('sam', 'rename the home', $$ update households set name = 'New' where id = my_household() $$);
select t.no('sam', 'change what kind of home it is', $$ update households set mode = 'coparent' where id = my_household() $$, 'permission denied');
select t.no('sam', 'change their role', $$ update members set role = 'kid', kid_id = 'x' where user_id = auth.uid() $$, 'permission denied');
select t.yes('sam', 'make a reset code for a partner', format('select make_reset_code(%L)', t.uid('host')));
select t.yes('sam', 'use calendar links', 'select cal from my_tokens()');
select t.no('sam', 'answer requests', $$ select cp_answer('x', true) $$, 'Only a parent');
select t.no('sam', 'make a kid code', $$ select make_kid_code('x') $$, 'Only a parent');
select t.yes('sam', 'add a photo to the home', $$ insert into storage.objects (bucket_id, name) values ('photos', my_household() || '/people/00000000-0000-0000-0000-0000000000f1-1.jpg') $$);
select t.eq('host', 'can delete that photo', $$ delete from storage.objects where bucket_id = 'photos' $$, '1');
create table t.code as select t.as('sam', 'select make_join_code()') c;
select t.yes('late', 'join a normal home', format('select join_home(%L, %L)', (select c from t.code), 'Late'));
select t.is('a normal join has no side', $$ select role || coalesce(side, '-') from members where user_id = t.uid('late') $$, 'parent-');
select t.yes('late', 'leave a normal home', 'select leave_home()');
select t.is('the normal home is still there', $$ select count(*)::text from members where household = '00000000-0000-0000-0000-00000000aaaa' $$, '2');

-- ===== starting and joining =====
select t.no('', 'start a home', $$ select create_coparent_home('H', 'Alex', 'Jordan', 'America/Denver') $$, 'permission denied');
update site_settings set allow_new_homes = false;
select t.no('A', 'start one while new homes are off', $$ select create_coparent_home('H', 'Alex', 'Jordan', 'America/Denver') $$, 'turned off');
update site_settings set allow_new_homes = true, max_homes = 1;
select t.no('A', 'start one when full', $$ select create_coparent_home('H', 'Alex', 'Jordan', 'America/Denver') $$, 'full');
update site_settings set max_homes = 25;
select t.yes('A', 'start a home', $$ select create_coparent_home('H', 'Alex', 'Jordan', 'America/Denver') $$);
select t.no('A', 'start a second', $$ select create_coparent_home('H', 'Alex', 'Jordan', 'America/Denver') $$, 'already belong');
select t.is('home and starter', $$ select h.mode || h.tz || m.role || m.side from households h join members m on m.household = h.id where m.user_id = t.uid('A') $$, 'coparentAmerica/Denverparenta');
select t.is('names are kept', $$ select t.row('cp_settings/main')::text $$, '{"names": {"a": "Alex", "b": "Jordan"}}');

-- ===== one parent: nights and pattern straight away =====
select t.yes('A', 'set a night alone', t.set('cp_nights/2026-01-02', '{"side":"b","why":"set","by":"forged"}'));
select t.is('the database says who set it', $$ select t.row('cp_nights/2026-01-02') ->> 'by' $$, t.uid('A')::text);
select t.yes('A', 'change a night alone', t.upd('cp_nights/2026-01-02', '{"side":"a"}'));
select t.yes('A', 'clear a night alone', t.del('cp_nights/2026-01-02'));
select t.no('A', 'set a night with no real day', t.set('cp_nights/2026-02-30', '{"side":"b","why":"set"}'));
select t.no('A', 'set a night for nobody', t.set('cp_nights/2026-02-03', '{"side":"c","why":"set"}'));
select t.yes('A', 'set the pattern alone', t.upd('cp_settings/main', '{"pattern":{"kind":"week","days":"aaaaaaabbbbbbb","start":"2026-01-01"}}'));
select t.no('A', 'set a broken pattern', t.upd('cp_settings/main', '{"pattern":{"days":"xyz"}}'));
select t.yes('A', 'keep a past pattern alone', t.upd('cp_settings/main', '{"past":[{"kind":"custom","days":"a","start":"2025-06-01"},{"kind":"custom","days":"b","start":"2025-09-01"}]}'));
select t.no('A', 'keep a broken past pattern', t.upd('cp_settings/main', '{"past":[{"days":"zz"}]}'));
select t.no('A', 'keep past patterns that aren''t a list', t.upd('cp_settings/main', '{"past":"x"}'));
select t.yes('A', 'set a night before the other joins', t.set('cp_nights/2026-01-03', '{"side":"b","why":"set"}'));

select t.yes('A', 'add a holiday alone', t.set('cp_holidays/h0', '{"name":"Fall break","from":"2025-10-01","to":"2025-10-05","side":"a"}'));
select t.yes('A', 'change a holiday alone', t.upd('cp_holidays/h0', '{"side":"alternate","firstYearSide":"b","year":2025}'));
select t.no('A', 'save half a holiday', t.set('cp_holidays/h9', '{"name":"Break"}'), 'A holiday needs');
select t.yes('A', 'remove a holiday alone', t.del('cp_holidays/h0'));
select t.as('A', t.set('cp_holidays/h0', '{"name":"Fall break","from":"2025-10-01","to":"2025-10-05","side":"a"}'));

-- ===== kids, before the second parent =====
select t.yes('A', 'add Leo', t.set('cp_kids/leo', '{"name":"Leo Park","allergies":"none"}'));
select t.yes('A', 'add Mia', t.set('cp_kids/mia', '{"name":"Mia"}'));
select t.no('A', 'add a kid with no name', t.set('cp_kids/x', '{}'));
select t.as('A', t.set('cp_kids/k' || i, '{"name":"K"}')) from generate_series(1, 4) i;
select t.no('A', 'add a seventh kid', t.set('cp_kids/k5', '{"name":"K"}'), 'six');
select t.yes('A', 'edit a kid with six there', t.set('cp_kids/k4', '{"name":"K4"}'));
select t.no('A', 'make a code for a kid who isn''t there', $$ select make_kid_code('nobody') $$, 'isn''t in this home');
create table t.k (c text); insert into t.k select t.as('A', $$ select make_kid_code('leo') $$);
select t.is('the code is 8 clear characters', $$ select (c ~ '^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$')::text from t.k $$, 'true');
select t.is('it is kept hashed', $$ select count(*)::text from cp_kid_codes, t.k where cp_kid_codes::text ilike '%' || replace(c, '-', '') || '%' $$, '0');
select t.no('A', 'read the codes table', 'select count(*) from cp_kid_codes', 'permission denied');
select t.no('A', 'redeem a code directly', $$ select redeem_kid_code('x', 'y') $$, 'permission denied');
select t.no('', 'redeem a code directly', $$ select redeem_kid_code('x', 'y') $$, 'permission denied');
select t.no('A', 'add a kid member directly', $$ select add_kid_member('x', auth.uid()) $$, 'permission denied');
select t.eq('server', 'a made-up code is refused', $$ select redeem_kid_code('AAAA-AAAA', 'p1') $$, '{"error": "bad"}');
update site_settings set max_accounts = 1;
select t.eq('server', 'the account ceiling holds', format('select redeem_kid_code(%L, %L)', (select c from t.k), 'p1'), '{"error": "full"}');
update site_settings set max_accounts = 60;
select t.eq('server', 'the code still works after (small letters are fine)', format('select redeem_kid_code(%L, %L) ->> %L', (select lower(c) from t.k), 'p1', 'name'), 'Leo Park');
select t.eq('server', 'a code works once', format('select redeem_kid_code(%L, %L)', (select c from t.k), 'p1'), '{"error": "bad"}');
insert into auth.users (id, email) select id, 'kid-' || k || '@kid.invalid' from t.people where k in ('kid', 'kid2');
select t.eq('server', 'puts the kid in the home', format('select add_kid_member(%L, %L)', (select c from t.k), t.uid('kid')), 'true');
select t.eq('server', 'but only one account per kid', format('select add_kid_member(%L, %L)', (select c from t.k), t.uid('kid2')), 'false');
select t.is('the kid is a kid', $$ select role || kid_id || name || coalesce(side, '-') from members where user_id = t.uid('kid') $$, 'kidleoLeo Park-');
delete from t.k; insert into t.k select t.as('A', $$ select make_kid_code('leo') $$);
select t.eq('server', 'a second phone finds the same account', format('select redeem_kid_code(%L, %L) ->> %L', (select c from t.k), 'p1', 'user_id'), t.uid('kid')::text);
delete from t.k; insert into t.k select t.as('A', $$ select make_kid_code('mia') $$);
update cp_kid_codes set expires_at = now() - interval '1 minute' where kid_id = 'mia';
select t.eq('server', 'an old code is refused', format('select redeem_kid_code(%L, %L)', (select c from t.k), 'p1'), '{"error": "bad"}');
delete from t.k; insert into t.k select t.as('A', $$ select make_kid_code('mia') $$);
select t.is('a new code replaces the old one', $$ select count(*)::text from cp_kid_codes where kid_id = 'mia' $$, '1');
select t.as('server', $$ select redeem_kid_code('WRONG', 'guesser') $$) from generate_series(1, 10);
select t.eq('server', 'too many wrong codes: even a right one waits', format('select redeem_kid_code(%L, %L)', (select c from t.k), 'guesser'), '{"error": "slow"}');
select t.eq('server', 'others are not held up', format('select redeem_kid_code(%L, %L) ->> %L', (select c from t.k), 'p9', 'ok'), 'true');
select t.as('A', $$ select remove_kid_signin('mia') $$);
select t.eq('server', 'turned off in between: no way in', format('select add_kid_member(%L, %L)', (select c from t.k), t.uid('kid2')), 'false');
insert into cp_kid_tries select 'g' || i from generate_series(1, 1000) i;
select t.eq('server', 'a flood from everywhere stops all', $$ select redeem_kid_code('x', 'fresh') $$, '{"error": "slow"}');
delete from cp_kid_tries;

-- ===== the second parent =====
delete from t.code; insert into t.code select t.as('A', 'select make_join_code()');
select t.no('kid', 'invite someone', 'select make_join_code()', 'Only a parent');
select t.yes('A', 'send the Just me switch', $$ update households set solo = true where id = my_household() $$);
select t.is('which does nothing here', $$ select solo::text from households where mode = 'coparent' $$, 'false');
select t.eq('out', 'a wrong join code gives nothing', $$ select join_home('ZZZZZZ', 'X') $$, null);
do $$ declare i int; h uuid := (select household from members where user_id = t.uid('A')); u uuid; begin
  -- all six kids signed in before the second parent joins
  for i in 1..5 loop u := gen_random_uuid(); insert into auth.users (id, email) values (u, 'kid-' || i || '@kid.invalid');
    insert into members (user_id, household, name, role, kid_id) values (u, h, 'K', 'kid', (array['mia', 'k1', 'k2', 'k3', 'k4'])[i]); end loop;
end $$;
select t.yes('B', 'join with six kids already in', format('select join_home(%L, %L)', (select c from t.code), 'Jordan'));
select t.is('as parent b', $$ select role || side from members where user_id = t.uid('B') $$, 'parentb');
select t.is('eight people, eight colors', $$ select count(distinct lower(color))::text from members where household = (select household from members where user_id = t.uid('A')) $$, '8');
select t.as('A', format('select remove_kid_signin(%L)', k)) from unnest(array['mia', 'k1', 'k2', 'k3', 'k4']) k;
select t.no('A', 'invite a third parent', 'select make_join_code()', 'already here');
-- a code left over from earlier (put in past the check, which stops new ones)
alter table join_codes disable trigger cp_join_code;
insert into join_codes (code, household) select 'THIRDX', household from members where user_id = t.uid('A');
alter table join_codes enable trigger cp_join_code;
select t.no('third', 'join as a third parent', $$ select join_home('THIRDX', 'T') $$, 'two parents');
select t.no('A', 'swap sides', $$ update members set side = 'b' where user_id = auth.uid() $$, 'permission denied');
select t.no('kid', 'become a parent', $$ update members set role = 'parent', kid_id = null where user_id = auth.uid() $$, 'permission denied');
select t.no('kid', 'add a member', format('insert into members (user_id, household) values (%L, my_household())', t.uid('third')), 'permission denied');

-- ===== both in: nights only by agreement =====
select t.no('A', 'set a night', t.set('cp_nights/2026-01-04', '{"side":"b","why":"set"}'), 'Ask the other parent');
select t.no('B', 'change a night', t.upd('cp_nights/2026-01-03', '{"side":"a"}'), 'Ask the other parent');
select t.no('B', 'overwrite a night', t.set('cp_nights/2026-01-03', '{"side":"a","why":"set"}'), 'Ask the other parent');
select t.no('B', 'clear a night', t.del('cp_nights/2026-01-03'), 'Ask the other parent');
select t.no('B', 'set a night in the table', $$ insert into docs (household, path, coll, data) values (my_household(), 'cp_nights/2026-01-09', 'cp_nights', '{"side":"b","why":"set"}') $$, 'Ask the other parent');
select t.no('B', 'sneak a night in under another name', $$ insert into docs (household, path, coll, data) values (my_household(), 'cp_nights/2026-01-09', 'cp_events', '{"side":"b","why":"set"}') $$, 'Ask the other parent');
select t.no('B', 'change every night in the table', $$ update docs set data = '{"side":"b","why":"set"}' where coll = 'cp_nights' $$, 'Ask the other parent');
select t.no('A', 'change the pattern', t.upd('cp_settings/main', '{"pattern":{"kind":"custom","days":"a","start":"2026-01-01"}}'), 'Ask the other parent');
select t.no('A', 'drop the pattern', t.set('cp_settings/main', '{"names":{}}'), 'Ask the other parent');
select t.no('A', 'change the past patterns', t.upd('cp_settings/main', '{"past":[]}'), 'Ask the other parent');
select t.no('A', 'delete the settings', t.del('cp_settings/main'));
select t.no('A', 'keep a second settings row', t.set('cp_settings/other', '{"pattern":{"kind":"custom","days":"a","start":"2026-01-01"}}'));
select t.yes('B', 'change the hand-off place', t.upd('cp_settings/main', '{"handoff":{"time":"17:00","place":"School"}}'));
select t.no('A', 'move a record onto a night', $$ update docs set path = 'cp_nights/2026-01-10' where path = 'cp_kids/leo' $$, 'moved');

-- ===== requests =====
select t.yes('A', 'ask for a swap', t.set('cp_swaps/s1', '{"kind":"swap","nights":{"2026-01-05":"a","2026-01-06":"b"},"note":"private reason","by":"x","at":"1999","status":"yes","answeredBy":"x","answeredAt":"y"}'));
select t.is('a forged answer is dropped', $$ select (t.row('cp_swaps/s1') ->> 'status') || (t.row('cp_swaps/s1') ? 'answeredBy') || ((t.row('cp_swaps/s1') ->> 'by') = t.uid('A')::text) || ((t.row('cp_swaps/s1') ->> 'at') > '2020') $$, 'askedfalsetruetrue');
select t.no('A', 'ask in the table with a bad side', $$ insert into docs (household, path, coll, data) values (my_household(), 'cp_swaps/bad', 'x', '{"kind":"swap","nights":{"2026-01-05":"me"}}') $$);
select t.no('A', 'ask for no nights', t.set('cp_swaps/bad', '{"kind":"swap","nights":{}}'));
select t.no('A', 'answer their own request', $$ select cp_answer('s1', true) $$, 'other parent');
select t.no('A', 'mark it answered', t.upd('cp_swaps/s1', '{"status":"yes"}'), 'Only the other parent');
select t.no('A', 'change the nights after asking', t.upd('cp_swaps/s1', '{"nights":{"2026-01-07":"a"}}'), 'Only the other parent');
select t.no('B', 'mark it answered without cp_answer', t.upd('cp_swaps/s1', '{"status":"yes"}'), 'Only the other parent');
select t.no('B', 'cancel the other''s request', t.upd('cp_swaps/s1', '{"status":"cancelled"}'), 'Only the other parent');
select t.no('B', 'overwrite the request', t.set('cp_swaps/s1', '{"kind":"swap","nights":{"2026-01-05":"b"}}'));
select t.no('A', 'delete a request', t.del('cp_swaps/s1'));
select t.no('kid', 'answer', $$ select cp_answer('s1', true) $$, 'Only a parent');
select t.no('out', 'answer', $$ select cp_answer('s1', true) $$, 'Only a parent');
select t.no('', 'answer', $$ select cp_answer('s1', true) $$, 'permission denied');
select t.is('no night changed yet', $$ select t.row('cp_nights/2026-01-05')::text $$, null);
select t.eq('B', 'say yes', $$ select cp_answer('s1', true) $$, 'yes');
select t.is('both nights changed', $$ select (t.row('cp_nights/2026-01-05') ->> 'side') || (t.row('cp_nights/2026-01-06') ->> 'side') || (t.row('cp_nights/2026-01-05') ->> 'why') $$, 'abswap');
select t.is('the reason is not on the night (kids read nights)', $$ select (t.row('cp_nights/2026-01-05') ? 'note')::text $$, 'false');
select t.is('who answered', $$ select (t.row('cp_swaps/s1') ->> 'status') || ((t.row('cp_swaps/s1') ->> 'answeredBy') = t.uid('B')::text) || (t.row('cp_swaps/s1') ? 'answeredAt') $$, 'yestruetrue');
select t.no('B', 'answer twice', $$ select cp_answer('s1', false) $$, 'already answered');
select t.no('A', 'cancel after the answer', t.upd('cp_swaps/s1', '{"status":"cancelled"}'), 'already answered');
select t.yes('A', 'ask again', t.set('cp_swaps/s2', '{"kind":"swap","nights":{"2026-01-05":"b"}}'));
select t.eq('B', 'say no', $$ select cp_answer('s2', false) $$, 'no');
select t.is('nothing changed', $$ select t.row('cp_nights/2026-01-05') ->> 'side' $$, 'a');
select t.yes('B', 'ask for a pattern', t.set('cp_swaps/s3', '{"kind":"pattern","pattern":{"kind":"custom","days":"ab","start":"2026-02-01"}}'));
select t.yes('B', 'cancel it', t.upd('cp_swaps/s3', '{"status":"cancelled","nights":{"2026-01-01":"b"}}'));
select t.is('only the status changed', $$ select (t.row('cp_swaps/s3') ->> 'status') || (t.row('cp_swaps/s3') ? 'nights') $$, 'cancelledfalse');
select t.no('A', 'say yes to a cancelled one', $$ select cp_answer('s3', true) $$, 'already answered');
select t.yes('B', 'ask for a pattern again', t.set('cp_swaps/s4', '{"kind":"pattern","pattern":{"kind":"custom","days":"ab","start":"2026-02-01"}}'));
select t.eq('A', 'agree to the pattern', $$ select cp_answer('s4', true) $$, 'yes');
select t.is('the pattern changed, the rest stayed', $$ select (t.row('cp_settings/main') #>> '{pattern,days}') || (t.row('cp_settings/main') #>> '{names,a}') || (t.row('cp_settings/main') #>> '{handoff,place}') $$, 'abAlexSchool');
create function t.past() returns text language sql stable as $$ select coalesce((select string_agg(e ->> 'start', ' ' order by i) from jsonb_array_elements(t.row('cp_settings/main') -> 'past') with ordinality x(e, i)), '') $$;
select t.is('the old one joins the past, oldest first', 'select t.past()', '2025-06-01 2025-09-01 2026-01-01');
select t.as('A', t.set('cp_swaps/s5', '{"kind":"pattern","pattern":{"kind":"custom","days":"ba","start":"2026-02-01"}}'));
select t.eq('B', 'agree to one with the same start', $$ select cp_answer('s5', true) $$, 'yes');
select t.is('the one it replaces from day one is not kept', 'select t.past()', '2025-06-01 2025-09-01 2026-01-01');
select t.as('A', t.set('cp_swaps/s6', '{"kind":"pattern","pattern":{"kind":"custom","days":"abb","start":"2025-09-01"}}'));
select t.eq('B', 'agree to one starting earlier', $$ select cp_answer('s6', true) $$, 'yes');
select t.is('past ones from that day on are dropped', $$ select t.past() || '/' || (t.row('cp_settings/main') #>> '{pattern,start}') $$, '2025-06-01/2025-09-01');
select t.no('A', 'answer one that isn''t there', $$ select cp_answer('nope', true) $$, 'gone');

-- holidays decide nights too, so they need a yes as well
select t.no('B', 'add a holiday', t.set('cp_holidays/h1', '{"name":"Break","from":"2026-12-20","to":"2026-12-30","side":"b"}'), 'Ask the other parent');
select t.no('B', 'add one in the table', $$ insert into docs (household, path, coll, data) values (my_household(), 'cp_holidays/h1', 'x', '{"name":"Break","from":"2026-12-20","to":"2026-12-30","side":"b"}') $$, 'Ask the other parent');
select t.no('A', 'change a holiday', t.upd('cp_holidays/h0', '{"side":"b"}'), 'Ask the other parent');
select t.no('A', 'remove a holiday', t.del('cp_holidays/h0'), 'Ask the other parent');
create function t.hol(id text, doc text) returns text language sql immutable as $$ select format('{"kind":"holiday","holiday":{"id":"%s","doc":%s}}', id, doc) $$;
select t.no('B', 'ask for a holiday with ' || why, t.set('cp_swaps/bad', t.hol(id, doc))) from (values
  ('no name', 'h1', '{"from":"2026-12-20","to":"2026-12-30","side":"b"}'), ('an end before its start', 'h1', '{"name":"X","from":"2026-12-20","to":"2026-12-10","side":"b"}'),
  ('no real day', 'h1', '{"name":"X","from":"2026-02-30","to":"2026-03-10","side":"b"}'), ('an unknown side', 'h1', '{"name":"X","from":"2026-12-20","to":"2026-12-30","side":"me"}'),
  ('a hidden extra', 'h1', '{"name":"X","from":"2026-12-20","to":"2026-12-30","side":"b","x":1}'), ('a bad first year', 'h1', '{"name":"X","from":"2026-12-20","to":"2026-12-30","side":"split","firstYearSide":null}'),
  ('a path for an id', '../h1', '{"name":"X","from":"2026-12-20","to":"2026-12-30","side":"b"}'), ('nothing in it', 'h1', '"x"'), ('nothing to remove', 'nope', 'null')) v(why, id, doc);
select t.no('B', 'ask for a holiday without saying what', t.set('cp_swaps/bad', '{"kind":"holiday","holiday":{"id":"h0"}}'));
select t.yes('B', 'ask for a holiday', t.set('cp_swaps/h1', t.hol('h1', '{"name":"Break","from":"2026-12-20","to":"2026-12-30","side":"split","firstYearSide":"b"}')));
select t.no('B', 'answer their own holiday request', $$ select cp_answer('h1', true) $$, 'other parent');
select t.no('B', 'change the holiday after asking', t.upd('cp_swaps/h1', '{"holiday":{"doc":{"side":"b"}}}'), 'Only the other parent');
select t.no('kid', 'answer a holiday request', $$ select cp_answer('h1', true) $$, 'Only a parent');
select t.is('no holiday yet', $$ select t.row('cp_holidays/h1')::text $$, null);
select t.eq('A', 'agree to the holiday', $$ select cp_answer('h1', true) $$, 'yes');
select t.is('the holiday is there as asked', $$ select (t.row('cp_holidays/h1') = '{"name":"Break","from":"2026-12-20","to":"2026-12-30","side":"split","firstYearSide":"b"}')::text $$, 'true');
select t.as('A', t.set('cp_swaps/h2', t.hol('h1', '{"name":"Break","from":"2026-12-20","to":"2026-12-30","side":"a"}')));
select t.eq('B', 'refuse a holiday change', $$ select cp_answer('h2', false) $$, 'no');
select t.is('the holiday stays as it was', $$ select t.row('cp_holidays/h1') ->> 'side' $$, 'split');
select t.as('A', t.set('cp_swaps/h3', t.hol('h1', '{"name":"Break","from":"2026-12-20","to":"2026-12-30","side":"a"}')));
select t.eq('B', 'agree to a holiday change', $$ select cp_answer('h3', true) $$, 'yes');
select t.is('the old holiday is replaced whole', $$ select (t.row('cp_holidays/h1') ->> 'side') || (t.row('cp_holidays/h1') ? 'firstYearSide') $$, 'afalse');
select t.yes('B', 'ask to remove a holiday', t.set('cp_swaps/h4', t.hol('h0', 'null')));
select t.is('it stays until the answer', $$ select t.row('cp_holidays/h0') ->> 'name' $$, 'Fall break');
select t.eq('A', 'agree to remove it', $$ select cp_answer('h4', true) $$, 'yes');
select t.is('the holiday is gone', $$ select t.row('cp_holidays/h0')::text $$, null);

-- ===== messages =====
select t.yes('A', 'send a message', t.set('cp_messages/m1', '{"text":"Hello","by":"forged","at":"1999-01-01","extra":1}'));
select t.is('by and at are the database''s', $$ select ((t.row('cp_messages/m1') ->> 'by') = t.uid('A')::text) || ((t.row('cp_messages/m1') ->> 'at') > '2020')::text || (t.row('cp_messages/m1') ? 'extra') $$, 'truetruefalse');
select t.yes('B', 'send one straight to the table', format($$ insert into docs (household, path, coll, data, updated_at) values (my_household(), 'cp_messages/m2', 'cp_events', '{"text":"Hi","by":"%s"}', '1999-01-01') $$, t.uid('A')));
select t.is('still signed by the sender, in its own list, dated now', $$ select (data ->> 'by' = t.uid('B')::text) || coll || (updated_at > '2020-01-01') from docs where path = 'cp_messages/m2' $$, 'truecp_messagestrue');
select t.yes('A', 'send the same one twice (a retry)', t.set('cp_messages/m1', '{"text":"Hello"}'));
select t.no('A', 'edit a message', t.upd('cp_messages/m1', '{"text":"Bye"}'), 'can''t be changed');
select t.no('A', 'overwrite a message', t.set('cp_messages/m1', '{"text":"Bye"}'), 'can''t be changed');
select t.no('B', 'edit the other''s message', t.set('cp_messages/m1', '{"text":"Hello"}'), 'can''t be changed');
select t.no('A', 'delete a message', t.del('cp_messages/m1'), 'can''t be changed');
select t.no('A', 'delete everything in the table', 'delete from docs');
select t.no('A', 'send nothing', t.set('cp_messages/m3', '{"text":"  "}'));
select t.no('server', 'edit a message', $$ update docs set data = '{}' where path = 'cp_messages/m1' $$, 'can''t be changed');
select t.no('server', 'delete a message', $$ delete from docs where path = 'cp_messages/m1' $$, 'can''t be changed');
select t.yes('B', 'mark their own as read', format('select doc_set(%L, %L)', 'cp_reads/' || t.uid('B'), '{"at":"2026"}'));
select t.no('A', 'mark the other''s as read', format('select doc_set(%L, %L)', 'cp_reads/' || t.uid('B'), '{"at":"2027"}'), 'someone else');
select t.eq('A', 'sees what the other has read', $$ select data ->> 'at' from docs where coll = 'cp_reads' $$, '2026');

-- ===== money and gifts =====
select t.yes('A', 'add a cost', t.set('cp_costs/c1', '{"title":"Shoes","cents":5000,"paidBy":"a","share":50,"date":"2026-01-01","by":"x"}'));
select t.yes('B', 'edit a cost', t.upd('cp_costs/c1', '{"cents":6000,"by":"x","at":"x"}'));
select t.is('who added it stays', $$ select (t.row('cp_costs/c1') ->> 'cents') || ((t.row('cp_costs/c1') ->> 'by') = t.uid('A')::text) || ((t.row('cp_costs/c1') ->> 'at') like '20%') $$, '6000truetrue');
select t.no('A', 'add a cost in dollars and cents', t.set('cp_costs/c2', '{"title":"Shoes","cents":50.5,"paidBy":"a","share":50}'));
select t.yes('B', 'record paying back', t.set('cp_settles/p1', '{"from":"b","cents":3000,"by":"x"}'));
select t.is('signed by who recorded it', $$ select ((t.row('cp_settles/p1') ->> 'by') = t.uid('B')::text)::text $$, 'true');
select t.no('B', 'change a payment', t.upd('cp_settles/p1', '{"cents":1}'), 'can''t be changed');
select t.no('A', 'delete a payment', t.del('cp_settles/p1'), 'can''t be changed');
select t.no('A', 'record a payment of nothing', t.set('cp_settles/p2', '{"from":"b","cents":-5}'));
select t.yes('A', 'mark a cost settled', t.upd('cp_costs/c1', '{"settled":"p1"}'));
select t.yes('B', 'delete a cost', t.del('cp_costs/c1'));
select t.as('A', t.set('cp_costs/c3', '{"title":"Coat","cents":100,"paidBy":"a","share":0}'));
select t.yes('A', 'add a gift', t.set('cp_gifts/g1', '{"kid":"leo","title":"Bike"}'));
select t.yes('B', 'claim a gift', t.upd('cp_gifts/g1', '{"claimedBy":"b"}'));

-- ===== events and hand-offs =====
select t.yes('A', 'add an event', t.set('cp_events/e1', '{"kind":"sport","kid":"mia","title":"Soccer","date":"2026-01-03","by":"x"}'));
select t.yes('B', 'change it', t.upd('cp_events/e1', '{"place":"Park","by":"x"}'));
select t.is('who added the event stays', $$ select ((t.row('cp_events/e1') ->> 'by') = t.uid('A')::text)::text $$, 'true');
select t.no('A', 'add an event with no day', t.set('cp_events/e9', '{"kid":"mia","title":"Soccer"}'));
select t.yes('kid', 'add their own event', t.set('cp_events/e2', '{"kind":"other","kid":"leo","title":"Party","date":"2026-01-04","by":"x"}'));
select t.no('kid', 'add one for a sibling', t.set('cp_events/e3', '{"kind":"other","kid":"mia","title":"Party","date":"2026-01-04"}'), 'your own');
select t.no('kid', 'add one for nobody', t.set('cp_events/e3', '{"kind":"other","title":"Party","date":"2026-01-04"}'), 'your own');
select t.no('kid', 'add a sibling''s in the table', $$ insert into docs (household, path, coll, data) values (my_household(), 'cp_events/e3', 'cp_events', '{"kid":"mia","title":"x","date":"2026-01-04"}') $$, 'your own');
select t.is('signed by the kid', $$ select ((t.row('cp_events/e2') ->> 'by') = t.uid('kid')::text)::text $$, 'true');
select t.yes('kid', 'change their own event', t.upd('cp_events/e2', '{"time":"15:00"}'));
select t.no('kid', 'hand their event to a sibling', t.upd('cp_events/e2', '{"kid":"mia"}'), 'your own');
select t.no('kid', 'change a sibling''s event', t.upd('cp_events/e1', '{"title":"X"}'), 'your own');
select t.no('kid', 'overwrite a sibling''s event as theirs', t.set('cp_events/e1', '{"kid":"leo","title":"X","date":"2026-01-04"}'), 'your own');
select t.no('kid', 'delete a sibling''s event', t.del('cp_events/e1'), 'your own');
select t.eq('kid', 'can still read a sibling''s event', $$ select data ->> 'title' from docs where path = 'cp_events/e1' $$, 'Soccer');
select t.yes('kid', 'delete their own event', t.del('cp_events/e2'));
select t.is('it is gone', $$ select t.row('cp_events/e2')::text $$, null);
select t.yes('kid', 'tick the bag', t.set('cp_handoff/2026-01-05', '{"packed":{"Inhaler":true}}'));
select t.yes('B', 'add to the bag', t.upd('cp_handoff/2026-01-05', '{"packed":{"Coat":true}}'));
select t.no('A', 'keep things nowhere in the contract', t.set('tasks/1', '{"title":"x"}'), 'doesn''t keep');
select t.no('server', 'put them there for someone (Siri links)', format($$ insert into docs (household, path, coll, data) values (%L, 'notes/1', 'notes', '{}') $$, (select household from members where user_id = t.uid('A'))), 'doesn''t keep');
select t.no('A', 'nest a path', t.set('cp_messages/a/b', '{"text":"x"}'), 'doesn''t keep');

-- ===== what a kid sees and can do =====
select t.eq('kid', 'sees the right amount of ' || c, format('select count(*) from docs where path like %L', c || '/%'),
  case when c in ('cp_settings', 'cp_nights', 'cp_kids', 'cp_holidays', 'cp_events', 'cp_handoff') then (select count(*)::text from docs where coll = c) else '0' end)
  from unnest(array['cp_settings', 'cp_nights', 'cp_kids', 'cp_holidays', 'cp_events', 'cp_handoff', 'cp_messages', 'cp_reads', 'cp_swaps', 'cp_costs', 'cp_settles', 'cp_gifts']) c;
select t.is('and there was something to see or hide in each', $$ select count(distinct coll)::text from docs where coll like 'cp\_%' and household = (select household from members where user_id = t.uid('A')) $$, '12');
select t.eq('kid', 'sees nothing hidden without asking by name', $$ select count(*) from docs where coll in ('cp_messages', 'cp_reads', 'cp_swaps', 'cp_costs', 'cp_settles', 'cp_gifts') $$, '0');
select t.no('kid', 'write ' || p, t.set(p, d)) from (values ('cp_messages/k', '{"text":"x"}'), ('cp_swaps/k', '{"kind":"swap","nights":{"2026-01-05":"a"}}'), ('cp_costs/k', '{"cents":1,"paidBy":"a","share":1}'),
  ('cp_settles/k', '{"from":"a","cents":1}'), ('cp_gifts/k', '{"title":"x"}'), ('cp_nights/2026-03-01', '{"side":"a","why":"set"}'), ('cp_kids/leo', '{"name":"x"}'), ('cp_holidays/k', '{"name":"x"}'),
  ('cp_settings/main', '{"names":{}}'), ('cp_gifts/g1', '{"title":"x"}'), ('cp_messages/m1', '{"text":"Hello"}'), ('cp_reads/x', '{}'), ('tasks/x', '{}')) v(p, d);
select t.no('kid', 'write a cp_reads row of their own', format('select doc_set(%L, %L)', 'cp_reads/' || t.uid('kid'), '{}'));
select t.no('kid', 'blindly wipe the table', 'delete from docs');
select t.no('kid', 'blindly rewrite the table', $$ update docs set data = '{"a":1}' $$);
select t.no('kid', 'delete a kid', t.del('cp_kids/mia'), 'Only a parent');
select t.no('kid', 'rename the home', $$ update households set name = 'Mine' where id = my_household() $$, 'Only a parent');
select t.no('kid', 'move the home''s clock', $$ update households set tz = 'UTC' where id = my_household() $$, 'Only a parent');
select t.no('kid', 'call themselves Jordan', $$ update members set name = 'Jordan' where user_id = auth.uid() $$, 'A parent changes');
select t.yes('kid', 'pick their color', $$ update members set color = '#123456' where user_id = auth.uid() $$);
select t.eq('kid', 'cannot change a parent', format('update members set color = %L where user_id = %L', '#111111', t.uid('A')), '0');
select t.no('kid', 'make a kid code', $$ select make_kid_code('leo') $$, 'Only a parent');
select t.no('kid', 'remove a sign-in', $$ select remove_kid_signin('leo') $$, 'Only a parent');
select t.no('kid', 'list sign-ins', 'select count(*) from kid_signins()', 'Only a parent');
select t.no('kid', 'leave', 'select leave_home()', 'Only a parent');
select t.is('and is still in', $$ select count(*)::text from members where user_id = t.uid('kid') $$, '1');
select t.no('kid', 'get calendar or Siri links', 'select cal from my_tokens()', 'Only a parent');
select t.no('kid', 'use host tools', 'select host_dashboard()', 'host only');
select t.no('kid', 'start a home', $$ select create_coparent_home('H', 'x', 'y', 'UTC') $$, 'already belong');
select t.yes('kid', 'turn alerts on', $$ insert into push_subs (endpoint, user_id, p256dh, auth) values ('e', auth.uid(), 'x', 'y') $$);

-- ===== private rows, alert settings, photos =====
select t.yes(p, 'keep a private row', format('select doc_set(%L, %L)', 'data/users/' || t.uid(p) || '/cp_work/1', '{"date":"2026-01-01"}')) from unnest(array['A', 'B', 'kid']) p;
select t.eq(p, 'sees only their own private row', $$ select count(*) || min((path = 'data/users/' || auth.uid() || '/cp_work/1')::text) from docs where path like 'data/users/%' $$, '1true') from unnest(array['A', 'B', 'kid']) p;
select t.no('A', 'write in the other''s private rows', format('select doc_set(%L, %L)', 'data/users/' || t.uid('B') || '/cp_work/1', '{}'), 'row-level security');
select t.no('A', 'add to the kid''s private rows', format('select doc_set(%L, %L)', 'data/users/' || t.uid('kid') || '/cp_work/9', '{}'), 'row-level security');
select t.yes('kid', 'choose their alerts', format('select doc_set(%L, %L)', 'alertprefs/' || t.uid('kid'), '{"cpEvent":false}'));
select t.no('kid', 'turn a parent''s alerts off', format('select doc_set(%L, %L)', 'alertprefs/' || t.uid('A'), '{"cpMessage":false}'), 'someone else');
select t.no('A', 'turn the other''s alerts off', format('select doc_set(%L, %L)', 'alertprefs/' || t.uid('B'), '{"cpMessage":false}'), 'someone else');
create function t.pic(p text) returns text language sql stable as $$ select (select household from members where user_id = t.uid('A')) || '/people/' || t.uid(p) || '-123.jpg' $$;
select t.yes(p, 'add their profile photo', format($$ insert into storage.objects (bucket_id, name) values ('photos', %L) $$, t.pic(p))) from unnest(array['A', 'B', 'kid']) p;
select t.yes('A', 'add a kid''s picture', $$ insert into storage.objects (bucket_id, name) values ('photos', my_household() || '/kids/leo.jpg') $$);
select t.no('kid', 'add other pictures', $$ insert into storage.objects (bucket_id, name) values ('photos', my_household() || '/kids/x.jpg') $$, 'row-level security');
select t.eq('kid', 'can delete only their own photo', 'delete from storage.objects', '1');
select t.is('which was theirs', $$ select count(*)::text from storage.objects where name = t.pic('kid') $$, '0');
select t.eq('A', 'can delete all but the other parent''s', 'delete from storage.objects', '2');
select t.is('the other parent''s photo is still there', $$ select count(*)::text from storage.objects where name = t.pic('B') $$, '1');

-- ===== reset codes =====
select t.no('A', 'make a reset code for the other parent', format('select make_reset_code(%L)', t.uid('B')), 'nobody can reset');
select t.no('A', 'do it by email', $$ select make_reset_code(null, 'B@example.com') $$, 'nobody can reset');
select t.no('A', 'make one for the kid', format('select make_reset_code(%L)', t.uid('kid')), 'sign-in code');
select t.no('kid', 'make one for a parent', format('select make_reset_code(%L)', t.uid('A')), 'grown-up');
select t.no('out', 'make one for a parent', format('select make_reset_code(%L)', t.uid('A')), 'only reset');
select t.yes('host', 'help a co-parent in', format('select make_reset_code(%L)', t.uid('A')));
select t.no('host', 'make one for a kid account', format('select make_reset_code(%L)', t.uid('kid')), 'sign-in code');
select t.no('A', 'read reset codes', 'select count(*) from reset_codes', 'permission denied');

-- ===== someone outside =====
select t.eq('out', 'sees no records', 'select count(*) from docs', '0');
select t.eq('sam', 'sees only their own home', $$ select count(*) from docs where coll like 'cp%' $$, '0');
select t.no('', 'read records', 'select count(*) from docs', 'permission denied');
select t.no('sam', 'write into the home', format($$ insert into docs (household, path, coll, data) values (%L, 'cp_messages/zz', 'cp_messages', '{"text":"x"}') $$, (select household from members where user_id = t.uid('A'))));
select t.no('out', 'write a private-looking row into it', format($$ insert into docs (household, path, coll, data) values (%L, 'data/users/%s/x', 'x', '{}') $$, (select household from members where user_id = t.uid('A')), t.uid('out')), 'row-level security');
select t.no('A', 'read the wrong-code list', 'select count(*) from cp_kid_tries', 'permission denied');

-- ===== alerts =====
select t.is('one alert each for messages', $$ select count(*)::text from net.sent where body ->> 'kind' = 'message' $$, '2');
select t.is('requests', $$ select count(*)::text from net.sent where body ->> 'kind' = 'swap' $$, '10');
select t.is('answers (a cancel is not one)', $$ select count(*)::text from net.sent where body ->> 'kind' = 'answer' $$, '9');
select t.is('new events', $$ select count(*)::text from net.sent where body ->> 'kind' = 'event' $$, '2');
select t.is('no words, names or private rows in any', $$ select count(*)::text from net.sent where body ->> 'type' = 'coparent' and (body ? 'data' or body::text ~ 'Hello|private|Soccer|data/users') $$, '0');
select t.is('the normal home still sends its own', $$ select count(*)::text from net.sent where body ->> 'type' = 'doc' $$, '1');

-- ===== kids' sign-ins and leaving =====
select t.eq('B', 'sees who has a sign-in', $$ select string_agg(kid_id, ',') from kid_signins() $$, 'leo');
select t.yes('A', 'rename Leo', t.upd('cp_kids/leo', '{"name":"Leonard"}'));
select t.is('his sign-in follows', $$ select name from members where user_id = t.uid('kid') $$, 'Leonard');
select t.eq('B', 'turn Leo''s sign-in off', $$ select remove_kid_signin('leo') $$, 'true');
select t.eq('B', 'again: nothing there', $$ select remove_kid_signin('leo') $$, 'false');
select t.is('his account and private rows are gone, the kid stays', $$ select (select count(*) from auth.users where id = t.uid('kid')) || '/' || (select count(*) from docs where path like '%' || t.uid('kid') || '%') || '/' || (t.row('cp_kids/leo') ->> 'name') $$, '0/0/Leonard');
select t.eq('kid', 'an old session sees nothing', 'select count(*) from docs', '0');
select t.no('kid', 'start a home with an old session', $$ select create_coparent_home('H', 'x', 'y', 'UTC') $$);
insert into members (user_id, household, name, role, kid_id) select t.uid('kid2'), household, 'Mia', 'kid', 'mia' from members where user_id = t.uid('A');
insert into auth.users (id, email) select t.uid('kid'), 'kid-y@kid.invalid';
insert into members (user_id, household, name, role, kid_id) select t.uid('kid'), household, 'K1', 'kid', 'k1' from members where user_id = t.uid('A');
select t.yes('A', 'take a kid off the list', t.del('cp_kids/k1'));
select t.is('which ends that sign-in', $$ select count(*)::text from auth.users where id = t.uid('kid') $$, '0');
create table t.home as select household h from members where user_id = t.uid('A');
select t.yes('A', 'leave', 'select leave_home()');
select t.eq('B', 'still has the messages', $$ select count(*) from docs where coll = 'cp_messages' $$, '2');
select t.yes('B', 'set nights alone again', t.set('cp_nights/2026-01-08', '{"side":"a","why":"set"}'));
delete from t.code; insert into t.code select t.as('B', 'select make_join_code()');
select t.yes('A', 'come back', format('select join_home(%L, %L)', (select c from t.code), 'Alex'));
select t.is('to the empty side', $$ select side from members where user_id = t.uid('A') $$, 'a');
select t.as('A', 'select leave_home()');
select t.yes('B', 'leave last', 'select leave_home()');
select t.is('the home, its records and the kid''s account are gone', $$ select (select count(*) from households where id = (select h from t.home)) || '/' || (select count(*) from docs where household = (select h from t.home)) || '/' || (select count(*) from auth.users where id = t.uid('kid2')) $$, '0/0/0');
select t.is('the parents'' accounts stay', $$ select count(*)::text from auth.users where id in (t.uid('A'), t.uid('B')) $$, '2');
-- the host deletes a parent's account from the dashboard: same ending
select t.as('A', $$ select create_coparent_home('H2', 'Alex', '', 'nowhere') $$);
select t.is('an unknown time zone becomes Eastern', $$ select tz from households where mode = 'coparent' $$, 'America/New_York');
select t.as('A', t.set('cp_kids/leo', '{"name":"Leo"}'));
insert into auth.users (id, email) select t.uid('kid'), 'kid-w@kid.invalid';
insert into members (user_id, household, name, role, kid_id) select t.uid('kid'), household, 'Leo', 'kid', 'leo' from members where user_id = t.uid('A');
delete from auth.users where id = t.uid('A');
select t.is('deleting the only parent''s account ends the home and the kid''s', $$ select (select count(*) from households where mode = 'coparent') || '/' || (select count(*) from auth.users where id = t.uid('kid')) $$, '0/0');

-- ===== nothing left open to the public by mistake =====
select t.is('a signed-out visitor can run none of the new functions', $$ select string_agg(p.proname, ',' order by p.proname) from pg_proc p where pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
  and (p.proname like 'cp\_%' or p.proname like '%kid%' or p.proname like '%coparent%') $$, null);
select t.is('every new function has a fixed search path', $$ select string_agg(p.proname, ',') from pg_proc p where pronamespace = 'public'::regnamespace and (p.proname like 'cp\_%' or p.proname like '%kid%') and p.proconfig is null $$, null);
\o

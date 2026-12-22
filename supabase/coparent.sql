-- Co-parenting homes. Run AFTER schema.sql (and again after any re-run of schema.sql, which puts
-- join_home back to its older form). Safe to run more than once. The contract is docs/COPARENT.md.
--
-- How it fits: nothing here changes a normal home. The existing policies stay as they are; co-parenting
-- rules are added on top as restrictive policies and triggers that step aside unless households.mode is
-- 'coparent'. What is not named in the contract's table is refused there, whoever asks.

-- ---------- people ----------
alter table public.households add column if not exists mode text not null default 'home';
alter table public.members add column if not exists role text not null default 'parent';
alter table public.members add column if not exists side text;
alter table public.members add column if not exists kid_id text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'households_mode_ok') then
    alter table public.households add constraint households_mode_ok check (mode in ('home', 'coparent'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'members_role_ok') then
    alter table public.members add constraint members_role_ok check (
      (role = 'parent' and kid_id is null and (side is null or side in ('a', 'b')))
      or (role = 'kid' and kid_id is not null and side is null));
  end if;
end $$;
create unique index if not exists members_side_unique on public.members (household, side) where side is not null;
create unique index if not exists members_kid_unique on public.members (household, kid_id) where kid_id is not null;
-- The app may change only the columns granted in schema.sql; these four are never among them.
revoke update (mode) on public.households from anon, authenticated;
revoke update (role, side, kid_id) on public.members from anon, authenticated;

-- ---------- small helpers ----------
create or replace function public.cp_mode(p_household uuid) returns text
language sql stable security definer set search_path = public as $$
  select mode from public.households where id = p_household
$$;
/** 'parent' or 'kid' in a co-parenting home; null for everyone else. */
create or replace function public.cp_role() returns text
language sql stable security definer set search_path = public as $$
  select m.role from public.members m join public.households h on h.id = m.household
   where m.user_id = auth.uid() and h.mode = 'coparent'
$$;
create or replace function public.cp_my_kid() returns text
language sql stable security definer set search_path = public as $$
  select kid_id from public.members where user_id = auth.uid() and role = 'kid'
$$;
create or replace function public.cp_two_parents() returns boolean
language sql stable security definer set search_path = public as $$
  select count(*) >= 2 from public.members where household = public.my_household() and role = 'parent'
$$;
/** How many kids my home has. Holds the home's row so two adds at once can't pass the limit together. */
create or replace function public.cp_kid_count() returns int
language plpgsql volatile security definer set search_path = public as $$
declare h uuid := public.my_household();
begin
  perform 1 from public.households where id = h for update;
  return (select count(*) from public.docs where household = h and coll = 'cp_kids');
end $$;
create or replace function public.cp_is_date(p text) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  return to_char(p::date, 'YYYY-MM-DD') = p;
exception when others then return false;
end $$;
create or replace function public.cp_pattern_ok(p jsonb) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(jsonb_typeof(p) = 'object' and p ->> 'kind' in ('2255', '223', 'week', 'eow', 'custom')
    and p ->> 'days' ~ '^[ab]{1,56}$' and public.cp_is_date(p ->> 'start') and length(p::text) <= 500, false)
$$;
/** Earlier patterns, oldest first. */
create or replace function public.cp_past_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if p is null or jsonb_typeof(p) <> 'array' then return false; end if;
  return not exists (select 1 from jsonb_array_elements(p) e where not public.cp_pattern_ok(e));
end $$;
create or replace function public.cp_nights_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' or p = '{}'::jsonb then return false; end if;
  if (select count(*) from jsonb_object_keys(p)) > 366 then return false; end if;
  return not exists (select 1 from jsonb_each(p) e where not public.cp_is_date(e.key) or e.value not in ('"a"'::jsonb, '"b"'::jsonb));
end $$;
/** A holiday with everything it needs and nothing else. It decides who has nights, so both parents see exactly what they agree to. */
create or replace function public.cp_holiday_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  return coalesce(jsonb_typeof(p) = 'object' and (p - array['name', 'from', 'to', 'side', 'firstYearSide', 'year']) = '{}'::jsonb
    and jsonb_typeof(p -> 'name') = 'string' and length(trim(p ->> 'name')) between 1 and 60
    and public.cp_is_date(p ->> 'from') and public.cp_is_date(p ->> 'to') and p ->> 'to' >= p ->> 'from'
    and p ->> 'side' in ('a', 'b', 'split', 'alternate')
    and (not p ? 'firstYearSide' or coalesce(p ->> 'firstYearSide', '') in ('a', 'b'))
    and (not p ? 'year' or (jsonb_typeof(p -> 'year') = 'number' and p ->> 'year' ~ '^\d{4}$')), false);
end $$;
/** The database's own clock, the way the app writes times. */
create or replace function public.cp_stamp() returns text
language sql volatile set search_path = public as $$
  select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
revoke execute on function public.cp_mode(uuid), public.cp_role(), public.cp_my_kid(), public.cp_two_parents(), public.cp_kid_count(),
  public.cp_is_date(text), public.cp_pattern_ok(jsonb), public.cp_past_ok(jsonb), public.cp_nights_ok(jsonb), public.cp_holiday_ok(jsonb), public.cp_stamp() from public, anon;
grant execute on function public.cp_mode(uuid), public.cp_role(), public.cp_my_kid(), public.cp_two_parents(), public.cp_kid_count(),
  public.cp_is_date(text), public.cp_pattern_ok(jsonb), public.cp_past_ok(jsonb), public.cp_nights_ok(jsonb), public.cp_holiday_ok(jsonb), public.cp_stamp() to authenticated, service_role;

-- ---------- who is in the home ----------
-- Gives each person joining their role and side, and holds the limit of two parents (kids don't count).
create or replace function public.cp_member_in() returns trigger
language plpgsql security definer set search_path = public as $$
declare md text;
begin
  -- holds the home's row, so two people joining at once are counted one after the other
  select mode into md from public.households where id = new.household and mode = 'coparent' for update;
  if md is null then
    if new.role = 'kid' then raise exception 'Only a co-parenting home has kid sign-ins.' using errcode = 'P0001'; end if;
    new.side := null;
    return new;
  end if;
  if new.role = 'kid' then
    if not exists (select 1 from public.docs where household = new.household and path = 'cp_kids/' || new.kid_id) then
      raise exception 'That kid isn''t in this home.' using errcode = 'P0001';
    end if;
  else
    if (select count(*) from public.members where household = new.household and role = 'parent') >= 2 then
      raise exception 'This home already has two parents.' using errcode = 'P0001';
    end if;
    -- the first parent is a, the second b; if one left, whoever joins next takes the empty side
    new.side := case when exists (select 1 from public.members where household = new.household and side = 'a') then 'b' else 'a' end;
    -- a reset code made before this home existed must not open an account in it
    delete from public.reset_codes where user_id = new.user_id;
  end if;
  if exists (select 1 from public.members where household = new.household and lower(color) = lower(new.color)) then
    new.color := coalesce((select x from unnest(array['#C93D62', '#3F5BD0', '#7B4BC4', '#B8560F', '#3C7D22', '#8F6700', '#475569', '#0E7469']) with ordinality as t(x, i)
      where not exists (select 1 from public.members m where m.household = new.household and lower(m.color) = lower(x)) order by i limit 1), new.color);
  end if;
  return new;
end $$;
drop trigger if exists cp_member_in on public.members;
create trigger cp_member_in before insert on public.members for each row execute function public.cp_member_in();

-- A kid's name comes from the family's list of kids, so a kid can't rename themselves as a parent.
create or replace function public.cp_member_edit() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.role = 'kid' and current_user in ('authenticated', 'anon') and new.name is distinct from old.name then
    raise exception 'A parent changes your name.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists cp_member_edit on public.members;
create trigger cp_member_edit before update on public.members for each row execute function public.cp_member_edit();

-- Leaving: a kid can't leave alone. When the last parent goes, the home goes, and the kids' sign-ins with it.
create or replace function public.cp_member_leaving() returns trigger
language plpgsql security definer set search_path = public as $$
declare md text;
begin
  -- holds the home's row, so two parents leaving at once can't each think the other is staying
  select mode into md from public.households where id = old.household and mode = 'coparent' for update;
  if md is not null and old.role = 'kid' and old.user_id = auth.uid() then
    raise exception 'Only a parent can turn off your sign-in.' using errcode = '42501';
  end if;
  return old;
end $$;
drop trigger if exists cp_member_leaving on public.members;
create trigger cp_member_leaving before delete on public.members for each row execute function public.cp_member_leaving();
create or replace function public.cp_member_left() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if old.role = 'kid' then
    -- a kid's account lives only as long as their place in the home
    delete from public.docs where household = old.household
      and (path like 'data/users/' || old.user_id || '/%' or path = 'alertprefs/' || old.user_id);
    delete from auth.users where id = old.user_id;
  elsif public.cp_mode(old.household) = 'coparent'
    and not exists (select 1 from public.members where household = old.household and role = 'parent') then
    delete from public.households where id = old.household;
  end if;
  return null;
end $$;
drop trigger if exists cp_member_left on public.members;
create trigger cp_member_left after delete on public.members for each row execute function public.cp_member_left();

-- A home keeps the kind it was made as, is never "Just me" while co-parenting, and a kid can't change it.
create or replace function public.cp_home_edit() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.mode is distinct from old.mode then raise exception 'A home can''t change its kind.' using errcode = '42501'; end if;
  if old.mode = 'coparent' then
    if current_user in ('authenticated', 'anon') and public.cp_role() is distinct from 'parent' then
      raise exception 'Only a parent can change this.' using errcode = '42501';
    end if;
    new.solo := false;
  end if;
  return new;
end $$;
drop trigger if exists cp_home_edit on public.households;
create trigger cp_home_edit before update on public.households for each row execute function public.cp_home_edit();

/** Start a co-parenting home. Same limits as create_home. The caller is side a. */
create or replace function public.create_coparent_home(p_home text, p_name text, p_other_name text, p_tz text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid; s public.site_settings; me text := left(trim(coalesce(p_name, '')), 40);
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'You already belong to a home.' using errcode = 'P0001'; end if;
  select * into s from public.site_settings where id = 1;
  if s.allow_new_homes is not true then raise exception 'New homes are turned off on this Homebase right now.' using errcode = 'P0001'; end if;
  if (select count(*) from public.households) >= s.max_homes then raise exception 'This Homebase is full. Ask whoever runs it to make room.' using errcode = 'P0001'; end if;
  insert into public.households (name, tz, has_pet, mode, created_by)
  values (coalesce(nullif(left(trim(p_home), 60), ''), 'Our home'), coalesce(nullif(p_tz, ''), 'America/New_York'), false, 'coparent', auth.uid())
  returning id into h;
  insert into public.members (user_id, household, name, color) values (auth.uid(), h, me, '#0E7469');
  insert into public.docs (household, path, coll, data) values (h, 'cp_settings/main', 'cp_settings',
    jsonb_build_object('names', jsonb_build_object('a', me, 'b', left(trim(coalesce(p_other_name, '')), 40))));
  return h;
end $$;
revoke execute on function public.create_coparent_home(text, text, text, text) from public, anon;
grant execute on function public.create_coparent_home(text, text, text, text) to authenticated;

-- join_home as in schema.sql, with one change: kids don't count toward "That home is full", so the second
-- parent can still join after the kids have. (Normal homes have no kids, so nothing changes for them.)
create or replace function public.join_home(p_code text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.join_codes; clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); n int;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then raise exception 'You already belong to a home.' using errcode = 'P0001'; end if;
  -- slow down anyone guessing codes
  if (select count(*) from public.join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many tries. Wait an hour, or ask your partner for a new code.' using errcode = 'P0001';
  end if;
  insert into public.join_attempts (user_id) values (auth.uid());
  select * into c from public.join_codes where code = clean and used_by is null and expires_at > now();
  -- a wrong code returns null (an error would also undo the attempt count above)
  if c.code is null then return null; end if;
  select count(*) into n from public.members where household = c.household and role <> 'kid';
  if n >= 6 then raise exception 'That home is full.' using errcode = 'P0001'; end if;
  -- the first color from the person palette that nobody in this home has yet (each person picks their own later)
  insert into public.members (user_id, household, name, color)
  values (auth.uid(), c.household, left(trim(coalesce(p_name, '')), 40),
          coalesce((select x from unnest(array['#C93D62', '#3F5BD0', '#7B4BC4', '#B8560F', '#3C7D22', '#8F6700', '#475569', '#0E7469']) with ordinality as t(x, i)
                    where not exists (select 1 from public.members m where m.household = c.household and lower(m.color) = lower(x)) order by i limit 1), '#475569'));
  update public.join_codes set used_by = auth.uid(), used_at = now() where code = c.code;
  delete from public.join_attempts where user_id = auth.uid();
  return c.household;
end $$;
revoke execute on function public.join_home(text, text) from public, anon;
grant execute on function public.join_home(text, text) to authenticated;

-- ---------- who may read what ----------
-- Restrictive: added on top of docs_all. Live updates follow it too. (select ...) runs once per query.
drop policy if exists cp_docs_read on public.docs;
create policy cp_docs_read on public.docs as restrictive for select using (
  (select public.cp_role()) is distinct from 'kid'
  or split_part(path, '/', 1) in ('cp_settings', 'cp_kids', 'cp_nights', 'cp_holidays', 'cp_events', 'cp_handoff')
  or path like 'data/users/' || (select auth.uid()) || '/%'
  or path = 'alertprefs/' || (select auth.uid())
);

-- ---------- who may write what ----------
-- Every write to a co-parenting home passes here: straight table writes, doc_set, doc_update and doc_delete.
-- It runs as the caller on purpose: a person's own write arrives as "authenticated", while cp_answer and the
-- other functions in this file arrive as the database owner, and nobody can fake that.
create or replace function public.cp_docs_guard() returns trigger
language plpgsql set search_path = public as $$
declare
  hid uuid := case when tg_op = 'INSERT' then new.household else old.household end;
  p text := case when tg_op = 'INSERT' then new.path else old.path end;
  person boolean := current_user in ('authenticated', 'anon');
  me uuid := auth.uid();
  top text; id text; who text; d jsonb; o jsonb; ask constant text := 'Ask the other parent first: they need to say yes.';
begin
  -- a normal home, or a home being deleted: nothing to add
  if public.cp_mode(hid) is distinct from 'coparent' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'UPDATE' and (new.path <> old.path or new.household <> old.household) then
    raise exception 'A record can''t be moved.' using errcode = '42501';
  end if;
  if tg_op <> 'DELETE' then
    if new.data is null or jsonb_typeof(new.data) <> 'object' then raise exception 'That isn''t a record.' using errcode = 'P0001'; end if;
    new.coll := regexp_replace(p, '/[^/]+$', '');
    new.updated_at := now();
    d := new.data;
  end if;
  if tg_op <> 'INSERT' then o := old.data; end if;

  -- private rows: can_touch already keeps them to their owner
  if p ~ '^data/users/[^/]+/.+' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  top := split_part(p, '/', 1); id := split_part(p, '/', 2);
  if p !~ '^[a-z_]+/[^/]+$' or top not in ('cp_settings', 'cp_kids', 'cp_nights', 'cp_swaps', 'cp_holidays', 'cp_events', 'cp_handoff',
      'cp_messages', 'cp_reads', 'cp_costs', 'cp_settles', 'cp_gifts', 'alertprefs') then
    raise exception 'A co-parenting home doesn''t keep that.' using errcode = '42501';
  end if;

  -- the record: for everyone, including the server's own functions
  if top in ('cp_messages', 'cp_settles') and tg_op <> 'INSERT' then
    -- the same send arriving twice (a phone retrying) changes nothing and is not an error
    if tg_op = 'UPDATE' and person and o ->> 'by' = me::text and (o - 'by' - 'at') = (d - 'by' - 'at') then return null; end if;
    raise exception '%', case top when 'cp_messages' then 'Messages can''t be changed or deleted.' else 'Payments can''t be changed or deleted.' end using errcode = '42501';
  end if;
  if not person then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  who := public.cp_role();
  if who is null then raise exception 'not a member' using errcode = '42501'; end if;

  if top = 'alertprefs' or top = 'cp_reads' then
    if id is distinct from me::text or (top = 'cp_reads' and who <> 'parent') then raise exception 'That belongs to someone else.' using errcode = '42501'; end if;
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if who = 'kid' and top not in ('cp_events', 'cp_handoff') then
    raise exception 'Only a parent can change this.' using errcode = '42501';
  end if;

  -- doc_set on a record that exists arrives here first as an insert; the update below does the checking.
  -- The row is held so it can't vanish in between and let an unchecked insert through.
  if tg_op = 'INSERT' then
    perform 1 from public.docs x where x.household = hid and x.path = p for update;
    if found then return new; end if;
  end if;

  if top = 'cp_events' then
    if who = 'kid' and ((tg_op <> 'INSERT' and coalesce(o ->> 'kid', '') <> public.cp_my_kid())
        or (tg_op <> 'DELETE' and coalesce(d ->> 'kid', '') <> public.cp_my_kid())) then
      raise exception 'You can only add or change your own events.' using errcode = '42501';
    end if;
    if tg_op = 'DELETE' then return old; end if;
    if coalesce(trim(d ->> 'title'), '') = '' or not public.cp_is_date(d ->> 'date') then raise exception 'An event needs a name and a day.' using errcode = 'P0001'; end if;
    if tg_op = 'INSERT' then new.data := d || jsonb_build_object('by', me, 'at', public.cp_stamp());
    else new.data := d || jsonb_build_object('by', o -> 'by', 'at', o -> 'at'); end if;

  elsif top = 'cp_handoff' then
    if tg_op = 'DELETE' then return old; end if;
    if not public.cp_is_date(id) then raise exception 'That isn''t a day.' using errcode = 'P0001'; end if;

  elsif top = 'cp_messages' then
    if jsonb_typeof(d -> 'text') is distinct from 'string' or trim(d ->> 'text') = '' then raise exception 'Write something first.' using errcode = 'P0001'; end if;
    if length(d ->> 'text') > 4000 then raise exception 'That message is too long.' using errcode = 'P0001'; end if;
    new.data := jsonb_build_object('text', d -> 'text', 'by', me, 'at', public.cp_stamp());

  elsif top = 'cp_settles' then
    if coalesce(d ->> 'from', '') not in ('a', 'b') or coalesce(d ->> 'cents', '') !~ '^[1-9]\d{0,9}$' then raise exception 'Say who paid and how much.' using errcode = 'P0001'; end if;
    new.data := d || jsonb_build_object('by', me, 'at', public.cp_stamp());

  elsif top = 'cp_costs' then
    if tg_op = 'DELETE' then return old; end if;
    if coalesce(d ->> 'cents', '') !~ '^\d{1,10}$' or coalesce(d ->> 'paidBy', '') not in ('a', 'b')
       or coalesce(d ->> 'share', '') !~ '^(\d{1,2}|100)$' then raise exception 'A cost needs an amount, who paid, and a split.' using errcode = 'P0001'; end if;
    if tg_op = 'INSERT' then new.data := d || jsonb_build_object('by', me, 'at', public.cp_stamp());
    else new.data := d || jsonb_build_object('by', o -> 'by', 'at', o -> 'at'); end if;

  elsif top = 'cp_swaps' then
    if tg_op = 'DELETE' then raise exception 'A request can be cancelled, not deleted.' using errcode = '42501'; end if;
    if tg_op = 'INSERT' then
      if d ->> 'kind' = 'swap' and public.cp_nights_ok(d -> 'nights') then
        new.data := jsonb_build_object('kind', 'swap', 'nights', d -> 'nights');
      elsif d ->> 'kind' = 'pattern' and public.cp_pattern_ok(d -> 'pattern') then
        new.data := jsonb_build_object('kind', 'pattern', 'pattern', d -> 'pattern');
      elsif d ->> 'kind' = 'holiday' and coalesce(d #>> '{holiday,id}', '') ~ '^[A-Za-z0-9_-]{1,64}$' and (d -> 'holiday') ? 'doc' then
        if jsonb_typeof(d #> '{holiday,doc}') = 'null' then   -- take it away
          if not exists (select 1 from public.docs x where x.household = hid and x.path = 'cp_holidays/' || (d #>> '{holiday,id}')) then
            raise exception 'That holiday is already gone.' using errcode = 'P0001';
          end if;
        elsif not public.cp_holiday_ok(d #> '{holiday,doc}') then
          raise exception 'A holiday needs a name, the first and last night, and who has the kids.' using errcode = 'P0001';
        end if;
        new.data := jsonb_build_object('kind', 'holiday', 'holiday', jsonb_build_object('id', d #> '{holiday,id}', 'doc', d #> '{holiday,doc}'));
      else raise exception 'Pick the nights to ask about.' using errcode = 'P0001'; end if;
      if coalesce(d ->> 'note', '') <> '' then new.data := new.data || jsonb_build_object('note', left(d ->> 'note', 1000)); end if;
      new.data := new.data || jsonb_build_object('by', me, 'at', public.cp_stamp(), 'status', 'asked');
    else
      if (o - 'by' - 'at' - 'status') = (d - 'by' - 'at' - 'status') and o ->> 'by' = me::text and d ->> 'status' = o ->> 'status' then return null; end if;
      if o ->> 'by' is distinct from me::text or d ->> 'status' is distinct from 'cancelled' then
        raise exception 'Only the other parent can answer, and only the one who asked can cancel.' using errcode = '42501';
      end if;
      if o ->> 'status' <> 'asked' then raise exception 'This request was already answered.' using errcode = 'P0001'; end if;
      new.data := o || '{"status":"cancelled"}'::jsonb;
    end if;

  elsif top = 'cp_nights' then
    if public.cp_two_parents() then raise exception '%', ask using errcode = '42501'; end if;
    if tg_op = 'DELETE' then return old; end if;
    if not public.cp_is_date(id) or coalesce(d ->> 'side', '') not in ('a', 'b') or coalesce(d ->> 'why', '') not in ('set', 'swap', 'holiday') then
      raise exception 'A night needs a day and a parent.' using errcode = 'P0001';
    end if;
    new.data := d || jsonb_build_object('by', me);

  elsif top = 'cp_holidays' then   -- a holiday decides who has its nights
    if public.cp_two_parents() then raise exception '%', ask using errcode = '42501'; end if;
    if tg_op = 'DELETE' then return old; end if;
    if not public.cp_holiday_ok(d) then
      raise exception 'A holiday needs a name, the first and last night, and who has the kids.' using errcode = 'P0001';
    end if;

  elsif top = 'cp_settings' then
    if tg_op = 'DELETE' or id <> 'main' then raise exception 'These settings can''t be removed.' using errcode = '42501'; end if;
    if (d -> 'pattern') is distinct from (o -> 'pattern') then
      if public.cp_two_parents() then raise exception '%', ask using errcode = '42501'; end if;
      if coalesce(jsonb_typeof(d -> 'pattern'), 'null') <> 'null' and not public.cp_pattern_ok(d -> 'pattern') then
        raise exception 'That schedule isn''t complete.' using errcode = 'P0001';
      end if;
    end if;
    -- the earlier patterns say who had past nights, so they are held to the same rule
    if (d -> 'past') is distinct from (o -> 'past') then
      if public.cp_two_parents() then raise exception '%', ask using errcode = '42501'; end if;
      if coalesce(jsonb_typeof(d -> 'past'), 'null') <> 'null' and not public.cp_past_ok(d -> 'past') then
        raise exception 'That schedule isn''t complete.' using errcode = 'P0001';
      end if;
    end if;

  elsif top = 'cp_kids' then
    if tg_op = 'DELETE' then return old; end if;
    if coalesce(trim(d ->> 'name'), '') = '' then raise exception 'Add their name.' using errcode = 'P0001'; end if;
    if tg_op = 'INSERT' and public.cp_kid_count() >= 6 then raise exception 'A home can have up to six kids.' using errcode = 'P0001'; end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;   -- gifts
  return new;
end $$;
drop trigger if exists cp_docs_guard on public.docs;
create trigger cp_docs_guard before insert or update or delete on public.docs for each row execute function public.cp_docs_guard();

/** The other parent says yes or no. Yes changes the nights, schedule or holiday in the same step. Returns 'yes' or 'no'. */
create or replace function public.cp_answer(p_id text, p_yes boolean) returns text
language plpgsql security definer set search_path = public as $$
declare h uuid := public.my_household(); s jsonb; ans text := case when p_yes then 'yes' else 'no' end; n record; cur jsonb; was jsonb;
begin
  if public.cp_role() is distinct from 'parent' then raise exception 'Only a parent can answer.' using errcode = '42501'; end if;
  if p_yes is null then raise exception 'Say yes or no.' using errcode = 'P0001'; end if;
  select data into s from public.docs where household = h and path = 'cp_swaps/' || p_id for update;
  if s is null then raise exception 'That request is gone.' using errcode = 'P0002'; end if;
  if s ->> 'by' = auth.uid()::text then raise exception 'The other parent has to answer this one.' using errcode = '42501'; end if;
  if s ->> 'status' is distinct from 'asked' then raise exception 'This request was already answered.' using errcode = 'P0001'; end if;
  if p_yes and s ->> 'kind' = 'swap' then
    -- the request's note stays out of the night: kids can read nights but not requests
    for n in select key, value from jsonb_each(s -> 'nights') loop
      insert into public.docs (household, path, coll, data)
      values (h, 'cp_nights/' || n.key, 'cp_nights', jsonb_build_object('side', n.value, 'why', 'swap', 'by', s -> 'by'))
      on conflict (household, path) do update set data = excluded.data;
    end loop;
  elsif p_yes and s ->> 'kind' = 'holiday' then
    if jsonb_typeof(s #> '{holiday,doc}') = 'object' then
      insert into public.docs (household, path, coll, data)
      values (h, 'cp_holidays/' || (s #>> '{holiday,id}'), 'cp_holidays', s #> '{holiday,doc}')
      on conflict (household, path) do update set data = excluded.data;
    else
      delete from public.docs where household = h and path = 'cp_holidays/' || (s #>> '{holiday,id}');
    end if;
  elsif p_yes and s ->> 'kind' = 'pattern' then
    insert into public.docs (household, path, coll, data) values (h, 'cp_settings/main', 'cp_settings', '{}') on conflict (household, path) do nothing;
    select data into cur from public.docs where household = h and path = 'cp_settings/main' for update;
    -- the pattern being replaced joins the past ones, so nights already gone keep their parent;
    -- any that would only have started on or after the new start never counted, so they go
    select coalesce(jsonb_agg(e order by i), '[]'::jsonb) into was
      from jsonb_array_elements(case when jsonb_typeof(cur -> 'past') = 'array' then cur -> 'past' else '[]'::jsonb end
        || case when jsonb_typeof(cur -> 'pattern') = 'object' then jsonb_build_array(cur -> 'pattern') else '[]'::jsonb end) with ordinality as x(e, i)
      where e ->> 'start' < s #>> '{pattern,start}';
    update public.docs set data = cur || jsonb_build_object('pattern', s -> 'pattern', 'past', was) where household = h and path = 'cp_settings/main';
  end if;
  update public.docs set data = s || jsonb_build_object('status', ans, 'answeredBy', auth.uid(), 'answeredAt', public.cp_stamp())
   where household = h and path = 'cp_swaps/' || p_id;
  return ans;
end $$;
revoke execute on function public.cp_answer(text, boolean) from public, anon;
grant execute on function public.cp_answer(text, boolean) to authenticated;

-- ---------- a kid's sign-in ----------
create table if not exists public.cp_kid_codes (
  code_hash text primary key,
  household uuid not null references public.households(id) on delete cascade,
  kid_id text not null,
  made_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  used_at timestamptz
);
create index if not exists cp_kid_codes_kid on public.cp_kid_codes (household, kid_id);
-- wrong codes typed, so nobody can sit and guess (the caller isn't signed in yet)
create table if not exists public.cp_kid_tries (who text not null, at timestamptz not null default now());
create index if not exists cp_kid_tries_at on public.cp_kid_tries (at);
alter table public.cp_kid_codes enable row level security;
alter table public.cp_kid_tries enable row level security;
revoke all on public.cp_kid_codes, public.cp_kid_tries from public, anon, authenticated;
grant all on public.cp_kid_codes, public.cp_kid_tries to service_role;

create or replace function public.cp_code_hash(p_code text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(digest('kid:' || upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;
revoke execute on function public.cp_code_hash(text) from public, anon, authenticated;

/** A one-time code for a kid's phone, good for 24 hours. Replaces the kid's unused one. */
create or replace function public.make_kid_code(p_kid_id text) returns text
language plpgsql security definer set search_path = public as $$
declare h uuid := public.my_household(); c text;
begin
  if public.cp_role() is distinct from 'parent' then raise exception 'Only a parent can make a code.' using errcode = '42501'; end if;
  if not exists (select 1 from public.docs where household = h and path = 'cp_kids/' || p_kid_id) then
    raise exception 'That kid isn''t in this home.' using errcode = 'P0001';
  end if;
  delete from public.cp_kid_codes where household = h and kid_id = p_kid_id;
  c := public.random_code(8, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789');
  insert into public.cp_kid_codes (code_hash, household, kid_id, made_by) values (public.cp_code_hash(c), h, p_kid_id, auth.uid());
  return left(c, 4) || '-' || right(c, 4);
end $$;

/** Turn a kid's sign-in off: their account and any waiting code are gone. True if there was a sign-in. */
create or replace function public.remove_kid_signin(p_kid_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare h uuid := public.my_household();
begin
  if public.cp_role() is distinct from 'parent' then raise exception 'Only a parent can do this.' using errcode = '42501'; end if;
  delete from public.cp_kid_codes where household = h and kid_id = p_kid_id;
  delete from public.members where household = h and role = 'kid' and kid_id = p_kid_id;   -- cp_member_left removes the account
  return found;
end $$;

/** Which kids have a sign-in, and since when. */
create or replace function public.kid_signins() returns table (kid_id text, since timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.cp_role() is distinct from 'parent' then raise exception 'Only a parent can see this.' using errcode = '42501'; end if;
  return query select m.kid_id, m.created_at from public.members m where m.household = public.my_household() and m.role = 'kid' order by m.created_at;
end $$;
revoke execute on function public.make_kid_code(text), public.remove_kid_signin(text), public.kid_signins() from public, anon;
grant execute on function public.make_kid_code(text), public.remove_kid_signin(text), public.kid_signins() to authenticated;

/** Account function only. Uses up a code: { ok, name, user_id, email } (user_id null: no account yet), or { error: slow | bad | full }.
    Refusals are returned, not raised, so the count of wrong tries is kept. */
create or replace function public.redeem_kid_code(p_code text, p_from text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare c public.cp_kid_codes; w text := left(coalesce(nullif(p_from, ''), 'unknown'), 100); u uuid; em text;
begin
  perform pg_advisory_xact_lock(hashtext('redeem_kid_code'));   -- one at a time, so parallel guesses are all counted
  delete from public.cp_kid_tries where at < now() - interval '1 hour';
  if (select count(*) from public.cp_kid_tries where who = w) >= 10 or (select count(*) from public.cp_kid_tries) >= 1000 then
    return '{"error":"slow"}'::jsonb;
  end if;
  select k.* into c from public.cp_kid_codes k where k.code_hash = public.cp_code_hash(p_code) and k.used_at is null and k.expires_at > now()
    and exists (select 1 from public.docs d where d.household = k.household and d.path = 'cp_kids/' || k.kid_id) for update;
  if c.code_hash is null then
    insert into public.cp_kid_tries (who) values (w);
    return '{"error":"bad"}'::jsonb;
  end if;
  select m.user_id, a.email into u, em from public.members m join auth.users a on a.id = m.user_id where m.household = c.household and m.kid_id = c.kid_id;
  if u is null and not public.signup_room() then return '{"error":"full"}'::jsonb; end if;   -- the code is not used up
  update public.cp_kid_codes set used_at = now() where code_hash = c.code_hash;
  return jsonb_build_object('ok', true, 'user_id', u, 'email', em,
    'name', (select left(trim(d.data ->> 'name'), 40) from public.docs d where d.household = c.household and d.path = 'cp_kids/' || c.kid_id));
end $$;

/** Account function only. Puts the account just made for a code into the home the code was for.
    False if the sign-in was turned off meanwhile or the kid already has one: the new account is then not needed. */
create or replace function public.add_kid_member(p_code text, p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare c public.cp_kid_codes; nm text;
begin
  select * into c from public.cp_kid_codes where code_hash = public.cp_code_hash(p_code) and used_at > now() - interval '10 minutes' for update;
  if c.code_hash is null then return false; end if;
  if exists (select 1 from public.members where (household = c.household and kid_id = c.kid_id) or user_id = p_user) then return false; end if;
  select left(trim(data ->> 'name'), 40) into nm from public.docs where household = c.household and path = 'cp_kids/' || c.kid_id;
  if nm is null then return false; end if;
  insert into public.members (user_id, household, name, role, kid_id) values (p_user, c.household, nm, 'kid', c.kid_id);
  return true;
end $$;
revoke execute on function public.redeem_kid_code(text, text), public.add_kid_member(text, uuid) from public, anon, authenticated;
grant execute on function public.redeem_kid_code(text, text), public.add_kid_member(text, uuid) to service_role;

-- A kid taken off the list loses their sign-in; a renamed kid is renamed everywhere.
create or replace function public.cp_kid_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text := split_part(old.path, '/', 2);
begin
  if tg_op = 'DELETE' then
    delete from public.cp_kid_codes where household = old.household and kid_id = k;
    delete from public.members where household = old.household and role = 'kid' and kid_id = k;
  elsif new.data ->> 'name' is distinct from old.data ->> 'name' then
    update public.members set name = left(trim(new.data ->> 'name'), 40) where household = old.household and role = 'kid' and kid_id = k;
  end if;
  return null;
end $$;
drop trigger if exists cp_kid_changed on public.docs;
create trigger cp_kid_changed after update or delete on public.docs for each row when (old.coll = 'cp_kids') execute function public.cp_kid_changed();

-- ---------- closing doors that are fine between partners but not between co-parents ----------
-- Password reset codes: nobody in a co-parenting home can make one for anyone else there (it would open the
-- other parent's private rows), and kid accounts have none at all. Only the site's host still can, for a parent.
create or replace function public.cp_no_reset() returns trigger
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if exists (select 1 from public.members where user_id = auth.uid() and role = 'kid') then
    raise exception 'Only a grown-up can do this.' using errcode = '42501';
  end if;
  select m.role, h.mode into t from public.members m join public.households h on h.id = m.household where m.user_id = new.user_id;
  if t.role = 'kid' then raise exception 'Make a sign-in code for them instead.' using errcode = '42501'; end if;
  if t.mode = 'coparent' and not public.is_site_admin() then
    raise exception 'In a co-parenting home nobody can reset someone else''s password. Ask the person who runs this Homebase.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists cp_no_reset on public.reset_codes;
create trigger cp_no_reset before insert or update of code_hash on public.reset_codes for each row execute function public.cp_no_reset();

-- Join codes: only a parent makes one, and only while there is room for a second parent.
create or replace function public.cp_join_code() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.cp_mode(new.household) = 'coparent' then
    if public.cp_role() = 'kid' then raise exception 'Only a parent can invite someone.' using errcode = '42501'; end if;
    if (select count(*) from public.members where household = new.household and role = 'parent') >= 2 then
      raise exception 'Both parents are already here.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cp_join_code on public.join_codes;
create trigger cp_join_code before insert on public.join_codes for each row execute function public.cp_join_code();

-- Calendar and Siri links work without signing in and skip the row rules, so a kid never gets them.
create or replace function public.cp_no_kid_links() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.members where user_id = new.user_id and role = 'kid') then
    raise exception 'Only a parent can have these links.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists cp_no_kid_links on public.user_tokens;
create trigger cp_no_kid_links before insert on public.user_tokens for each row execute function public.cp_no_kid_links();

-- Photos: a kid adds and removes only their own profile photo; a parent anything but the other parent's.
create or replace function public.cp_photo_ok(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare r text := public.cp_role(); o text := substring(p_name from '^[^/]+/people/([0-9a-f-]{36})-');
begin
  if r is null or coalesce(o = auth.uid()::text, false) then return true; end if;
  if r = 'kid' then return false; end if;
  return not exists (select 1 from public.members where user_id::text = o and household = public.my_household() and role = 'parent');
end $$;
revoke execute on function public.cp_photo_ok(text) from public, anon;
grant execute on function public.cp_photo_ok(text) to authenticated, service_role;
drop policy if exists cp_photos_write on storage.objects;
create policy cp_photos_write on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'photos' or public.cp_photo_ok(name));
drop policy if exists cp_photos_delete on storage.objects;
create policy cp_photos_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'photos' or public.cp_photo_ok(name));

-- ---------- alerts ----------
-- Sends only what happened and where; the notify function looks the rest up and never repeats a message's words.
create or replace function public.cp_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text; s text; k text;
begin
  if tg_op = 'INSERT' then
    k := case new.coll when 'cp_messages' then 'message' when 'cp_swaps' then 'swap' when 'cp_events' then 'event' end;
  elsif new.coll = 'cp_swaps' and old.data ->> 'status' = 'asked' and new.data ->> 'status' in ('yes', 'no') then k := 'answer';
  end if;
  if k is null or public.cp_mode(new.household) is distinct from 'coparent' then return null; end if;
  select decrypted_secret into u from vault.decrypted_secrets where name = 'notify_url';
  select decrypted_secret into s from vault.decrypted_secrets where name = 'cron_secret';
  if u is not null then
    perform net.http_post(url := u, timeout_milliseconds := 30000,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', s),
      body := jsonb_build_object('type', 'coparent', 'kind', k, 'household', new.household, 'path', new.path));
  end if;
  return null;
end $$;
drop trigger if exists cp_notify on public.docs;
create trigger cp_notify after insert or update on public.docs
  for each row when (new.coll in ('cp_messages', 'cp_swaps', 'cp_events')) execute function public.cp_notify();

-- Trigger functions are never called directly.
revoke execute on function public.cp_member_in(), public.cp_member_edit(), public.cp_member_leaving(), public.cp_member_left(),
  public.cp_home_edit(), public.cp_docs_guard(), public.cp_kid_changed(), public.cp_no_reset(), public.cp_join_code(),
  public.cp_no_kid_links(), public.cp_notify() from public, anon, authenticated;

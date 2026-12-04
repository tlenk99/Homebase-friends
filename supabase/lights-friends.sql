-- ---------- lights for every home (Govee, LIFX, Alexa routine buttons) ----------
-- Each home connects its own account. Keys and Alexa links stay in the vault; only the lights
-- function reads them. The app reads the lights and buttons (no secrets) and changes them only
-- through the lights function.
create table if not exists public.fl_lights (
  household uuid not null references public.households(id) on delete cascade,
  id text not null,                      -- provider:device
  provider text not null,                -- govee | lifx
  sku text not null default '',
  device text not null,
  name text not null default '',
  room text not null default '',
  caps jsonb not null default '{}'::jsonb,   -- { color: bool, brightness: [min,max] }
  is_on boolean not null default false,
  brightness int not null default 100,
  color text,
  reachable boolean not null default true,
  sort int not null default 0,
  primary key (household, id)
);
create table if not exists public.fl_buttons (
  household uuid not null references public.households(id) on delete cascade,
  id text not null,
  name text not null,
  room text not null default '',
  created_at timestamptz not null default now(),
  primary key (household, id)
);
-- When each home last read its lights' state, so phones don't ask the brands too often.
create table if not exists public.fl_sync (
  household uuid primary key references public.households(id) on delete cascade,
  state_at timestamptz,
  providers text[] not null default '{}'
);
alter table public.fl_lights enable row level security;
alter table public.fl_buttons enable row level security;
alter table public.fl_sync enable row level security;
drop policy if exists fl_lights_read on public.fl_lights;
create policy fl_lights_read on public.fl_lights for select using (household = public.my_household());
drop policy if exists fl_buttons_read on public.fl_buttons;
create policy fl_buttons_read on public.fl_buttons for select using (household = public.my_household());
drop policy if exists fl_sync_read on public.fl_sync;
create policy fl_sync_read on public.fl_sync for select using (household = public.my_household());
revoke all on public.fl_lights, public.fl_buttons, public.fl_sync from anon, authenticated;
grant select on public.fl_lights, public.fl_buttons, public.fl_sync to authenticated;
grant all on public.fl_lights, public.fl_buttons, public.fl_sync to service_role;
grant update (lights_mode) on public.households to service_role;

-- A home's light keys and Alexa links, in the vault under "light:<household>:<kind>".
create or replace function public.fl_secret_set(p_household uuid, p_kind text, p_value text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare n text := 'light:' || p_household || ':' || p_kind; sid uuid;
begin
  select id into sid from vault.secrets where name = n;
  if sid is null then perform vault.create_secret(p_value, n); else perform vault.update_secret(sid, p_value); end if;
end $$;
create or replace function public.fl_secret_get(p_household uuid, p_kind text) returns text
language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'light:' || p_household || ':' || p_kind limit 1
$$;
create or replace function public.fl_secret_del(p_household uuid, p_kind text) returns void
language sql security definer set search_path = public, vault as $$
  delete from vault.secrets where name = 'light:' || p_household || ':' || p_kind
$$;
revoke execute on function public.fl_secret_set(uuid, text, text), public.fl_secret_get(uuid, text), public.fl_secret_del(uuid, text) from public, anon, authenticated;
grant execute on function public.fl_secret_set(uuid, text, text), public.fl_secret_get(uuid, text), public.fl_secret_del(uuid, text) to service_role;

-- A home that is deleted takes its keys with it.
create or replace function public.fl_forget_home() returns trigger
language plpgsql security definer set search_path = public, vault as $$
begin
  delete from vault.secrets where name like 'light:' || old.id || ':%';
  return old;
end $$;
drop trigger if exists fl_forget_home on public.households;
create trigger fl_forget_home after delete on public.households for each row execute function public.fl_forget_home();

-- the 3D home on the Lights tab: where each room and light sits (saved by the lights function)
alter table public.fl_sync add column if not exists layout jsonb;
alter table public.fl_sync add column if not exists plan_image text;   -- a small copy of the floor plan picture

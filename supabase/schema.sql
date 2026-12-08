-- Nöro-Dönüşüm PostgreSQL Veritabanı Şeması (Supabase)
-- Supabase Dashboard -> SQL Editor bölümüne yapıştırıp Run butonuna basın.

create table if not exists public.user_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  theme text not null default 'light',
  onboarded boolean not null default false,
  profile jsonb not null default '{}'::jsonb,
  habit_target jsonb not null default '{}'::jsonb,
  schedule jsonb not null default '[]'::jsonb,
  rewards jsonb not null default '[]'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  craving_logs jsonb not null default '[]'::jsonb,
  last_task_date text,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_states_updated_at on public.user_states;
create trigger trg_user_states_updated_at
before update on public.user_states
for each row
execute function public.set_updated_at();

-- Satır Bazlı Güvenlik (RLS): Her kullanıcı yalnızca kendi verisini okuyup yazabilir.
alter table public.user_states enable row level security;

drop policy if exists "Kullanıcı kendi verisini görebilir" on public.user_states;
create policy "Kullanıcı kendi verisini görebilir"
  on public.user_states
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Kullanıcı kendi verisini oluşturabilir" on public.user_states;
create policy "Kullanıcı kendi verisini oluşturabilir"
  on public.user_states
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Kullanıcı kendi verisini güncelleyebilir" on public.user_states;
create policy "Kullanıcı kendi verisini güncelleyebilir"
  on public.user_states
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Kullanıcı kendi verisini silebilir" on public.user_states;
create policy "Kullanıcı kendi verisini silebilir"
  on public.user_states
  for delete
  to authenticated
  using (auth.uid() = user_id);


-- Web Push Bildirim Abonelikleri
create table if not exists public.push_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscription jsonb not null,
  interval_hours integer not null default 6,
  enabled boolean not null default true,
  journey_started_at timestamptz,
  last_notified_at timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
before update on public.push_subscriptions
for each row
execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;

drop policy if exists "Kullanıcı kendi bildirim ayarını görebilir" on public.push_subscriptions;
create policy "Kullanıcı kendi bildirim ayarını görebilir"
  on public.push_subscriptions for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Kullanıcı kendi bildirim ayarını oluşturabilir" on public.push_subscriptions;
create policy "Kullanıcı kendi bildirim ayarını oluşturabilir"
  on public.push_subscriptions for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Kullanıcı kendi bildirim ayarını güncelleyebilir" on public.push_subscriptions;
create policy "Kullanıcı kendi bildirim ayarını güncelleyebilir"
  on public.push_subscriptions for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Kullanıcı kendi bildirim ayarını silebilir" on public.push_subscriptions;
create policy "Kullanıcı kendi bildirim ayarını silebilir"
  on public.push_subscriptions for delete to authenticated
  using (auth.uid() = user_id);

alter table public.push_subscriptions
  add column if not exists task_reminders_enabled boolean not null default true,
  add column if not exists timezone_offset_min integer not null default -180,
  add column if not exists notified_task_keys jsonb not null default '[]'::jsonb;

create table if not exists public.academy_modules (
  id uuid primary key default gen_random_uuid(),
  module_number integer not null check (module_number > 0),
  level text not null check (level in (
    'Foundations',
    'Planning & Setup',
    'Herd & Farm Management',
    'Business & Growth'
  )),
  title text not null check (length(trim(title)) > 0),
  slug text not null unique check (length(trim(slug)) > 0),
  summary text not null default '',
  learning_outcomes jsonb not null default '[]'::jsonb
    check (jsonb_typeof(learning_outcomes) = 'array'),
  lessons jsonb not null default '[]'::jsonb
    check (jsonb_typeof(lessons) = 'array'),
  assignment text not null default '',
  review_questions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(review_questions) = 'array'),
  is_published boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists academy_modules_published_order_idx
  on public.academy_modules (is_published, module_number);

alter table public.academy_modules enable row level security;

drop policy if exists "Published modules are readable by everyone" on public.academy_modules;
create policy "Published modules are readable by everyone"
  on public.academy_modules
  for select
  to anon, authenticated
  using (
    is_published
    or (auth.jwt() -> 'app_metadata' ->> 'academy_admin') = 'true'
  );

drop policy if exists "Academy admins can insert modules" on public.academy_modules;
create policy "Academy admins can insert modules"
  on public.academy_modules
  for insert
  to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'academy_admin') = 'true');

drop policy if exists "Academy admins can update modules" on public.academy_modules;
create policy "Academy admins can update modules"
  on public.academy_modules
  for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'academy_admin') = 'true')
  with check ((auth.jwt() -> 'app_metadata' ->> 'academy_admin') = 'true');

drop policy if exists "Academy admins can delete modules" on public.academy_modules;
create policy "Academy admins can delete modules"
  on public.academy_modules
  for delete
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'academy_admin') = 'true');

grant select on public.academy_modules to anon, authenticated;
grant insert, update, delete on public.academy_modules to authenticated;

create or replace function public.set_academy_module_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_academy_module_updated_at on public.academy_modules;
create trigger set_academy_module_updated_at
  before update on public.academy_modules
  for each row
  execute function public.set_academy_module_updated_at();

-- ---------------------------------------------------------------------------
-- Raidbound TCG — optional cloud save sync (Supabase)
-- Run this in the Supabase SQL editor after creating a free project.
-- ---------------------------------------------------------------------------

create table if not exists public.user_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  save_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_saves enable row level security;

drop policy if exists "Users can read own save" on public.user_saves;
create policy "Users can read own save"
  on public.user_saves for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own save" on public.user_saves;
create policy "Users can insert own save"
  on public.user_saves for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own save" on public.user_saves;
create policy "Users can update own save"
  on public.user_saves for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own save" on public.user_saves;
create policy "Users can delete own save"
  on public.user_saves for delete
  using (auth.uid() = user_id);

create or replace function public.set_user_saves_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_user_saves_updated_at on public.user_saves;
create trigger set_user_saves_updated_at
  before insert or update on public.user_saves
  for each row
  execute function public.set_user_saves_updated_at();

-- جدول واحد لكل السجلات. كل مستخدم يرى سجلاته فقط، والزائر بلا دخول لا يرى شيئًا.
create table public.items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  type text not null,
  data jsonb not null,
  deleted boolean not null default false,
  updated timestamptz not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index items_sync on public.items (user_id, synced_at);

alter table public.items enable row level security;
create policy "own rows: read" on public.items for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: add" on public.items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: edit" on public.items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.items from anon, authenticated;
grant select, insert, update on public.items to authenticated;

-- نسخة أقدم من جهاز آخر لا تستبدل الأحدث
create function public.items_keep_newest() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated <= old.updated then return null; end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;
create trigger items_keep_newest before insert or update on public.items for each row execute function public.items_keep_newest();
revoke execute on function public.items_keep_newest() from public, anon, authenticated;

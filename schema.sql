create table projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 80),
  entry text not null default 'index.html',
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  live uuid,
  pinned boolean not null default false,
  created bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated bigint not null default (extract(epoch from now()) * 1000)::bigint
);
create table deploys (
  id uuid primary key,
  project_id uuid not null references projects on delete cascade,
  created bigint not null default (extract(epoch from now()) * 1000)::bigint
);
alter table projects enable row level security;
alter table deploys enable row level security;
create policy own on projects for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy own on deploys for all to authenticated
  using (exists (select 1 from projects p where p.id = project_id and p.owner = auth.uid()))
  with check (exists (select 1 from projects p where p.id = project_id and p.owner = auth.uid()));
grant select, insert, update, delete on projects, deploys to authenticated;

create function site(t text) returns table (owner uuid, live uuid, entry text)
language sql stable security definer set search_path = '' as
$$ select p.owner, p.live, p.entry from public.projects p where p.token = t and p.live is not null $$;
grant execute on function site(text) to anon, authenticated;

insert into storage.buckets (id, name, public) values ('drafts', 'drafts', false), ('sites', 'sites', true);
create policy own_files on storage.objects for all to authenticated
  using (bucket_id in ('drafts', 'sites') and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('drafts', 'sites') and (storage.foldername(name))[1] = auth.uid()::text);

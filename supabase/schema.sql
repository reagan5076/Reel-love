-- Double Feature: paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run once on a fresh project.

create extension if not exists pgcrypto;

-- ---------- couples & people ----------
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Us',
  invite_code text unique not null default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null,
  avatar_url text,
  couple_id uuid references public.couples on delete set null,
  created_at timestamptz not null default now()
);

-- helper: my couple id (used in policies)
create or replace function public.my_couple() returns uuid
language sql stable security definer set search_path = public as
$$ select couple_id from public.profiles where id = auth.uid() $$;

-- create a couple and put me in it; returns the invite code for my partner
create or replace function public.create_couple(couple_name text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.couples;
begin
  insert into public.couples(name) values (coalesce(nullif(couple_name,''),'Us')) returning * into c;
  update public.profiles set couple_id = c.id where id = auth.uid();
  return c.invite_code;
end $$;

-- join my partner's couple with their code (max two people per couple)
create or replace function public.join_couple(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid; n int;
begin
  select id into cid from public.couples where invite_code = upper(trim(code));
  if cid is null then raise exception 'That code does not match a couple'; end if;
  select count(*) into n from public.profiles where couple_id = cid and id <> auth.uid();
  if n >= 2 then raise exception 'That couple is already full'; end if;
  update public.profiles set couple_id = cid where id = auth.uid();
  return cid;
end $$;

-- ---------- lists, rankings, picks ----------
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid references public.couples on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,  -- who added it
  scope text not null check (scope in ('mine','ours')),
  tmdb_id int not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year text,
  created_at timestamptz not null default now()
);
create unique index list_mine_uq on public.list_items(user_id, tmdb_id, media_type) where scope = 'mine';
create unique index list_ours_uq on public.list_items(couple_id, tmdb_id, media_type) where scope = 'ours';

create table public.rankings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  tmdb_id int not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  year text,
  bucket text not null check (bucket in ('love','fine','meh')),
  sort_key double precision not null,          -- lower = better, within the bucket
  watched_on text,                             -- streaming service, "Theater", etc.
  watched_where text,                          -- free-text place: "AMC Grapevine", "Couch"
  created_at timestamptz not null default now(),
  unique (user_id, tmdb_id, media_type)
);

create table public.picks (
  couple_id uuid not null references public.couples on delete cascade,
  day date not null,
  user_id uuid not null references public.profiles on delete cascade,
  votes jsonb not null default '[]',
  created_at timestamptz not null default now(),
  primary key (couple_id, day, user_id)
);

-- ---------- social ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  couple_id uuid references public.couples on delete set null,
  kind text not null check (kind in ('rank','want','pick')),
  tmdb_id int not null,
  media_type text not null,
  title text not null,
  poster_path text,
  year text,
  bucket text,
  score numeric(3,1),
  caption text check (char_length(caption) <= 500),
  watched_on text,
  watched_where text,
  photo_url text,
  created_at timestamptz not null default now()
);
create index posts_created on public.posts(created_at desc);

create table public.likes (
  post_id uuid references public.posts on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create table public.follows (
  follower uuid references public.profiles on delete cascade,
  followee uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

-- ---------- security (row level security) ----------
alter table public.couples enable row level security;
alter table public.profiles enable row level security;
alter table public.list_items enable row level security;
alter table public.rankings enable row level security;
alter table public.picks enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;

create policy "see my couple" on public.couples for select to authenticated using (id = public.my_couple());
create policy "rename my couple" on public.couples for update to authenticated using (id = public.my_couple());

create policy "profiles are public" on public.profiles for select to authenticated using (true);
create policy "create my profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "edit my profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "lists are public" on public.list_items for select to authenticated using (true);
create policy "add to lists" on public.list_items for insert to authenticated
  with check (user_id = auth.uid() and (scope = 'mine' or couple_id = public.my_couple()));
create policy "remove from lists" on public.list_items for delete to authenticated
  using (user_id = auth.uid() or (scope = 'ours' and couple_id = public.my_couple()));

create policy "rankings are public" on public.rankings for select to authenticated using (true);
create policy "my rankings" on public.rankings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "couple sees picks" on public.picks for select to authenticated using (couple_id = public.my_couple());
create policy "my picks" on public.picks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = public.my_couple());

create policy "posts are public" on public.posts for select to authenticated using (true);
create policy "my posts" on public.posts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "likes are public" on public.likes for select to authenticated using (true);
create policy "my likes" on public.likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "comments are public" on public.comments for select to authenticated using (true);
create policy "my comments" on public.comments for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "follows are public" on public.follows for select to authenticated using (true);
create policy "my follows" on public.follows for all to authenticated using (follower = auth.uid()) with check (follower = auth.uid());

-- ---------- photo storage (snack & date-night pics, avatars) ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
  on conflict (id) do nothing;
create policy "upload my photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete my photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- make sure signed-in users can reach these tables through the app (row level security above still applies)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.my_couple(), public.create_couple(text), public.join_couple(text) to authenticated;

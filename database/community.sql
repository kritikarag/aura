-- Aura community (the Wall): anonymous posts, replies, gentle reactions, a daily status, reports.
-- Run this in Supabase → SQL Editor AFTER database/sync.sql. Steps are in database/SETUP-COMMUNITY.md.
--
-- How it stays safe:
--  * Nobody writes posts or replies directly. They go through the Worker, which checks them with AI
--    first, then calls community_publish() below with a secret only the Worker knows.
--  * Readers never see who wrote anything: the author column can't be read, only a random nickname.
--  * Posts that suggest someone is in danger are saved as "private" (only the author sees them).
--  * Three reports hide a post or reply until a moderator looks at it.
--  * Moderators (you) are listed in the moderators table and can hide, restore, remove or ban.

-- ---------- tables ----------
create table if not exists community_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  nickname text not null unique,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references auth.users on delete cascade,
  nickname text not null,
  kind text not null default 'post' check (kind in ('post', 'status')),
  body text not null check (char_length(body) between 1 and 2000),
  theme text check (char_length(theme) <= 40),
  want smallint not null default 0 check (want between 0 and 2),
  status text not null default 'visible' check (status in ('visible', 'hidden', 'private', 'removed')),
  report_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists posts_feed on posts (status, kind, created_at desc);

create table if not exists replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts on delete cascade,
  author uuid not null references auth.users on delete cascade,
  nickname text not null,
  body text not null check (char_length(body) between 1 and 600),
  status text not null default 'visible' check (status in ('visible', 'hidden', 'removed')),
  report_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists replies_post on replies (post_id, created_at);

create table if not exists reactions (
  post_id uuid not null references posts on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('hug', 'heart', 'strength', 'grow', 'pray', 'feel')),
  created_at timestamptz not null default now(),
  primary key (post_id, author, kind)
);

-- If an older version of this file was run before, switch to the emoji reaction kinds.
alter table reactions drop constraint if exists reactions_kind_check;
alter table reactions add constraint reactions_kind_check check (kind in ('hug', 'heart', 'strength', 'grow', 'pray', 'feel'));

create table if not exists reports (
  id bigserial primary key,
  target_kind text not null check (target_kind in ('post', 'reply')),
  target_id uuid not null,
  reporter uuid not null default auth.uid() references auth.users on delete cascade,
  reason text check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  unique (target_kind, target_id, reporter)
);

create table if not exists moderators (user_id uuid primary key references auth.users on delete cascade);

-- The secret shared with the Worker. No policies, so it can't be read through the API at all.
create table if not exists community_secret (id int primary key default 1 check (id = 1), secret text not null);

alter table community_profiles enable row level security;
alter table posts enable row level security;
alter table replies enable row level security;
alter table reactions enable row level security;
alter table reports enable row level security;
alter table moderators enable row level security;
alter table community_secret enable row level security;

create or replace function is_mod() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from moderators where user_id = auth.uid());
$$;

-- ---------- who can read and change what ----------
-- Hide the author column from everyone: readers get the columns listed here, never author.
revoke all on posts, replies, reactions, reports, community_profiles, moderators, community_secret from anon, authenticated;
grant select (id, nickname, kind, body, theme, want, status, report_count, created_at) on posts to authenticated;
grant select (id, post_id, nickname, body, status, report_count, created_at) on replies to authenticated;
grant delete on posts, replies to authenticated;
grant update (status) on posts, replies to authenticated;
grant insert (post_id, kind) on reactions to authenticated;
grant delete on reactions to authenticated;
grant insert (target_kind, target_id, reason) on reports to authenticated;
grant usage on sequence reports_id_seq to authenticated;
grant select on reports to authenticated;
grant select (user_id) on moderators to authenticated;

drop policy if exists "read posts" on posts;
create policy "read posts" on posts for select to authenticated
  using (status = 'visible' or author = auth.uid() or is_mod());
drop policy if exists "delete own posts" on posts;
create policy "delete own posts" on posts for delete to authenticated using (author = auth.uid());
drop policy if exists "moderate posts" on posts;
create policy "moderate posts" on posts for update to authenticated using (is_mod()) with check (is_mod());

drop policy if exists "read replies" on replies;
create policy "read replies" on replies for select to authenticated
  using (
    (status = 'visible' and exists (select 1 from posts p where p.id = post_id and p.status = 'visible'))
    or author = auth.uid() or is_mod()
  );
drop policy if exists "delete own replies" on replies;
create policy "delete own replies" on replies for delete to authenticated using (author = auth.uid());
drop policy if exists "moderate replies" on replies;
create policy "moderate replies" on replies for update to authenticated using (is_mod()) with check (is_mod());

drop policy if exists "react" on reactions;
create policy "react" on reactions for insert to authenticated
  with check (author = auth.uid() and exists (select 1 from posts p where p.id = post_id and p.status = 'visible'));
drop policy if exists "unreact" on reactions;
create policy "unreact" on reactions for delete to authenticated using (author = auth.uid());

drop policy if exists "report" on reports;
create policy "report" on reports for insert to authenticated with check (reporter = auth.uid());
drop policy if exists "mods read reports" on reports;
create policy "mods read reports" on reports for select to authenticated using (is_mod());

drop policy if exists "mods list" on moderators;
create policy "mods list" on moderators for select to authenticated using (user_id = auth.uid());

-- ---------- publishing (called only by the Worker) ----------
create or replace function community_publish(
  p_secret text, p_kind text, p_body text, p_theme text default null, p_want int default 0,
  p_status text default 'visible', p_post uuid default null
) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  nick text;
  new_id uuid;
  adjs text[] := array['Quiet','Gentle','Soft','Warm','Still','Kind','Calm','Slow','Brave','Tender','Steady','Patient'];
  nouns text[] := array['Fern','River','Lamp','Moss','Cloud','Pebble','Willow','Lantern','Harbor','Sparrow','Meadow','Ember'];
  tries int := 0;
begin
  if p_secret is null or p_secret <> (select secret from community_secret where id = 1) then
    raise exception 'not allowed';
  end if;
  if uid is null then raise exception 'sign in first'; end if;
  if exists (select 1 from community_profiles where user_id = uid and banned) then
    raise exception 'banned';
  end if;

  -- a random, stable nickname for this person
  select nickname into nick from community_profiles where user_id = uid;
  while nick is null loop
    tries := tries + 1;
    begin
      insert into community_profiles (user_id, nickname)
      values (uid, adjs[1 + floor(random() * 12)::int] || ' ' || nouns[1 + floor(random() * 12)::int]
                   || case when tries > 3 then ' ' || (10 + floor(random() * 90)::int) else '' end)
      returning nickname into nick;
    exception when unique_violation then
      if tries > 20 then raise; end if;
    end;
  end loop;

  if p_kind in ('post', 'status') then
    if (select count(*) from posts where author = uid and created_at > now() - interval '1 day') >= 10 then
      raise exception 'daily post limit';
    end if;
    if p_status not in ('visible', 'hidden', 'private') then raise exception 'bad status'; end if;
    insert into posts (author, nickname, kind, body, theme, want, status)
    values (uid, nick, p_kind, p_body, p_theme, coalesce(p_want, 0), p_status)
    returning id into new_id;
  elsif p_kind = 'reply' then
    if not exists (select 1 from posts where id = p_post and status = 'visible') then
      raise exception 'post not found';
    end if;
    if (select count(*) from replies where author = uid and created_at > now() - interval '1 day') >= 30 then
      raise exception 'daily reply limit';
    end if;
    if p_status not in ('visible', 'hidden') then raise exception 'bad status'; end if;
    insert into replies (post_id, author, nickname, body, status)
    values (p_post, uid, nick, p_body, p_status)
    returning id into new_id;
  else
    raise exception 'bad kind';
  end if;
  return json_build_object('id', new_id, 'nickname', nick);
end;
$$;
revoke all on function community_publish from public, anon;
grant execute on function community_publish to authenticated;

-- ---------- reading helpers ----------
-- Reaction counts for some posts, and which ones I gave, without revealing who reacted.
create or replace function post_reactions(ids uuid[])
returns table (post_id uuid, kind text, n bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  select r.post_id, r.kind, count(*), bool_or(r.author = auth.uid())
  from reactions r join posts p on p.id = r.post_id
  where r.post_id = any(ids) and (p.status = 'visible' or p.author = auth.uid())
  group by r.post_id, r.kind;
$$;
grant execute on function post_reactions to authenticated;

-- Which of these posts and replies are mine (so the app can offer "delete").
create or replace function my_items(ids uuid[])
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from posts where id = any(ids) and author = auth.uid()
  union all
  select id from replies where id = any(ids) and author = auth.uid();
$$;
grant execute on function my_items to authenticated;

-- ---------- reports: three hide it until a moderator looks ----------
create or replace function on_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.target_kind = 'post' then
    update posts set report_count = report_count + 1,
      status = case when report_count + 1 >= 3 and status = 'visible' then 'hidden' else status end
    where id = new.target_id;
  else
    update replies set report_count = report_count + 1,
      status = case when report_count + 1 >= 3 and status = 'visible' then 'hidden' else status end
    where id = new.target_id;
  end if;
  return new;
end;
$$;
drop trigger if exists reports_count on reports;
create trigger reports_count after insert on reports for each row execute function on_report();

-- ---------- moderator tools ----------
-- The review queue: hidden posts and replies, and anything reported, newest first.
create or replace function mod_queue()
returns table (target_kind text, id uuid, body text, nickname text, status text, report_count int,
               reasons text[], created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select 'post', p.id, p.body, p.nickname, p.status, p.report_count,
    array(select r.reason from reports r where r.target_kind = 'post' and r.target_id = p.id and r.reason is not null),
    p.created_at
  from posts p where is_mod() and (p.status = 'hidden' or (p.report_count > 0 and p.status = 'visible'))
  union all
  select 'reply', x.id, x.body, x.nickname, x.status, x.report_count,
    array(select r.reason from reports r where r.target_kind = 'reply' and r.target_id = x.id and r.reason is not null),
    x.created_at
  from replies x where is_mod() and (x.status = 'hidden' or (x.report_count > 0 and x.status = 'visible'))
  order by 8 desc;
$$;
grant execute on function mod_queue to authenticated;

-- Restore ("visible"), keep hidden, or remove a post or reply. Restoring clears its reports.
create or replace function mod_set(p_kind text, p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'not a moderator'; end if;
  if p_status not in ('visible', 'hidden', 'removed') then raise exception 'bad status'; end if;
  if p_kind = 'post' then
    update posts set status = p_status, report_count = case when p_status = 'visible' then 0 else report_count end where id = p_id;
  else
    update replies set status = p_status, report_count = case when p_status = 'visible' then 0 else report_count end where id = p_id;
  end if;
  if p_status = 'visible' then delete from reports where target_kind = p_kind and target_id = p_id; end if;
end;
$$;
grant execute on function mod_set to authenticated;

-- Ban whoever wrote a post or reply (they can still use their private journal, just not the Wall).
create or replace function mod_ban(p_kind text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  if not is_mod() then raise exception 'not a moderator'; end if;
  if p_kind = 'post' then select author into who from posts where id = p_id;
  else select author into who from replies where id = p_id; end if;
  update community_profiles set banned = true where user_id = who;
  update posts set status = 'removed' where author = who and status <> 'private';
  update replies set status = 'removed' where author = who;
end;
$$;
grant execute on function mod_ban to authenticated;

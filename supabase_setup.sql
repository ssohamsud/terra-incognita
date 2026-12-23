-- Terra Incognita: full database setup. Safe to run more than once (Supabase > SQL Editor > New query > paste > Run).

-- 1. LEADERBOARD: one set of columns per deck (World uses the original xp/known/mastered columns)
alter table public.leaderboard
  add column if not exists world_map text,
  add column if not exists tube_xp int not null default 0,
  add column if not exists tube_known int not null default 0,
  add column if not exists tube_mastered int not null default 0,
  add column if not exists tube_map text,
  add column if not exists elem_xp int not null default 0,
  add column if not exists elem_known int not null default 0,
  add column if not exists elem_mastered int not null default 0,
  add column if not exists elem_map text,
  add column if not exists cur_xp int not null default 0,
  add column if not exists cur_known int not null default 0,
  add column if not exists cur_mastered int not null default 0,
  add column if not exists cur_map text,
  add column if not exists cap_xp int not null default 0,
  add column if not exists cap_known int not null default 0,
  add column if not exists cap_mastered int not null default 0,
  add column if not exists cap_map text,
  add column if not exists flag_xp int not null default 0,
  add column if not exists flag_known int not null default 0,
  add column if not exists flag_mastered int not null default 0,
  add column if not exists flag_map text,
  add column if not exists city_xp int not null default 0,
  add column if not exists city_known int not null default 0,
  add column if not exists city_mastered int not null default 0,
  add column if not exists city_map text,
  add column if not exists riv_xp int not null default 0,
  add column if not exists riv_known int not null default 0,
  add column if not exists riv_mastered int not null default 0,
  add column if not exists riv_map text,
  add column if not exists mtn_xp int not null default 0,
  add column if not exists mtn_known int not null default 0,
  add column if not exists mtn_mastered int not null default 0,
  add column if not exists mtn_map text,
  add column if not exists pop_xp int not null default 0,
  add column if not exists pop_known int not null default 0,
  add column if not exists pop_mastered int not null default 0,
  add column if not exists pop_map text,
  add column if not exists astra_xp int not null default 0,
  add column if not exists astra_known int not null default 0,
  add column if not exists astra_mastered int not null default 0,
  add column if not exists astra_map text,
  add column if not exists pres_xp int not null default 0,
  add column if not exists pres_known int not null default 0,
  add column if not exists pres_mastered int not null default 0,
  add column if not exists pres_map text,
  add column if not exists apt_xp int not null default 0,
  add column if not exists apt_known int not null default 0,
  add column if not exists apt_mastered int not null default 0,
  add column if not exists apt_map text,
  add column if not exists ukpm_xp int not null default 0,
  add column if not exists ukpm_known int not null default 0,
  add column if not exists ukpm_mastered int not null default 0,
  add column if not exists ukpm_map text,
  add column if not exists sci_xp int not null default 0,
  add column if not exists sci_known int not null default 0,
  add column if not exists sci_mastered int not null default 0,
  add column if not exists sci_map text,
  add column if not exists lm_xp int not null default 0,
  add column if not exists lm_known int not null default 0,
  add column if not exists lm_mastered int not null default 0,
  add column if not exists lm_map text,
  add column if not exists ev_xp int not null default 0,
  add column if not exists ev_known int not null default 0,
  add column if not exists ev_mastered int not null default 0,
  add column if not exists ev_map text,
  add column if not exists sp_xp int not null default 0,
  add column if not exists sp_known int not null default 0,
  add column if not exists sp_mastered int not null default 0,
  add column if not exists sp_map text,
  add column if not exists raga_xp int not null default 0,
  add column if not exists raga_known int not null default 0,
  add column if not exists raga_mastered int not null default 0,
  add column if not exists raga_map text,
  add column if not exists bone_xp int not null default 0,
  add column if not exists bone_known int not null default 0,
  add column if not exists bone_mastered int not null default 0,
  add column if not exists bone_map text,
  add column if not exists mus_xp int not null default 0,
  add column if not exists mus_known int not null default 0,
  add column if not exists mus_mastered int not null default 0,
  add column if not exists mus_map text,
  add column if not exists sea_xp int not null default 0,
  add column if not exists sea_known int not null default 0,
  add column if not exists sea_mastered int not null default 0,
  add column if not exists sea_map text,
  add column if not exists iso_xp int not null default 0,
  add column if not exists iso_known int not null default 0,
  add column if not exists iso_mastered int not null default 0,
  add column if not exists iso_map text,
  add column if not exists tel_xp int not null default 0,
  add column if not exists tel_known int not null default 0,
  add column if not exists tel_mastered int not null default 0,
  add column if not exists tel_map text,
  add column if not exists out_xp int not null default 0,
  add column if not exists out_known int not null default 0,
  add column if not exists out_mastered int not null default 0,
  add column if not exists out_map text,
  add column if not exists atlas_xp int not null default 0,
  add column if not exists atlas_known int not null default 0,
  add column if not exists atlas_mastered int not null default 0,
  add column if not exists atlas_map text,
  add column if not exists imp_xp int not null default 0,
  add column if not exists imp_known int not null default 0,
  add column if not exists imp_mastered int not null default 0,
  add column if not exists imp_map text,
  add column if not exists ling_xp int not null default 0,
  add column if not exists ling_known int not null default 0,
  add column if not exists ling_mastered int not null default 0,
  add column if not exists ling_map text,
  add column if not exists say_xp int not null default 0,
  add column if not exists say_known int not null default 0,
  add column if not exists say_mastered int not null default 0,
  add column if not exists say_map text,
  add column if not exists voc_xp int not null default 0,
  add column if not exists voc_known int not null default 0,
  add column if not exists voc_mastered int not null default 0,
  add column if not exists voc_map text,
  add column if not exists abc_xp int not null default 0,
  add column if not exists abc_known int not null default 0,
  add column if not exists abc_mastered int not null default 0,
  add column if not exists abc_map text,
  add column if not exists nba_xp int not null default 0,
  add column if not exists nba_known int not null default 0,
  add column if not exists nba_mastered int not null default 0,
  add column if not exists nba_map text,
  add column if not exists opp_xp int not null default 0,
  add column if not exists opp_known int not null default 0,
  add column if not exists opp_mastered int not null default 0,
  add column if not exists opp_map text,
  add column if not exists rail_xp int not null default 0,
  add column if not exists rail_known int not null default 0,
  add column if not exists rail_mastered int not null default 0,
  add column if not exists rail_map text,
  add column if not exists pub_xp int not null default 0,
  add column if not exists pub_known int not null default 0,
  add column if not exists pub_mastered int not null default 0,
  add column if not exists theme jsonb;

-- 2. TODAY'S FOCUS board (cards revised per deck today, focus minutes)
create table if not exists public.focus_day (
  user_id uuid not null references auth.users on delete cascade,
  day text not null, username text,
  ext_min int default 0, flight_min int default 0, web_min int default 0,
  ext jsonb default '[]', updated_at timestamptz default now(),
  primary key (user_id, day));
alter table public.focus_day
  add column if not exists world int default 0,
  add column if not exists tube int default 0,
  add column if not exists elem int default 0,
  add column if not exists cur int default 0,
  add column if not exists cap int default 0,
  add column if not exists flag int default 0,
  add column if not exists city int default 0,
  add column if not exists riv int default 0,
  add column if not exists mtn int default 0,
  add column if not exists pop int default 0,
  add column if not exists astra int default 0,
  add column if not exists pres int default 0,
  add column if not exists apt int default 0,
  add column if not exists ukpm int default 0,
  add column if not exists sci int default 0,
  add column if not exists lm int default 0,
  add column if not exists ev int default 0,
  add column if not exists sp int default 0,
  add column if not exists raga int default 0,
  add column if not exists bone int default 0,
  add column if not exists mus int default 0,
  add column if not exists sea int default 0,
  add column if not exists iso int default 0,
  add column if not exists tel int default 0,
  add column if not exists out int default 0,
  add column if not exists atlas int default 0,
  add column if not exists imp int default 0,
  add column if not exists ling int default 0,
  add column if not exists say int default 0,
  add column if not exists voc int default 0,
  add column if not exists abc int default 0,
  add column if not exists nba int default 0,
  add column if not exists opp int default 0,
  add column if not exists rail int default 0;
alter table public.focus_day enable row level security;
drop policy if exists "focus read" on public.focus_day;
drop policy if exists "focus insert own" on public.focus_day;
drop policy if exists "focus update own" on public.focus_day;
create policy "focus read" on public.focus_day for select using (true);
create policy "focus insert own" on public.focus_day for insert with check (auth.uid() = user_id);
create policy "focus update own" on public.focus_day for update using (auth.uid() = user_id);
grant select on public.focus_day to anon, authenticated;
grant insert, update on public.focus_day to authenticated;

-- 3. FLIGHT CHALLENGES
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  from_name text, to_name text,
  spec jsonb not null,
  status text not null default 'pending',
  from_prog jsonb, to_prog jsonb,
  winner uuid,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
alter table public.challenges enable row level security;
drop policy if exists "players read" on public.challenges;
drop policy if exists "challenger creates" on public.challenges;
drop policy if exists "players update" on public.challenges;
create policy "players read" on public.challenges for select to authenticated using (auth.uid() in (from_id, to_id));
create policy "challenger creates" on public.challenges for insert to authenticated with check (auth.uid() = from_id);
create policy "players update" on public.challenges for update to authenticated using (auth.uid() in (from_id, to_id)) with check (auth.uid() in (from_id, to_id));
grant select, insert, update on public.challenges to authenticated;

-- 4. EXPEDITION (daily rare-answer game: one row per player per topic-day)
create table if not exists public.expedition (
  user_id uuid not null references auth.users(id) on delete cascade,
  day text not null,
  username text,
  score int not null default 0,
  incog int not null default 0,
  done boolean not null default false,
  ans jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day));
alter table public.expedition enable row level security;
drop policy if exists "all read" on public.expedition;
drop policy if exists "own insert" on public.expedition;
drop policy if exists "own update" on public.expedition;
create policy "all read" on public.expedition for select to authenticated using (true);
create policy "own insert" on public.expedition for insert to authenticated with check (auth.uid() = user_id);
create policy "own update" on public.expedition for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.expedition to authenticated;

-- 5. Make the API see the new columns straight away
-- 9 Dec: the explorer you dress at the Outpost (shown on the overall leaderboard)
alter table public.leaderboard add column if not exists avatar jsonb;

notify pgrst, 'reload schema';

-- ============================================================ FRIENDS (10 Dec 2026)
-- friend requests: from_id asks to_id; to_id accepts (status -> accepted); either side can remove the row (decline / cancel / unfriend)
create table if not exists public.friends (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  from_name text, to_name text,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  unique (from_id, to_id),
  check (from_id <> to_id));
alter table public.friends enable row level security;
drop policy if exists "friends read" on public.friends;
drop policy if exists "friends ask" on public.friends;
drop policy if exists "friends accept" on public.friends;
drop policy if exists "friends remove" on public.friends;
create policy "friends read" on public.friends for select to authenticated using (auth.uid() in (from_id, to_id));
create policy "friends ask" on public.friends for insert to authenticated with check (auth.uid() = from_id and status = 'pending');
create policy "friends accept" on public.friends for update to authenticated using (auth.uid() = to_id) with check (auth.uid() = to_id and status = 'accepted');
create policy "friends remove" on public.friends for delete to authenticated using (auth.uid() in (from_id, to_id));
grant select, insert, update, delete on public.friends to authenticated;

-- things friends send each other: a theme, a look (outfit), a quiz night invite. Only accepted friends can send.
create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  from_name text,
  kind text not null check (kind in ('theme', 'look', 'quiz')),
  payload jsonb not null,
  seen boolean not null default false,
  created_at timestamptz not null default now());
alter table public.shares enable row level security;
drop policy if exists "shares read" on public.shares;
drop policy if exists "shares send" on public.shares;
drop policy if exists "shares seen" on public.shares;
drop policy if exists "shares delete" on public.shares;
create policy "shares read" on public.shares for select to authenticated using (auth.uid() in (from_id, to_id));
create policy "shares send" on public.shares for insert to authenticated with check (
  auth.uid() = from_id and exists (select 1 from public.friends f where f.status = 'accepted'
    and ((f.from_id = auth.uid() and f.to_id = shares.to_id) or (f.to_id = auth.uid() and f.from_id = shares.to_id))));
create policy "shares seen" on public.shares for update to authenticated using (auth.uid() = to_id) with check (auth.uid() = to_id);
create policy "shares delete" on public.shares for delete to authenticated using (auth.uid() in (from_id, to_id));
grant select, insert, update, delete on public.shares to authenticated;

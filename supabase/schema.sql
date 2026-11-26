-- =====================================================================
-- 모임챗 1단계 스키마
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여넣고 Run 하세요.
-- =====================================================================

-- 1) 프로필 (닉네임)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 20),
  created_at timestamptz not null default now()
);

-- 2) 채팅방
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 3) 방 멤버 (last_read_at 은 나중에 "안 읽은 대화 요약"에 사용)
create table if not exists public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- 4) 메시지 (kind = 'bot' 은 2단계에서 AI 봇이 사용)
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null default 'user' check (kind in ('user', 'bot')),
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_room_created_idx
  on public.messages (room_id, created_at);

-- ---------------------------------------------------------------------
-- 헬퍼: 내가 이 방 멤버인가? (RLS 재귀를 피하려고 security definer)
-- ---------------------------------------------------------------------
create or replace function public.is_member(p_room uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.room_members
    where room_id = p_room and user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------
-- RPC: 방 만들기 (방 생성 + 나를 멤버로 추가)
-- ---------------------------------------------------------------------
create or replace function public.create_room(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into public.rooms (name, created_by)
  values (p_name, auth.uid())
  returning id into v_room;
  insert into public.room_members (room_id, user_id)
  values (v_room, auth.uid());
  return v_room;
end;
$$;

-- ---------------------------------------------------------------------
-- RPC: 초대코드로 입장
-- ---------------------------------------------------------------------
create or replace function public.join_room(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select id into v_room from public.rooms where invite_code = p_code;
  if v_room is null then
    raise exception 'invalid invite code';
  end if;
  insert into public.room_members (room_id, user_id)
  values (v_room, auth.uid())
  on conflict do nothing;
  return v_room;
end;
$$;

-- ---------------------------------------------------------------------
-- RLS (행 단위 보안): 내가 속한 방의 데이터만 보이게
-- ---------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.rooms        enable row level security;
alter table public.room_members enable row level security;
alter table public.messages     enable row level security;

drop policy if exists "profiles: read" on public.profiles;
create policy "profiles: read" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles: write own" on public.profiles;
create policy "profiles: write own" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid());

drop policy if exists "rooms: members read" on public.rooms;
create policy "rooms: members read" on public.rooms
  for select to authenticated using (public.is_member(id));

drop policy if exists "members: members read" on public.room_members;
create policy "members: members read" on public.room_members
  for select to authenticated using (public.is_member(room_id));

drop policy if exists "members: update own" on public.room_members;
create policy "members: update own" on public.room_members
  for update to authenticated using (user_id = auth.uid());

drop policy if exists "messages: members read" on public.messages;
create policy "messages: members read" on public.messages
  for select to authenticated using (public.is_member(room_id));

drop policy if exists "messages: members write" on public.messages;
create policy "messages: members write" on public.messages
  for insert to authenticated
  with check (public.is_member(room_id) and user_id = auth.uid() and kind = 'user');

-- ---------------------------------------------------------------------
-- 실시간: messages 테이블의 새 행을 구독할 수 있게 등록
-- ---------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

-- Flatmates: initial schema
-- Tables: profiles, listings, interests, conversations, messages, blocks, reports
-- Plus: compatibility scoring, discovery RPC, auto-created conversations, photo storage.

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text,
  age            int check (age between 16 and 100),
  gender         text check (gender in ('male', 'female', 'other')),
  occupation     text check (occupation in ('student', 'professional')),
  org_name       text,                                    -- college or company
  bio            text check (char_length(bio) <= 500),
  city           text,
  areas          text[] not null default '{}',            -- preferred localities
  mode           text check (mode in ('has_room', 'needs_room')),
  budget_min     int check (budget_min >= 0),
  budget_max     int check (budget_max >= 0),
  move_in        date,
  gender_pref    text not null default 'any' check (gender_pref in ('any', 'male', 'female')),
  quiz           jsonb not null default '{}'::jsonb,      -- { sleep: 0..2, cleanliness: 0..2, ... }
  priorities     text[] not null default '{}',            -- quiz keys that matter most (double weight)
  avatar_url     text,
  -- Set only by the server (see triggers below); users cannot change these.
  email_domain   text,
  org_verified   boolean not null default false,
  onboarded      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint budget_range check (budget_min is null or budget_max is null or budget_min <= budget_max)
);

create index profiles_city_idx on public.profiles (lower(city)) where onboarded;

-- Domains of free webmail providers: an email on any other domain counts as a
-- college or company email and earns the "verified org" badge.
create or replace function public.is_free_mail_domain(domain text)
returns boolean language sql immutable as $$
  select lower(domain) = any (array[
    'gmail.com','googlemail.com','yahoo.com','yahoo.in','yahoo.co.in','hotmail.com',
    'outlook.com','live.com','msn.com','icloud.com','me.com','mac.com','aol.com',
    'proton.me','protonmail.com','rediffmail.com','zoho.com','zohomail.in','gmx.com',
    'yandex.com','mail.com','tutanota.com'
  ]);
$$;

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  domain text := lower(split_part(new.email, '@', 2));
begin
  insert into public.profiles (id, email_domain, org_verified)
  values (new.id, nullif(domain, ''), domain <> '' and not public.is_free_mail_domain(domain));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep server-owned columns out of users' hands and maintain updated_at.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql as $$
begin
  new.id := old.id;
  new.email_domain := old.email_domain;
  new.org_verified := old.org_verified;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

alter table public.profiles enable row level security;

create policy "Signed-in users can read onboarded profiles and their own"
  on public.profiles for select to authenticated
  using (onboarded or id = auth.uid());

create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Blocks and reports
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker    uuid not null references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

alter table public.blocks enable row level security;

create policy "Users see their own blocks" on public.blocks
  for select to authenticated using (blocker = auth.uid());
create policy "Users block others" on public.blocks
  for insert to authenticated with check (blocker = auth.uid());
create policy "Users unblock" on public.blocks
  for delete to authenticated using (blocker = auth.uid());

create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;

-- ---------------------------------------------------------------------------
-- Listings (rooms)
-- ---------------------------------------------------------------------------
create table public.listings (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 5 and 100),
  description    text check (char_length(description) <= 2000),
  city           text not null,
  area           text not null,
  rent           int not null check (rent > 0),
  deposit        int check (deposit >= 0),
  room_type      text not null default 'private' check (room_type in ('private', 'shared')),
  furnishing     text not null default 'semi' check (furnishing in ('unfurnished', 'semi', 'full')),
  bhk            int check (bhk between 1 and 10),
  available_from date,
  gender_pref    text not null default 'any' check (gender_pref in ('any', 'male', 'female')),
  amenities      text[] not null default '{}',
  photos         text[] not null default '{}',
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

create index listings_search_idx on public.listings (lower(city), rent) where is_active;
create index listings_owner_idx on public.listings (owner_id);

alter table public.listings enable row level security;

create policy "Signed-in users read active listings (not from blocked users)"
  on public.listings for select to authenticated
  using (owner_id = auth.uid() or (is_active and not public.is_blocked(auth.uid(), owner_id)));
create policy "Users create their own listings"
  on public.listings for insert to authenticated with check (owner_id = auth.uid());
create policy "Users update their own listings"
  on public.listings for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Users delete their own listings"
  on public.listings for delete to authenticated using (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Interests: chat opens only after the other person accepts.
-- ---------------------------------------------------------------------------
create table public.interests (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  message    text check (char_length(message) <= 300),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (from_user, to_user),
  check (from_user <> to_user)
);

create index interests_to_idx on public.interests (to_user, status);

alter table public.interests enable row level security;

create policy "Users see interests they sent or received"
  on public.interests for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());
create policy "Users send interests (not to people who blocked them)"
  on public.interests for insert to authenticated
  with check (from_user = auth.uid() and status = 'pending' and not public.is_blocked(from_user, to_user));
create policy "Recipients accept or decline"
  on public.interests for update to authenticated
  using (to_user = auth.uid()) with check (to_user = auth.uid());
create policy "Senders withdraw interests"
  on public.interests for delete to authenticated using (from_user = auth.uid());

-- Rate limit: at most 30 interests per user per 24 hours (anti-spam).
create or replace function public.limit_interests()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.interests
      where from_user = new.from_user and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'Daily interest limit reached. Try again tomorrow.';
  end if;
  return new;
end;
$$;

create trigger interests_rate_limit
  before insert on public.interests
  for each row execute function public.limit_interests();

-- Recipients may only change the status; nothing else.
create or replace function public.protect_interest_columns()
returns trigger language plpgsql as $$
begin
  new.from_user := old.from_user;
  new.to_user := old.to_user;
  new.listing_id := old.listing_id;
  new.message := old.message;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger interests_protect
  before update on public.interests
  for each row execute function public.protect_interest_columns();

-- ---------------------------------------------------------------------------
-- Conversations and messages
-- ---------------------------------------------------------------------------
create table public.conversations (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

alter table public.conversations enable row level security;

create policy "Members read their conversations"
  on public.conversations for select to authenticated
  using (auth.uid() in (user_a, user_b));

-- When an interest is accepted, open a conversation between the two users.
create or replace function public.open_conversation_on_accept()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    insert into public.conversations (user_a, user_b)
    values (least(new.from_user, new.to_user), greatest(new.from_user, new.to_user))
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end;
$$;

create trigger interests_open_conversation
  after update on public.interests
  for each row execute function public.open_conversation_on_accept();

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  body            text not null check (char_length(body) between 1 and 2000),
  created_at      timestamptz not null default now()
);

create index messages_conversation_idx on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

create or replace function public.is_member(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations
    where id = conv and auth.uid() in (user_a, user_b)
  );
$$;

create or replace function public.conversation_blocked(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c
    where c.id = conv and public.is_blocked(c.user_a, c.user_b)
  );
$$;

create policy "Members read messages"
  on public.messages for select to authenticated
  using (public.is_member(conversation_id));
create policy "Members send messages unless blocked"
  on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_member(conversation_id)
              and not public.conversation_blocked(conversation_id));

create or replace function public.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- Live chat updates.
alter publication supabase_realtime add table public.messages;

create table public.reports (
  id            uuid primary key default gen_random_uuid(),
  reporter_id   uuid not null references public.profiles (id) on delete cascade,
  reported_user uuid references public.profiles (id) on delete cascade,
  listing_id    uuid references public.listings (id) on delete cascade,
  reason        text not null check (reason in ('fake', 'broker', 'scam', 'harassment', 'inappropriate', 'other')),
  details       text check (char_length(details) <= 1000),
  status        text not null default 'open' check (status in ('open', 'reviewed', 'actioned')),
  created_at    timestamptz not null default now(),
  check (reported_user is not null or listing_id is not null)
);

alter table public.reports enable row level security;

-- Users can file reports but not read them; review them in the Supabase dashboard.
create policy "Users file reports"
  on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Matching
-- ---------------------------------------------------------------------------
-- Compatibility 0..100 from lifestyle quiz answers (each answer 0..2).
-- Questions either person marked as a priority count double.
create or replace function public.compatibility(a public.profiles, b public.profiles)
returns int language sql stable as $$
  select coalesce(round(
           100 * sum(w * (1 - abs((a.quiz ->> k)::numeric - (b.quiz ->> k)::numeric) / 2))
               / nullif(sum(w), 0))::int, 0)
  from (
    select k, case when k = any (a.priorities) or k = any (b.priorities) then 2.0 else 1.0 end as w
    from jsonb_object_keys(a.quiz) as k
    where b.quiz ? k
  ) s;
$$;

-- People to show on the Discover tab, best matches first.
-- Hard filters: mutual gender preference, overlapping budgets, no blocks.
create or replace function public.discover_people(p_city text default null, p_limit int default 50)
returns table (profile jsonb, score int)
language sql stable security definer set search_path = public as $$
  select to_jsonb(p) - 'email_domain', public.compatibility(me, p) as score
  from public.profiles me
  join public.profiles p on p.id <> me.id and p.onboarded
  where me.id = auth.uid()
    and (p_city is null or lower(p.city) = lower(p_city))
    and (me.gender_pref = 'any' or p.gender = me.gender_pref)
    and (p.gender_pref = 'any' or me.gender = p.gender_pref)
    and (me.budget_max is null or p.budget_min is null or p.budget_min <= me.budget_max)
    and (p.budget_max is null or me.budget_min is null or me.budget_min <= p.budget_max)
    and not public.is_blocked(me.id, p.id)
  order by score desc, p.created_at desc
  limit least(p_limit, 100);
$$;

-- Score between the signed-in user and one other user.
create or replace function public.my_compatibility(other uuid)
returns int language sql stable security definer set search_path = public as $$
  select public.compatibility(me, p)
  from public.profiles me, public.profiles p
  where me.id = auth.uid() and p.id = other;
$$;

-- ---------------------------------------------------------------------------
-- Storage: public bucket for avatars and room photos, one folder per user.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Users upload photos to their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users delete their own photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

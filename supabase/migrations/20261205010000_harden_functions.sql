-- Hardening from Supabase security advisors.

-- 1. Pin search_path on functions that lacked it.
alter function public.protect_profile_columns() set search_path = '';
alter function public.protect_interest_columns() set search_path = '';
alter function public.is_free_mail_domain(text) set search_path = '';
alter function public.compatibility(public.profiles, public.profiles) set search_path = '';

-- 2. Block checks only answer for the signed-in user, so nobody can probe who
--    blocked whom. Every caller (RLS policies, discover_people, chat) passes
--    the current user as one side.
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() in (a, b) and exists (
    select 1 from public.blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;

create or replace function public.conversation_blocked(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c
    where c.id = conv and auth.uid() in (c.user_a, c.user_b) and public.is_blocked(c.user_a, c.user_b)
  );
$$;

-- 3. Nothing is callable by signed-out visitors; trigger functions are not
--    callable as RPCs at all.
revoke execute on function
  public.handle_new_user(),
  public.limit_interests(),
  public.open_conversation_on_accept(),
  public.touch_conversation()
from public, anon, authenticated;

revoke execute on function
  public.is_blocked(uuid, uuid),
  public.is_member(uuid),
  public.conversation_blocked(uuid),
  public.discover_people(text, int),
  public.my_compatibility(uuid)
from public, anon;

grant execute on function
  public.is_blocked(uuid, uuid),
  public.is_member(uuid),
  public.conversation_blocked(uuid),
  public.discover_people(text, int),
  public.my_compatibility(uuid)
to authenticated;

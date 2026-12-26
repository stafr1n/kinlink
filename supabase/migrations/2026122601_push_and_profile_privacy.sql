-- ============================================================
-- KinLink：好友推送订阅安全读取 + 个人档案隐私收紧
-- 在 Supabase Dashboard → SQL Editor 中整段运行一次即可。
-- 可重复运行，不会删除任何用户资料、聊天记录或好友关系。
-- ============================================================

-- ------------------------------------------------------------
-- 1) 只允许读取“已接受好友”的推送订阅（给小服务器用）
-- ------------------------------------------------------------
create or replace function public.get_friend_push_subscription(target_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_subscription jsonb;
begin
  -- 未登录直接返回空，不暴露任何订阅信息
  if auth.uid() is null then
    return null;
  end if;

  if target_user_id is null or target_user_id = auth.uid() then
    return null;
  end if;

  -- 必须已经是双向确认的好友
  if not exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.sender_id = auth.uid() and f.receiver_id = target_user_id)
        or
        (f.sender_id = target_user_id and f.receiver_id = auth.uid())
      )
  ) then
    return null;
  end if;

  select ps.subscription
    into v_subscription
  from public.push_subscriptions ps
  where ps.user_id = target_user_id
  limit 1;

  return v_subscription;
end;
$$;

revoke all on function public.get_friend_push_subscription(uuid) from public;
grant execute on function public.get_friend_push_subscription(uuid) to authenticated;

-- ------------------------------------------------------------
-- 2) 按 6 位 ID 查资料卡：只返回页面需要的字段；
--    未开启“展示档案”时，不返回 10 题答案等隐私内容。
-- ------------------------------------------------------------
create or replace function public.get_user_card_by_code(p_code text)
returns table (
  user_id uuid,
  display_name text,
  invite_code text,
  avatar_url text,
  mbti text,
  user_dialect text,
  user_mood text,
  show_profile boolean,
  profile_json jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    u.user_id,
    u.display_name,
    u.invite_code,
    u.avatar_url,
    u.mbti,
    u.user_dialect,
    u.user_mood,
    coalesce(u.show_profile, false) as show_profile,
    case
      when coalesce(u.show_profile, false) then u.profile_json
      else null::jsonb
    end as profile_json
  from public.user_info u
  where u.invite_code = btrim(p_code)
  limit 1;
$$;

revoke all on function public.get_user_card_by_code(text) from public;
grant execute on function public.get_user_card_by_code(text) to authenticated;

-- ------------------------------------------------------------
-- 3) 待处理好友申请只读取对方的昵称与 6 位 ID
-- ------------------------------------------------------------
create or replace function public.get_user_basic_info(p_user_id uuid)
returns table (
  display_name text,
  invite_code text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.display_name, u.invite_code
  from public.user_info u
  where u.user_id = p_user_id
    and exists (
      select 1
      from public.friendships f
      where
        (f.sender_id = auth.uid() and f.receiver_id = u.user_id)
        or
        (f.sender_id = u.user_id and f.receiver_id = auth.uid())
    )
  limit 1;
$$;

revoke all on function public.get_user_basic_info(uuid) from public;
grant execute on function public.get_user_basic_info(uuid) to authenticated;

-- ------------------------------------------------------------
-- 4) 收紧 user_info 的读取权限：
--    只能读自己、以及已经互相接受的好友。
--    原来的“Anyone can read user_info”将被删除。
-- ------------------------------------------------------------
alter table public.user_info enable row level security;

drop policy if exists "Anyone can read user_info" on public.user_info;
drop policy if exists "Users can read own user_info" on public.user_info;
drop policy if exists "Users can read friends user_info" on public.user_info;

create policy "Users can read own user_info"
on public.user_info
for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can read friends user_info"
on public.user_info
for select
to authenticated
using (
  exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.sender_id = auth.uid() and f.receiver_id = user_info.user_id)
        or
        (f.sender_id = user_info.user_id and f.receiver_id = auth.uid())
      )
  )
);

-- ------------------------------------------------------------
-- 5) 让 PostgREST 立即看到新函数（通常自动，这里只是保险）
-- ------------------------------------------------------------
notify pgrst, 'reload schema';

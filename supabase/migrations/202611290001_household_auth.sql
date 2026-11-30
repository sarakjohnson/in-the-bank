begin;

-- In the Bank owns only these prefixed tables/functions. No existing user data is migrated.
create table public.itb_households (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table public.itb_memberships (
 user_id uuid primary key references auth.users(id) on delete cascade,
 household_id uuid not null references public.itb_households(id) on delete cascade,
 role text not null check (role in ('owner','member')),
 created_at timestamptz not null default now()
);
create index itb_memberships_household_idx on public.itb_memberships(household_id);
create table public.itb_household_state (
 household_id uuid primary key references public.itb_households(id) on delete cascade,
 data jsonb not null,
 revision bigint not null default 0 check (revision >= 0),
 updated_at timestamptz not null default now()
);
create table public.itb_wellness_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null default '{"bank":{},"journal":{},"experiments":[]}'::jsonb,
 revision bigint not null default 0 check (revision >= 0),
 updated_at timestamptz not null default now()
);
create table public.itb_household_invites (
 token_hash text primary key,
 household_id uuid not null references public.itb_households(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null default now() + interval '7 days',
 used_by uuid references auth.users(id) on delete set null,
 used_at timestamptz
);

create function public.itb_valid_snapshot(value jsonb, private_data boolean)
returns boolean language plpgsql immutable set search_path = '' as $$
declare allowed text[];
begin
 if jsonb_typeof(value) <> 'object' then return false; end if;
 if octet_length(value::text) > 1048576 then return false; end if;
 if private_data then
  allowed := array['bank','journal','experiments'];
  return value ?& allowed and value - allowed = '{}'::jsonb
   and jsonb_typeof(value->'bank')='object'
   and jsonb_typeof(value->'journal')='object'
   and jsonb_typeof(value->'experiments')='array';
 end if;
 allowed := array['version','meals','variations','pantry','purchased','prep','dinner','lunch','breakfast','manual','ratings'];
 return value ?& allowed and value - allowed = '{}'::jsonb
  and value->>'version'='1'
  and jsonb_typeof(value->'meals')='object'
  and jsonb_typeof(value->'variations')='object'
  and jsonb_typeof(value->'pantry')='array'
  and jsonb_typeof(value->'purchased')='object'
  and jsonb_typeof(value->'prep')='object'
  and jsonb_typeof(value->'manual')='object'
  and jsonb_typeof(value->'ratings')='object'
  and (value->>'dinner')::integer between 1 and 12
  and (value->>'breakfast')::integer between 1 and 12
  and (value->>'lunch')::integer between 0 and 12;
exception when others then return false;
end $$;
alter table public.itb_household_state add constraint itb_household_shape check (public.itb_valid_snapshot(data,false));
alter table public.itb_wellness_state add constraint itb_wellness_shape check (public.itb_valid_snapshot(data,true));

create function public.itb_my_household()
returns uuid language sql stable security definer set search_path = '' as $$
 select household_id from public.itb_memberships where user_id=auth.uid()
$$;

alter table public.itb_households enable row level security;
alter table public.itb_memberships enable row level security;
alter table public.itb_household_state enable row level security;
alter table public.itb_wellness_state enable row level security;
alter table public.itb_household_invites enable row level security;

create policy itb_household_read on public.itb_households for select to authenticated
 using (id=(select public.itb_my_household()));
create policy itb_membership_read on public.itb_memberships for select to authenticated
 using (user_id=(select auth.uid()));
create policy itb_shared_read on public.itb_household_state for select to authenticated
 using (household_id=(select public.itb_my_household()));
create policy itb_shared_update on public.itb_household_state for update to authenticated
 using (household_id=(select public.itb_my_household()))
 with check (household_id=(select public.itb_my_household()));
create policy itb_private_read on public.itb_wellness_state for select to authenticated
 using (user_id=(select auth.uid()));
create policy itb_private_update on public.itb_wellness_state for update to authenticated
 using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
-- Invites have no direct read/write policy; only checked functions can use them.

create function public.itb_revision_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
 if new.revision <> old.revision+1 then raise exception 'Revision must advance by one'; end if;
 new.updated_at := now();
 return new;
end $$;
create trigger itb_shared_revision before update on public.itb_household_state for each row execute function public.itb_revision_guard();
create trigger itb_private_revision before update on public.itb_wellness_state for each row execute function public.itb_revision_guard();

create function public.itb_bootstrap(initial_household jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); home uuid; result jsonb;
begin
 if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if not public.itb_valid_snapshot(initial_household,false) then raise exception 'Invalid household snapshot'; end if;
 -- Serialize first login from multiple devices for the same account.
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select household_id into home from public.itb_memberships where user_id=actor;
 if home is null then
  insert into public.itb_households(owner_id) values(actor) returning id into home;
  insert into public.itb_memberships(user_id,household_id,role) values(actor,home,'owner');
  insert into public.itb_household_state(household_id,data) values(home,initial_household);
 end if;
 insert into public.itb_wellness_state(user_id) values(actor) on conflict(user_id) do nothing;
 select jsonb_build_object('household_id',home,'role',m.role,
  'household',s.data,'household_revision',s.revision,
  'wellness',w.data,'wellness_revision',w.revision)
 into result from public.itb_memberships m
 join public.itb_household_state s on s.household_id=m.household_id
 join public.itb_wellness_state w on w.user_id=m.user_id where m.user_id=actor;
 return result;
end $$;

create function public.itb_create_invite()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); home uuid; token text; expiry timestamptz := now()+interval '7 days';
begin
 if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select household_id into home from public.itb_memberships where user_id=actor and role='owner';
 if home is null then raise exception 'Only the household owner can invite members' using errcode='42501'; end if;
 token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
 insert into public.itb_household_invites(token_hash,household_id,created_by,expires_at)
 values(encode(sha256(convert_to(token,'UTF8')),'hex'),home,actor,expiry);
 return jsonb_build_object('code',token,'expires_at',expiry);
end $$;

create function public.itb_join_household(invite_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); invitation public.itb_household_invites%rowtype; current_home uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if invite_code is null or invite_code !~ '^[a-f0-9]{64}$' then raise exception 'Invalid or expired invite'; end if;
 select * into invitation from public.itb_household_invites
 where token_hash=encode(sha256(convert_to(invite_code,'UTF8')),'hex')
  and used_at is null and expires_at>now() for update;
 if not found then raise exception 'Invalid or expired invite'; end if;
 select household_id into current_home from public.itb_memberships where user_id=actor;
 if current_home=invitation.household_id then return current_home; end if;
 if exists(select 1 from public.itb_memberships where user_id=actor and role='owner')
  and (select count(*) from public.itb_memberships where household_id=current_home)>1
 then raise exception 'An owner with other household members cannot switch households'; end if;
 insert into public.itb_memberships(user_id,household_id,role) values(actor,invitation.household_id,'member')
 on conflict(user_id) do update set household_id=excluded.household_id,role='member';
 update public.itb_household_invites set used_by=actor,used_at=now() where token_hash=invitation.token_hash;
 return invitation.household_id;
end $$;

revoke all on public.itb_households,public.itb_memberships,public.itb_household_state,public.itb_wellness_state,public.itb_household_invites from public,anon,authenticated;
grant select on public.itb_households,public.itb_memberships,public.itb_household_state,public.itb_wellness_state to authenticated;
grant update(data,revision) on public.itb_household_state,public.itb_wellness_state to authenticated;
revoke all on function public.itb_my_household(),public.itb_bootstrap(jsonb),public.itb_create_invite(),public.itb_join_household(text),public.itb_valid_snapshot(jsonb,boolean),public.itb_revision_guard() from public,anon;
grant execute on function public.itb_my_household(),public.itb_bootstrap(jsonb),public.itb_create_invite(),public.itb_join_household(text),public.itb_valid_snapshot(jsonb,boolean) to authenticated;

commit;

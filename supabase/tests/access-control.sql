-- Run as the project administrator AFTER the migration, in a dedicated SQL session.
-- Uses synthetic identities only. Every fixture is rolled back, including on failure.
begin;
create temporary table itb_test_results(test text,passed boolean);
grant insert,select on itb_test_results to anon,authenticated;
do $$ declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); begin
 perform set_config('itb.test_a',a::text,true);perform set_config('itb.test_b',b::text,true);perform set_config('itb.test_c',c::text,true);
 insert into auth.users(id,aud,role) values(a,'authenticated','authenticated'),(b,'authenticated','authenticated'),(c,'authenticated','authenticated');
 perform set_config('itb.test_seed','{"version":1,"meals":{},"variations":{},"pantry":[],"purchased":{},"prep":{},"dinner":2,"lunch":1,"breakfast":1,"manual":{},"ratings":{}}',true);
end $$;

set local role anon;
do $$ begin
 begin perform * from public.itb_household_state;raise exception 'Anonymous household access succeeded';exception when insufficient_privilege then null;end;
 begin perform * from public.itb_wellness_state;raise exception 'Anonymous wellness access succeeded';exception when insufficient_privilege then null;end;
 begin perform public.itb_bootstrap(current_setting('itb.test_seed')::jsonb);raise exception 'Anonymous bootstrap succeeded';exception when insufficient_privilege then null;end;
 insert into itb_test_results values('Anonymous reads and bootstrap denied',true);
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('itb.test_a'),true);
do $$ declare boot jsonb; begin
 boot:=public.itb_bootstrap(current_setting('itb.test_seed')::jsonb);
 perform set_config('itb.test_home_a',boot->>'household_id',true);
 update public.itb_wellness_state set data='{"bank":{},"journal":{"2026-11-29":{"Notes":"Synthetic A only"}},"experiments":[]}',revision=1;
 update public.itb_household_state set data=jsonb_set(data,'{dinner}','4'),revision=1;
 begin update public.itb_household_state set revision=3;raise exception 'Revision guard failed';exception when raise_exception then if sqlerrm<>'Revision must advance by one' then raise;end if;end;
 begin update public.itb_household_state set data=data||'{"journal":{}}'::jsonb,revision=2;raise exception 'Shared private-field injection accepted';exception when check_violation then null;end;
 perform set_config('itb.test_invite',public.itb_create_invite()->>'code',true);
 insert into itb_test_results values('Owner bootstrap, revision guard, shared-field validation and invitation',true);
end $$;

select set_config('request.jwt.claim.sub',current_setting('itb.test_b'),true);
do $$ declare boot jsonb; n integer; begin
 boot:=public.itb_bootstrap(current_setting('itb.test_seed')::jsonb);
 if boot->>'household_id'=current_setting('itb.test_home_a') then raise exception 'Uninvited account shares a household';end if;
 if exists(select 1 from public.itb_household_state where household_id=current_setting('itb.test_home_a')::uuid) then raise exception 'Cross-household read succeeded';end if;
 if exists(select 1 from public.itb_wellness_state where user_id=current_setting('itb.test_a')::uuid) then raise exception 'Cross-account private read succeeded';end if;
 update public.itb_wellness_state set revision=2 where user_id=current_setting('itb.test_a')::uuid;
 get diagnostics n=row_count;if n<>0 then raise exception 'Cross-account private update succeeded';end if;
 begin insert into public.itb_memberships(user_id,household_id,role) values(current_setting('itb.test_c')::uuid,current_setting('itb.test_home_a')::uuid,'owner');raise exception 'Direct membership escalation succeeded';exception when insufficient_privilege then null;end;
 insert into itb_test_results values('Uninvited account isolation and membership escalation denial',true);
 perform public.itb_join_household(current_setting('itb.test_invite'));
 if not exists(select 1 from public.itb_household_state where household_id=current_setting('itb.test_home_a')::uuid and data->>'dinner'='4') then raise exception 'Joined household is not readable';end if;
 if exists(select 1 from public.itb_wellness_state where user_id=current_setting('itb.test_a')::uuid) then raise exception 'Household member can read owner wellness';end if;
 if (select data->'journal' from public.itb_wellness_state)<>'{}'::jsonb then raise exception 'Joining copied another user wellness';end if;
 update public.itb_household_state set data=jsonb_set(data,'{dinner}','6'),revision=2;
 begin perform public.itb_create_invite();raise exception 'Member issued owner invitation';exception when insufficient_privilege then null;end;
 insert into itb_test_results values('Invited member shares plan, keeps private data isolated and cannot invite',true);
end $$;

select set_config('request.jwt.claim.sub',current_setting('itb.test_c'),true);
do $$ begin
 perform public.itb_bootstrap(current_setting('itb.test_seed')::jsonb);
 begin perform public.itb_join_household(current_setting('itb.test_invite'));raise exception 'Used invitation replay succeeded';exception when raise_exception then if sqlerrm<>'Invalid or expired invite' then raise;end if;end;
 insert into itb_test_results values('Invitation replay denied',true);
end $$;

select set_config('request.jwt.claim.sub',current_setting('itb.test_a'),true);
do $$ begin
 if (select data->>'dinner' from public.itb_household_state)<>'6' then raise exception 'Member update not visible to owner';end if;
 if (select data->'journal'->'2026-11-29'->>'Notes' from public.itb_wellness_state)<>'Synthetic A only' then raise exception 'Owner private data changed';end if;
 insert into itb_test_results values('Owner receives shared changes and retains own wellness',true);
end $$;
reset role;
select test,passed from itb_test_results order by test;
rollback;

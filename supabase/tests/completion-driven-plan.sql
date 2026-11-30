-- Run after all migrations, using synthetic identities only. No fixtures persist.
begin;
create temporary table itb_plan_results(test text,passed boolean);
grant insert,select on itb_plan_results to authenticated;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); h uuid; other_home uuid;
 seed jsonb:='{"version":1,"meals":{},"variations":{},"pantry":[],"purchased":{},"prep":{},"dinner":2,"lunch":1,"breakfast":1,"manual":{},"ratings":{}}';
 current_plan jsonb;
begin
 current_plan:=seed||'{"version":2,"completed":{}}'::jsonb;
 if not public.itb_valid_snapshot(seed,false) or not public.itb_valid_snapshot(current_plan,false) then raise exception 'Legacy or current snapshot rejected'; end if;
 if public.itb_valid_snapshot(seed||'{"completed":{}}'::jsonb,false)
  or public.itb_valid_snapshot(current_plan||'{"completed":null}'::jsonb,false)
  or public.itb_valid_snapshot(current_plan||'{"completed":{"2026-11-29":"true"}}'::jsonb,false)
  or public.itb_valid_snapshot(current_plan||'{"completed":{"2026-12-25":true}}'::jsonb,false)
  or public.itb_valid_snapshot(current_plan||'{"journal":{}}'::jsonb,false)
  or public.itb_valid_snapshot(current_plan-'completed',false) then raise exception 'Invalid completion snapshot accepted'; end if;
 insert into itb_plan_results values('Legacy and v2 validation rejects unknown/private fields and malformed completion',true);
 insert into auth.users(id,aud,role) values(a,'authenticated','authenticated'),(b,'authenticated','authenticated'),(c,'authenticated','authenticated');
 insert into public.itb_households(owner_id) values(a) returning id into h;
 insert into public.itb_households(owner_id) values(c) returning id into other_home;
 insert into public.itb_memberships(user_id,household_id,role) values(a,h,'owner'),(b,h,'member'),(c,other_home,'owner');
 insert into public.itb_household_state(household_id,data) values(h,current_plan),(other_home,seed);
 insert into public.itb_wellness_state(user_id,data) values
  (a,'{"bank":{"2026-11-29":true},"journal":{"2026-11-29":{"Notes":"Synthetic private A"}},"experiments":[]}'),
  (b,'{"bank":{},"journal":{},"experiments":[]}'),(c,'{"bank":{},"journal":{},"experiments":[]}');
 perform set_config('itb.plan_a',a::text,true);perform set_config('itb.plan_b',b::text,true);perform set_config('itb.plan_c',c::text,true);perform set_config('itb.plan_home',h::text,true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('itb.plan_a'),true);
update public.itb_household_state set data=jsonb_set(data,'{completed,2026-11-29}','true'),revision=revision+1;
select set_config('request.jwt.claim.sub',current_setting('itb.plan_b'),true);
do $$ begin
 if (select data->'completed'->>'2026-11-29' from public.itb_household_state)<>'true' then raise exception 'Member cannot see completion'; end if;
 if (select count(*) from public.itb_wellness_state)<>1 or (select data->'bank' from public.itb_wellness_state)<>'{}'::jsonb then raise exception 'Member private banking was exposed or changed'; end if;
 update public.itb_household_state set data=jsonb_set(data,'{completed,2026-11-30}','true'),revision=revision+1;
 insert into itb_plan_results values('Member sees completion and can advance next day without inheriting private records',true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('itb.plan_c'),true);
do $$ declare n integer; begin
 if exists(select 1 from public.itb_household_state where household_id=current_setting('itb.plan_home')::uuid) then raise exception 'Cross-household completion exposed'; end if;
 update public.itb_household_state set data=jsonb_set(data,'{completed,2026-12-01}','true'),revision=revision+1 where household_id=current_setting('itb.plan_home')::uuid;
 get diagnostics n=row_count;if n<>0 then raise exception 'Cross-household completion write succeeded';end if;
 insert into itb_plan_results values('Outsider cannot read or write shared completion',true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('itb.plan_a'),true);
do $$ begin
 if (select data->'completed'->>'2026-11-30' from public.itb_household_state)<>'true' then raise exception 'Owner cannot see member completion'; end if;
 if (select data->'journal'->'2026-11-29'->>'Notes' from public.itb_wellness_state)<>'Synthetic private A' then raise exception 'Private check-in changed'; end if;
 begin update public.itb_household_state set data=data||'{"completed":{"2026-12-25":true}}'::jsonb,revision=revision+1;raise exception 'Invalid day accepted';exception when check_violation then null;end;
 begin update public.itb_household_state set revision=revision+2;raise exception 'Revision guard bypassed';exception when raise_exception then if sqlerrm<>'Revision must advance by one' then raise;end if;end;
 insert into itb_plan_results values('Owner receives member completion; private data, constraints and revision guard retained',true);
end $$;
reset role;
select test,passed from itb_plan_results order by test;
rollback;

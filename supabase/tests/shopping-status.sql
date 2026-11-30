-- Run after all migrations. Synthetic identities and records are rolled back.
begin;
create temporary table itb_shop_results(test text,passed boolean);
grant insert,select on itb_shop_results to authenticated;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); h uuid; other_home uuid;
 seed jsonb:='{"version":1,"meals":{},"variations":{},"pantry":[],"purchased":{},"prep":{},"dinner":2,"lunch":1,"breakfast":1,"manual":{},"ratings":{}}';
 current_plan jsonb; bad jsonb;
begin
 current_plan:=seed||'{"version":3,"completed":{},"shopping":{}}'::jsonb;
 if not public.itb_valid_snapshot(seed,false) or not public.itb_valid_snapshot(seed||'{"version":2,"completed":{}}'::jsonb,false) or not public.itb_valid_snapshot(current_plan,false) then raise exception 'Compatible version rejected';end if;
 for bad in select value from jsonb_array_elements('[null,[],{"4":{"status":"done","signature":"[]"}},{"0":{"status":"yes","signature":"[]"}},{"0":{"status":"done","signature":"[]","journal":{}}},{"0":{"status":"done","signature":""}},{"0":{"status":"done","signature":null}}]'::jsonb) loop
  if public.itb_valid_snapshot(current_plan||jsonb_build_object('shopping',bad),false) then raise exception 'Invalid shopping accepted';end if;
 end loop;
 if public.itb_valid_snapshot(current_plan-'shopping',false) or public.itb_valid_snapshot(current_plan||'{"journal":{}}'::jsonb,false) then raise exception 'Missing or private field accepted';end if;
 insert into itb_shop_results values('v1/v2/v3 compatibility and strict shopping fields',true);
 insert into auth.users(id,aud,role) values(a,'authenticated','authenticated'),(b,'authenticated','authenticated'),(c,'authenticated','authenticated');
 insert into public.itb_households(owner_id) values(a) returning id into h;
 insert into public.itb_households(owner_id) values(c) returning id into other_home;
 insert into public.itb_memberships(user_id,household_id,role) values(a,h,'owner'),(b,h,'member'),(c,other_home,'owner');
 insert into public.itb_household_state(household_id,data) values(h,current_plan),(other_home,seed);
 insert into public.itb_wellness_state(user_id,data) values(a,'{"bank":{},"journal":{"2026-11-29":{"Notes":"Synthetic private context"}},"experiments":[]}'),(b,'{"bank":{},"journal":{},"experiments":[]}');
 perform set_config('itb.shop_a',a::text,true);perform set_config('itb.shop_b',b::text,true);perform set_config('itb.shop_c',c::text,true);perform set_config('itb.shop_home',h::text,true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('itb.shop_a'),true);
update public.itb_household_state set data=jsonb_set(data,'{shopping,0}','{"status":"ordered","signature":"[]"}'),revision=revision+1;
select set_config('request.jwt.claim.sub',current_setting('itb.shop_b'),true);
do $$ begin
 if (select data->'shopping'->'0'->>'status' from public.itb_household_state)<>'ordered' then raise exception 'Member did not receive shopping status';end if;
 if (select count(*) from public.itb_wellness_state)<>1 or (select data->'journal' from public.itb_wellness_state)<>'{}'::jsonb then raise exception 'Private context exposed';end if;
 update public.itb_household_state set data=jsonb_set(data,'{shopping,0,status}','"done"'),revision=revision+1;
 insert into itb_shop_results values('Member reads ordered and writes done while private context stays isolated',true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('itb.shop_c'),true);
do $$ declare n integer;begin
 if exists(select 1 from public.itb_household_state where household_id=current_setting('itb.shop_home')::uuid) then raise exception 'Cross-household shopping read succeeded';end if;
 update public.itb_household_state set data=jsonb_set(data,'{shopping,0,status}','"needed"'),revision=revision+1 where household_id=current_setting('itb.shop_home')::uuid;
 get diagnostics n=row_count;if n<>0 then raise exception 'Cross-household shopping write succeeded';end if;
 insert into itb_shop_results values('Outsider cannot read or change shopping status',true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('itb.shop_a'),true);
do $$ begin
 if (select data->'shopping'->'0'->>'status' from public.itb_household_state)<>'done' then raise exception 'Owner did not receive done';end if;
 if (select data->'journal'->'2026-11-29'->>'Notes' from public.itb_wellness_state)<>'Synthetic private context' then raise exception 'Private context changed';end if;
 begin update public.itb_household_state set data=jsonb_set(data,'{shopping,0,status}','"unknown"'),revision=revision+1;raise exception 'Invalid status accepted';exception when check_violation then null;end;
 insert into itb_shop_results values('Owner receives done, invalid writes fail, and check-ins stay private',true);
end $$;
reset role;
select test,passed from itb_shop_results order by test;
rollback;

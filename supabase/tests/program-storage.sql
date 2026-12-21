-- Synthetic compatibility, isolation and transactional recovery. Always roll back.
begin;
-- Exercise future writes in this transaction only. program-release.sql
-- independently checks the default closed gate with both member roles.
alter table public.itb_household_state disable trigger itb_hold_program_upgrade;
alter table public.itb_wellness_state disable trigger itb_hold_program_upgrade;
create function pg_temp.week(r text, suffix text) returns jsonb language sql as $$
 select jsonb_build_object('id',r||'/week/w'||suffix,'version',1,
 'days',jsonb_build_array(jsonb_build_object('id','d'||suffix,'breakfast','hash','lunch','auto','dinner','cakes','variations','{"dinner":"Smoky"}'::jsonb)),
 'meals','{}'::jsonb,'variations','{}'::jsonb,'completed','{}'::jsonb,'prep','{}'::jsonb,
 'purchased','{}'::jsonb,'manual','[]'::jsonb,'shopping',null)
$$;
create function pg_temp.reject(h uuid, rev bigint, cmd jsonb, req uuid default gen_random_uuid()) returns void language plpgsql as $$
begin
 begin perform public.itb_program_write(h,rev,req,cmd);
 exception when others then return;
 end;
 raise exception 'Unexpected accepted write: %', cmd->>'action';
end $$;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); h uuid:=gen_random_uuid();
 seed jsonb:='{"version":3,"meals":{"2026-11-29":{"dinner":"tacos"},"2026-12-07":{"lunch":"salad"}},
  "variations":{"2026-11-29":{"dinner":"Tofu"}},"completed":{"2026-11-30":true},
  "pantry":["salt"],"purchased":{"0":{"rice":false}},"prep":{"3":{"veg":true}},"dinner":4,"lunch":1,"breakfast":2,
  "manual":{"1":["Extra"]},"ratings":{"cakes|Smoky":4},"shopping":{"1":{"status":"done","signature":"saved"}}}';
begin
 insert into auth.users(id,aud,role) values(a,'authenticated','authenticated'),(b,'authenticated','authenticated'),(c,'authenticated','authenticated');
 insert into public.itb_households(id,owner_id) values(h,a);
 insert into public.itb_memberships(user_id,household_id,role) values(a,h,'owner'),(b,h,'member');
 insert into public.itb_household_state(household_id,data) values(h,seed);
 insert into public.itb_wellness_state(user_id,data) values
  (a,'{"bank":{"2026-11-29":true},"journal":{"2026-11-29":{"Mood":"3"},"other":{"Notes":"Synthetic"}},"experiments":["test"]}'),
  (b,'{"bank":{"2026-11-29":true},"journal":{},"experiments":[]}');
 perform set_config('test.a',a::text,true); perform set_config('test.b',b::text,true);
 perform set_config('test.c',c::text,true); perform set_config('test.h',h::text,true);
end $$;
set local role anon;
do $$ begin
 begin perform * from public.itb_program_runs; raise exception 'Anonymous read succeeded'; exception when insufficient_privilege then null; end;
 begin perform public.itb_program_write(current_setting('test.h')::uuid,0,gen_random_uuid(),'{"action":"upgrade"}');
  raise exception 'Anonymous write succeeded'; exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
do $$
declare h uuid:=current_setting('test.h')::uuid; r text:='legacy/'||h; req uuid:=gen_random_uuid();
 s jsonb; wk jsonb; cmd jsonb; extra jsonb; at_day text:=r||'/day/d1'; n int;
begin
 select data into strict s from public.itb_household_state;
 if s->'version'<>'3' or (select data->'bank' from public.itb_wellness_state)<>'{"2026-11-29":true}' then raise exception 'Legacy read failed'; end if;
 perform pg_temp.reject(h,0,'{"action":"upgrade","journal":{}}');
 -- Install a malformed but legacy-readable Week 4 check, then fail after
 -- the first three weeks have been inserted. Roll back this test edit too.
 begin
  update public.itb_household_state set revision=1,data=jsonb_set(s,'{prep,3,veg}','"invalid"');
  perform pg_temp.reject(h,1,'{"action":"upgrade"}');
  if exists(select from public.itb_program_runs) or exists(select from public.itb_program_weeks)
     or (select data#>>'{prep,3,veg}' from public.itb_household_state) is distinct from 'invalid'
    then raise exception 'Partial upgrade or discarded source'; end if;
  raise exception 'Undo test edit' using errcode='P1001';
 exception when sqlstate 'P1001' then null;
 end;
 if (select data from public.itb_household_state)<>s then raise exception 'Failed upgrade changed the source'; end if;
 if public.itb_program_write(h,0,req,'{"action":"upgrade"}')<>1 then raise exception 'Upgrade failed'; end if;
 if public.itb_program_write(h,0,req,'{"action":"upgrade"}')<>1 then raise exception 'Retry failed'; end if;
 perform pg_temp.reject(h,0,'{"action":"upgrade"}');
 perform pg_temp.reject(h,1,'{"action":"upgrade"}');
 if (select count(*) from public.itb_program_runs)<>1 or
  (select array_agg(jsonb_array_length(data->'days') order by position) from public.itb_program_weeks)<>'{8,7,7,4}'
  or (select data from public.itb_household_state) is distinct from
   (s-array['meals','variations','purchased','prep','manual','completed','shopping'])||jsonb_build_object('version',4,'activeRunId',r)
 then raise exception 'Wrong upgraded household'; end if;
 update public.itb_household_state set data=s,revision=2;
 get diagnostics n=row_count; if n<>0 then raise exception 'Legacy downgrade'; end if;
 select data into strict wk from public.itb_program_weeks where position=0;
 if wk->'meals'->at_day->>'dinner' is distinct from 'tacos' or wk->'variations'->at_day->>'dinner' is distinct from 'Tofu'
   or wk->'completed' is distinct from jsonb_build_object(r||'/day/d2',true)
   or wk->'purchased' is distinct from '{"rice":false}'::jsonb
   or (select data->'prep' from public.itb_program_weeks where position=3) is distinct from '{"veg":true}'::jsonb
   or (select data->'manual' from public.itb_program_weeks where position=1) is distinct from '["Extra"]'::jsonb
   or (select data->'shopping' from public.itb_program_weeks where position=1) is distinct from s->'shopping'->'1'
 then raise exception 'Lost shared edits'; end if;
 perform public.itb_program_write(h,0,gen_random_uuid(),jsonb_build_object('action','private-upgrade','sourceHouseholdId',h));
 select data into strict extra from public.itb_private_weeks where week_id=wk->>'id';
 if extra->'bank'->at_day is distinct from 'true'::jsonb or extra->'journal'->at_day->>'Mood' is distinct from '3'
  or (select data from public.itb_wellness_state) is distinct from
   '{"version":2,"experiments":["test"],"unresolved":{"bank":{},"journal":{"other":{"Notes":"Synthetic"}}}}'::jsonb
  or (select data->'completed' from public.itb_program_weeks where position=0) is distinct from wk->'completed'
 then raise exception 'Private link failed'; end if;
 perform public.itb_program_write(h,1,gen_random_uuid(),jsonb_build_object('action','private-save','runId',r,'week',extra));
 perform pg_temp.reject(h,2,jsonb_build_object('action','private-save','runId',r,'week',extra||'{"bank":{"bad":true}}'));
 update public.itb_wellness_state set data='{"bank":{},"journal":{},"experiments":[]}',revision=3;
 get diagnostics n=row_count; if n<>0 then raise exception 'Private downgrade'; end if;
end $$;

select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
do $$
declare h uuid:=current_setting('test.h')::uuid; r text:='legacy/'||h; req uuid:=gen_random_uuid();
 extra jsonb:=pg_temp.week(r,'27'); cmd jsonb; other jsonb; bad jsonb; fresh text:='run/'||h||'/repeat'; meta jsonb;
begin
 if exists(select from public.itb_private_weeks) then raise exception 'Cross-account journal read'; end if;
 perform public.itb_program_write(h,0,gen_random_uuid(),'{"action":"private-upgrade","sourceHouseholdId":null}');
 if exists(select from public.itb_private_weeks) or (select data#>>'{unresolved,bank,2026-11-29}' from public.itb_wellness_state) is distinct from 'true'
 then raise exception 'Unverified history relinked'; end if;
 cmd:=jsonb_build_object('action','append','runId',r,'weeks',jsonb_build_array(extra));
 perform pg_temp.reject(h,0,cmd);
 perform pg_temp.reject(h,1,cmd||jsonb_build_object('runId',fresh));
 foreach bad in array array[
  extra||'{"journal":{}}',extra||'{"id":"bad"}',extra||'{"version":2}',extra||'{"days":[]}',
  extra||'{"completed":{"wrong-run":true}}',extra||'{"meals":{"no-such-slot":{}}}',
  jsonb_set(extra,'{days,0,id}','"d1"'),jsonb_set(extra,'{days,0,unknown}','false'),
  jsonb_set(extra,'{days,0,dinner}','"sunshine"'),jsonb_set(extra,'{days,0,variations,dinner}','"Tofu"'),
  extra||jsonb_build_object('manual',to_jsonb(array_fill(repeat('a',175),array[6000])))
 ] loop
  perform pg_temp.reject(h,1,jsonb_set(cmd,'{weeks,0}',bad));
 end loop;
 -- The first insert succeeds inside this request, then a duplicate slot fails.
 perform pg_temp.reject(h,1,jsonb_set(cmd,'{weeks}',jsonb_build_array(extra,extra)));
 if (select count(*) from public.itb_program_weeks)<>4 or (select revision from public.itb_household_state)<>1
 then raise exception 'Partial append'; end if;
 perform public.itb_program_write(h,1,req,cmd);
 perform public.itb_program_write(h,1,req,cmd);
 perform pg_temp.reject(h,2,cmd,req);
 if (select count(*) from public.itb_program_weeks)<>5 then raise exception 'Duplicate append'; end if;
 other:=extra||'{"manual":["Extra item"]}';
 cmd:=jsonb_build_object('action','edit','runId',r,'weeks',jsonb_build_array(other));
 perform pg_temp.reject(h,1,cmd);
 perform pg_temp.reject(h,2,jsonb_set(cmd,'{weeks,0,days,0,breakfast}','"oats"'));
 perform public.itb_program_write(h,2,gen_random_uuid(),cmd);
 if (select data from public.itb_program_weeks where position=4) is distinct from other then raise exception 'Member edit failed'; end if;
 begin update public.itb_program_weeks set data=extra; raise exception 'Direct write allowed'; exception when insufficient_privilege then null; end;

 meta:='{"version":1,"templateId":"simple","templateRevision":1,"templateWeeks":1,"title":"Simple","mode":"rolling","seedRevision":1}';
 cmd:=jsonb_build_object('action','activate','runId',fresh,'meta',meta,'weeks',jsonb_build_array(pg_temp.week(fresh,'1')));
 perform pg_temp.reject(h,2,cmd);
 perform pg_temp.reject(h,3,jsonb_set(cmd,'{weeks,0}',extra));
 perform public.itb_program_write(h,3,gen_random_uuid(),cmd);
 perform pg_temp.reject(h,4,cmd);
 perform pg_temp.reject(h,4,jsonb_build_object('action','archive','runId',r));
 perform pg_temp.reject(h,4,jsonb_build_object('action','append','runId',r,'weeks',jsonb_build_array(pg_temp.week(r,'28'))));
 if (select data->>'activeRunId' from public.itb_household_state) is distinct from fresh then raise exception 'Activation failed'; end if;
 select jsonb_agg(pg_temp.week(fresh,i::text)) into extra from generate_series(2,365) i;
 perform public.itb_program_write(h,4,gen_random_uuid(),jsonb_build_object('action','append','runId',fresh,'weeks',extra));
 if (select week_count from public.itb_program_runs where run_id=fresh)<>365 then raise exception 'Long append failed'; end if;
 if (select position from public.itb_program_weeks where household_id=h and run_id=fresh and is_open order by position limit 1) is distinct from 0
 then raise exception 'Current week lookup failed'; end if;
 perform public.itb_program_write(h,5,gen_random_uuid(),jsonb_build_object('action','archive','runId',fresh));
 if (select data->'activeRunId' from public.itb_household_state) is distinct from 'null'::jsonb then raise exception 'Archive failed'; end if;
end $$;

reset role;
delete from public.itb_memberships where user_id=current_setting('test.b')::uuid;
set local role authenticated;
do $$
declare who text; h uuid:=current_setting('test.h')::uuid;
begin
 foreach who in array array[current_setting('test.b'),current_setting('test.c')] loop
  perform set_config('request.jwt.claim.sub',who,true);
  if exists(select from public.itb_program_runs) or exists(select from public.itb_program_weeks)
    or exists(select from public.itb_program_recipes) or exists(select from public.itb_private_weeks)
  then raise exception 'Unrelated or removed account read records'; end if;
  begin perform public.itb_program_write(h,6,gen_random_uuid(),'{"action":"upgrade"}');
   raise exception 'Former member write succeeded'; exception when insufficient_privilege then null; end;
 end loop;
end $$;
reset role;
rollback;

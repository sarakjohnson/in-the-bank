'use strict';
// Feed real browser codec output into a rolled-back PostgreSQL transaction.
const {fixture,home,userId,model}=require('./program-fixture.cjs');
const {file,personal}=fixture();
model.preview(file,home);
const sql=v=>"'"+JSON.stringify(v).replaceAll("'","''")+"'::jsonb";
console.log(`
begin;
insert into auth.users(id) values ('${userId}');
insert into public.itb_households(id,owner_id) values ('${home}','${userId}');
insert into public.itb_memberships(user_id,household_id,role) values ('${userId}','${home}','owner');
insert into public.itb_household_state(household_id,data) values ('${home}',${sql({...file.household,activeRunId:null})});
insert into public.itb_wellness_state(user_id,data) values ('${userId}','{"version":2,"experiments":[],"unresolved":{"bank":{},"journal":{}}}');
set local role authenticated;
set local request.jwt.claim.sub='${userId}';
do $$
declare h uuid:='${home}'; request uuid:=gen_random_uuid(); cmd jsonb:=${sql({action:'restore',backup:file})};
 active text:=cmd->'backup'->'household'->>'activeRunId'; bad jsonb; w jsonb;
begin
 foreach bad in array array[
  jsonb_set(cmd,'{backup,householdId}',to_jsonb(gen_random_uuid())),
  jsonb_set(cmd,'{backup,runs,1,weeks,4,journal}','{}'),
  jsonb_set(cmd,'{backup,runs,0,archive,bank}','{}'),
  cmd#-'{backup,runs,1,weeks,3}',
  jsonb_set(cmd,'{backup,runs,1,recipes}','[{"recipe_id":"cakes","content":{},"revision":1}]')
 ] loop
  begin
   perform public.itb_program_write(h,0,gen_random_uuid(),bad);
   raise exception 'Malformed restore succeeded' using errcode='XX000';
  exception when raise_exception or check_violation then null;
  end;
  if exists(select from public.itb_program_runs) or (select revision from public.itb_household_state)<>0
   then raise exception 'Partial restore'; end if;
 end loop;
 if public.itb_program_write(h,0,request,cmd)<>1 then raise exception 'Restore failed'; end if;
 if public.itb_program_write(h,0,request,cmd)<>1 then raise exception 'Lost response retry failed'; end if;
 if (select count(*) from public.itb_program_runs)<>2
  or (select sum(jsonb_array_length(data->'days')) from public.itb_program_weeks where run_id=active)<>33
  or (select archived_household from public.itb_program_runs where run_id='legacy/'||h) is distinct from cmd#>'{backup,runs,0,archive}'
  then raise exception 'History lost'; end if;
 perform public.itb_program_write(h,0,gen_random_uuid(),${sql(personal)});
 w:=jsonb_set(cmd#>'{backup,runs,1,weeks,4}','{manual}','["changed"]');
 perform public.itb_program_write(h,1,gen_random_uuid(),jsonb_build_object('action','edit','runId',active,'weeks',jsonb_build_array(w)));
 begin
  perform public.itb_program_write(h,1,gen_random_uuid(),cmd);
  raise exception 'Stale restore succeeded';
 exception when serialization_failure then null;
 end;
 begin
  perform public.itb_program_write(h,2,gen_random_uuid(),jsonb_set(cmd,'{backup,runs,0,weeks,0,manual}','["changed"]'));
  raise exception 'Archive changed' using errcode='XX000';
 exception when raise_exception then null;
 end;
 perform public.itb_program_write(h,2,gen_random_uuid(),cmd);
 if (select data from public.itb_program_weeks where run_id=active and position=4) is distinct from cmd#>'{backup,runs,1,weeks,4}'
  or (select data from public.itb_private_weeks) is distinct from ${sql(personal.week)}
  or (select revision from public.itb_wellness_state)<>1
 then raise exception 'Restored data or private isolation failed'; end if;
end $$;
reset role;
rollback;
`);

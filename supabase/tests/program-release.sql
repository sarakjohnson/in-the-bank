-- Exercise the shipping state before simulating a future compatible reader.
begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); h uuid:=gen_random_uuid();
begin
 insert into auth.users(id,aud,role) values (a,'authenticated','authenticated'),(b,'authenticated','authenticated');
 insert into public.itb_households(id,owner_id) values(h,a);
 insert into public.itb_memberships(user_id,household_id,role) values(a,h,'owner'),(b,h,'member');
 insert into public.itb_household_state(household_id,data) values(h,
  '{"version":1,"dinner":2,"breakfast":1,"lunch":1,"pantry":["salt"],"ratings":{},"manual":{},"meals":{},"variations":{},"prep":{},"purchased":{}}');
 insert into public.itb_wellness_state(user_id) values(a),(b);
 perform set_config('test.a',a::text,true); perform set_config('test.b',b::text,true);
 perform set_config('test.h',h::text,true);
end $$;
set local role authenticated;
do $$
declare h uuid:=current_setting('test.h'); who text; cmd jsonb; before_state jsonb; after_state jsonb; seed jsonb;
begin
 foreach who in array array[current_setting('test.a'),current_setting('test.b')] loop
  perform set_config('request.jwt.claim.sub',who,true);
  select data into strict seed from public.itb_household_state;
  before_state:=public.itb_bootstrap(seed);
  foreach cmd in array array['{"action":"upgrade"}'::jsonb,
     '{"action":"private-upgrade","sourceHouseholdId":null}'::jsonb] loop
   begin
    perform public.itb_program_write(h,0,gen_random_uuid(),cmd);
    raise exception 'Legacy reader stranded by %',cmd->>'action';
   exception when sqlstate '55000' then
    if sqlerrm not like 'Program upgrades are paused%' then raise; end if;
   end;
  end loop;
  after_state:=public.itb_bootstrap(seed);
  if before_state is distinct from after_state or exists(select from public.itb_program_runs)
   or exists(select from public.itb_program_weeks) or exists(select from public.itb_private_weeks)
  then raise exception 'Paused upgrade changed legacy state'; end if;
 end loop;
 update public.itb_household_state set data=jsonb_set(data,'{dinner}','3'), revision=1;
 if not found then raise exception 'Legacy household write failed'; end if;
 update public.itb_wellness_state set data=jsonb_set(data,'{bank}','{"2026-11-29":true}'),revision=1;
 if not found then raise exception 'Legacy private write failed'; end if;
end $$;
reset role;
do $$ begin
 if exists(select from itb_program.receipts where user_id in (current_setting('test.a')::uuid,current_setting('test.b')::uuid))
 then raise exception 'Failed upgrade left a receipt'; end if;
end $$;
-- Open the gate only inside this rollback transaction.
alter table public.itb_household_state disable trigger itb_hold_program_upgrade;
alter table public.itb_wellness_state disable trigger itb_hold_program_upgrade;
set local role authenticated;
do $$
declare
 h uuid:=current_setting('test.h'); r text:='legacy/'||h; second text:='run/'||h||'/repeat';
 original jsonb; current_header jsonb; m jsonb; week jsonb;
begin
 perform public.itb_program_write(h,1,gen_random_uuid(),'{"action":"upgrade"}');
 select data into strict original from public.itb_household_state;
 if exists(select from public.itb_program_runs where archived_household is not null) then raise exception 'Active run was frozen'; end if;
 select meta||'{"templateWeeks":1}' into strict m from public.itb_program_runs;
 select jsonb_set(data,'{id}',to_jsonb(second||'/week/w1')) into strict week from public.itb_program_weeks where position=0;
 perform public.itb_program_write(h,2,gen_random_uuid(),jsonb_build_object('action','activate','runId',second,'meta',m,'weeks',jsonb_build_array(week)));
 select data||'{"lunch":0,"breakfast":3,"dinner":5,"pantry":["rice"]}' into strict current_header from public.itb_household_state;
 perform public.itb_program_write(h,3,gen_random_uuid(),jsonb_build_object('action','settings','household',current_header));
 if (select archived_household from public.itb_program_runs where run_id=r) is distinct from original
   or (select archived_household from public.itb_program_runs where run_id=second) is not null
 then raise exception 'Replacement changed historical inputs'; end if;
 perform public.itb_program_write(h,4,gen_random_uuid(),jsonb_build_object('action','archive','runId',second));
 if (select archived_household from public.itb_program_runs where run_id=second) is distinct from current_header
  or (select archived_household from public.itb_program_runs where run_id=r) is distinct from original
 then raise exception 'Explicit archive lost historical inputs'; end if;
 begin
  update public.itb_program_runs set archived_household=null;
  raise exception 'Direct edit to historical data succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
reset role;
rollback;

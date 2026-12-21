-- Only the temporary stack created by local.sh installs this fixture.
-- Give one fresh test signup a blank, already-upgraded household. The normal
-- upgrade triggers stay enabled and the browser writes with its own session.
create function itb_program.local_program_fixture() returns trigger
language plpgsql security definer set search_path='' as $$
declare h uuid;
begin
 insert into public.itb_households(owner_id) values(new.id) returning id into h;
 insert into public.itb_memberships(user_id,household_id,role) values(new.id,h,'owner');
 insert into public.itb_household_state(household_id,data) values(h,
  '{"version":4,"activeRunId":null,"breakfast":1,"lunch":1,"dinner":2,"pantry":[],"ratings":{}}');
 insert into public.itb_wellness_state(user_id,data) values(new.id,
  '{"version":2,"unresolved":{"bank":{},"journal":{}},"experiments":[]}');
 return new;
end $$;
revoke all on function itb_program.local_program_fixture() from public,anon,authenticated;
create trigger itb_fixture_after_signup after insert on auth.users
 for each row when (new.email ~ '^itb-program-[0-9a-f-]{36}@example[.]com$')
 execute function itb_program.local_program_fixture();

begin;
-- The published shell still reads household v1–3 and unversioned wellness.
-- Keep both transitions closed until a later reviewed migration removes the
-- guards. A failed transition rolls back its weeks, pins, receipt and revisions.
create function itb_program.hold_upgrade() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Program upgrades are paused until compatible clients are available' using errcode='55000';
end $$;
revoke all on function itb_program.hold_upgrade() from public,anon,authenticated;
create trigger itb_hold_program_upgrade before update of data on public.itb_household_state
 for each row when (old.data->'version' is distinct from '4'::jsonb and new.data->'version'='4'::jsonb)
 execute function itb_program.hold_upgrade();
create trigger itb_hold_program_upgrade before update of data on public.itb_wellness_state
 for each row when (not (old.data ? 'version') and new.data->'version'='2'::jsonb)
 execute function itb_program.hold_upgrade();

-- Save the last validated v4 header of a retiring run, under its existing
-- household RLS. Never infer an older archive's inputs from today's defaults.
alter table public.itb_program_runs add column archived_household jsonb,
 add constraint itb_archive_header check (archived_household is null or
   (itb_program.valid('household',archived_household,household_id) is true
    and archived_household->>'activeRunId' is not distinct from run_id));
grant update(archived_household) on public.itb_program_runs to itb_program_writer;

create function itb_program.capture_run_settings() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 update public.itb_program_runs set archived_household=old.data
 where household_id=old.household_id and run_id=old.data->>'activeRunId'
  and archived_household is null;
 if not found then raise exception 'Cannot preserve the retiring program'; end if;
 return new;
end $$;
revoke all on function itb_program.capture_run_settings() from public,anon,authenticated;
-- shared_write already locks the header and advances the outgoing run revision.
create trigger itb_capture_run_settings after update of data on public.itb_household_state
 for each row when (old.data->>'activeRunId' is not null and
  old.data->>'activeRunId' is distinct from new.data->>'activeRunId')
 execute function itb_program.capture_run_settings();
commit;

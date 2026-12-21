begin;
-- Bind the Auth helper as postgres at definition time. New hosted projects
-- reserve grants on the auth schema for supabase_admin. The non-login writer
-- already has EXECUTE on auth.uid(), but cannot resolve the schema by name
-- when PL/pgSQL compiles the expression on its first call.
create function itb_program.actor() returns uuid
 language sql stable security invoker set search_path = ''
 return auth.uid();
revoke all on function itb_program.actor() from public,anon,authenticated;
grant execute on function itb_program.actor() to itb_program_writer;

-- Preserve the original function, owner, grants and revision/authorization checks.
do $$
declare
 definition text := pg_get_functiondef('itb_program.apply(uuid,bigint,uuid,jsonb)'::regprocedure);
begin
 if strpos(definition,'actor uuid:=auth.uid();') = 0 then
   raise exception 'Unexpected program writer definition';
 end if;
 execute replace(definition,'actor uuid:=auth.uid();','actor uuid:=itb_program.actor();');
end $$;
commit;

begin;
-- The Dashboard's automatic-RLS event trigger needs no client RPC access.
-- Keep it operational for administrators while removing default public EXECUTE.
-- Skip installations that do not have this optional Dashboard feature.
do $$ begin
 if to_regprocedure('public.rls_auto_enable()') is not null then
  execute 'revoke execute on function public.rls_auto_enable() from public,anon,authenticated';
 end if;
end $$;
commit;

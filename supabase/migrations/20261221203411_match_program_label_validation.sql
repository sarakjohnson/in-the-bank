begin;
-- Use the same whitespace set as String.trim() for titles and day themes.
-- POSIX space depends on the database locale and can accept an unreadable
-- backup made entirely of nonbreaking spaces. No existing row is rewritten.
do $patch$
declare
 definition text:=pg_get_functiondef('itb_program.valid(text,jsonb,uuid,text,jsonb)'::regprocedure);
 title_test text:=$old$(v->>'title') ~ '[^[:space:]]'$old$;
 theme_test text:=$old$(d->>'theme') !~ '[^[:space:]]'$old$;
 spaces text:=U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF';
begin
 if strpos(definition,title_test)=0 or strpos(definition,theme_test)=0 then
  raise exception 'Unexpected program label validator';
 end if;
 definition:=replace(definition,title_test,format($new$btrim(v->>'title',%L)<>''$new$,spaces));
 definition:=replace(definition,theme_test,format($new$btrim(d->>'theme',%L)=''$new$,spaces));
 execute definition;
end $patch$;
commit;

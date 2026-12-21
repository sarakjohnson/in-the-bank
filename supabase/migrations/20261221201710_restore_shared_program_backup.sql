begin;
-- Same-household recovery through the existing locked, revision-checked RPC.
-- No deletes, new grants on tables, upgrades, history rewrites or private writes.
-- A missing run can be recovered with its original IDs. Recipe revisions must
-- already have been reviewed in this household, including historical pins.
create function itb_program.restore_shared(h uuid, s jsonb, cmd jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 b jsonb:=cmd->'backup'; header jsonb:=b->'household'; item jsonb; rid text;
 current_id text:=s->>'activeRunId'; ids text[]:='{}'; w jsonb; pos int;
 pin jsonb; pin_ids text[]; saved public.itb_program_runs%rowtype;
 existing boolean; active boolean; n integer; old jsonb;
begin
 if not itb_program.shape(cmd,'{action,backup}') or s->'version' is distinct from '4'
  or not itb_program.shape(b,'{format,version,householdId,revision,household,runs}')
  or b->>'format' is distinct from 'in-the-bank.household' or b->'version' is distinct from '1'
  or b->>'householdId' is distinct from h::text
  or (b->'revision'<>'0' and not itb_program.positive(b->'revision'))
  or jsonb_typeof(b->'runs') is distinct from 'array'
  or itb_program.valid('household',header,h) is not true
  or (header->'activeRunId' is distinct from s->'activeRunId' and
      (current_id is not null or exists(select from public.itb_program_runs where household_id=h)))
 then raise exception 'Invalid backup or changed program'; end if;
 for item in select * from jsonb_array_elements(b->'runs') loop
  rid:=item->>'runId';
  active:=coalesce(rid=header->>'activeRunId',false);
  if not itb_program.shape(item,'{runId,revision,meta,archive,weekCount,recipes,weeks}')
   or not itb_program.positive(item->'revision') or not itb_program.positive(item->'weekCount',2147483647)
   or itb_program.valid('meta',item->'meta',h,rid) is not true or rid=any(ids)
   or jsonb_typeof(item->'weeks')<>'array' or jsonb_typeof(item->'recipes')<>'array'
   or (active and item->'archive'<>'null')
   or (not active and (itb_program.valid('household',item->'archive',h) is not true or
      item->'archive'->>'activeRunId' is distinct from rid))
  then raise exception 'Invalid run in backup'; end if;
  n:=jsonb_array_length(item->'weeks');
  if item->'weekCount'<>to_jsonb(n) then raise exception 'Missing weeks'; end if;
  ids:=array_append(ids,rid);
  select * into saved from public.itb_program_runs where household_id=h and run_id=rid;
  existing:=found;
  if existing then
   if saved.meta<>item->'meta' or saved.week_count<>n or
      coalesce(saved.archived_household,'null')<>item->'archive'
   then raise exception 'Run changed since backup'; end if;
  else
   -- A new legacy run must retain the original date aliases and definitions.
   if rid='legacy/'||h then
    if item->'meta'->>'templateId'<>'reset-26' or item->'meta'->'templateWeeks'<>'4'
     or exists(select from jsonb_array_elements(itb_program.legacy_weeks('{}',rid)) with ordinality x(def,i)
       where item->'weeks'->(i::int-1)->'days' is distinct from def->'days'
        or item->'weeks'->(i::int-1)->'id' is distinct from def->'id')
    then raise exception 'Invalid legacy aliases'; end if;
   end if;
   insert into public.itb_program_runs(household_id,run_id,meta,week_count,archived_household)
    values(h,rid,item->'meta',n,nullif(item->'archive','null'));
   perform itb_program.add_weeks(h,rid,0,item->'weeks');
  end if;
  pin_ids:='{}';
  for pin in select * from jsonb_array_elements(item->'recipes') loop
   if not itb_program.shape(pin,'{recipe_id,revision,content}') or not itb_program.positive(pin->'revision')
    or jsonb_typeof(pin->'recipe_id')<>'string' or pin->>'recipe_id'=any(pin_ids)
    or not exists(
     select from public.itb_program_recipes p where p.household_id=h and (not existing or p.run_id=rid)
       and p.recipe_id=pin->>'recipe_id' and to_jsonb(p.revision)=pin->'revision' and p.content=pin->'content'
     union all select from public.itb_recipe_content p where not existing and p.household_id=h
       and p.recipe_id=pin->>'recipe_id' and to_jsonb(p.revision)=pin->'revision' and p.content=pin->'content')
   then raise exception 'Missing or changed recipe reference'; end if;
   pin_ids:=array_append(pin_ids,pin->>'recipe_id');
   if not existing then
    insert into public.itb_program_recipes values(h,rid,pin->>'recipe_id',(pin->>'revision')::bigint,pin->'content');
   end if;
  end loop;
  if cardinality(pin_ids)<>(select count(*) from public.itb_program_recipes where household_id=h and run_id=rid)
  then raise exception 'Incomplete recipe references'; end if;
  if existing then
   pos:=0;
   for w in select * from jsonb_array_elements(item->'weeks') loop
    select data into strict old from public.itb_program_weeks where household_id=h and run_id=rid and position=pos;
    if old->'id' is distinct from w->'id' or old->'days' is distinct from w->'days' or (not active and old<>w)
     or (pos=0 and w->'meals'->(rid||'/day/'||(w->'days'->0->>'id'))->>'lunch'='leftover')
    then raise exception 'Immutable program data differs'; end if;
    if active and old<>w then
     update public.itb_program_weeks set data=w,revision=revision+1 where household_id=h and run_id=rid and position=pos;
    end if;
    pos:=pos+1;
   end loop;
   if active then
    update public.itb_program_runs set revision=revision+1 where household_id=h and run_id=rid;
   end if;
  end if;
 end loop;
 if (header->>'activeRunId' is not null and not header->>'activeRunId'=any(ids))
   or exists(select from public.itb_program_runs where household_id=h and not run_id=any(ids))
 then raise exception 'Missing run in backup'; end if;
 return header;
end $$;
revoke all on function itb_program.restore_shared(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function itb_program.restore_shared(uuid,jsonb,jsonb) to itb_program_writer;

-- Keep the existing implementation, caller binding, receipts and upgrade holds.
do $$
declare definition text:=pg_get_functiondef('itb_program.shared_write(uuid,jsonb,jsonb)'::regprocedure);
 marker text:='if action=''upgrade'' and itb_program.shape';
begin
 if strpos(definition,marker)=0 then raise exception 'Unexpected program writer'; end if;
 execute replace(definition,marker,
  'if action=''restore'' then return itb_program.restore_shared(h,s,cmd); end if; '||marker);
end $$;
commit;

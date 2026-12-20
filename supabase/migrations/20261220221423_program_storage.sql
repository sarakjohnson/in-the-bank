begin;
-- A non-login role can perform the atomic writes below, subject to membership
-- and ownership RLS. API users have no direct write grants on program tables.
create role itb_program_writer nologin noinherit nobypassrls;
grant itb_program_writer to current_user;
create schema itb_program;
revoke all on schema itb_program from public, anon, authenticated;
grant usage on schema itb_program to authenticated, itb_program_writer;
grant usage on schema public, auth to itb_program_writer;
grant execute on function auth.uid(), public.itb_my_household(), public.itb_valid_snapshot(jsonb,boolean) to itb_program_writer;

create function itb_program.shape(v jsonb, keys text[], required boolean default true)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(jsonb_typeof(v)='object' and (not required or v ?& keys) and v-keys='{}',false)
$$;
create function itb_program.token(s text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(s ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$',false)
$$;
create function itb_program.fits(v jsonb, n int) returns boolean language sql immutable set search_path='' as $$
 select coalesce(jsonb_typeof(v)='string' and (v#>>'{}') !~ E'[\\r\\n]' and
   length(v#>>'{}')+length(regexp_replace(v#>>'{}', U&'[^\+010000-\+10FFFF]', '', 'g')) between 1 and n,false)
$$;
create function itb_program.positive(v jsonb, max_n bigint default 9007199254740991)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(jsonb_typeof(v)='number' and (v#>>'{}')::numeric between 1 and max_n
   and trunc((v#>>'{}')::numeric)=(v#>>'{}')::numeric,false)
$$;
create function itb_program.recipe(k text, meal text, variation text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce((case meal
  when 'breakfast' then k in ('hash','oats','yogurt','chia','edamame','scramble','smoked')
  when 'lunch' then k in ('hash','oats','yogurt','chia','edamame','scramble','smoked','backup','salad','frozen','auto')
  when 'dinner' then k ~ '^d([0-9]|1[0-9]|20)$' or k in ('cakes','tacos','padthai','chili','moroccan')
  when 'rating' then k ~ '^d([0-9]|1[0-9]|20)$' or k in ('cakes','tacos','padthai','chili','moroccan','hash',
   'oats','yogurt','chia','edamame','scramble','smoked','backup','salad','frozen','potato','slaw','ras','sunshine')
 end) and (variation='' or (k,variation) in (('cakes','Smoky'),('cakes','Lemon-dill'),('tacos','White fish'),
 ('tacos','Tofu'),('padthai','Shrimp'),('chili','Mushroom & tofu'),('moroccan','Lentil hot plate'))),false)
$$;

create function itb_program.valid(kind text, v jsonb, home uuid, rid text default null, week jsonb default null)
returns boolean language plpgsql immutable set search_path='' as $$
declare k text; x jsonb; d jsonb; day_key text; day_keys text[]:='{}'; slot text; m jsonb; variations jsonb;
 recipe_id text; variant text; w text; bank jsonb; journal jsonb; prefix text:='run/'||home||'/';
begin
 if v is null or jsonb_typeof(v)<>'object' or octet_length(v::text)>1048576 then return false; end if;
 if kind='household' then
  if not itb_program.shape(v,'{version,activeRunId,breakfast,lunch,dinner,ratings,pantry}') or v->'version'<>'4'
    or jsonb_typeof(v->'ratings')<>'object' or jsonb_typeof(v->'pantry')<>'array' then return false; end if;
  if v->'activeRunId'<>'null' then
   if jsonb_typeof(v->'activeRunId')<>'string' then return false; end if;
   rid:=v->>'activeRunId';
  end if;
  if not itb_program.positive(v->'breakfast',12) or not itb_program.positive(v->'dinner',12)
    or (v->'lunch'<>'0' and not itb_program.positive(v->'lunch',12)) then return false; end if;
  if exists(select from jsonb_array_elements(v->'pantry') p where not itb_program.fits(p,100)) then return false; end if;
  for k,x in select * from jsonb_each(v->'ratings') loop
   if array_length(string_to_array(k,'|'),1)<>2 or not itb_program.recipe(split_part(k,'|',1),'rating',split_part(k,'|',2))
    or x not in ('""','"1"','"2"','"3"','"4"','"5"','1','2','3','4','5') then return false; end if;
  end loop;
  if v->'activeRunId'='null' then return true; end if;
 end if;
 if kind<>'private' and (home is null or rid is null or (rid<>'legacy/'||home and
   (not starts_with(rid,prefix) or not itb_program.token(substr(rid,length(prefix)+1))))) then return false; end if;
 if kind='household' then return true; end if;
 if kind='meta' then
  return itb_program.shape(v,'{version,templateId,templateRevision,title,mode,templateWeeks,seedRevision}')
   and v->'version'='1' and v->'seedRevision'='1' and jsonb_typeof(v->'templateId')='string'
   and itb_program.token(v->>'templateId') and itb_program.positive(v->'templateRevision')
   and itb_program.positive(v->'templateWeeks',2147483647) and itb_program.fits(v->'title',120)
   and (v->>'title') ~ '[^[:space:]]' and v->'mode' in ('"finite"','"rolling"');
 end if;
 if kind in ('private','personal') then
  if kind='private' then
   if not itb_program.shape(v,'{version,unresolved,experiments}') or v->'version'<>'2' or
    not itb_program.shape(v->'unresolved','{bank,journal}') or jsonb_typeof(v->'experiments')<>'array' or
    exists(select from jsonb_array_elements(v->'experiments') e where jsonb_typeof(e)<>'string') then return false; end if;
   bank:=v->'unresolved'->'bank'; journal:=v->'unresolved'->'journal';
   day_keys:=array(select to_char(date '2026-11-29'+i,'YYYY-MM-DD') from generate_series(0,25) i);
  else
   if not itb_program.shape(v,'{version,id,bank,journal}') or v->'version'<>'2' or week is null
     or v->'id' is distinct from week->'id' or not itb_program.valid('week',week,home,rid) then return false; end if;
   bank:=v->'bank'; journal:=v->'journal';
   day_keys:=array(select rid||'/day/'||(item->>'id') from jsonb_array_elements(week->'days') item);
   if not itb_program.shape(journal,day_keys,false) then return false; end if;
  end if;
  return itb_program.shape(bank,day_keys,false) and jsonb_typeof(journal)='object'
    and not exists(select from jsonb_each(bank) b where jsonb_typeof(b.value)<>'boolean')
    and not exists(select from jsonb_each(journal) j where jsonb_typeof(j.value)<>'object' or
       exists(select from jsonb_each(j.value) e where jsonb_typeof(e.value)<>'string'));
 end if;
 if kind<>'week' or not itb_program.shape(v,'{version,id,days,meals,variations,completed,purchased,prep,manual,shopping}')
    or v->'version'<>'1' or jsonb_typeof(v->'id')<>'string' or not starts_with(v->>'id',rid||'/week/')
    or jsonb_typeof(v->'days')<>'array' or jsonb_array_length(v->'days') not between 1 and 8 then return false; end if;
 w:=substr(v->>'id',length(rid)+7);
 if not itb_program.token(w) then return false; end if;
 for d in select * from jsonb_array_elements(v->'days') loop
  if not itb_program.shape(d-'theme','{id,breakfast,lunch,dinner,variations}') or jsonb_typeof(d->'id')<>'string'
    or not itb_program.token(d->>'id') or d->>'id'=w or
    (d?'theme' and (not itb_program.fits(d->'theme',120) or (d->>'theme') !~ '[^[:space:]]')) then return false; end if;
  day_key:=rid||'/day/'||(d->>'id');
  if day_key=any(day_keys) then return false; end if;
  day_keys:=array_append(day_keys,day_key);
  m:=coalesce(v->'meals'->day_key,'{}'); variations:=coalesce(v->'variations'->day_key,'{}');
  foreach x in array array[d->'variations',m,variations] loop
   if not itb_program.shape(x,'{breakfast,lunch,dinner}',false) or
     exists(select from jsonb_each(x) e where jsonb_typeof(e.value)<>'string') then return false; end if;
  end loop;
  foreach slot in array array['breakfast','lunch','dinner'] loop
   variant:=coalesce(d->'variations'->>slot,'');
   if jsonb_typeof(d->slot)<>'string' or (d->'variations'?slot and variant='') or
     not itb_program.recipe(d->>slot,slot,variant) then return false; end if;
   recipe_id:=coalesce(m->>slot,d->>slot);
   if slot='lunch' and m->>'lunch'='auto' then return false; end if;
   if slot='lunch' and recipe_id='leftover' then recipe_id:='auto'; end if;
   if not itb_program.recipe(recipe_id,slot,coalesce(variations->>slot,variant)) then return false; end if;
  end loop;
 end loop;
 foreach k in array array['meals','variations','completed'] loop
  if not itb_program.shape(v->k,day_keys,false) then return false; end if;
 end loop;
 foreach k in array array['completed','purchased','prep'] loop
  if jsonb_typeof(v->k)<>'object' or exists(select from jsonb_each(v->k) e where jsonb_typeof(e.value)<>'boolean'
    or not itb_program.fits(to_jsonb(e.key),240)) then return false; end if;
 end loop;
 x:=v->'shopping';
 return jsonb_typeof(v->'manual')='array' and
   not exists(select from jsonb_array_elements(v->'manual') e where not itb_program.fits(e,180)) and
   (x='null' or (itb_program.shape(x,'{status,signature}') and x->'status' in ('"needed"','"ordered"','"done"')
     and itb_program.fits(x->'signature',100000)));
exception when others then return false;
end $$;

-- Retain legacy bootstrap and validators. Existing rows need no rewrite.
alter table public.itb_household_state drop constraint itb_household_shape,
 add constraint itb_household_shape check (public.itb_valid_snapshot(data,false) or
 itb_program.valid('household',data,household_id) is true);
alter table public.itb_wellness_state drop constraint itb_wellness_shape,
 add constraint itb_wellness_shape check (public.itb_valid_snapshot(data,true) or
 itb_program.valid('private',data,null) is true);

-- A cached app can still save a legacy row, but can neither enter nor leave
-- the new format. The writer also obeys the original membership policies.
create policy itb_legacy_shared on public.itb_household_state as restrictive for update to authenticated
 using (data->'version'<>'4') with check (data->'version' is distinct from '4'::jsonb);
create policy itb_legacy_private on public.itb_wellness_state as restrictive for update to authenticated
 using (not data?'version') with check (data->'version' is distinct from '2'::jsonb);
alter policy itb_shared_read on public.itb_household_state to authenticated,itb_program_writer;
alter policy itb_shared_update on public.itb_household_state to authenticated,itb_program_writer;
alter policy itb_private_read on public.itb_wellness_state to authenticated,itb_program_writer;
alter policy itb_private_update on public.itb_wellness_state to authenticated,itb_program_writer;
alter policy itb_recipe_read on public.itb_recipe_content to authenticated,itb_program_writer;
grant select,update(data,revision) on public.itb_household_state, public.itb_wellness_state to itb_program_writer;
grant select on public.itb_recipe_content to itb_program_writer;

create table public.itb_program_runs (
 household_id uuid not null references public.itb_households on delete cascade,
 run_id text not null, meta jsonb not null, revision bigint not null default 1 check(revision>0),
 week_count integer not null check(week_count>0),
 primary key(household_id,run_id),
 check(itb_program.valid('meta',meta,household_id,run_id) is true and (meta->>'templateWeeks')::numeric<=week_count)
);
create function itb_program.has_open_day(v jsonb,rid text) returns boolean
language sql immutable set search_path='' as $$
 select exists(select from jsonb_array_elements(v->'days') d
 where v->'completed'->(rid||'/day/'||(d->>'id')) is distinct from 'true'::jsonb)
$$;
create table public.itb_program_weeks (
 household_id uuid not null, run_id text not null, position integer not null check(position>=0),
 data jsonb not null, revision bigint not null default 1 check(revision>0),
 week_id text generated always as (data->>'id') stored,
 is_open boolean generated always as (itb_program.has_open_day(data,run_id)) stored,
 primary key(household_id,run_id,position), unique(household_id,run_id,week_id),
 foreign key(household_id,run_id) references public.itb_program_runs on delete cascade,
 check(itb_program.valid('week',data,household_id,run_id) is true)
);
create index itb_first_open on public.itb_program_weeks(household_id,run_id,position) where is_open;
-- One namespace per run prevents a reused day key even across distant weeks.
create table itb_program.slot_keys (
 household_id uuid not null, run_id text not null, key text not null,
 primary key(household_id,run_id,key),
 foreign key(household_id,run_id) references public.itb_program_runs on delete cascade
);
create table public.itb_program_recipes (
 household_id uuid not null, run_id text not null, recipe_id text not null,
 revision bigint not null, content jsonb not null,
 primary key(household_id,run_id,recipe_id),
 foreign key(household_id,run_id) references public.itb_program_runs on delete cascade
);
-- Deliberately no cascading household FK. A switch or household deletion
-- must not delete another account's previously linked history.
create table public.itb_private_weeks (
 user_id uuid not null references auth.users on delete cascade, run_id text not null,
 week_id text not null, data jsonb not null, revision bigint not null default 1 check(revision>0),
 primary key(user_id,run_id,week_id),
 check(itb_program.shape(data,'{version,id,bank,journal}') and data->>'id'=week_id and data->'version'='2'
   and octet_length(data::text)<=1048576)
);
create table itb_program.receipts (
 user_id uuid not null references auth.users on delete cascade, request_id uuid not null,
 fingerprint bytea not null, result bigint not null,
 primary key(user_id,request_id)
);

do $policies$
declare t text;
begin
 foreach t in array array['public.itb_program_runs','public.itb_program_weeks','public.itb_program_recipes','itb_program.slot_keys'] loop
  execute format('alter table %s enable row level security',t);
  execute format('revoke all on %s from public,anon,authenticated',t);
  execute format('grant select,insert on %s to itb_program_writer',t);
  execute format('create policy shared on %s for all to authenticated,itb_program_writer
   using (household_id=(select public.itb_my_household())) with check (household_id=(select public.itb_my_household()))',t);
 end loop;
 foreach t in array array['public.itb_private_weeks','itb_program.receipts'] loop
  execute format('alter table %s enable row level security',t);
  execute format('revoke all on %s from public,anon,authenticated',t);
  execute format('grant select,insert on %s to itb_program_writer',t);
  execute format('create policy personal on %s for all to authenticated,itb_program_writer
   using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',t);
 end loop;
end $policies$;
grant select on public.itb_program_runs,public.itb_program_weeks,public.itb_program_recipes,public.itb_private_weeks to authenticated;
grant update(revision,week_count) on public.itb_program_runs to itb_program_writer;
grant update(revision,data) on public.itb_program_weeks,public.itb_private_weeks to itb_program_writer;


-- Derive the reset only from the locked server copy, never from a client's
-- possibly stale projection. Keep empty overrides, false checks and signatures.
create function itb_program.legacy_weeks(s jsonb,rid text) returns jsonb
language plpgsql immutable set search_path='' as $$
declare
 dinners text[]:='{d0,cakes,d2,tacos,d4,padthai,moroccan,chili,d8,d2,d9,d4,d10,d11,d12,d13,d2,d14,d4,d15,d16,d17,d18,d2,d19,d20}';
 breakfasts text[]:='{hash,yogurt,oats,yogurt,oats,yogurt,scramble}';
 themes text[]:='{Comfort,Mediterranean,Takeout,Mexican,Takeout,Asian,Explore}';
 sizes int[]:='{8,7,7,4}'; days jsonb:='[]'; result jsonb:='[]'; n int:=0; k text; wk text;
 day_key text; alias_key text; v jsonb; pending jsonb:=s;
begin
 for i in 1..4 loop
  wk:=(i-1)::text;
  v:=jsonb_build_object('version',1,'id',rid||'/week/w'||i,'days','[]'::jsonb,'meals','{}'::jsonb,
   'variations','{}'::jsonb,'completed','{}'::jsonb,'purchased',coalesce(s->'purchased'->wk,'{}'),
   'prep',coalesce(s->'prep'->wk,'{}'),'manual',coalesce(s->'manual'->wk,'[]'),'shopping',s->'shopping'->wk);
  foreach k in array array['purchased','prep','manual','shopping'] loop
   pending:=pending#-array[k,wk];
  end loop;
  for j in 1..sizes[i] loop
   alias_key:=to_char(date '2026-11-29'+n,'YYYY-MM-DD'); day_key:=rid||'/day/d'||(n+1);
   days:=days||jsonb_build_object('id','d'||(n+1),'breakfast',breakfasts[n%7+1],'lunch','auto',
    'dinner',dinners[n+1],'theme',case when n=25 then 'Holiday / flexible' else themes[n%7+1] end,'variations','{}'::jsonb);
   foreach k in array array['meals','variations','completed'] loop
    if s->k?alias_key then
     v:=jsonb_set(v,array[k,day_key],s->k->alias_key);
     pending:=pending#-array[k,alias_key];
    end if;
   end loop;
   n:=n+1;
  end loop;
  result:=result||jsonb_set(v,'{days}',days); days:='[]';
 end loop;
 foreach k in array array['meals','variations','completed','purchased','prep','manual','shopping'] loop
  if coalesce(pending->k,'{}')<>'{}' then raise exception 'Unmapped legacy keys'; end if;
 end loop;
 return result;
end $$;

create function itb_program.add_weeks(h uuid,rid text,start_at integer,items jsonb) returns void
language plpgsql set search_path='' as $$
declare item jsonb; pos int:=start_at;
begin
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)=0 then raise exception 'No weeks supplied'; end if;
 for item in select * from jsonb_array_elements(items) loop
  if pos=0 and item->'meals'->(rid||'/day/'||(item->'days'->0->>'id'))->>'lunch'='leftover' then
   raise exception 'No previous dinner'; end if;
  insert into public.itb_program_weeks(household_id,run_id,position,data) values(h,rid,pos,item);
  insert into itb_program.slot_keys select h,rid,substr(item->>'id',length(rid)+7)
   union all select h,rid,d->>'id' from jsonb_array_elements(item->'days') d;
  pos:=pos+1;
 end loop;
end $$;

create function itb_program.shared_write(h uuid, s jsonb, cmd jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 action text:=cmd->>'action'; active text:=s->>'activeRunId'; rid text:=cmd->>'runId';
 meta jsonb:=cmd->'meta'; items jsonb:=cmd->'weeks'; item jsonb; touched text[]:='{}';
 total int; next_state jsonb:=s;
begin
 if action='upgrade' and itb_program.shape(cmd,'{action}') and s->'version' in ('1','2','3') then
  rid:='legacy/'||h;
  meta:='{"version":1,"templateId":"reset-26","templateRevision":1,"title":"26-day reset","mode":"finite","templateWeeks":4,"seedRevision":1}';
  items:=itb_program.legacy_weeks(s,rid);
  next_state:=s-array['meals','variations','completed','shopping','purchased','prep','manual'];
  next_state:=next_state||jsonb_build_object('version',4,'activeRunId',rid);
 elsif s->'version'<>'4' then raise exception 'Upgrade required';
 elsif action='activate' and itb_program.shape(cmd,'{action,runId,meta,weeks}') then
  if not starts_with(rid,'run/'||h||'/') then raise exception 'Invalid new run'; end if;
  next_state:=jsonb_set(s,'{activeRunId}',cmd->'runId');
 elsif action='settings' and itb_program.shape(cmd,'{action,household}') then
  if cmd->'household'->'version' is distinct from '4'::jsonb or cmd->'household'->'activeRunId' is distinct from s->'activeRunId'
   then raise exception 'Invalid household settings'; end if;
  return cmd->'household';
 elsif active is null or rid is distinct from active then raise exception 'Not the active run';
 elsif action='archive' and itb_program.shape(cmd,'{action,runId}') then
  next_state:=jsonb_set(s,'{activeRunId}','null');
 elsif action in ('append','edit') and itb_program.shape(cmd,'{action,runId,weeks}') and jsonb_array_length(items)>0 then
  select week_count into strict total from public.itb_program_runs where household_id=h and run_id=rid;
  if action='append' then
   perform itb_program.add_weeks(h,rid,total,items);
   total:=total+jsonb_array_length(items);
  else
   for item in select * from jsonb_array_elements(items) loop
    if item->>'id'=any(touched) then raise exception 'Duplicate week'; end if;
    update public.itb_program_weeks set data=item,revision=revision+1
     where household_id=h and run_id=rid and week_id=item->>'id' and data->'days'=item->'days'
     and (position>0 or item->'meals'->(rid||'/day/'||(item->'days'->0->>'id'))->>'lunch' is distinct from 'leftover');
    if not found then raise exception 'Invalid week or changed definitions'; end if;
    touched:=array_append(touched,item->>'id');
   end loop;
  end if;
  update public.itb_program_runs set week_count=total,revision=revision+1 where household_id=h and run_id=rid;
  return s;
 else raise exception 'Invalid program operation';
 end if;

 -- Retirement is implicit in replacing the single active pointer. Retired
 -- weeks stay readable but cannot be edited or appended to.
 if active is not null then
  update public.itb_program_runs set revision=revision+1 where household_id=h and run_id=active;
  if not found then raise exception 'Missing active run'; end if;
 end if;
 if action<>'archive' then
  if meta->'templateWeeks' is distinct from to_jsonb(jsonb_array_length(items)) then raise exception 'Incomplete template'; end if;
  insert into public.itb_program_runs(household_id,run_id,meta,week_count) values(h,rid,meta,jsonb_array_length(items));
  insert into public.itb_program_recipes(household_id,run_id,recipe_id,revision,content)
   select h,rid,recipe_id,revision,content from public.itb_recipe_content where household_id=h;
  perform itb_program.add_weeks(h,rid,0,items);
 end if;
 return next_state;
end $$;

create function itb_program.personal_write(h uuid,actor uuid,s jsonb,cmd jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 action text:=cmd->>'action'; rid text:=cmd->>'runId'; v jsonb:=cmd->'week'; w jsonb; d jsonb;
 pending jsonb; k text; alias_key text; day_key text; n int:=0;
begin
 if action='private-upgrade' and not s?'version' and itb_program.shape(cmd,'{action,sourceHouseholdId}') then
  pending:=s-'experiments';
  if cmd->'sourceHouseholdId'<>'null' then
   if cmd->>'sourceHouseholdId' is distinct from h::text then raise exception 'Private source mismatch'; end if;
   rid:='legacy/'||h;
   for w in select data from public.itb_program_weeks where household_id=h and run_id=rid and position<4 order by position loop
    v:=jsonb_build_object('version',2,'id',w->>'id','bank','{}'::jsonb,'journal','{}'::jsonb);
    for d in select * from jsonb_array_elements(w->'days') loop
     alias_key:=to_char(date '2026-11-29'+n,'YYYY-MM-DD'); day_key:=rid||'/day/'||(d->>'id');
     foreach k in array array['bank','journal'] loop
      if pending->k?alias_key then
       v:=jsonb_set(v,array[k,day_key],pending->k->alias_key);
       pending:=pending#-array[k,alias_key];
      end if;
     end loop;
     n:=n+1;
    end loop;
    if itb_program.valid('personal',v,h,rid,w) is not true then raise exception 'Invalid private week'; end if;
    insert into public.itb_private_weeks(user_id,run_id,week_id,data) values(actor,rid,w->>'id',v);
   end loop;
   if n<>26 then raise exception 'Original run unavailable'; end if;
  end if;
  return jsonb_build_object('version',2,'experiments',s->'experiments','unresolved',pending);
 elsif action='private-save' and s->'version'='2' and itb_program.shape(cmd,'{action,runId,week}') then
  if not exists(select from public.itb_household_state where household_id=h and data->>'activeRunId'=rid)
    then raise exception 'Not the active run'; end if;
  select data into strict w from public.itb_program_weeks where household_id=h and run_id=rid and week_id=v->>'id';
  if itb_program.valid('personal',v,h,rid,w) is not true then raise exception 'Invalid private week'; end if;
  insert into public.itb_private_weeks as prev(user_id,run_id,week_id,data) values(actor,rid,v->>'id',v)
   on conflict(user_id,run_id,week_id) do update set data=excluded.data, revision=prev.revision+1;
  return s;
 end if;
 raise exception 'Invalid private operation';
end $$;

-- One revision per stream serializes writers, including the first upgrade.
-- Only this entry point runs as the narrowly granted, RLS-bound writer.
create function itb_program.apply(h uuid, expected bigint, req uuid, cmd jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); prior itb_program.receipts%rowtype; s jsonb; rev bigint; digest bytea;
 personal boolean:=cmd->>'action' in ('private-upgrade','private-save');
begin
 if actor is null or h is null or h is distinct from public.itb_my_household() then
  raise exception 'Household membership required' using errcode='42501';
 end if;
 if req is null or expected is null or expected<0 or jsonb_typeof(cmd) is distinct from 'object'
   or octet_length(cmd::text)>8388608 then raise exception 'Invalid request'; end if;
 digest:=sha256(convert_to(jsonb_build_array(h,expected,cmd)::text,'UTF8'));
 if personal then
  select data,revision into strict s,rev from public.itb_wellness_state where user_id=actor for update;
 else
  select data,revision into strict s,rev from public.itb_household_state where household_id=h for update;
 end if;
 select * into prior from itb_program.receipts where user_id=actor and request_id=req;
 if found then
  if prior.fingerprint<>digest then raise exception 'Request ID reused'; end if;
  return prior.result;
 end if;
 if rev<>expected then raise exception 'Stale revision' using errcode='40001'; end if;
 if personal then
  s:=itb_program.personal_write(h,actor,s,cmd);
  update public.itb_wellness_state set data=s,revision=rev+1 where user_id=actor;
 else
  s:=itb_program.shared_write(h,s,cmd);
  update public.itb_household_state set data=s,revision=rev+1 where household_id=h;
 end if;
 if not found then raise exception 'Write denied' using errcode='42501'; end if;
 insert into itb_program.receipts values(actor,req,digest,rev+1);
 return rev+1;
end $$;

create function public.itb_program_write(household uuid,expected_revision bigint,request_id uuid,command jsonb)
returns bigint language sql security invoker set search_path='' as $$
 select itb_program.apply(household,expected_revision,request_id,command)
$$;

-- Revoke defaults before exposing the API. Only the checked boundary is
-- callable by clients. Validators are pure and also used by table checks.
revoke execute on all functions in schema itb_program from public,anon,authenticated;
grant execute on all functions in schema itb_program to itb_program_writer;
grant execute on function itb_program.valid(text,jsonb,uuid,text,jsonb),
 itb_program.shape(jsonb,text[],boolean),itb_program.token(text),itb_program.fits(jsonb,int),
 itb_program.positive(jsonb,bigint),itb_program.recipe(text,text,text),
 itb_program.apply(uuid,bigint,uuid,jsonb) to authenticated;
grant create on schema itb_program to itb_program_writer;
alter function itb_program.apply(uuid,bigint,uuid,jsonb) owner to itb_program_writer;
revoke create on schema itb_program from itb_program_writer;
revoke all on function public.itb_program_write(uuid,bigint,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.itb_program_write(uuid,bigint,uuid,jsonb) to authenticated;
commit;

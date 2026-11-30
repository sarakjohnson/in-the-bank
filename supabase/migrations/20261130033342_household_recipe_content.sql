begin;
-- Cooking-only revisions cannot contain purchased ingredients, portions,
-- source metadata, household plans or private records.
create function public.itb_valid_recipe_content(value jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
 allowed text[] := array['version','mins','steps','stepIngredients','pantryIngredients','notes','stepVersion'];
 item jsonb; refs jsonb; ref jsonb;
begin
 if jsonb_typeof(value) is distinct from 'object' or octet_length(value::text)>65536
  or not(value ?& allowed) or value-allowed<>'{}'::jsonb
  or value->'version' is distinct from '1'::jsonb then return false; end if;
 if jsonb_typeof(value->'mins') is distinct from 'number' or (value->>'mins')!~'^(0|[1-9][0-9]*)$'
  or (value->>'mins')::integer not between 0 and 240
  or jsonb_typeof(value->'stepVersion') is distinct from 'number' or (value->>'stepVersion')!~'^[1-9][0-9]*$'
  or (value->>'stepVersion')::integer not between 3 and 100000
  or jsonb_typeof(value->'notes') is distinct from 'string'
  or length(value->>'notes') not between 1 and 6000 or (value->>'notes')~E'[\r\n]'
  or jsonb_typeof(value->'steps') is distinct from 'array'
  or jsonb_array_length(value->'steps') not between 1 and 50
  or jsonb_typeof(value->'stepIngredients') is distinct from 'array'
  or jsonb_array_length(value->'stepIngredients')<>jsonb_array_length(value->'steps')
  or jsonb_typeof(value->'pantryIngredients') is distinct from 'array'
  or jsonb_array_length(value->'pantryIngredients')>30 then return false; end if;
 for item in select jsonb_array_elements(value->'steps') loop
  if jsonb_typeof(item)<>'string' or length(item#>>'{}') not between 1 and 2000
   or (item#>>'{}')~E'[\r\n]' then return false; end if;
 end loop;
 for item in select jsonb_array_elements(value->'pantryIngredients') loop
  if jsonb_typeof(item)<>'array' or jsonb_array_length(item)<>3
   or jsonb_typeof(item->0)<>'number' or (item->>0)::numeric<=0 or (item->>0)::numeric>10000
   or jsonb_typeof(item->1)<>'string' or length(item->>1) not between 1 and 40 or (item->>1)~E'[\r\n]'
   or jsonb_typeof(item->2)<>'string' or length(item->>2) not between 1 and 180 or (item->>2)~E'[\r\n]'
   then return false; end if;
 end loop;
 for refs in select jsonb_array_elements(value->'stepIngredients') loop
  if jsonb_typeof(refs)<>'array' or jsonb_array_length(refs)>200
   or (select count(distinct r) from jsonb_array_elements(refs) as r)<>jsonb_array_length(refs) then return false; end if;
  for ref in select jsonb_array_elements(refs) loop
   if jsonb_typeof(ref)='number' then
    if (ref#>>'{}')!~'^(0|[1-9][0-9]*)$' or (ref#>>'{}')::integer>199 then return false; end if;
   elsif jsonb_typeof(ref)='string' then
    if (ref#>>'{}')~'^pantry:(0|[1-9][0-9]*)$' then
     if substring(ref#>>'{}' from 8)::integer>=jsonb_array_length(value->'pantryIngredients') then return false; end if;
    elsif (ref#>>'{}')!~'^[a-z][a-z0-9]{0,30}$' then return false; end if;
   else return false;
   end if;
  end loop;
 end loop;
 return true;
exception when others then return false;
end $$;

create table public.itb_recipe_content (
 household_id uuid not null references public.itb_households(id) on delete cascade,
 recipe_id text not null check(recipe_id ~ '^[a-z][a-z0-9]{0,30}$'),
 content jsonb not null check(public.itb_valid_recipe_content(content)),
 revision bigint not null default 1 check(revision>=1),
 updated_at timestamptz not null default now(),
 primary key(household_id,recipe_id)
);
alter table public.itb_recipe_content enable row level security;
create policy itb_recipe_read on public.itb_recipe_content for select to authenticated
 using(household_id=(select public.itb_my_household()));
-- Reviewed content is published administratively; clients can only read it.
revoke all on public.itb_recipe_content from public,anon,authenticated;
grant select on public.itb_recipe_content to authenticated;
revoke all on function public.itb_valid_recipe_content(jsonb) from public,anon,authenticated;
create trigger itb_recipe_revision before update on public.itb_recipe_content
 for each row execute function public.itb_revision_guard();
commit;

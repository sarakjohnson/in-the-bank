begin;
-- Add per-week shared shopping status. Existing v1/v2 snapshots remain valid.
-- No rows, private data, memberships, grants or RLS policies are rewritten.
create or replace function public.itb_valid_snapshot(value jsonb, private_data boolean)
returns boolean language plpgsql immutable set search_path = '' as $$
declare allowed text[];
begin
 if jsonb_typeof(value) <> 'object' then return false; end if;
 if octet_length(value::text) > 1048576 then return false; end if;
 if private_data then
  allowed := array['bank','journal','experiments'];
  return value ?& allowed and value - allowed = '{}'::jsonb
   and jsonb_typeof(value->'bank')='object'
   and jsonb_typeof(value->'journal')='object'
   and jsonb_typeof(value->'experiments')='array';
 end if;
 if value->'version' in ('2'::jsonb,'3'::jsonb) then
  if jsonb_typeof(value->'completed') is distinct from 'object' then return false; end if;
  if exists(select 1 from jsonb_each(value->'completed') as c(day,done)
   where c.day !~ '^2026-(11-(29|30)|12-(0[1-9]|1[0-9]|2[0-4]))$'
    or jsonb_typeof(c.done) <> 'boolean') then return false; end if;
 end if;
 if value->'version' = '3'::jsonb then
  if jsonb_typeof(value->'shopping') is distinct from 'object' then return false; end if;
  if exists(select 1 from jsonb_each(value->'shopping') as s(week,entry)
   where s.week !~ '^[0-3]$' or jsonb_typeof(s.entry) <> 'object'
    or not(s.entry ?& array['status','signature'])
    or s.entry - array['status','signature'] <> '{}'::jsonb
    or s.entry->>'status' not in ('needed','ordered','done')
    or jsonb_typeof(s.entry->'status') <> 'string'
    or jsonb_typeof(s.entry->'signature') <> 'string'
    or length(s.entry->>'signature') not between 1 and 100000
    or position(chr(10) in s.entry->>'signature') > 0
    or position(chr(13) in s.entry->>'signature') > 0) then return false; end if;
 end if;
 allowed := array['version','meals','variations','pantry','purchased','prep','dinner','lunch','breakfast','manual','ratings'];
 if value->'version' in ('2'::jsonb,'3'::jsonb) then allowed := array_append(allowed,'completed'); end if;
 if value->'version' = '3'::jsonb then allowed := array_append(allowed,'shopping'); end if;
 return value ?& allowed and value - allowed = '{}'::jsonb
  and value->'version' in ('1'::jsonb,'2'::jsonb,'3'::jsonb)
  and jsonb_typeof(value->'meals')='object'
  and jsonb_typeof(value->'variations')='object'
  and jsonb_typeof(value->'pantry')='array'
  and jsonb_typeof(value->'purchased')='object'
  and jsonb_typeof(value->'prep')='object'
  and jsonb_typeof(value->'manual')='object'
  and jsonb_typeof(value->'ratings')='object'
  and (value->>'dinner')::integer between 1 and 12
  and (value->>'breakfast')::integer between 1 and 12
  and (value->>'lunch')::integer between 0 and 12;
exception when others then return false;
end $$;
commit;

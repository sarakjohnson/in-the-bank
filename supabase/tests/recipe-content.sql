-- Synthetic users and records; every change is rolled back.
begin;
create temporary table itb_recipe_results(test text,passed boolean);
grant select,insert on itb_recipe_results to authenticated;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); h uuid; other_home uuid;
 sample jsonb:='{"version":1,"mins":30,"stepVersion":3,"steps":["Synthetic cooking instruction"],"stepIngredients":[["pantry:0"]],"pantryIngredients":[[1,"tsp","olive oil"]],"notes":"Synthetic fixture only"}';
begin
 if not public.itb_valid_recipe_content(sample)
  or public.itb_valid_recipe_content(sample||'{"ingredients":[]}'::jsonb)
  or public.itb_valid_recipe_content(sample||'{"journal":{}}'::jsonb)
  or public.itb_valid_recipe_content(jsonb_set(sample,'{pantryIngredients,0,0}','-1'))
  or public.itb_valid_recipe_content(jsonb_set(sample,'{stepIngredients,0}','["pantry:99"]'))
  or public.itb_valid_recipe_content(jsonb_set(sample,'{steps}','[null]'))
  or public.itb_valid_recipe_content(jsonb_set(sample,'{pantryIngredients}','null')) then raise exception 'Recipe validation failed'; end if;
 insert into itb_recipe_results values('Strict recipe whitelist rejects purchased/private fields and malformed content',true);
 insert into auth.users(id,aud,role) values(a,'authenticated','authenticated'),(b,'authenticated','authenticated'),(c,'authenticated','authenticated');
 insert into public.itb_households(owner_id) values(a) returning id into h;
 insert into public.itb_households(owner_id) values(c) returning id into other_home;
 insert into public.itb_memberships(user_id,household_id,role) values(a,h,'owner'),(b,h,'member'),(c,other_home,'owner');
 insert into public.itb_recipe_content(household_id,recipe_id,content) values(h,'d0',sample);
 perform set_config('itb.recipe_a',a::text,true);perform set_config('itb.recipe_b',b::text,true);perform set_config('itb.recipe_c',c::text,true);perform set_config('itb.recipe_home',h::text,true);
 begin update public.itb_recipe_content set revision=revision+2 where household_id=h;raise exception 'Revision guard bypassed';exception when raise_exception then if sqlerrm<>'Revision must advance by one' then raise;end if;end;
end $$;
set local role anon;
do $$ begin
 begin perform * from public.itb_recipe_content;raise exception 'Anonymous recipes exposed';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into itb_recipe_results values('Anonymous recipe reads denied',true);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('itb.recipe_a'),true);
do $$ begin
 if (select count(*) from public.itb_recipe_content)<>1 then raise exception 'Owner cannot read recipes'; end if;
 begin update public.itb_recipe_content set revision=revision+1;raise exception 'Client recipe overwrite allowed';exception when insufficient_privilege then null;end;
 insert into itb_recipe_results values('Owner reads revisions; client writes denied',true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('itb.recipe_b'),true);
do $$ begin
 if (select count(*) from public.itb_recipe_content)<>1 then raise exception 'Member cannot read recipes'; end if;
 insert into itb_recipe_results values('Household member reads the same recipe revisions',true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('itb.recipe_c'),true);
do $$ begin
 if exists(select 1 from public.itb_recipe_content) then raise exception 'Other household recipes exposed'; end if;
 insert into itb_recipe_results values('Other households cannot read revisions',true);
end $$;
reset role;
delete from public.itb_memberships where user_id=current_setting('itb.recipe_b')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('itb.recipe_b'),true);
do $$ begin
 if exists(select 1 from public.itb_recipe_content) then raise exception 'Revoked member reads recipes'; end if;
 insert into itb_recipe_results values('Revoked membership immediately denies server reads',true);
end $$;
reset role;
select test,passed from itb_recipe_results order by test;
rollback;

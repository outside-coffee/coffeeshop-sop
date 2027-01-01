-- Run on staging. All changes roll back. Requires an active barista.
begin;
set local statement_timeout='8s';
do $$
declare actor uuid; entries jsonb; request uuid:=gen_random_uuid();
begin
  select id into actor from public.profiles where role='barista' and actif is not false limit 1;
  if actor is null then raise exception 'Active employee fixture required'; end if;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  select jsonb_agg(jsonb_build_object('item_id',id,'counts','[]'::jsonb,'loose',1)) into entries
    from public.stock_items where active is true;
  perform public.save_employee_inventory_date(request,'2026-12-31',entries);
  if (public.get_employee_stock_entries('2026-12-31','2026-12-31','inventory',0,1000)->>'total')::integer <> jsonb_array_length(entries)
    then raise exception 'Inventory readback mismatch'; end if;
  perform public.save_employee_inventory_date(request,'2026-12-31',entries);
end $$;
rollback;
-- Compare the optimized sum with the existing consumption view, including base recipes.
with expected as (
  select lower(extensions.unaccent(trim(matiere))) material,sum(qte_theo) quantity
  from public.v_conso_theorique where date_vente='2026-12-31' group by 1
)
select material,quantity,public.stock_entry_consumption(material,'2026-12-30','2026-12-31') actual
from expected where abs(quantity-public.stock_entry_consumption(material,'2026-12-30','2026-12-31'))>0.000001;
-- Expected: zero rows.

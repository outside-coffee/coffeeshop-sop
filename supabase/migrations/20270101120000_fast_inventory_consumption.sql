-- Aggregate sales before recipe/alias joins to keep inventory saves bounded.
create or replace function public.stock_entry_consumption(p_material text,p_from date,p_to date)
returns numeric language sql stable security definer set search_path='' as $$
with sold as materialized (
  select produit,sum(qte::numeric) quantity from public.transaction_line
  where date_vente>p_from and date_vente<=p_to group by produit
), canonical as materialized (
  select lower(extensions.unaccent(trim(coalesce(a.nom_produit,s.produit)))) product_key,s.quantity
  from sold s left join public.produit_aliases a on a.actif is true
    and lower(extensions.unaccent(trim(a.alias)))=lower(extensions.unaccent(trim(s.produit)))
), base_totals as (
  select nom_produit,sum(quantite_m) total from public.composition_produit where type::text='base' group by nom_produit
), coefficients as (
  select lower(extensions.unaccent(trim(cp.nom_produit))) product_key,cp.quantite_m quantity
  from public.composition_produit cp where cp.type::text='produit fini'
    and lower(extensions.unaccent(trim(cp.matiere)))=lower(extensions.unaccent(trim(p_material)))
  union all
  select lower(extensions.unaccent(trim(cp.nom_produit))),cp.quantite_m/bt.total*bi.quantite_m
  from public.composition_produit cp join public.composition_produit bi
    on lower(extensions.unaccent(trim(bi.nom_produit)))=lower(extensions.unaccent(trim(cp.matiere))) and bi.type::text='base'
  join base_totals bt on bt.nom_produit=bi.nom_produit
  where cp.type::text='produit fini'
    and lower(extensions.unaccent(trim(bi.matiere)))=lower(extensions.unaccent(trim(p_material)))
)
select coalesce(sum(s.quantity*c.quantity),0) from canonical s join coefficients c using(product_key);
$$;
revoke all on function public.stock_entry_consumption(text,date,date) from public,anon,authenticated;

create or replace function public.stock_entry_theoretical(p_item public.stock_items,p_date date)
returns numeric language plpgsql security definer set search_path = '' as $$
declare baseline public.stock_inventaires%rowtype; received numeric; consumed numeric; lost numeric;
begin
  select * into baseline from public.stock_inventaires
  where (stock_item_id=p_item.id or (stock_item_id is null and item_name=p_item.name)) and date_inventaire<p_date
  order by date_inventaire desc,id desc limit 1;
  if not found then return null; end if;
  select coalesce(sum(qty),0) into received from public.stock_movements where item_id=p_item.id and type='reception'
    and (created_at at time zone 'Africa/Tunis')::date>baseline.date_inventaire and (created_at at time zone 'Africa/Tunis')::date<=p_date;
  consumed := public.stock_entry_consumption(coalesce(p_item.matiere_ref,p_item.name),baseline.date_inventaire,p_date);
  select coalesce(sum(qte),0) into lost from public.stock_pertes where date_perte>baseline.date_inventaire and date_perte<=p_date
    and lower(extensions.unaccent(trim(coalesce(matiere_ref,item_name))))=lower(extensions.unaccent(trim(coalesce(p_item.matiere_ref,p_item.name))));
  return greatest(0,baseline.qte_physique+received-consumed-lost);
end;
$$;
revoke all on function public.stock_entry_theoretical(public.stock_items,date) from public,anon,authenticated;


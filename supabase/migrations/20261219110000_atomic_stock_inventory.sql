create or replace function public.save_stock_inventory(
  p_entries jsonb, p_periode text, p_periode_type text, p_date date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  entry record;
  item public.stock_items%rowtype;
  seen uuid[] := '{}';
begin
  if not exists (select 1 from public.profiles where id = (select auth.uid())
    and role in ('barista','manager','admin') and actif is not false) then
    raise exception 'Compte employé actif requis' using errcode = '42501';
  end if;
  if p_date is null or p_periode is null or p_periode_type not in ('hebdo','mensuel')
    or p_periode_type is null or jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'Inventaire invalide';
  end if;
  if jsonb_array_length(p_entries) = 0 then raise exception 'Aucun article compté'; end if;
  for entry in select * from jsonb_to_recordset(p_entries)
    as rows(item_id uuid, qty numeric, theoretical numeric) order by item_id
  loop
    if entry.qty is null or entry.qty < 0 or entry.qty::text in ('NaN','Infinity','-Infinity')
      or entry.theoretical is null or entry.theoretical < 0
      or entry.theoretical::text in ('NaN','Infinity','-Infinity')
      or entry.item_id = any(seen) then raise exception 'Quantité ou article invalide'; end if;
    select * into item from public.stock_items where id = entry.item_id for update;
    if not found or item.active is not true then raise exception 'Article indisponible'; end if;
    seen := array_append(seen,item.id);
    insert into public.stock_inventaires(item_name,periode,periode_type,date_inventaire,
      qte_physique,qte_theorique,ecart,created_by)
    values(item.name,p_periode,p_periode_type,p_date,entry.qty,round(entry.theoretical,2),
      round(entry.qty-entry.theoretical,2),(select auth.uid()))
    on conflict(item_name,periode,periode_type) do update set
      date_inventaire=excluded.date_inventaire,qte_physique=excluded.qte_physique,
      qte_theorique=excluded.qte_theorique,ecart=excluded.ecart,created_by=excluded.created_by;
    update public.stock_items set current_qty=entry.qty,updated_at=now() where id=item.id;
  end loop;
end;
$$;
revoke all on function public.save_stock_inventory(jsonb,text,text,date) from public, anon;
grant execute on function public.save_stock_inventory(jsonb,text,text,date) to authenticated;

create or replace function public.record_employee_purchase(
  p_request_id uuid, p_item_id uuid, p_qty numeric, p_prix numeric,
  p_fournisseur text, p_date date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  previous public.stock_movements%rowtype;
  item public.stock_items%rowtype;
begin
  if not exists (select 1 from public.profiles where id=(select auth.uid())
    and role in ('barista','manager','admin') and actif is not false) then
    raise exception 'Compte employé actif requis' using errcode='42501';
  end if;
  if p_request_id is null or p_item_id is null or p_date is null
    or p_qty is null or p_qty <= 0 or p_qty::text in ('NaN','Infinity','-Infinity')
    or p_prix is null or p_prix < 0 or p_prix::text in ('NaN','Infinity','-Infinity')
    or length(p_fournisseur)>200 then raise exception 'Achat invalide'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text,0));
  select * into previous from public.stock_movements where id=p_request_id;
  if found then
    if previous.done_by is distinct from (select auth.uid()) or previous.item_id<>p_item_id
      or previous.qty<>p_qty or previous.prix<>p_prix or previous.type<>'reception'
      or previous.fournisseur is distinct from nullif(trim(p_fournisseur),'')
      or (previous.created_at at time zone 'Africa/Tunis')::date<>p_date then
      raise exception 'Identifiant déjà utilisé pour un autre achat';
    end if;
    return previous.id;
  end if;
  select * into item from public.stock_items where id=p_item_id for update;
  if not found or item.active is not true then raise exception 'Article indisponible'; end if;
  insert into public.stock_movements(id,item_id,type,qty,prix,fournisseur,created_at,done_by)
  values(p_request_id,p_item_id,'reception',p_qty,p_prix,nullif(trim(p_fournisseur),''),
    (p_date + time '12:00') at time zone 'Africa/Tunis',(select auth.uid()));
  update public.stock_items set current_qty=coalesce(current_qty,0)+p_qty,updated_at=now() where id=p_item_id;
  return p_request_id;
end;
$$;
revoke all on function public.record_employee_purchase(uuid,uuid,numeric,numeric,text,date) from public, anon;
grant execute on function public.record_employee_purchase(uuid,uuid,numeric,numeric,text,date) to authenticated;

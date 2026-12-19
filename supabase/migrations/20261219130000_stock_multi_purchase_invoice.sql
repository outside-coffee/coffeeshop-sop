-- Private replay ledger: no direct client access and no business totals duplicated here.
create table if not exists public.stock_purchase_requests (
  id uuid primary key,
  created_by uuid not null references public.profiles(id),
  entry_ids uuid[] not null,
  created_at timestamptz not null default now()
);
alter table public.stock_purchase_requests enable row level security;
revoke all on public.stock_purchase_requests from public,anon,authenticated;

create or replace function public.validate_employee_stock_invoice(p_path text,p_existing text default null)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
begin
  if p_path is null or p_path is not distinct from p_existing then return; end if;
  if length(p_path)>500 or p_path not like 'employee-purchases/'||actor::text||'/%'
    or not exists(select 1 from storage.objects where bucket_id='factures' and name=p_path
      and coalesce(owner_id,owner::text)=actor::text) then
    raise exception 'Facture introuvable ou non autorisée' using errcode='42501';
  end if;
end;
$$;
revoke all on function public.validate_employee_stock_invoice(text,text) from public,anon,authenticated;

create or replace function public.save_employee_purchase_batch(
  p_request_id uuid,p_date date,p_fournisseur text,p_entries jsonb,p_invoice text default null
) returns uuid[] language plpgsql security definer set search_path='' as $$
declare
  actor uuid := (select auth.uid()); previous public.stock_purchase_requests%rowtype;
  line record; seen uuid[] := '{}'; ids uuid[] := '{}';
begin
  if not exists(select 1 from public.profiles where id=actor and actif is not false and role in ('barista','manager','admin')) then
    raise exception 'Compte employé actif requis' using errcode='42501';
  end if;
  if p_request_id is null then raise exception 'Identifiant d’achat requis'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text,0));
  select * into previous from public.stock_purchase_requests where id=p_request_id;
  if found then
    if previous.created_by<>actor then raise exception 'Achat non autorisé' using errcode='42501'; end if;
    return previous.entry_ids;
  end if;
  if p_date is null or jsonb_typeof(p_entries) is distinct from 'array' or length(p_fournisseur)>200 then raise exception 'Achat invalide'; end if;
  if jsonb_array_length(p_entries)<1 or jsonb_array_length(p_entries)>100 then raise exception 'Sélectionnez entre 1 et 100 matières'; end if;
  perform public.validate_employee_stock_invoice(p_invoice);
  for line in select * from jsonb_to_recordset(p_entries) as entries(id uuid,item_id uuid) order by id loop
    if line.id is null or line.item_id is null or line.id=any(ids) or line.item_id=any(seen) then raise exception 'Matière ou ligne répétée'; end if;
    ids:=array_append(ids,line.id);seen:=array_append(seen,line.item_id);
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(line.id::text,0));
    if exists(select 1 from public.stock_movements where id=line.id) then raise exception 'Identifiant de ligne déjà utilisé'; end if;
  end loop;
  -- Match the lock order of the single-entry RPC before touching item balances.
  perform 1 from public.stock_items where id=any(seen) order by id for update;
  for line in select * from jsonb_to_recordset(p_entries) as entries(id uuid,item_id uuid,counts jsonb,loose numeric,price numeric) order by item_id loop
    perform public.save_employee_purchase_formats(line.id,line.item_id,line.counts,line.loose,line.price,p_fournisseur,p_date);
    update public.stock_movements set facture_url=p_invoice where id=line.id;
  end loop;
  insert into public.stock_purchase_requests(id,created_by,entry_ids) values(p_request_id,actor,ids);
  return ids;
end;
$$;
revoke all on function public.save_employee_purchase_batch(uuid,date,text,jsonb,text) from public,anon;
grant execute on function public.save_employee_purchase_batch(uuid,date,text,jsonb,text) to authenticated;

-- Keep the existing RPC signature for older deployed clients.
create or replace function public.save_employee_purchase_entry(
  p_request_id uuid,p_item_id uuid,p_counts jsonb,p_loose numeric,p_prix numeric,p_fournisseur text,p_date date,
  p_entry_id uuid default null,p_revision integer default null,p_invoice text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := (select auth.uid()); previous public.stock_movements%rowtype;
  target uuid:=coalesce(p_entry_id,p_request_id); result uuid; replay boolean;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));
  select * into previous from public.stock_movements where id=target;
  replay := previous.saisie_request_id=p_request_id and previous.saisie_modified_by=actor;
  -- Author, role and revision checks remain enforced by the existing function.
  result:=public.save_employee_purchase_formats(p_request_id,p_item_id,p_counts,p_loose,p_prix,p_fournisseur,p_date,p_entry_id,p_revision);
  if replay is true then return result; end if;
  perform public.validate_employee_stock_invoice(p_invoice,previous.facture_url);
  update public.stock_movements set facture_url=p_invoice where id=result;
  return result;
end;
$$;
revoke all on function public.save_employee_purchase_entry(uuid,uuid,jsonb,numeric,numeric,text,date,uuid,integer,text) from public,anon;
grant execute on function public.save_employee_purchase_entry(uuid,uuid,jsonb,numeric,numeric,text,date,uuid,integer,text) to authenticated;

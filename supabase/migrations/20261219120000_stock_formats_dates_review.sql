alter table public.stock_movements
  add column if not exists saisie_formats jsonb,
  add column if not exists saisie_revision integer not null default 0,
  add column if not exists saisie_request_id uuid,
  add column if not exists saisie_modified_by uuid references public.profiles(id),
  add column if not exists saisie_modified_at timestamptz;
alter table public.stock_inventaires
  add column if not exists stock_item_id uuid references public.stock_items(id),
  add column if not exists saisie_formats jsonb,
  add column if not exists saisie_revision integer not null default 0,
  add column if not exists saisie_request_id uuid,
  add column if not exists saisie_modified_by uuid references public.profiles(id),
  add column if not exists saisie_modified_at timestamptz;

create or replace function public.resolve_stock_entry_formats(
  p_item public.stock_items, p_counts jsonb, p_loose numeric, p_previous jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  line record;
  saved jsonb;
  fmt public.matiere_formats%rowtype;
  result jsonb := '[]';
  ids integer[] := '{}';
  quantity numeric := coalesce(p_loose,0);
  format_size numeric;
  format_label text;
begin
  if jsonb_typeof(p_counts) is distinct from 'array' or jsonb_array_length(p_counts)>100
    or quantity<0 or quantity::text in ('NaN','Infinity','-Infinity') then
    raise exception 'Quantités de formats invalides';
  end if;
  for line in select * from jsonb_to_recordset(p_counts) as counts(id integer, count numeric) loop
    if line.id is null or line.id=any(ids) or line.count is null or line.count<0
      or line.count::text in ('NaN','Infinity','-Infinity') then raise exception 'Format invalide'; end if;
    ids := array_append(ids,line.id);
    select value into saved from jsonb_array_elements(coalesce(p_previous->'formats','[]')) where (value->>'id')::integer=line.id;
    if saved is not null then
      format_size := (saved->>'size')::numeric;
      format_label := saved->>'label';
    else
      select * into fmt from public.matiere_formats where id=line.id and actif is true
        and lower(extensions.unaccent(trim(matiere)))=lower(extensions.unaccent(trim(coalesce(p_item.matiere_ref,p_item.name))));
      if not found or fmt.poids is null or fmt.poids<=0 then raise exception 'Format indisponible pour cet article'; end if;
      format_size := fmt.poids;
      format_label := fmt.label;
    end if;
    quantity := quantity + format_size*line.count;
    result := result || jsonb_build_array(jsonb_build_object('id',line.id,'label',format_label,'size',format_size,'count',line.count));
  end loop;
  return jsonb_build_object('formats',result,'loose',coalesce(p_loose,0),'unit',p_item.unit,'quantity',quantity);
end;
$$;
revoke all on function public.resolve_stock_entry_formats(public.stock_items,jsonb,numeric,jsonb) from public,anon,authenticated;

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
  select coalesce(sum(qte_theo),0) into consumed from public.v_conso_theorique
    where date_vente>baseline.date_inventaire and date_vente<=p_date
    and lower(extensions.unaccent(trim(matiere)))=lower(extensions.unaccent(trim(coalesce(p_item.matiere_ref,p_item.name))));
  select coalesce(sum(qte),0) into lost from public.stock_pertes where date_perte>baseline.date_inventaire and date_perte<=p_date
    and lower(extensions.unaccent(trim(coalesce(matiere_ref,item_name))))=lower(extensions.unaccent(trim(coalesce(p_item.matiere_ref,p_item.name))));
  return greatest(0,baseline.qte_physique+received-consumed-lost);
end;
$$;
revoke all on function public.stock_entry_theoretical(public.stock_items,date) from public,anon,authenticated;

create or replace function public.refresh_stock_entry_item(p_item_id uuid,p_from date,p_delta numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare item public.stock_items%rowtype; inv record; expected numeric; baseline public.stock_inventaires%rowtype; received numeric; lost numeric;
begin
  select * into item from public.stock_items where id=p_item_id for update;
  for inv in select id,date_inventaire,qte_physique from public.stock_inventaires
    where (stock_item_id=item.id or (stock_item_id is null and item_name=item.name)) and date_inventaire>=p_from order by date_inventaire,id loop
    expected := public.stock_entry_theoretical(item,inv.date_inventaire);
    update public.stock_inventaires set qte_theorique=round(expected,3),ecart=round(inv.qte_physique-expected,3) where id=inv.id;
  end loop;
  select * into baseline from public.stock_inventaires where stock_item_id=item.id or (stock_item_id is null and item_name=item.name)
    order by date_inventaire desc,id desc limit 1;
  if not found then
    update public.stock_items set current_qty=coalesce(current_qty,0)+p_delta,updated_at=now() where id=item.id;
    return;
  end if;
  select coalesce(sum(qty),0) into received from public.stock_movements where item_id=item.id and type='reception'
    and (created_at at time zone 'Africa/Tunis')::date>baseline.date_inventaire;
  select coalesce(sum(qte),0) into lost from public.stock_pertes where date_perte>baseline.date_inventaire
    and lower(extensions.unaccent(trim(coalesce(matiere_ref,item_name))))=lower(extensions.unaccent(trim(coalesce(item.matiere_ref,item.name))));
  update public.stock_items set current_qty=greatest(0,baseline.qte_physique+received-lost),updated_at=now() where id=item.id;
end;
$$;
revoke all on function public.refresh_stock_entry_item(uuid,date,numeric) from public,anon,authenticated;

create or replace function public.save_employee_purchase_formats(
  p_request_id uuid,p_item_id uuid,p_counts jsonb,p_loose numeric,p_prix numeric,p_fournisseur text,p_date date,
  p_entry_id uuid default null,p_revision integer default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := (select auth.uid()); manager boolean; item public.stock_items%rowtype;
  previous public.stock_movements%rowtype; snapshot jsonb; target uuid := coalesce(p_entry_id,p_request_id); old_date date;
begin
  select role in ('manager','admin') into manager from public.profiles where id=actor and actif is not false and role in ('barista','manager','admin');
  if manager is null then raise exception 'Compte employé actif requis' using errcode='42501'; end if;
  if p_request_id is null or p_date is null or p_item_id is null or p_prix is null or p_prix<0
    or p_prix::text in ('NaN','Infinity','-Infinity') or length(p_fournisseur)>200 then raise exception 'Achat invalide'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));
  select * into previous from public.stock_movements where id=target for update;
  if found then
    if previous.type<>'reception' or (not manager and previous.done_by is distinct from actor) then
      raise exception 'Modification non autorisée' using errcode='42501';
    end if;
    if previous.saisie_request_id=p_request_id and previous.saisie_modified_by=actor then return target; end if;
    if p_entry_id is null or p_revision is distinct from previous.saisie_revision then
      raise exception 'Cette saisie a changé. Rechargez le tableau avant de modifier.' using errcode='40001';
    end if;
  elsif p_entry_id is not null then raise exception 'Achat introuvable'; end if;
  perform 1 from public.stock_items where id in (p_item_id,previous.item_id) order by id for update;
  select * into item from public.stock_items where id=p_item_id;
  if not found or (item.active is not true and previous.item_id is distinct from item.id) then raise exception 'Article indisponible'; end if;
  snapshot := public.resolve_stock_entry_formats(item,p_counts,p_loose,case when previous.item_id=item.id then previous.saisie_formats end);
  if (snapshot->>'quantity')::numeric<=0 then raise exception 'La quantité achetée doit être positive'; end if;
  old_date := (previous.created_at at time zone 'Africa/Tunis')::date;
  insert into public.stock_movements(id,item_id,type,qty,prix,fournisseur,created_at,done_by,saisie_formats,saisie_revision,saisie_request_id,saisie_modified_by,saisie_modified_at)
  values(target,item.id,'reception',(snapshot->>'quantity')::numeric,p_prix,nullif(trim(p_fournisseur),''),
    (p_date+time '12:00') at time zone 'Africa/Tunis',actor,snapshot,0,p_request_id,actor,now())
  on conflict(id) do update set item_id=excluded.item_id,qty=excluded.qty,prix=excluded.prix,fournisseur=excluded.fournisseur,
    created_at=excluded.created_at,saisie_formats=excluded.saisie_formats,saisie_revision=public.stock_movements.saisie_revision+1,
    saisie_request_id=excluded.saisie_request_id,saisie_modified_by=actor,saisie_modified_at=now();
  if previous.item_id is not null and previous.item_id<>item.id then
    perform public.refresh_stock_entry_item(previous.item_id,old_date,-previous.qty);
    perform public.refresh_stock_entry_item(item.id,p_date,(snapshot->>'quantity')::numeric);
  else
    perform public.refresh_stock_entry_item(item.id,least(p_date,coalesce(old_date,p_date)),(snapshot->>'quantity')::numeric-coalesce(previous.qty,0));
  end if;
  return target;
end;
$$;
revoke all on function public.save_employee_purchase_formats(uuid,uuid,jsonb,numeric,numeric,text,date,uuid,integer) from public,anon;
grant execute on function public.save_employee_purchase_formats(uuid,uuid,jsonb,numeric,numeric,text,date,uuid,integer) to authenticated;

create or replace function public.save_employee_inventory_date(p_request_id uuid,p_date date,p_entries jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := (select auth.uid()); manager boolean; line record; item public.stock_items%rowtype;
  previous public.stock_inventaires%rowtype; snapshot jsonb; matches integer; seen uuid[] := '{}';
begin
  select role in ('manager','admin') into manager from public.profiles where id=actor and actif is not false and role in ('barista','manager','admin');
  if manager is null then raise exception 'Compte employé actif requis' using errcode='42501'; end if;
  if p_request_id is null or p_date is null or jsonb_typeof(p_entries) is distinct from 'array' then raise exception 'Inventaire invalide'; end if;
  if jsonb_array_length(p_entries)=0 or jsonb_array_length(p_entries)>1000 then raise exception 'Nombre d’articles invalide'; end if;
  for line in select * from jsonb_to_recordset(p_entries) as rows(item_id uuid,counts jsonb,loose numeric,entry_id integer,revision integer) order by item_id loop
    if line.item_id is null or line.item_id=any(seen) then raise exception 'Article répété'; end if;
    seen := array_append(seen,line.item_id);
    select * into item from public.stock_items where id=line.item_id for update;
    if not found then raise exception 'Article introuvable'; end if;
    previous := null;
    if line.entry_id is not null then
      select * into previous from public.stock_inventaires where id=line.entry_id for update;
      if not found or (previous.stock_item_id is not null and previous.stock_item_id<>item.id)
        or (previous.stock_item_id is null and previous.item_name<>item.name) then raise exception 'Inventaire introuvable pour cet article'; end if;
      if not manager and previous.created_by is distinct from actor then raise exception 'Modification non autorisée' using errcode='42501'; end if;
      if previous.saisie_request_id=p_request_id and previous.saisie_modified_by=actor then continue; end if;
      if line.revision is distinct from previous.saisie_revision then raise exception 'Cette saisie a changé. Rechargez le tableau.' using errcode='40001'; end if;
    elsif item.active is not true then raise exception 'Article indisponible'; end if;
    select count(*) into matches from public.stock_inventaires where (stock_item_id=item.id or (stock_item_id is null and item_name=item.name))
      and date_inventaire=p_date and id is distinct from line.entry_id;
    if matches>0 then
      if line.entry_id is null and exists(select 1 from public.stock_inventaires where (stock_item_id=item.id or (stock_item_id is null and item_name=item.name))
        and date_inventaire=p_date and saisie_request_id=p_request_id and saisie_modified_by=actor) then continue; end if;
      raise exception 'Un inventaire existe déjà à cette date. Rechargez la date ou modifiez la ligne existante.' using errcode='40001';
    end if;
    snapshot := public.resolve_stock_entry_formats(item,line.counts,line.loose,previous.saisie_formats);
    if line.entry_id is null then
      insert into public.stock_inventaires(stock_item_id,item_name,periode,periode_type,date_inventaire,qte_physique,created_by,
        saisie_formats,saisie_request_id,saisie_modified_by,saisie_modified_at)
      values(item.id,item.name,p_date::text,'journalier',p_date,(snapshot->>'quantity')::numeric,actor,snapshot,p_request_id,actor,now());
    else
      update public.stock_inventaires set stock_item_id=item.id,periode=p_date::text,periode_type='journalier',date_inventaire=p_date,
        qte_physique=(snapshot->>'quantity')::numeric,saisie_formats=snapshot,saisie_revision=saisie_revision+1,
        saisie_request_id=p_request_id,saisie_modified_by=actor,saisie_modified_at=now() where id=line.entry_id;
    end if;
    perform public.refresh_stock_entry_item(item.id,least(p_date,coalesce(previous.date_inventaire,p_date)),0);
  end loop;
end;
$$;
revoke all on function public.save_employee_inventory_date(uuid,date,jsonb) from public,anon;
grant execute on function public.save_employee_inventory_date(uuid,date,jsonb) to authenticated;

create or replace function public.get_employee_stock_entries(p_from date,p_to date,p_kind text default 'all',p_offset integer default 0,p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := (select auth.uid()); manager boolean; result jsonb;
begin
  select role in ('manager','admin') into manager from public.profiles where id=actor and actif is not false and role in ('barista','manager','admin');
  if manager is null then raise exception 'Compte employé actif requis' using errcode='42501'; end if;
  if p_from is null or p_to is null or p_from>p_to or p_kind not in ('all','purchase','inventory') or p_kind is null
    or p_offset<0 or p_limit<1 or p_limit>1000 then raise exception 'Filtres invalides'; end if;
  with entries as (
    select 'purchase'::text as kind,m.id::text as id,m.item_id,(m.created_at at time zone 'Africa/Tunis')::date as date,
      coalesce(s.name,'Article supprimé') as name,coalesce(s.unit,'') as unit,m.qty as quantity,m.prix as price,m.fournisseur as supplier,
      null::numeric as expected,null::numeric as variance,m.saisie_formats as formats,m.saisie_revision as revision,
      (manager or m.done_by=actor) and s.id is not null as can_edit,m.facture_url as invoice
    from public.stock_movements m left join public.stock_items s on s.id=m.item_id
    where m.type='reception' and (m.created_at at time zone 'Africa/Tunis')::date between p_from and p_to and p_kind in ('all','purchase')
    union all
    select 'inventory',i.id::text,coalesce(i.stock_item_id,match.id),i.date_inventaire,i.item_name,coalesce(s.unit,match.unit,''),i.qte_physique,
      null::numeric,null::text,i.qte_theorique,i.ecart,i.saisie_formats,i.saisie_revision,
      (manager or i.created_by=actor) and coalesce(i.stock_item_id,match.id) is not null,null::text
    from public.stock_inventaires i left join public.stock_items s on s.id=i.stock_item_id
    left join lateral (select min(id::text)::uuid as id,min(unit) as unit from public.stock_items where name=i.item_name having count(*)=1) match on i.stock_item_id is null
    where i.date_inventaire between p_from and p_to and p_kind in ('all','inventory')
  ), page as (select * from entries order by date desc,kind,id offset p_offset limit p_limit)
  select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]'), 'total',(select count(*) from entries)) into result;
  return result;
end;
$$;
revoke all on function public.get_employee_stock_entries(date,date,text,integer,integer) from public,anon;
grant execute on function public.get_employee_stock_entries(date,date,text,integer,integer) to authenticated;

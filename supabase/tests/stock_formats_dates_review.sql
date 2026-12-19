-- Run against a staging database with an active barista and at least one stock format.
-- All writes are rolled back; no personal fields are returned.
begin;
do $$
declare
  actor uuid; item public.stock_items%rowtype; fmt public.matiere_formats%rowtype;
  receipt uuid := gen_random_uuid(); request uuid := gen_random_uuid(); inv integer; q numeric;
begin
  select id into actor from public.profiles where role='barista' and actif is not false limit 1;
  if actor is null then raise exception 'Active barista fixture required'; end if;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  select s.* into item from public.stock_items s where active is true and exists (
    select 1 from public.matiere_formats f where actif is true and poids>0
    and lower(extensions.unaccent(trim(f.matiere)))=lower(extensions.unaccent(trim(coalesce(s.matiere_ref,s.name))))) limit 1;
  if item.id is null then raise exception 'Stock item with active format required'; end if;
  select * into fmt from public.matiere_formats where actif is true and poids>0
    and lower(extensions.unaccent(trim(matiere)))=lower(extensions.unaccent(trim(coalesce(item.matiere_ref,item.name)))) limit 1;
  perform public.save_employee_purchase_formats(receipt,item.id,jsonb_build_array(jsonb_build_object('id',fmt.id,'count',2)),0.5,10,null,date '2098-01-02');
  perform public.save_employee_purchase_formats(receipt,item.id,jsonb_build_array(jsonb_build_object('id',fmt.id,'count',2)),0.5,10,null,date '2098-01-02');
  select qty into q from public.stock_movements where id=receipt;
  if q<>2*fmt.poids+0.5 then raise exception 'Format conversion failed'; end if;
  perform public.save_employee_purchase_formats(request,item.id,'[]',3,12,null,date '2098-01-03',receipt,0);
  begin
    perform public.save_employee_purchase_formats(gen_random_uuid(),item.id,'[]',4,12,null,date '2098-01-03',receipt,0);
    raise exception 'Stale revision accepted';
  exception when serialization_failure then null; end;
  request:=gen_random_uuid();
  perform public.save_employee_inventory_date(request,date '2098-01-01',jsonb_build_array(jsonb_build_object('item_id',item.id,'counts',jsonb_build_array(jsonb_build_object('id',fmt.id,'count',1)),'loose',0)));
  perform public.save_employee_inventory_date(request,date '2098-01-01',jsonb_build_array(jsonb_build_object('item_id',item.id,'counts','[]'::jsonb,'loose',0)));
  select id into inv from public.stock_inventaires where stock_item_id=item.id and date_inventaire=date '2098-01-01';
  perform public.save_employee_inventory_date(gen_random_uuid(),date '2098-01-02',jsonb_build_array(jsonb_build_object('item_id',item.id,'counts','[]'::jsonb,'loose',0)));
  select current_qty into q from public.stock_items where id=item.id;
  if q<>3 then raise exception 'Stock refresh failed: %',q; end if;
  begin
    perform public.save_employee_inventory_date(gen_random_uuid(),date '2098-01-02',jsonb_build_array(jsonb_build_object('item_id',item.id,'counts','[]'::jsonb,'loose',2)));
    raise exception 'Duplicate inventory date accepted';
  exception when serialization_failure then null; end;
  perform public.save_employee_inventory_date(gen_random_uuid(),date '2098-01-01',jsonb_build_array(jsonb_build_object('item_id',item.id,'counts','[]'::jsonb,'loose',4,'entry_id',inv,'revision',0)));
  if (public.get_employee_stock_entries(date '2098-01-01',date '2098-01-03')->>'total')::integer<>3 then raise exception 'Review count incorrect'; end if;
  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform public.get_employee_stock_entries(date '2098-01-01',date '2098-01-03');
    raise exception 'Unauthenticated review allowed';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

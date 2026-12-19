-- Requires two active stock items and an active employee. All business writes roll back.
begin;
do $$
declare
  actor uuid; items uuid[]; request uuid:=gen_random_uuid(); first_id uuid:=gen_random_uuid(); second_id uuid:=gen_random_uuid();
  failed_id uuid:=gen_random_uuid(); entries jsonb; result uuid[]; revision integer; before_qty numeric; after_qty numeric;
begin
  select id into actor from public.profiles where role='barista' and actif is not false limit 1;
  select array_agg(id) into items from (select id from public.stock_items where active is true order by id limit 2) s;
  if actor is null or array_length(items,1)<>2 then raise exception 'Employee and two active stock items required'; end if;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  entries:=jsonb_build_array(
    jsonb_build_object('id',first_id,'item_id',items[1],'counts','[]'::jsonb,'loose',2,'price',7),
    jsonb_build_object('id',second_id,'item_id',items[2],'counts','[]'::jsonb,'loose',1,'price',35));
  result:=public.save_employee_purchase_batch(request,date '2096-01-01','Regression rollback',entries);
  if array_length(result,1)<>2 then raise exception 'Missing purchase lines'; end if;
  perform public.save_employee_purchase_batch(request,date '2096-01-01','Regression rollback',entries);
  if (select count(*) from public.stock_movements where id=any(result))<>2 then raise exception 'Retry duplicated rows'; end if;
  select saisie_revision into revision from public.stock_movements where id=first_id;
  if revision<>0 then raise exception 'Retry updated receipt'; end if;
  if (select sum(prix) from public.stock_movements where id=any(result))<>42 then raise exception 'Line amounts incorrect'; end if;
  perform public.save_employee_purchase_entry(gen_random_uuid(),items[1],'[]',3,9,null,date '2096-01-02',first_id,0,null);
  select current_qty into before_qty from public.stock_items where id=items[1];
  begin
    perform public.save_employee_purchase_batch(gen_random_uuid(),date '2096-01-01',null,jsonb_build_array(
      jsonb_build_object('id',failed_id,'item_id',items[1],'counts','[]'::jsonb,'loose',8,'price',10),
      jsonb_build_object('id',gen_random_uuid(),'item_id',items[2],'counts','[]'::jsonb,'loose',-1,'price',10)));
    raise exception 'Invalid second line accepted';
  exception when others then
    if sqlerrm='Invalid second line accepted' then raise; end if;
  end;
  if exists(select 1 from public.stock_movements where id=failed_id) then raise exception 'Partial receipt committed'; end if;
  select current_qty into after_qty from public.stock_items where id=items[1];
  if before_qty is distinct from after_qty then raise exception 'Partial stock update'; end if;
  begin
    perform public.save_employee_purchase_batch(gen_random_uuid(),date '2096-01-01',null,jsonb_build_array(
      jsonb_build_object('id',gen_random_uuid(),'item_id',items[1],'counts','[]'::jsonb,'loose',1,'price',2)),
      'employee-purchases/'||actor::text||'/missing.pdf');
    raise exception 'Missing invoice accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_employee_purchase_batch(gen_random_uuid(),date '2096-01-01',null,jsonb_build_array(
      jsonb_build_object('id',first_id,'item_id',items[1],'counts','[]'::jsonb,'loose',2,'price',7)));
    raise exception 'Existing receipt reused';
  exception when others then if sqlerrm='Existing receipt reused' then raise; end if; end;
  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform public.save_employee_purchase_batch(gen_random_uuid(),date '2096-01-01',null,entries);
    raise exception 'Anonymous purchase accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

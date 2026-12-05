ALTER TABLE public.profiles ADD COLUMN caisse_shift text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_caisse_shift_check CHECK ((role='cashier' AND caisse_shift IS NOT NULL AND caisse_shift IN ('matin','soir')) OR (role<>'cashier' AND caisse_shift IS NULL));
CREATE UNIQUE INDEX profiles_unique_caisse_shift ON public.profiles(caisse_shift) WHERE caisse_shift IS NOT NULL;
-- Dedicated cash accounts can use the catalogue and CRM, but cannot read or change SOP tables.
DO $$ DECLARE t record; expression text; check_expression text; BEGIN
 FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relrowsecurity LOOP
  expression := '(SELECT public.current_user_role()) IS DISTINCT FROM ''cashier''';
  check_expression := expression;
  IF t.relname IN ('produits','produit_aliases','transaction_line','loyalty_customers','loyalty_test_tickets','loyalty_wallet_links') THEN
   expression := expression || ' OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role=''cashier'' AND p.actif=true)';
  ELSIF t.relname='profiles' THEN
   expression := expression || ' OR id=(SELECT auth.uid())';
  END IF;
  IF t.relname IN ('loyalty_customers','loyalty_test_tickets','loyalty_wallet_links') THEN check_expression := expression; END IF;
  EXECUTE format('CREATE POLICY caisse_scope ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s) WITH CHECK (%s)',t.relname,expression,check_expression);
 END LOOP;
END $$;
-- Preserve existing ownership checks while allowing active cash accounts in the CRM.
DO $$ DECLARE p record; statement text; BEGIN
 FOR p IN SELECT * FROM pg_policies WHERE schemaname='public' AND tablename IN ('loyalty_customers','loyalty_test_tickets','loyalty_wallet_links') AND policyname<>'caisse_scope' LOOP
  statement := format('ALTER POLICY %I ON public.%I',p.policyname,p.tablename);
  IF p.qual IS NOT NULL THEN statement := statement || ' USING (' || replace(p.qual,'''barista''::text','''barista''::text, ''cashier''::text') || ')'; END IF;
  IF p.with_check IS NOT NULL THEN statement := statement || ' WITH CHECK (' || replace(p.with_check,'''barista''::text','''barista''::text, ''cashier''::text') || ')'; END IF;
  EXECUTE statement;
 END LOOP;
END $$;
-- Cash sessions are technical accounts, not staff/payroll members.
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef(oid) INTO definition FROM pg_proc WHERE oid='public.sync_profile_payroll()'::regprocedure;
 definition := replace(definition,'  insert into public.finance_salaires (',E'  if new.role = ''cashier'' then\n    update public.finance_salaires set actif=false,updated_at=now() where profile_id=new.id;\n    return new;\n  end if;\n\n  insert into public.finance_salaires (');
 EXECUTE definition;
 SELECT pg_get_functiondef(oid) INTO definition FROM pg_proc WHERE oid='public.list_staff_profiles()'::regprocedure;
 definition := replace(definition,'from public.profiles p','from public.profiles p where p.role is distinct from ''cashier''');
 EXECUTE definition;
END $$;

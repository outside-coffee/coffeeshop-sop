CREATE TABLE public.promo_codes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 code text UNIQUE NOT NULL CHECK(code ~ '^[A-Z0-9_-]{2,30}$'),
 label text NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 60),
 type text NOT NULL CHECK(type IN ('percent','amount')),
 value numeric(12,3) NOT NULL CHECK(value::text NOT IN ('NaN','Infinity','-Infinity') AND value>0 AND (type<>'percent' OR value<=100)),
 scope text NOT NULL DEFAULT 'all' CHECK(length(trim(scope)) BETWEEN 1 AND 100),
 active boolean NOT NULL DEFAULT false,
 start_date date,
 end_date date,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(start_date IS NULL OR end_date IS NULL OR start_date<=end_date)
);
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.promo_codes FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.promo_codes TO authenticated;
GRANT ALL ON public.promo_codes TO service_role;
CREATE POLICY promo_management_read ON public.promo_codes FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager')));
CREATE POLICY promo_caisse_read ON public.promo_codes FOR SELECT TO authenticated USING(active AND (start_date IS NULL OR start_date<=(now() AT TIME ZONE 'Africa/Tunis')::date) AND (end_date IS NULL OR end_date>=(now() AT TIME ZONE 'Africa/Tunis')::date) AND EXISTS(SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('barista','cashier')));
CREATE POLICY promo_management_insert ON public.promo_codes FOR INSERT TO authenticated WITH CHECK(EXISTS(SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager')));
CREATE POLICY promo_management_update ON public.promo_codes FOR UPDATE TO authenticated USING(EXISTS(SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager'))) WITH CHECK(EXISTS(SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager')));
CREATE FUNCTION public.promo_codes_timestamp() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$ BEGIN NEW.updated_at=clock_timestamp(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.promo_codes_timestamp() FROM PUBLIC;
CREATE TRIGGER promo_codes_updated BEFORE UPDATE ON public.promo_codes FOR EACH ROW EXECUTE FUNCTION public.promo_codes_timestamp();

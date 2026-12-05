CREATE TABLE public.loyalty_wallet_links (
 customer_id uuid PRIMARY KEY REFERENCES public.loyalty_customers(id) ON DELETE CASCADE,
 token_hash text UNIQUE NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$')
);
ALTER TABLE public.loyalty_wallet_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loyalty_wallet_links FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.loyalty_wallet_links TO authenticated;
CREATE POLICY wallet_staff ON public.loyalty_wallet_links FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista'))) WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));
GRANT ALL ON public.loyalty_wallet_links TO service_role;
CREATE FUNCTION public.get_loyalty_wallet_summary(p_customer_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$ SELECT jsonb_build_object('points',coalesce(sum(points),0),'visits',count(*)) FROM public.loyalty_test_tickets WHERE customer_id=p_customer_id AND NOT voided $$;
REVOKE ALL ON FUNCTION public.get_loyalty_wallet_summary(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_loyalty_wallet_summary(uuid) TO service_role;

CREATE TABLE public.loyalty_customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
 phone text UNIQUE NOT NULL CHECK (phone ~ '^216[0-9]{8}$'),
 card_code text UNIQUE NOT NULL DEFAULT ('OUT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,16))),
 joined_at timestamptz NOT NULL DEFAULT now(),
 enrollment_accepted boolean NOT NULL CHECK (enrollment_accepted),
 marketing_opt_in boolean NOT NULL DEFAULT false
);
CREATE TABLE public.loyalty_test_tickets (
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
 customer_id uuid REFERENCES public.loyalty_customers(id),
 ticket_number integer NOT NULL CHECK (ticket_number > 0),
 total_millimes integer NOT NULL CHECK (total_millimes >= 0),
 step_millimes integer NOT NULL CHECK (step_millimes BETWEEN 100 AND 100000),
 points integer GENERATED ALWAYS AS (total_millimes / step_millimes) STORED,
 occurred_at timestamptz NOT NULL,
 items jsonb NOT NULL CHECK (jsonb_typeof(items)='array'),
 voided boolean NOT NULL DEFAULT false
);
CREATE INDEX loyalty_test_customer_date ON public.loyalty_test_tickets(customer_id, occurred_at DESC);
CREATE INDEX loyalty_test_owner ON public.loyalty_test_tickets(owner_id);
ALTER TABLE public.loyalty_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_test_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loyalty_customers, public.loyalty_test_tickets FROM anon, authenticated;
GRANT SELECT, INSERT ON public.loyalty_customers TO authenticated;
GRANT UPDATE(name,phone,marketing_opt_in) ON public.loyalty_customers TO authenticated;
GRANT SELECT, INSERT ON public.loyalty_test_tickets TO authenticated;
GRANT UPDATE(id,customer_id,ticket_number,total_millimes,step_millimes,occurred_at,items,voided) ON public.loyalty_test_tickets TO authenticated;
CREATE POLICY loyalty_customer_read ON public.loyalty_customers FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));
CREATE POLICY loyalty_customer_insert ON public.loyalty_customers FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));
CREATE POLICY loyalty_customer_update ON public.loyalty_customers FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista'))) WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));
CREATE POLICY loyalty_ticket_read ON public.loyalty_test_tickets FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));
CREATE POLICY loyalty_ticket_insert ON public.loyalty_test_tickets FOR INSERT TO authenticated WITH CHECK (owner_id=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));
CREATE POLICY loyalty_ticket_update ON public.loyalty_test_tickets FOR UPDATE TO authenticated USING (owner_id=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista'))) WITH CHECK (owner_id=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.profiles WHERE id=(SELECT auth.uid()) AND actif=true AND role IN ('admin','manager','barista')));

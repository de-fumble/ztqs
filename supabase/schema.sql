-- ZAO The Quick Solution Ltd — Supabase Schema, RLS, Seeds & Demo RPCs
-- Idempotent setup script. Contains zero API keys or secrets.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================================
-- 1. TABLES
-- =========================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
  full_name text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT 'Lagos, Nigeria',
  primary_corridor text NOT NULL DEFAULT 'Interstate Nigeria',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clients (
  id text PRIMARY KEY,
  user_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  company text NOT NULL,
  contact text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT 'FMCG',
  corridor text NOT NULL DEFAULT 'Interstate Nigeria',
  tons integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Audit Week 1', 'Suspended')),
  upfront_pct integer DEFAULT NULL CHECK (upfront_pct IS NULL OR (upfront_pct BETWEEN 0 AND 100)),
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipments (
  id text PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  origin text NOT NULL DEFAULT 'Lagos HQ',
  destination text NOT NULL,
  cargo text NOT NULL,
  weight text NOT NULL,
  status text NOT NULL DEFAULT 'Warehoused' CHECK (status IN ('Warehoused', 'In Transit', 'Delivered')),
  stage integer NOT NULL DEFAULT 1 CHECK (stage BETWEEN 1 AND 4),
  checkpoint text NOT NULL DEFAULT '',
  driver text NOT NULL DEFAULT 'Assigning fleet lead',
  insured boolean NOT NULL DEFAULT true,
  payment_label text NOT NULL DEFAULT '80% upfront due',
  balance_due numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.addons (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric NOT NULL,
  unit text NOT NULL DEFAULT '/ mo',
  icon text NOT NULL DEFAULT 'doc',
  enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS public.user_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addon_id text NOT NULL REFERENCES public.addons(id) ON DELETE CASCADE,
  activated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, addon_id)
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id text PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  title text NOT NULL,
  due_label text NOT NULL DEFAULT 'Issued today',
  amount numeric NOT NULL,
  paid boolean NOT NULL DEFAULT false,
  shipment_id text REFERENCES public.shipments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.consultations (
  id text PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  service text NOT NULL,
  mode text NOT NULL,
  preferred_date text NOT NULL,
  slot text NOT NULL,
  status text NOT NULL DEFAULT 'Pending Approval' CHECK (status IN ('Pending Approval', 'Confirmed', 'Completed')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.warehouse_bays (
  id text PRIMARY KEY,
  name text NOT NULL,
  specs text NOT NULL,
  used_pct integer NOT NULL DEFAULT 0,
  tons_label text NOT NULL,
  status text NOT NULL DEFAULT 'Operational' CHECK (status IN ('Operational', 'Maintenance')),
  sort_order integer NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS public.fleet_units (
  unit text PRIMARY KEY,
  driver text NOT NULL,
  phone text NOT NULL,
  capacity text NOT NULL,
  corridor text NOT NULL,
  ping text NOT NULL,
  status text NOT NULL DEFAULT 'Available' CHECK (status IN ('On Route', 'Loading at HQ', 'Available', 'Maintenance')),
  sort_order integer NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS public.portal_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hq_address text NOT NULL DEFAULT 'A3 551 HFP Complex, opp. Abraham Adesanya Estate, Lagos State',
  retainer_tons integer NOT NULL DEFAULT 200,
  default_upfront_pct integer NOT NULL DEFAULT 80 CHECK (default_upfront_pct BETWEEN 0 AND 100),
  payment_split text NOT NULL DEFAULT '80% Upfront / 20% On Delivery',
  base_revenue numeric NOT NULL DEFAULT 13310000
);

-- Idempotent column migrations for existing databases
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS upfront_pct integer
  CHECK (upfront_pct IS NULL OR (upfront_pct BETWEEN 0 AND 100));

ALTER TABLE public.portal_settings
  ADD COLUMN IF NOT EXISTS default_upfront_pct integer NOT NULL DEFAULT 80
  CHECK (default_upfront_pct BETWEEN 0 AND 100);

ALTER TABLE public.portal_settings
  ALTER COLUMN payment_split SET DEFAULT '80% Upfront / 20% On Delivery';

ALTER TABLE public.shipments
  ALTER COLUMN payment_label SET DEFAULT '80% upfront due';

-- =========================================================
-- 2. SECURITY-DEFINER HELPERS & AUTH TRIGGER
-- =========================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_company()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE((SELECT company FROM public.profiles WHERE id = auth.uid()), '');
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_company text;
  v_phone text;
  v_address text;
  v_corridor text;
  v_email text;
  v_client_id text;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'User'), '@', 1));
  v_company := COALESCE(trim(NEW.raw_user_meta_data ->> 'company'), '');
  v_phone := COALESCE(trim(NEW.raw_user_meta_data ->> 'phone'), '');
  v_address := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'address'), ''), 'Lagos, Nigeria');
  v_corridor := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'primary_corridor'), ''), 'Interstate Nigeria');
  v_email := COALESCE(NEW.email, '');

  INSERT INTO public.profiles (id, role, full_name, company, email, phone, address, primary_corridor)
  VALUES (NEW.id, 'client', v_full_name, v_company, v_email, v_phone, v_address, v_corridor)
  ON CONFLICT (id) DO UPDATE SET
    full_name = CASE WHEN EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END,
    company = CASE WHEN EXCLUDED.company <> '' THEN EXCLUDED.company ELSE public.profiles.company END,
    email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE public.profiles.email END,
    phone = CASE WHEN EXCLUDED.phone <> '' THEN EXCLUDED.phone ELSE public.profiles.phone END,
    address = CASE WHEN EXCLUDED.address <> '' THEN EXCLUDED.address ELSE public.profiles.address END,
    primary_corridor = CASE WHEN EXCLUDED.primary_corridor <> '' THEN EXCLUDED.primary_corridor ELSE public.profiles.primary_corridor END;

  IF v_company <> '' AND lower(v_company) <> 'zao the quick solution ltd' THEN
    SELECT id INTO v_client_id
    FROM public.clients
    WHERE lower(company) = lower(v_company) AND user_id IS NULL
    LIMIT 1;

    IF v_client_id IS NOT NULL THEN
      UPDATE public.clients
      SET user_id = NEW.id,
          email = CASE WHEN v_email <> '' THEN v_email ELSE email END,
          contact = CASE WHEN v_full_name <> '' THEN v_full_name ELSE contact END,
          phone = CASE WHEN v_phone <> '' THEN v_phone ELSE phone END
      WHERE id = v_client_id;
    ELSE
      IF NOT EXISTS (SELECT 1 FROM public.clients WHERE user_id = NEW.id) THEN
        INSERT INTO public.clients (id, user_id, company, contact, email, phone, industry, corridor, tons, status, sort_order)
        VALUES (
          'CL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
          NEW.id,
          v_company,
          v_full_name,
          v_email,
          v_phone,
          'FMCG',
          v_corridor,
          0,
          'Audit Week 1',
          200
        );
      END IF;
    END IF;

    UPDATE public.shipments
    SET user_id = NEW.id
    WHERE user_id IS NULL AND lower(client_name) = lower(v_company);

    UPDATE public.invoices
    SET user_id = NEW.id
    WHERE user_id IS NULL AND lower(client_name) = lower(v_company);

    UPDATE public.consultations
    SET user_id = NEW.id
    WHERE user_id IS NULL AND lower(client_name) = lower(v_company);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.protect_client_commercial_terms()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.upfront_pct := OLD.upfront_pct;
    NEW.tons := OLD.tons;
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_client_commercial_terms ON public.clients;
CREATE TRIGGER trg_protect_client_commercial_terms
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.protect_client_commercial_terms();

-- =========================================================
-- 3. ROW-LEVEL SECURITY (RLS)
-- =========================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_bays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fleet_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_settings ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id AND role = 'client');

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK ((auth.uid() = id AND role = 'client') OR public.is_admin());

-- clients
DROP POLICY IF EXISTS clients_select ON public.clients;
CREATE POLICY clients_select ON public.clients
  FOR SELECT USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(company) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS clients_insert ON public.clients;
CREATE POLICY clients_insert ON public.clients
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS clients_update ON public.clients;
CREATE POLICY clients_update ON public.clients
  FOR UPDATE
  USING (public.is_admin() OR user_id = auth.uid())
  WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS clients_delete ON public.clients;
CREATE POLICY clients_delete ON public.clients
  FOR DELETE USING (public.is_admin());

-- shipments
DROP POLICY IF EXISTS shipments_select ON public.shipments;
CREATE POLICY shipments_select ON public.shipments
  FOR SELECT USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS shipments_insert ON public.shipments;
CREATE POLICY shipments_insert ON public.shipments
  FOR INSERT WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS shipments_update ON public.shipments;
CREATE POLICY shipments_update ON public.shipments
  FOR UPDATE
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  )
  WITH CHECK (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS shipments_delete ON public.shipments;
CREATE POLICY shipments_delete ON public.shipments
  FOR DELETE USING (public.is_admin());

-- invoices
DROP POLICY IF EXISTS invoices_select ON public.invoices;
CREATE POLICY invoices_select ON public.invoices
  FOR SELECT USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS invoices_insert ON public.invoices;
CREATE POLICY invoices_insert ON public.invoices
  FOR INSERT WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS invoices_update ON public.invoices;
CREATE POLICY invoices_update ON public.invoices
  FOR UPDATE
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  )
  WITH CHECK (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS invoices_delete ON public.invoices;
CREATE POLICY invoices_delete ON public.invoices
  FOR DELETE USING (public.is_admin());

-- consultations
DROP POLICY IF EXISTS consultations_select ON public.consultations;
CREATE POLICY consultations_select ON public.consultations
  FOR SELECT USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS consultations_insert ON public.consultations;
CREATE POLICY consultations_insert ON public.consultations
  FOR INSERT WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS consultations_update ON public.consultations;
CREATE POLICY consultations_update ON public.consultations
  FOR UPDATE
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  )
  WITH CHECK (
    public.is_admin()
    OR user_id = auth.uid()
    OR (user_id IS NULL AND public.current_user_company() <> '' AND lower(client_name) = lower(public.current_user_company()))
  );

DROP POLICY IF EXISTS consultations_delete ON public.consultations;
CREATE POLICY consultations_delete ON public.consultations
  FOR DELETE USING (public.is_admin());

-- addons
DROP POLICY IF EXISTS addons_select ON public.addons;
CREATE POLICY addons_select ON public.addons
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS addons_insert ON public.addons;
CREATE POLICY addons_insert ON public.addons
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS addons_update ON public.addons;
CREATE POLICY addons_update ON public.addons
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS addons_delete ON public.addons;
CREATE POLICY addons_delete ON public.addons
  FOR DELETE USING (public.is_admin());

-- user_addons
DROP POLICY IF EXISTS user_addons_select ON public.user_addons;
CREATE POLICY user_addons_select ON public.user_addons
  FOR SELECT USING (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS user_addons_insert ON public.user_addons;
CREATE POLICY user_addons_insert ON public.user_addons
  FOR INSERT WITH CHECK (public.is_admin() OR user_id = auth.uid());

DROP POLICY IF EXISTS user_addons_delete ON public.user_addons;
CREATE POLICY user_addons_delete ON public.user_addons
  FOR DELETE USING (public.is_admin() OR user_id = auth.uid());

-- warehouse_bays
DROP POLICY IF EXISTS warehouse_bays_admin_all ON public.warehouse_bays;
CREATE POLICY warehouse_bays_admin_all ON public.warehouse_bays
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- fleet_units
DROP POLICY IF EXISTS fleet_units_admin_all ON public.fleet_units;
CREATE POLICY fleet_units_admin_all ON public.fleet_units
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- portal_settings
DROP POLICY IF EXISTS portal_settings_select ON public.portal_settings;
CREATE POLICY portal_settings_select ON public.portal_settings
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS portal_settings_insert ON public.portal_settings;
CREATE POLICY portal_settings_insert ON public.portal_settings
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS portal_settings_update ON public.portal_settings;
CREATE POLICY portal_settings_update ON public.portal_settings
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =========================================================
-- 4. SEED FUNCTION & DEMO RESET RPCS
-- =========================================================

CREATE OR REPLACE FUNCTION public.seed_zao_operational_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_amaka_id uuid;
BEGIN
  SELECT id INTO v_amaka_id
  FROM public.profiles
  WHERE lower(email) = 'amaka@zenithfoods.ng'
  LIMIT 1;

  -- Portal settings
  INSERT INTO public.portal_settings (id, hq_address, retainer_tons, default_upfront_pct, payment_split, base_revenue)
  VALUES (
    1,
    'A3 551 HFP Complex, opp. Abraham Adesanya Estate, Lagos State',
    200,
    80,
    '80% Upfront / 20% On Delivery',
    13310000
  )
  ON CONFLICT (id) DO UPDATE SET
    hq_address = EXCLUDED.hq_address,
    retainer_tons = EXCLUDED.retainer_tons,
    default_upfront_pct = EXCLUDED.default_upfront_pct,
    payment_split = EXCLUDED.payment_split,
    base_revenue = EXCLUDED.base_revenue;

  -- Add-ons catalog
  INSERT INTO public.addons (id, title, description, price, unit, icon, enabled, sort_order) VALUES
    ('feat-warehouse', 'Smart Lagos Warehousing', 'Guarded, climate-controlled storage bay with live inventory tracking.', 185000, '/ mo', 'warehouse', true, 1),
    ('feat-gps', 'Dedicated GPS Telemetry', 'Live route coordinates and milestone alerts across every Nigerian corridor.', 35000, '/ mo', 'gps', true, 2),
    ('feat-insurance', '100% Cargo Insurance Upgrade', 'Full replacement value cover for sensitive FMCG, pharma, or bulk goods.', 45000, '/ haul', 'shield', true, 3),
    ('feat-customs', 'Priority Ghana / ECOWAS Clearance', 'Fast-tracked Seme border documentation and customs escort.', 120000, '/ shipment', 'globe', true, 4),
    ('feat-audit', 'Express Cost Audit Report', 'Full 12-month savings & margin model by ZAO senior analysts.', 75000, 'one-time', 'doc', true, 5),
    ('feat-ev-pack', 'EV Port Clearing & Home Charger', 'Lagos customs VAT-exemption filing plus home charger installation.', 250000, 'one-time', 'bolt', true, 6)
  ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    price = EXCLUDED.price,
    unit = EXCLUDED.unit,
    icon = EXCLUDED.icon,
    enabled = EXCLUDED.enabled,
    sort_order = EXCLUDED.sort_order;

  -- Warehouse bays
  INSERT INTO public.warehouse_bays (id, name, specs, used_pct, tons_label, status, sort_order) VALUES
    ('Bay A1', 'FMCG & Grains Storage', 'Guarded · Climate-monitored', 82, '164 / 200T', 'Operational', 1),
    ('Bay B3', 'EV Holding & Delicate Cargo', 'Climate-controlled · CCTV 24/7', 54, '13 / 24 Units', 'Operational', 2),
    ('Bay C2', 'Industrial & Construction', 'Heavy pallet racking · Forklift bay', 71, '215 / 300T', 'Operational', 3),
    ('Bay D1', 'Ghana / West Africa Staging', 'Customs-sealed export zone', 45, '68 / 150T', 'Operational', 4)
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    specs = EXCLUDED.specs,
    used_pct = EXCLUDED.used_pct,
    tons_label = EXCLUDED.tons_label,
    status = EXCLUDED.status,
    sort_order = EXCLUDED.sort_order;

  -- Fleet units
  INSERT INTO public.fleet_units (unit, driver, phone, capacity, corridor, ping, status, sort_order) VALUES
    ('KTU-412XA', 'Sadiq Musa', '0807 787 9886', '30 Tons', 'Lagos → Abuja / Kano', '2m ago · Lokoja', 'On Route', 1),
    ('LSR-889KM', 'Chidi Nwosu', '0916 531 4872', '20 Tons', 'Lagos → Accra, Ghana', '4m ago · Seme', 'On Route', 2),
    ('APP-204XY', 'Kunle Adeyemi', '0905 308 0810', '20 Tons', 'Lagos → Benin / PHC', '1m ago · Ore', 'On Route', 3),
    ('EKY-510BD', 'Tunde Bakare', '0803 442 1180', '30 Tons', 'Lagos → Kano (West–North)', 'HQ Bay A1', 'Loading at HQ', 4),
    ('KTU-901QA', 'Ibrahim Bello', '0809 211 9044', '25 Tons', 'Ogun / Osun Shuttle', 'HQ Yard', 'Available', 5)
  ON CONFLICT (unit) DO UPDATE SET
    driver = EXCLUDED.driver,
    phone = EXCLUDED.phone,
    capacity = EXCLUDED.capacity,
    corridor = EXCLUDED.corridor,
    ping = EXCLUDED.ping,
    status = EXCLUDED.status,
    sort_order = EXCLUDED.sort_order;

  -- Clients
  INSERT INTO public.clients (id, user_id, company, contact, email, phone, industry, corridor, tons, status, sort_order) VALUES
    ('CL-01', v_amaka_id, 'Zenith Foods Lagos', 'Amaka Okafor', 'amaka@zenithfoods.ng', '0807 787 9886', 'FMCG', 'West–North & Ghana', 220, 'Active', 1),
    ('CL-02', NULL, 'Doğtaş Exclusive', 'Musa Aliyu', '', '0805 118 2209', 'Retail / Furniture', 'Lagos → PHC & Abuja', 95, 'Active', 2),
    ('CL-03', NULL, 'Imperial Beverages (IBL)', 'Chinedu Eze', '', '0809 302 4412', 'FMCG', 'West–North (Kano)', 260, 'Active', 3),
    ('CL-04', NULL, 'ORCA', 'Femi Adeola', '', '0812 880 3100', 'Manufacturing', 'Ogun, Osun & Benin', 145, 'Active', 4),
    ('CL-05', NULL, 'VICA Golden Construction', 'Kelechi Obi', '', '0806 551 7740', 'Construction', 'Delta & Calabar', 180, 'Audit Week 1', 5),
    ('CL-06', NULL, 'Bedmate Furniture', 'Tola Williams', '', '0803 910 2255', 'Manufacturing', 'Lagos → Abuja', 75, 'Active', 6)
  ON CONFLICT (id) DO UPDATE SET
    user_id = COALESCE(EXCLUDED.user_id, public.clients.user_id),
    company = EXCLUDED.company,
    contact = EXCLUDED.contact,
    email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE public.clients.email END,
    phone = EXCLUDED.phone,
    industry = EXCLUDED.industry,
    corridor = EXCLUDED.corridor,
    tons = EXCLUDED.tons,
    status = EXCLUDED.status,
    sort_order = EXCLUDED.sort_order;

  -- Shipments
  INSERT INTO public.shipments (id, user_id, client_name, origin, destination, cargo, weight, status, stage, checkpoint, driver, insured, payment_label, balance_due, created_at) VALUES
    ('ZAO-4821', v_amaka_id, 'Zenith Foods Lagos', 'Lagos HQ', 'Abuja FCT', 'Packaged Grains', '18 Tons', 'In Transit', 3, 'Passed Lokoja Bridge · ETA 4h 20m', 'Sadiq Musa · Truck KTU-412XA', true, '20% balance due', 340000, now() - interval '2 hours'),
    ('ZAO-4795', v_amaka_id, 'Zenith Foods Lagos', 'Lagos HQ', 'Accra, Ghana', 'FMCG Cartons', '12 Tons', 'In Transit', 2, 'Seme border customs cleared · En route Accra', 'Chidi Nwosu · Truck LSR-889KM', true, '80% upfront paid', 0, now() - interval '4 hours'),
    ('ZAO-4834', NULL, 'Doğtaş Exclusive', 'Lagos HQ', 'Port Harcourt', 'Flat-pack Furniture', '14 Tons', 'In Transit', 2, 'Passed Benin Bypass · GPS Active', 'Kunle Adeyemi · Truck APP-204XY', true, '80% upfront paid', 0, now() - interval '6 hours'),
    ('ZAO-4839', NULL, 'Imperial Beverages (IBL)', 'Lagos HQ', 'Kano', 'Palletized Beverages', '26 Tons', 'Warehoused', 1, 'Staged at Bay A1 · Ready for West–North haul', 'Tunde Bakare · Truck EKY-510BD', true, '80% upfront due', 1480000, now() - interval '8 hours'),
    ('ZAO-4760', v_amaka_id, 'Zenith Foods Lagos', 'Lagos HQ', 'Port Harcourt', '2026 BYD Seal EV (1 Unit)', '2.1 Tons', 'Warehoused', 2, 'Climate-controlled Bay B3, Abraham Adesanya HQ', 'Assigned on dispatch', true, 'Paid in full', 0, now() - interval '1 day'),
    ('ZAO-4712', v_amaka_id, 'Zenith Foods Lagos', 'Lagos HQ', 'Kano', 'CPO Drums', '24 Tons', 'Delivered', 4, 'Signed by Kano Warehouse Lead', 'Ibrahim Bello · Truck KTU-901QA', true, 'Paid in full', 0, now() - interval '5 days')
  ON CONFLICT (id) DO UPDATE SET
    user_id = COALESCE(EXCLUDED.user_id, public.shipments.user_id),
    client_name = EXCLUDED.client_name,
    origin = EXCLUDED.origin,
    destination = EXCLUDED.destination,
    cargo = EXCLUDED.cargo,
    weight = EXCLUDED.weight,
    status = EXCLUDED.status,
    stage = EXCLUDED.stage,
    checkpoint = EXCLUDED.checkpoint,
    driver = EXCLUDED.driver,
    insured = EXCLUDED.insured,
    payment_label = EXCLUDED.payment_label,
    balance_due = EXCLUDED.balance_due;

  -- Invoices
  INSERT INTO public.invoices (id, user_id, client_name, title, due_label, amount, paid, shipment_id, created_at) VALUES
    ('INV-4839', NULL, 'Imperial Beverages (IBL)', 'Waybill ZAO-4839 · 80% Upfront Payment', 'Pending transfer check', 1480000, false, 'ZAO-4839', now() - interval '1 hour'),
    ('INV-4821', v_amaka_id, 'Zenith Foods Lagos', 'Waybill ZAO-4821 · 20% Delivery Balance', 'Due on arrival', 340000, false, 'ZAO-4821', now() - interval '2 hours'),
    ('INV-4834', NULL, 'Doğtaş Exclusive', 'Waybill ZAO-4834 · 80% Upfront Payment', 'Paid Dec 15, 2026', 890000, true, 'ZAO-4834', now() - interval '3 days'),
    ('INV-4712', v_amaka_id, 'Zenith Foods Lagos', 'Waybill ZAO-4712 · Kano Settlement', 'Paid Dec 10, 2026', 620000, true, 'ZAO-4712', now() - interval '5 days')
  ON CONFLICT (id) DO UPDATE SET
    user_id = COALESCE(EXCLUDED.user_id, public.invoices.user_id),
    client_name = EXCLUDED.client_name,
    title = EXCLUDED.title,
    due_label = EXCLUDED.due_label,
    amount = EXCLUDED.amount,
    paid = EXCLUDED.paid,
    shipment_id = EXCLUDED.shipment_id;

  -- Consultations
  INSERT INTO public.consultations (id, user_id, client_name, service, mode, preferred_date, slot, status, notes, created_at) VALUES
    ('CON-104', v_amaka_id, 'Zenith Foods Lagos', 'Week 1 Supply Chain & Cost Audit', 'Virtual / WhatsApp Call', '2026-12-18', '11:30 WAT', 'Pending Approval', 'Reviewing 200+ tons/month retainer discount.', now() - interval '3 hours'),
    ('CON-102', NULL, 'VICA Golden Construction', 'Interstate & West African Haulage Plan', 'Lagos HQ (Abraham Adesanya)', '2026-12-19', '14:30 WAT', 'Confirmed', 'Delta & Calabar steel haulage scheduling.', now() - interval '1 day')
  ON CONFLICT (id) DO UPDATE SET
    user_id = COALESCE(EXCLUDED.user_id, public.consultations.user_id),
    client_name = EXCLUDED.client_name,
    service = EXCLUDED.service,
    mode = EXCLUDED.mode,
    preferred_date = EXCLUDED.preferred_date,
    slot = EXCLUDED.slot,
    status = EXCLUDED.status,
    notes = EXCLUDED.notes;

  -- Amaka default active add-ons
  IF v_amaka_id IS NOT NULL THEN
    INSERT INTO public.user_addons (user_id, addon_id)
    VALUES
      (v_amaka_id, 'feat-warehouse'),
      (v_amaka_id, 'feat-gps')
    ON CONFLICT (user_id, addon_id) DO NOTHING;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_admin_demo_data()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  DELETE FROM public.invoices WHERE id NOT IN ('INV-4839', 'INV-4821', 'INV-4834', 'INV-4712');
  DELETE FROM public.shipments WHERE id NOT IN ('ZAO-4821', 'ZAO-4795', 'ZAO-4834', 'ZAO-4839', 'ZAO-4760', 'ZAO-4712');
  DELETE FROM public.consultations WHERE id NOT IN ('CON-104', 'CON-102');
  DELETE FROM public.clients WHERE id NOT IN ('CL-01', 'CL-02', 'CL-03', 'CL-04', 'CL-05', 'CL-06') AND user_id IS NULL;
  UPDATE public.clients SET upfront_pct = NULL WHERE id IN ('CL-01', 'CL-02', 'CL-03', 'CL-04', 'CL-05', 'CL-06');

  PERFORM public.seed_zao_operational_data();
  RETURN 'ok';
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_client_demo_data()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(email) INTO v_email FROM public.profiles WHERE id = v_uid;

  IF v_email = 'amaka@zenithfoods.ng' THEN
    DELETE FROM public.invoices WHERE user_id = v_uid AND id NOT IN ('INV-4821', 'INV-4712');
    DELETE FROM public.shipments WHERE user_id = v_uid AND id NOT IN ('ZAO-4821', 'ZAO-4795', 'ZAO-4760', 'ZAO-4712');
    DELETE FROM public.consultations WHERE user_id = v_uid AND id <> 'CON-104';
    DELETE FROM public.user_addons WHERE user_id = v_uid AND addon_id NOT IN ('feat-warehouse', 'feat-gps');

    INSERT INTO public.shipments (id, user_id, client_name, origin, destination, cargo, weight, status, stage, checkpoint, driver, insured, payment_label, balance_due, created_at) VALUES
      ('ZAO-4821', v_uid, 'Zenith Foods Lagos', 'Lagos HQ', 'Abuja FCT', 'Packaged Grains', '18 Tons', 'In Transit', 3, 'Passed Lokoja Bridge · ETA 4h 20m', 'Sadiq Musa · Truck KTU-412XA', true, '20% balance due', 340000, now() - interval '2 hours'),
      ('ZAO-4795', v_uid, 'Zenith Foods Lagos', 'Lagos HQ', 'Accra, Ghana', 'FMCG Cartons', '12 Tons', 'In Transit', 2, 'Seme border customs cleared · En route Accra', 'Chidi Nwosu · Truck LSR-889KM', true, '80% upfront paid', 0, now() - interval '4 hours'),
      ('ZAO-4760', v_uid, 'Zenith Foods Lagos', 'Lagos HQ', 'Port Harcourt', '2026 BYD Seal EV (1 Unit)', '2.1 Tons', 'Warehoused', 2, 'Climate-controlled Bay B3, Abraham Adesanya HQ', 'Assigned on dispatch', true, 'Paid in full', 0, now() - interval '1 day'),
      ('ZAO-4712', v_uid, 'Zenith Foods Lagos', 'Lagos HQ', 'Kano', 'CPO Drums', '24 Tons', 'Delivered', 4, 'Signed by Kano Warehouse Lead', 'Ibrahim Bello · Truck KTU-901QA', true, 'Paid in full', 0, now() - interval '5 days')
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      status = EXCLUDED.status,
      stage = EXCLUDED.stage,
      checkpoint = EXCLUDED.checkpoint,
      driver = EXCLUDED.driver,
      insured = EXCLUDED.insured,
      payment_label = EXCLUDED.payment_label,
      balance_due = EXCLUDED.balance_due;

    INSERT INTO public.invoices (id, user_id, client_name, title, due_label, amount, paid, shipment_id, created_at) VALUES
      ('INV-4821', v_uid, 'Zenith Foods Lagos', 'Waybill ZAO-4821 · 20% Delivery Balance', 'Due on arrival', 340000, false, 'ZAO-4821', now() - interval '2 hours'),
      ('INV-4712', v_uid, 'Zenith Foods Lagos', 'Waybill ZAO-4712 · Kano Settlement', 'Paid Dec 10, 2026', 620000, true, 'ZAO-4712', now() - interval '5 days')
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      due_label = EXCLUDED.due_label,
      amount = EXCLUDED.amount,
      paid = EXCLUDED.paid;

    INSERT INTO public.consultations (id, user_id, client_name, service, mode, preferred_date, slot, status, notes, created_at)
    VALUES ('CON-104', v_uid, 'Zenith Foods Lagos', 'Week 1 Supply Chain & Cost Audit', 'Virtual / WhatsApp Call', '2026-12-18', '11:30 WAT', 'Pending Approval', 'Reviewing 200+ tons/month retainer discount.', now() - interval '3 hours')
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      status = EXCLUDED.status;

    INSERT INTO public.user_addons (user_id, addon_id)
    VALUES (v_uid, 'feat-warehouse'), (v_uid, 'feat-gps')
    ON CONFLICT (user_id, addon_id) DO NOTHING;
  END IF;

  RETURN 'ok';
END;
$$;

GRANT EXECUTE ON FUNCTION public.reset_admin_demo_data() TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_client_demo_data() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_company() TO authenticated;

-- Restrict direct invocation of seed helper from anonymous/client roles
REVOKE ALL ON FUNCTION public.seed_zao_operational_data() FROM PUBLIC;

-- Run initial seed
SELECT public.seed_zao_operational_data();

-- =========================================================
-- 5. REALTIME PUBLICATION
-- =========================================================

DO $$
DECLARE
  v_table text;
BEGIN
  FOR v_table IN SELECT unnest(ARRAY[
    'shipments',
    'invoices',
    'consultations',
    'addons',
    'user_addons',
    'warehouse_bays',
    'fleet_units',
    'clients',
    'portal_settings'
  ]) LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';

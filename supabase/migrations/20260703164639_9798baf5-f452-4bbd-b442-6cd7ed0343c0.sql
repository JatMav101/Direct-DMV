
-- ============= ENUMS =============
CREATE TYPE public.app_role AS ENUM ('platform_admin','agent_owner','agent_staff','customer');
CREATE TYPE public.us_state AS ENUM ('NY','CA','AZ','LA');
CREATE TYPE public.agency_license_type AS ENUM ('psb_ny','psp_ny','registration_service_ca','bpa_ca','atp_az','atc_la','pta_la');
CREATE TYPE public.agency_status AS ENUM ('pending','approved','suspended','rejected');
CREATE TYPE public.handoff_mode AS ENUM ('digital','pickup','either');
CREATE TYPE public.job_status AS ENUM ('draft','submitted','agent_accepted','docs_in_review','info_requested','pickup_scheduled','picked_up','at_dmv','completed','delivered','rejected','on_hold','cancelled');
CREATE TYPE public.org_type AS ENUM ('dealership','fleet','repair_shop','bike_store','other');
CREATE TYPE public.org_role AS ENUM ('owner','admin','member');
CREATE TYPE public.agency_role AS ENUM ('owner','staff');

-- ============= UPDATED_AT HELPER =============
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- ============= PROFILES =============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_self_select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_self_insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'customer') ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

-- ============= USER ROLES =============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE POLICY "user_roles_self_read" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "user_roles_admin_all" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(),'platform_admin')) WITH CHECK (public.has_role(auth.uid(),'platform_admin'));

-- trigger to create profile after user is inserted
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============= ORGANIZATIONS =============
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  org_type public.org_type NOT NULL DEFAULT 'other',
  billing_email TEXT,
  phone TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state public.us_state,
  zip TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.organizations TO authenticated;
GRANT ALL ON public.organizations TO service_role;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_orgs_updated BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.org_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.org_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_members TO authenticated;
GRANT ALL ON public.org_members TO service_role;
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_org_member(_org UUID, _user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_members WHERE org_id = _org AND user_id = _user);
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_org UUID, _user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_members WHERE org_id = _org AND user_id = _user AND role IN ('owner','admin'));
$$;

CREATE POLICY "org_members_can_read" ON public.organizations FOR SELECT TO authenticated USING (public.is_org_member(id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));
CREATE POLICY "org_creator_can_insert" ON public.organizations FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "org_admins_can_update" ON public.organizations FOR UPDATE TO authenticated USING (public.is_org_admin(id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));
CREATE POLICY "org_platform_admin_delete" ON public.organizations FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'platform_admin'));

CREATE POLICY "org_members_self_read" ON public.org_members FOR SELECT TO authenticated USING (public.is_org_member(org_id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));
CREATE POLICY "org_members_admin_manage" ON public.org_members FOR ALL TO authenticated USING (public.is_org_admin(org_id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin')) WITH CHECK (public.is_org_admin(org_id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));

-- ============= AGENCIES =============
CREATE TABLE public.agencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  primary_state public.us_state NOT NULL,
  license_type public.agency_license_type NOT NULL,
  license_number TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state public.us_state,
  zip TEXT,
  coverage_zips TEXT[] NOT NULL DEFAULT '{}',
  hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  pickup_radius_miles INTEGER NOT NULL DEFAULT 10,
  status public.agency_status NOT NULL DEFAULT 'pending',
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agencies TO authenticated;
GRANT ALL ON public.agencies TO service_role;
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_agencies_updated BEFORE UPDATE ON public.agencies FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.agency_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.agency_role NOT NULL DEFAULT 'staff',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agency_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agency_members TO authenticated;
GRANT ALL ON public.agency_members TO service_role;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_agency_member(_agency UUID, _user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.agency_members WHERE agency_id = _agency AND user_id = _user);
$$;

CREATE OR REPLACE FUNCTION public.is_agency_owner(_agency UUID, _user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.agency_members WHERE agency_id = _agency AND user_id = _user AND role = 'owner');
$$;

CREATE POLICY "agencies_public_approved_read" ON public.agencies FOR SELECT TO authenticated USING (status = 'approved' OR public.is_agency_member(id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));
CREATE POLICY "agencies_creator_insert" ON public.agencies FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "agencies_owner_update" ON public.agencies FOR UPDATE TO authenticated USING (public.is_agency_owner(id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));
CREATE POLICY "agencies_admin_delete" ON public.agencies FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'platform_admin'));

CREATE POLICY "agency_members_self_read" ON public.agency_members FOR SELECT TO authenticated USING (public.is_agency_member(agency_id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));
CREATE POLICY "agency_members_owner_manage" ON public.agency_members FOR ALL TO authenticated USING (public.is_agency_owner(agency_id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin')) WITH CHECK (public.is_agency_owner(agency_id, auth.uid()) OR public.has_role(auth.uid(),'platform_admin'));

-- ============= SERVICE CATALOG =============
CREATE TABLE public.service_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_types TO authenticated;
GRANT ALL ON public.service_types TO service_role;
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_types_read_all" ON public.service_types FOR SELECT TO authenticated USING (true);
CREATE POLICY "service_types_admin_write" ON public.service_types FOR ALL TO authenticated USING (public.has_role(auth.uid(),'platform_admin')) WITH CHECK (public.has_role(auth.uid(),'platform_admin'));

CREATE TABLE public.state_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state public.us_state NOT NULL,
  service_type_id UUID NOT NULL REFERENCES public.service_types(id) ON DELETE CASCADE,
  base_fee_cents INTEGER NOT NULL DEFAULT 0,
  handoff_mode public.handoff_mode NOT NULL DEFAULT 'either',
  required_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (state, service_type_id)
);
GRANT SELECT ON public.state_services TO authenticated;
GRANT ALL ON public.state_services TO service_role;
ALTER TABLE public.state_services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "state_services_read_all" ON public.state_services FOR SELECT TO authenticated USING (true);
CREATE POLICY "state_services_admin_write" ON public.state_services FOR ALL TO authenticated USING (public.has_role(auth.uid(),'platform_admin')) WITH CHECK (public.has_role(auth.uid(),'platform_admin'));

-- ============= JOBS =============
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_number TEXT NOT NULL UNIQUE DEFAULT ('TB-' || upper(substring(gen_random_uuid()::text, 1, 8))),
  customer_id UUID NOT NULL REFERENCES auth.users(id),
  org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
  state public.us_state NOT NULL,
  service_type_id UUID NOT NULL REFERENCES public.service_types(id),
  handoff_mode public.handoff_mode NOT NULL,
  status public.job_status NOT NULL DEFAULT 'draft',
  vehicle_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  intake_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  pickup_address JSONB,
  pickup_scheduled_at TIMESTAMPTZ,
  quoted_fee_cents INTEGER,
  notes TEXT,
  submitted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.jobs TO authenticated;
GRANT ALL ON public.jobs TO service_role;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_jobs_updated BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE OR REPLACE FUNCTION public.can_view_job(_job UUID, _user UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.jobs j
    WHERE j.id = _job AND (
      j.customer_id = _user
      OR (j.org_id IS NOT NULL AND public.is_org_member(j.org_id, _user))
      OR (j.agency_id IS NOT NULL AND public.is_agency_member(j.agency_id, _user))
      OR public.has_role(_user, 'platform_admin')
    )
  );
$$;

CREATE POLICY "jobs_visibility" ON public.jobs FOR SELECT TO authenticated USING (
  customer_id = auth.uid()
  OR (org_id IS NOT NULL AND public.is_org_member(org_id, auth.uid()))
  OR (agency_id IS NOT NULL AND public.is_agency_member(agency_id, auth.uid()))
  OR public.has_role(auth.uid(),'platform_admin')
);
CREATE POLICY "jobs_customer_insert" ON public.jobs FOR INSERT TO authenticated WITH CHECK (customer_id = auth.uid());
CREATE POLICY "jobs_customer_update" ON public.jobs FOR UPDATE TO authenticated USING (customer_id = auth.uid() AND status IN ('draft','submitted','info_requested')) WITH CHECK (customer_id = auth.uid());
CREATE POLICY "jobs_agency_update" ON public.jobs FOR UPDATE TO authenticated USING (agency_id IS NOT NULL AND public.is_agency_member(agency_id, auth.uid())) WITH CHECK (agency_id IS NOT NULL AND public.is_agency_member(agency_id, auth.uid()));
CREATE POLICY "jobs_admin_all" ON public.jobs FOR ALL TO authenticated USING (public.has_role(auth.uid(),'platform_admin')) WITH CHECK (public.has_role(auth.uid(),'platform_admin'));

CREATE TABLE public.job_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id),
  event_type TEXT NOT NULL,
  from_status public.job_status,
  to_status public.job_status,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.job_events TO authenticated;
GRANT ALL ON public.job_events TO service_role;
ALTER TABLE public.job_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "job_events_read" ON public.job_events FOR SELECT TO authenticated USING (public.can_view_job(job_id, auth.uid()));
CREATE POLICY "job_events_insert" ON public.job_events FOR INSERT TO authenticated WITH CHECK (public.can_view_job(job_id, auth.uid()) AND actor_id = auth.uid());

CREATE TABLE public.job_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  uploader_id UUID NOT NULL REFERENCES auth.users(id),
  doc_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT,
  is_completed_paperwork BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.job_documents TO authenticated;
GRANT ALL ON public.job_documents TO service_role;
ALTER TABLE public.job_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "job_docs_read" ON public.job_documents FOR SELECT TO authenticated USING (public.can_view_job(job_id, auth.uid()));
CREATE POLICY "job_docs_insert" ON public.job_documents FOR INSERT TO authenticated WITH CHECK (public.can_view_job(job_id, auth.uid()) AND uploader_id = auth.uid());
CREATE POLICY "job_docs_delete_own" ON public.job_documents FOR DELETE TO authenticated USING (uploader_id = auth.uid() OR public.has_role(auth.uid(),'platform_admin'));

CREATE TABLE public.job_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.job_messages TO authenticated;
GRANT ALL ON public.job_messages TO service_role;
ALTER TABLE public.job_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "job_msgs_read" ON public.job_messages FOR SELECT TO authenticated USING (public.can_view_job(job_id, auth.uid()));
CREATE POLICY "job_msgs_insert" ON public.job_messages FOR INSERT TO authenticated WITH CHECK (public.can_view_job(job_id, auth.uid()) AND sender_id = auth.uid());

-- Indexes
CREATE INDEX idx_jobs_customer ON public.jobs(customer_id);
CREATE INDEX idx_jobs_agency ON public.jobs(agency_id);
CREATE INDEX idx_jobs_org ON public.jobs(org_id);
CREATE INDEX idx_jobs_status ON public.jobs(status);
CREATE INDEX idx_job_events_job ON public.job_events(job_id);
CREATE INDEX idx_job_docs_job ON public.job_documents(job_id);
CREATE INDEX idx_job_msgs_job ON public.job_messages(job_id);
CREATE INDEX idx_agency_members_user ON public.agency_members(user_id);
CREATE INDEX idx_org_members_user ON public.org_members(user_id);
CREATE INDEX idx_agencies_state_status ON public.agencies(primary_state, status);

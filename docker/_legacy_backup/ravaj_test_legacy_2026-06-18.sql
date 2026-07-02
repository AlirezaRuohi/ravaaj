--
-- PostgreSQL database dump
--

\restrict yXojQuHTLMOduBgv44nwdOfT9OI3n9W4pAY6uhzVXsQdIHJfKWVw7T2w6K4sAmq

-- Dumped from database version 16.11 (Debian 16.11-1.pgdg13+1)
-- Dumped by pg_dump version 16.11 (Debian 16.11-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: citext; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA public;


--
-- Name: EXTENSION citext; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION citext IS 'data type for case-insensitive character strings';


--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: audit_severity; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.audit_severity AS ENUM (
    'info',
    'warning',
    'risk',
    'financial',
    'security',
    'critical'
);


--
-- Name: badge_target; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.badge_target AS ENUM (
    'user',
    'creator',
    'product',
    'need',
    'campaign',
    'trust'
);


--
-- Name: campaign_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.campaign_status AS ENUM (
    'draft',
    'pending_review',
    'needs_edit',
    'approved',
    'active',
    'successful',
    'failed',
    'in_build',
    'delayed',
    'dispute',
    'refunding',
    'delivered',
    'closed',
    'paused'
);


--
-- Name: campaign_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.campaign_type AS ENUM (
    'social_signal',
    'tester_recruitment',
    'early_access',
    'gift_reservation',
    'limited_preorder',
    'launch_service'
);


--
-- Name: communication_channel; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.communication_channel AS ENUM (
    'site_notification',
    'email',
    'ticket',
    'banner',
    'push'
);


--
-- Name: communication_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.communication_status AS ENUM (
    'draft',
    'pending_approval',
    'scheduled',
    'sending',
    'sent',
    'partially_failed',
    'failed',
    'cancelled'
);


--
-- Name: creator_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.creator_status AS ENUM (
    'draft',
    'pending_review',
    'verified',
    'rejected',
    'limited',
    'suspended'
);


--
-- Name: creator_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.creator_type AS ENUM (
    'individual',
    'legal',
    'team'
);


--
-- Name: idea_stage; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.idea_stage AS ENUM (
    'raw_idea',
    'mockup',
    'prototype',
    'testable',
    'near_launch',
    'launched'
);


--
-- Name: media_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.media_type AS ENUM (
    'image',
    'video',
    'demo',
    'mockup',
    'document',
    'evidence'
);


--
-- Name: media_visibility; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.media_visibility AS ENUM (
    'public',
    'hidden',
    'internal_only',
    'finance_only',
    'creator_visible',
    'user_visible'
);


--
-- Name: need_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.need_status AS ENUM (
    'pending_review',
    'published',
    'duplicate',
    'trending',
    'builder_interested',
    'in_progress',
    'launched',
    'removed'
);


--
-- Name: payment_method; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payment_method AS ENUM (
    'mock_gateway',
    'gateway',
    'manual_admin',
    'manual_card_to_card',
    'bank_transfer',
    'cash',
    'admin_adjustment',
    'credit'
);


--
-- Name: payment_mode; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payment_mode AS ENUM (
    'inside_ravaj',
    'outside_ravaj',
    'validation_only',
    'no_payment'
);


--
-- Name: payment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payment_status AS ENUM (
    'created',
    'pending_gateway',
    'pending_manual_review',
    'success',
    'failed',
    'refunded',
    'partially_refunded',
    'disputed',
    'closed'
);


--
-- Name: placement_target; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.placement_target AS ENUM (
    'product',
    'need',
    'idea',
    'campaign',
    'creator',
    'banner',
    'festival'
);


--
-- Name: product_lifecycle; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.product_lifecycle AS ENUM (
    'released',
    'waiting_launch',
    'beta',
    'validation_only',
    'out_of_stock'
);


--
-- Name: queue_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.queue_status AS ENUM (
    'open',
    'assigned',
    'in_review',
    'waiting_creator',
    'waiting_user',
    'escalated',
    'resolved',
    'closed'
);


--
-- Name: refund_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.refund_status AS ENUM (
    'requested',
    'in_review',
    'approved',
    'rejected',
    'done',
    'closed'
);


--
-- Name: review_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.review_status AS ENUM (
    'draft',
    'pending_review',
    'needs_edit',
    'approved',
    'published',
    'paused',
    'rejected',
    'removed',
    'archived'
);


--
-- Name: risk_level; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.risk_level AS ENUM (
    'low',
    'medium',
    'high',
    'critical'
);


--
-- Name: settlement_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.settlement_status AS ENUM (
    'pending',
    'approved',
    'paid',
    'paused',
    'blocked',
    'reversed'
);


--
-- Name: tag_target; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tag_target AS ENUM (
    'product',
    'need',
    'idea',
    'campaign',
    'launch',
    'creator'
);


--
-- Name: ticket_priority; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.ticket_priority AS ENUM (
    'normal',
    'important',
    'urgent',
    'critical'
);


--
-- Name: ticket_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.ticket_status AS ENUM (
    'open',
    'waiting_user',
    'waiting_creator',
    'in_review',
    'resolved',
    'escalated',
    'closed'
);


--
-- Name: trust_level; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.trust_level AS ENUM (
    'normal',
    'verified',
    'campaign_ready',
    'premium',
    'risky'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'user',
    'creator',
    'admin'
);


--
-- Name: user_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_status AS ENUM (
    'active',
    'limited',
    'suspended',
    'blocked',
    'deleted'
);


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin_decisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_decisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    decision_type text NOT NULL,
    reason_internal text NOT NULL,
    reason_public text,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    fields_affected jsonb DEFAULT '[]'::jsonb NOT NULL,
    evidence_required jsonb DEFAULT '[]'::jsonb NOT NULL,
    system_effect jsonb DEFAULT '{}'::jsonb NOT NULL,
    required_second_approval boolean DEFAULT false NOT NULL,
    second_approved_by_admin_id uuid,
    second_approved_at timestamp with time zone,
    follow_up_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    title text NOT NULL,
    module text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_role_permissions (
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);


--
-- Name: admin_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    title text NOT NULL,
    description text,
    is_system boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_user_roles (
    admin_user_id uuid NOT NULL,
    role_id uuid NOT NULL,
    assigned_by_admin_id uuid,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    status public.user_status DEFAULT 'active'::public.user_status NOT NULL,
    must_use_2fa boolean DEFAULT true NOT NULL,
    last_seen_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: api_rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.api_rate_limits (
    key text NOT NULL,
    count integer DEFAULT 0 NOT NULL,
    reset_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_job_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_job_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    queue_name text NOT NULL,
    job_type text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    max_attempts integer DEFAULT 3 NOT NULL,
    run_at timestamp with time zone DEFAULT now() NOT NULL,
    locked_by text,
    locked_until timestamp with time zone,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT app_job_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'running'::text, 'done'::text, 'failed'::text, 'cancelled'::text])))
);


--
-- Name: app_kv_store; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_kv_store (
    namespace text NOT NULL,
    payload jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_release_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_release_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    version text NOT NULL,
    environment text NOT NULL,
    commit_sha text,
    deployed_by text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone_e164 text,
    email public.citext,
    display_name text,
    avatar_url text,
    city text,
    role public.user_role DEFAULT 'user'::public.user_role NOT NULL,
    status public.user_status DEFAULT 'active'::public.user_status NOT NULL,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    is_phone_verified boolean DEFAULT false NOT NULL,
    is_email_verified boolean DEFAULT false NOT NULL,
    marketing_consent boolean DEFAULT false NOT NULL,
    notification_settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_login_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT app_users_contact_required CHECK (((phone_e164 IS NOT NULL) OR (email IS NOT NULL)))
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_user_id uuid,
    actor_admin_id uuid,
    action text NOT NULL,
    severity public.audit_severity DEFAULT 'info'::public.audit_severity NOT NULL,
    target_type text,
    target_id uuid,
    before_value jsonb,
    after_value jsonb,
    reason text,
    ip_address inet,
    user_agent text,
    request_id text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: auth_otp_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_otp_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone_e164 text NOT NULL,
    code_hash text NOT NULL,
    ip_address inet,
    user_agent text,
    attempts integer DEFAULT 0 NOT NULL,
    max_attempts integer DEFAULT 5 NOT NULL,
    consumed_at timestamp with time zone,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: auth_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    session_hash text NOT NULL,
    ip_address inet,
    user_agent text,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: badge_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.badge_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    badge_id uuid NOT NULL,
    target_type public.badge_target NOT NULL,
    target_id uuid NOT NULL,
    assigned_by_admin_id uuid,
    reason text NOT NULL,
    public_note text,
    starts_at timestamp with time zone DEFAULT now() NOT NULL,
    ends_at timestamp with time zone,
    revoked_at timestamp with time zone,
    revoked_by_admin_id uuid,
    revoke_reason text,
    evidence_item_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target public.badge_target NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    description text,
    icon_key text,
    is_trust_badge boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: banners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    body text,
    image_media_id uuid,
    cta_label text,
    cta_url text,
    placement_key text NOT NULL,
    segment_query jsonb DEFAULT '{}'::jsonb NOT NULL,
    priority integer DEFAULT 0 NOT NULL,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    created_by_admin_id uuid,
    report jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: campaign_milestones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_milestones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campaign_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    due_at timestamp with time zone,
    settlement_percent numeric(5,2) DEFAULT 0 NOT NULL,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    evidence_item_id uuid,
    reviewed_by_admin_id uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT milestone_percent_range CHECK (((settlement_percent >= (0)::numeric) AND (settlement_percent <= (100)::numeric)))
);


--
-- Name: campaign_rewards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_rewards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campaign_id uuid NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    amount bigint NOT NULL,
    capacity integer,
    claimed_count integer DEFAULT 0 NOT NULL,
    gift_type text DEFAULT 'early_access'::text NOT NULL,
    delivery_note text,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaign_rewards_amount_positive CHECK ((amount > 0))
);


--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid NOT NULL,
    product_id uuid,
    idea_id uuid,
    slug text NOT NULL,
    title text NOT NULL,
    summary text,
    description text NOT NULL,
    type public.campaign_type DEFAULT 'early_access'::public.campaign_type NOT NULL,
    status public.campaign_status DEFAULT 'draft'::public.campaign_status NOT NULL,
    risk_level public.risk_level DEFAULT 'high'::public.risk_level NOT NULL,
    target_amount bigint,
    min_success_amount bigint,
    max_amount bigint,
    capacity integer,
    amount_collected bigint DEFAULT 0 NOT NULL,
    amount_refunded bigint DEFAULT 0 NOT NULL,
    supporter_count bigint DEFAULT 0 NOT NULL,
    fee_percent numeric(5,2) DEFAULT 7.00 NOT NULL,
    payment_enabled boolean DEFAULT false NOT NULL,
    payment_enabled_by_admin_id uuid,
    payment_enabled_at timestamp with time zone,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    expected_delivery_at timestamp with time zone,
    late_policy text,
    failure_policy text,
    refund_policy text,
    legal_notice text,
    published_at timestamp with time zone,
    closed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaigns_amounts_positive CHECK ((((target_amount IS NULL) OR (target_amount >= 0)) AND ((min_success_amount IS NULL) OR (min_success_amount >= 0)) AND ((max_amount IS NULL) OR (max_amount >= 0)))),
    CONSTRAINT campaigns_has_subject CHECK (((product_id IS NOT NULL) OR (idea_id IS NOT NULL)))
);


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    parent_id uuid,
    slug text NOT NULL,
    title text NOT NULL,
    description text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    parent_comment_id uuid,
    body text NOT NULL,
    status public.review_status DEFAULT 'pending_review'::public.review_status NOT NULL,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: communication_campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communication_campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    status public.communication_status DEFAULT 'draft'::public.communication_status NOT NULL,
    channels public.communication_channel[] DEFAULT ARRAY['site_notification'::public.communication_channel] NOT NULL,
    segment_query jsonb DEFAULT '{}'::jsonb NOT NULL,
    template_payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    scheduled_at timestamp with time zone,
    started_at timestamp with time zone,
    finished_at timestamp with time zone,
    created_by_admin_id uuid,
    approved_by_admin_id uuid,
    report jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: communication_recipients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communication_recipients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campaign_id uuid NOT NULL,
    user_id uuid,
    creator_id uuid,
    channel public.communication_channel NOT NULL,
    destination text,
    status text DEFAULT 'pending'::text NOT NULL,
    sent_at timestamp with time zone,
    opened_at timestamp with time zone,
    clicked_at timestamp with time zone,
    error_message text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: complaints; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.complaints (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reporter_user_id uuid,
    assigned_admin_id uuid,
    ticket_id uuid,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    complaint_type text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    status public.ticket_status DEFAULT 'open'::public.ticket_status NOT NULL,
    priority public.ticket_priority DEFAULT 'important'::public.ticket_priority NOT NULL,
    risk_level public.risk_level DEFAULT 'medium'::public.risk_level NOT NULL,
    decision text,
    decided_by_admin_id uuid,
    decided_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: creator_bank_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creator_bank_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid NOT NULL,
    owner_name text NOT NULL,
    iban text NOT NULL,
    bank_name text,
    status public.review_status DEFAULT 'pending_review'::public.review_status NOT NULL,
    verified_by_admin_id uuid,
    verified_at timestamp with time zone,
    rejection_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: creator_contracts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creator_contracts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid NOT NULL,
    contract_number text,
    title text NOT NULL,
    file_key text,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    signed_at timestamp with time zone,
    approved_by_admin_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: creators; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.creators (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    slug text NOT NULL,
    brand_name text NOT NULL,
    type public.creator_type DEFAULT 'individual'::public.creator_type NOT NULL,
    status public.creator_status DEFAULT 'draft'::public.creator_status NOT NULL,
    trust_level public.trust_level DEFAULT 'normal'::public.trust_level NOT NULL,
    bio text,
    website_url text,
    instagram_url text,
    telegram_url text,
    whatsapp text,
    support_phone text,
    support_email public.citext,
    city text,
    address text,
    response_sla_hours integer,
    verification_note text,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: entity_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entity_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    anonymous_fingerprint text,
    entity_type text NOT NULL,
    entity_id uuid,
    event_type text NOT NULL,
    source text,
    url_path text,
    referrer text,
    ip_address inet,
    user_agent text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: entity_follows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entity_follows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: entity_reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entity_reactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    anonymous_fingerprint text,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    reaction_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT entity_reactions_identity CHECK (((user_id IS NOT NULL) OR (anonymous_fingerprint IS NOT NULL)))
);


--
-- Name: entity_saves; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entity_saves (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: evidence_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.evidence_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid,
    evidence_type text NOT NULL,
    title text NOT NULL,
    description text,
    file_key text,
    visibility public.media_visibility DEFAULT 'internal_only'::public.media_visibility NOT NULL,
    review_status public.review_status DEFAULT 'pending_review'::public.review_status NOT NULL,
    level_confidentiality text DEFAULT 'internal'::text NOT NULL,
    uploaded_by_user_id uuid,
    uploaded_by_admin_id uuid,
    expires_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: feature_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feature_flags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    description text,
    is_enabled boolean DEFAULT false NOT NULL,
    rollout_percent integer DEFAULT 0 NOT NULL,
    conditions jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_by_admin_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT feature_flags_rollout_percent_check CHECK (((rollout_percent >= 0) AND (rollout_percent <= 100)))
);


--
-- Name: home_placements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.home_placements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slot_key text NOT NULL,
    target_type public.placement_target NOT NULL,
    target_id uuid NOT NULL,
    title_override text,
    description_override text,
    cta_label text,
    cta_url text,
    sort_order integer DEFAULT 0 NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    selected_by_admin_id uuid,
    reason text,
    report jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ideas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ideas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid,
    need_id uuid,
    product_id uuid,
    slug text NOT NULL,
    title text NOT NULL,
    problem text NOT NULL,
    solution text NOT NULL,
    target_audience text,
    stage public.idea_stage DEFAULT 'raw_idea'::public.idea_stage NOT NULL,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    risk_level public.risk_level DEFAULT 'medium'::public.risk_level NOT NULL,
    demo_url text,
    proposed_reward text,
    estimated_delivery_at timestamp with time zone,
    follower_count bigint DEFAULT 0 NOT NULL,
    tester_count bigint DEFAULT 0 NOT NULL,
    willingness_count bigint DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: internal_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.internal_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    admin_id uuid NOT NULL,
    body text NOT NULL,
    confidentiality text DEFAULT 'internal'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ledger_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ledger_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid,
    refund_id uuid,
    settlement_id uuid,
    creator_id uuid,
    user_id uuid,
    entry_type text NOT NULL,
    debit_amount bigint DEFAULT 0 NOT NULL,
    credit_amount bigint DEFAULT 0 NOT NULL,
    currency text DEFAULT 'IRR'::text NOT NULL,
    description text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ledger_amounts_non_negative CHECK (((debit_amount >= 0) AND (credit_amount >= 0))),
    CONSTRAINT ledger_one_side CHECK ((((debit_amount > 0) AND (credit_amount = 0)) OR ((credit_amount > 0) AND (debit_amount = 0))))
);


--
-- Name: manual_payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.manual_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid,
    user_id uuid,
    campaign_id uuid,
    amount bigint NOT NULL,
    paid_at timestamp with time zone NOT NULL,
    source_method public.payment_method DEFAULT 'mock_gateway'::public.payment_method NOT NULL,
    tracking_number text,
    destination_account text,
    receipt_file_key text,
    status public.review_status DEFAULT 'pending_review'::public.review_status NOT NULL,
    reviewed_by_admin_id uuid,
    reviewed_at timestamp with time zone,
    rejection_reason text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT manual_payments_amount_positive CHECK ((amount > 0))
);


--
-- Name: media_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.media_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_user_id uuid,
    creator_id uuid,
    entity_type text NOT NULL,
    entity_id uuid,
    asset_type public.media_type NOT NULL,
    usage_context text DEFAULT 'gallery'::text NOT NULL,
    file_key text NOT NULL,
    public_url text,
    alt_text text,
    mime_type text,
    size_bytes bigint,
    width integer,
    height integer,
    order_sort integer DEFAULT 0 NOT NULL,
    visibility public.media_visibility DEFAULT 'public'::public.media_visibility NOT NULL,
    review_status public.review_status DEFAULT 'pending_review'::public.review_status NOT NULL,
    ownership_status text DEFAULT 'unknown'::text NOT NULL,
    rejection_reason text,
    reviewed_by_admin_id uuid,
    reviewed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: need_signals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.need_signals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    need_id uuid NOT NULL,
    user_id uuid,
    anonymous_fingerprint text,
    signal_type text NOT NULL,
    suggested_amount bigint,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT need_signals_identity CHECK (((user_id IS NOT NULL) OR (anonymous_fingerprint IS NOT NULL))),
    CONSTRAINT need_signals_signal_type_check CHECK ((signal_type = ANY (ARRAY['wants'::text, 'testers'::text, 'willing_to_pay'::text])))
);


--
-- Name: needs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.needs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    submitted_by_user_id uuid,
    category_id uuid,
    duplicate_of_need_id uuid,
    slug text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    audience text,
    current_solution text,
    intensity smallint,
    status public.need_status DEFAULT 'pending_review'::public.need_status NOT NULL,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    wants_count bigint DEFAULT 0 NOT NULL,
    testers_count bigint DEFAULT 0 NOT NULL,
    willing_to_pay_count bigint DEFAULT 0 NOT NULL,
    follower_count bigint DEFAULT 0 NOT NULL,
    comment_count bigint DEFAULT 0 NOT NULL,
    share_count bigint DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT needs_intensity_check CHECK (((intensity IS NULL) OR ((intensity >= 1) AND (intensity <= 5))))
);


--
-- Name: notification_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    channel public.communication_channel NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    variables jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    creator_id uuid,
    title text NOT NULL,
    body text NOT NULL,
    link_url text,
    channel public.communication_channel DEFAULT 'site_notification'::public.communication_channel NOT NULL,
    read_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notifications_target CHECK (((user_id IS NOT NULL) OR (creator_id IS NOT NULL)))
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    campaign_id uuid,
    reward_id uuid,
    product_id uuid,
    title text NOT NULL,
    description text,
    amount bigint NOT NULL,
    currency text DEFAULT 'IRR'::text NOT NULL,
    status public.payment_status DEFAULT 'created'::public.payment_status NOT NULL,
    method public.payment_method DEFAULT 'mock_gateway'::public.payment_method NOT NULL,
    provider text,
    provider_authority text,
    provider_reference_id text,
    receipt_number text,
    gateway_url text,
    callback_payload jsonb,
    verified_at timestamp with time zone,
    failed_at timestamp with time zone,
    refunded_amount bigint DEFAULT 0 NOT NULL,
    ip_address inet,
    user_agent text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payments_amount_positive CHECK ((amount > 0)),
    CONSTRAINT payments_refund_lte_amount CHECK (((refunded_amount >= 0) AND (refunded_amount <= amount)))
);


--
-- Name: product_edit_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_edit_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    requested_by_user_id uuid,
    status public.review_status DEFAULT 'pending_review'::public.review_status NOT NULL,
    old_snapshot jsonb NOT NULL,
    new_snapshot jsonb NOT NULL,
    risk_level public.risk_level DEFAULT 'medium'::public.risk_level NOT NULL,
    reviewed_by_admin_id uuid,
    reason_internal text,
    reason_public text,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: product_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    version_number integer NOT NULL,
    snapshot jsonb NOT NULL,
    created_by_user_id uuid,
    created_by_admin_id uuid,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid NOT NULL,
    category_id uuid,
    slug text NOT NULL,
    title text NOT NULL,
    subtitle text,
    summary text,
    description text NOT NULL,
    story text,
    lifecycle public.product_lifecycle DEFAULT 'validation_only'::public.product_lifecycle NOT NULL,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    payment_mode public.payment_mode DEFAULT 'outside_ravaj'::public.payment_mode NOT NULL,
    price_amount bigint,
    price_label text,
    currency text DEFAULT 'IRR'::text NOT NULL,
    inventory_status text,
    city text,
    shipping_scope text,
    contact_method text,
    external_contact_type text,
    external_contact_value text,
    external_payment_risk public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    warning_enabled boolean DEFAULT false NOT NULL,
    cover_media_id uuid,
    published_at timestamp with time zone,
    paused_at timestamp with time zone,
    removed_at timestamp with time zone,
    view_count bigint DEFAULT 0 NOT NULL,
    reaction_count bigint DEFAULT 0 NOT NULL,
    save_count bigint DEFAULT 0 NOT NULL,
    follow_count bigint DEFAULT 0 NOT NULL,
    request_count bigint DEFAULT 0 NOT NULL,
    share_count bigint DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT products_price_positive CHECK (((price_amount IS NULL) OR (price_amount >= 0)))
);


--
-- Name: promotion_redemptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.promotion_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    promotion_id uuid NOT NULL,
    user_id uuid,
    payment_id uuid,
    discount_amount bigint DEFAULT 0 NOT NULL,
    redeemed_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: promotions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.promotions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    description text,
    code text,
    discount_type text NOT NULL,
    discount_value bigint NOT NULL,
    max_discount_amount bigint,
    min_order_amount bigint,
    capacity integer,
    usage_count integer DEFAULT 0 NOT NULL,
    per_user_limit integer DEFAULT 1 NOT NULL,
    target_entity_type text,
    target_entity_id uuid,
    status public.review_status DEFAULT 'draft'::public.review_status NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    created_by_admin_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT promotions_discount_positive CHECK ((discount_value > 0)),
    CONSTRAINT promotions_discount_type_check CHECK ((discount_type = ANY (ARRAY['percent'::text, 'fixed'::text, 'credit'::text])))
);


--
-- Name: refunds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refunds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid NOT NULL,
    requested_by_user_id uuid,
    requested_by_admin_id uuid,
    amount bigint NOT NULL,
    reason text NOT NULL,
    status public.refund_status DEFAULT 'requested'::public.refund_status NOT NULL,
    decision_reason_internal text,
    decision_reason_public text,
    decided_by_admin_id uuid,
    decided_at timestamp with time zone,
    done_at timestamp with time zone,
    provider_refund_id text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT refunds_amount_positive CHECK ((amount > 0))
);


--
-- Name: review_queue_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review_queue_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    queue_type text NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    status public.queue_status DEFAULT 'open'::public.queue_status NOT NULL,
    priority public.ticket_priority DEFAULT 'normal'::public.ticket_priority NOT NULL,
    risk_level public.risk_level DEFAULT 'low'::public.risk_level NOT NULL,
    assigned_admin_id uuid,
    assigned_team text,
    due_at timestamp with time zone,
    locked_by_admin_id uuid,
    locked_until timestamp with time zone,
    last_action_at timestamp with time zone,
    resolved_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: risk_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.risk_flags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    risk_level public.risk_level NOT NULL,
    flag_type text NOT NULL,
    description text NOT NULL,
    status public.review_status DEFAULT 'published'::public.review_status NOT NULL,
    created_by_admin_id uuid,
    resolved_by_admin_id uuid,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: saved_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saved_views (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_id uuid,
    module text NOT NULL,
    title text NOT NULL,
    filters jsonb DEFAULT '{}'::jsonb NOT NULL,
    columns jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_shared boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sensitive_view_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sensitive_view_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    admin_id uuid NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    field_group text NOT NULL,
    reason text,
    ip_address inet,
    user_agent text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: settlements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.settlements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid NOT NULL,
    campaign_id uuid,
    milestone_id uuid,
    bank_account_id uuid,
    gross_amount bigint DEFAULT 0 NOT NULL,
    fee_amount bigint DEFAULT 0 NOT NULL,
    refund_reserve_amount bigint DEFAULT 0 NOT NULL,
    payable_amount bigint DEFAULT 0 NOT NULL,
    status public.settlement_status DEFAULT 'pending'::public.settlement_status NOT NULL,
    approved_by_admin_id uuid,
    paid_by_admin_id uuid,
    approved_at timestamp with time zone,
    paid_at timestamp with time zone,
    payment_tracking_number text,
    pause_reason text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT settlements_amounts_non_negative CHECK (((gross_amount >= 0) AND (fee_amount >= 0) AND (refund_reserve_amount >= 0) AND (payable_amount >= 0)))
);


--
-- Name: share_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.share_links (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    code text NOT NULL,
    channel text,
    click_count bigint DEFAULT 0 NOT NULL,
    conversion_count bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_settings (
    key text NOT NULL,
    value jsonb NOT NULL,
    is_sensitive boolean DEFAULT false NOT NULL,
    updated_by_admin_id uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tag_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tag_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tag_id uuid NOT NULL,
    entity_type public.tag_target NOT NULL,
    entity_id uuid NOT NULL,
    assigned_by_admin_id uuid,
    reason text,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target public.tag_target NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    color_key text DEFAULT 'slate'::text NOT NULL,
    description text,
    is_sensitive boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ticket_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ticket_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid NOT NULL,
    sender_user_id uuid,
    sender_admin_id uuid,
    body text NOT NULL,
    is_internal boolean DEFAULT false NOT NULL,
    attachment_file_key text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ticket_messages_sender CHECK (((sender_user_id IS NOT NULL) OR (sender_admin_id IS NOT NULL)))
);


--
-- Name: tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_by_user_id uuid,
    created_by_admin_id uuid,
    assigned_admin_id uuid,
    subject text NOT NULL,
    status public.ticket_status DEFAULT 'open'::public.ticket_status NOT NULL,
    priority public.ticket_priority DEFAULT 'normal'::public.ticket_priority NOT NULL,
    related_entity_type text,
    related_entity_id uuid,
    last_message_at timestamp with time zone,
    closed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: v_campaign_financials; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_campaign_financials AS
SELECT
    NULL::uuid AS campaign_id,
    NULL::text AS slug,
    NULL::text AS title,
    NULL::public.campaign_status AS status,
    NULL::uuid AS creator_id,
    NULL::numeric AS gross_paid_amount,
    NULL::numeric AS refunded_amount,
    NULL::numeric AS net_success_amount,
    NULL::bigint AS supporter_count;


--
-- Name: v_creator_financials; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_creator_financials AS
SELECT
    NULL::uuid AS creator_id,
    NULL::text AS slug,
    NULL::text AS brand_name,
    NULL::numeric AS net_campaign_amount,
    NULL::numeric AS paid_settlement_amount,
    NULL::numeric AS pending_settlement_amount;


--
-- Name: v_public_product_cards; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_public_product_cards AS
 SELECT p.id,
    p.slug,
    p.title,
    p.subtitle,
    p.summary,
    p.lifecycle,
    p.status,
    p.price_label,
    p.view_count,
    p.reaction_count,
    p.save_count,
    cr.slug AS creator_slug,
    cr.brand_name AS creator_name,
    c.slug AS category_slug,
    c.title AS category_title,
    m.public_url AS cover_url
   FROM (((public.products p
     JOIN public.creators cr ON ((cr.id = p.creator_id)))
     LEFT JOIN public.categories c ON ((c.id = p.category_id)))
     LEFT JOIN public.media_assets m ON ((m.id = p.cover_media_id)))
  WHERE ((p.status = 'published'::public.review_status) AND (p.deleted_at IS NULL));


--
-- Data for Name: admin_decisions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_decisions (id, admin_id, entity_type, entity_id, decision_type, reason_internal, reason_public, risk_level, fields_affected, evidence_required, system_effect, required_second_approval, second_approved_by_admin_id, second_approved_at, follow_up_at, created_at) FROM stdin;
\.


--
-- Data for Name: admin_permissions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_permissions (id, key, title, module, description, created_at) FROM stdin;
34b33c86-3293-40b4-9a05-e4ebd35e55f0	users.view	مشاهده کاربر	users	\N	2026-06-18 13:39:56.941088+00
8ce5fafc-020f-4305-8a25-1f0fbc45061b	users.edit	ویرایش کاربر	users	\N	2026-06-18 13:39:56.941088+00
56398ad0-e820-472f-963c-c1881203b56e	users.suspend	محدودسازی کاربر	users	\N	2026-06-18 13:39:56.941088+00
8e4646f4-54a2-46df-92e1-8004319c5e6a	creators.view	مشاهده سازنده	creators	\N	2026-06-18 13:39:56.941088+00
28a27925-83d5-43e9-bf04-cb15ab343cbb	creators.verify	احراز سازنده	creators	\N	2026-06-18 13:39:56.941088+00
a8958928-ab5d-4ff2-86a1-e171d875a605	products.view	مشاهده محصول	products	\N	2026-06-18 13:39:56.941088+00
b8cc96ab-6f97-4800-8b44-ab8f29149d1f	products.approve	تأیید محصول	products	\N	2026-06-18 13:39:56.941088+00
2e5180e3-b591-4be2-86a6-ec0b1e7d5f78	products.pause	توقف محصول	products	\N	2026-06-18 13:39:56.941088+00
81a88663-f18e-4494-b4be-df8f1b36c54f	needs.approve	تأیید نیاز	needs	\N	2026-06-18 13:39:56.941088+00
faf88432-2409-4815-8d04-74905e0cea66	ideas.approve	تأیید ایده	ideas	\N	2026-06-18 13:39:56.941088+00
dae0bac3-3091-4d41-88fc-5b91b1c212cd	campaigns.review	بررسی کمپین	campaigns	\N	2026-06-18 13:39:56.941088+00
e8e51af0-5526-45f3-84de-8ee4a9d0f8bf	campaigns.activate_payment	فعال‌سازی پرداخت کمپین	campaigns	\N	2026-06-18 13:39:56.941088+00
6b0c9c64-0673-458c-bd9f-70acf2fafbf8	payments.view	مشاهده پرداخت	payments	\N	2026-06-18 13:39:56.941088+00
959454c0-7c04-4d36-8ed2-fdddb4451e3a	payments.manual_create	ثبت پرداخت دستی	payments	\N	2026-06-18 13:39:56.941088+00
1d529939-d06b-4eb4-851a-4f7934af4d7c	payments.verify	تأیید پرداخت	payments	\N	2026-06-18 13:39:56.941088+00
40cbaa2a-fccb-4aa7-9564-06780ed28bb7	refunds.manage	مدیریت بازگشت وجه	refunds	\N	2026-06-18 13:39:56.941088+00
ed544dc0-ba26-43c4-8e17-807eca17d661	settlements.manage	مدیریت تسویه	settlements	\N	2026-06-18 13:39:56.941088+00
21ddc973-fa45-427a-9247-4dbc3721a775	tickets.manage	مدیریت تیکت	support	\N	2026-06-18 13:39:56.941088+00
a155b180-b08e-43fa-8a29-421746b39e45	complaints.manage	مدیریت شکایت	support	\N	2026-06-18 13:39:56.941088+00
c54d88d9-4a25-4fdd-a410-f9ac01adc54c	communications.send	ارسال ارتباطات	communications	\N	2026-06-18 13:39:56.941088+00
251e3366-d2aa-4d32-9dd5-a48bca5f92bc	badges.manage	مدیریت نشان	badges	\N	2026-06-18 13:39:56.941088+00
fc602cd8-e098-4cab-9e28-1852884c23b2	growth.manage	مدیریت رشد و بنر	growth	\N	2026-06-18 13:39:56.941088+00
99cb50ee-0451-4c19-a949-0e1001045b47	audit.view	مشاهده audit	audit	\N	2026-06-18 13:39:56.941088+00
8e80b024-644b-4997-8fcc-871d7c1ce9f6	settings.manage	مدیریت تنظیمات	settings	\N	2026-06-18 13:39:56.941088+00
\.


--
-- Data for Name: admin_role_permissions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_role_permissions (role_id, permission_id) FROM stdin;
\.


--
-- Data for Name: admin_roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_roles (id, key, title, description, is_system, created_at) FROM stdin;
2b11a103-e930-429b-acbd-83691c4adf93	super_admin	مدیر ارشد	دسترسی کامل به همه بخش‌ها	t	2026-06-18 13:39:56.941088+00
7a5e11e8-797b-43d1-a3b9-4d79485bdb8d	content_admin	ادمین محتوا	بررسی محصول، نیاز، ایده و رسانه	t	2026-06-18 13:39:56.941088+00
0a94f3e1-552d-4c53-8c4e-4b822081cdb1	campaign_admin	ادمین کمپین	بررسی و مدیریت دعوت به همراهی	t	2026-06-18 13:39:56.941088+00
cccb1c70-5881-4f12-86a5-11f9d1476e06	finance_admin	ادمین مالی	پرداخت، Refund، تسویه و گزارش مالی	t	2026-06-18 13:39:56.941088+00
fe556e32-9488-41c7-be3f-d0ef6e22bbb1	support_admin	ادمین پشتیبانی	تیکت، شکایت و ارتباط با کاربران	t	2026-06-18 13:39:56.941088+00
a7563739-4671-47e7-9425-1314a9b5bba9	growth_admin	ادمین رشد	صفحه امروز، بنر، پروموشن و ارتباطات جمعی	t	2026-06-18 13:39:56.941088+00
2bc17910-93c6-4a46-bee4-bcaece3b97e2	auditor	ممیز	مشاهده گزارش و audit بدون تغییر حساس	t	2026-06-18 13:39:56.941088+00
\.


--
-- Data for Name: admin_user_roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_user_roles (admin_user_id, role_id, assigned_by_admin_id, assigned_at) FROM stdin;
\.


--
-- Data for Name: admin_users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_users (id, user_id, status, must_use_2fa, last_seen_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: api_rate_limits; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.api_rate_limits (key, count, reset_at, updated_at) FROM stdin;
\.


--
-- Data for Name: app_job_queue; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.app_job_queue (id, queue_name, job_type, payload, status, attempts, max_attempts, run_at, locked_by, locked_until, error, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: app_kv_store; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.app_kv_store (namespace, payload, updated_at) FROM stdin;
settings	{"version": "phase9", "seededAt": "2026-06-18T13:40:04.502Z"}	2026-06-18 13:40:04.503824+00
users	{"users": [{"id": "e4c05cbc-adab-42c3-9df8-f49b7eed4c06", "name": "علیرضا", "role": "both", "email": "rohialireza111@gmail.com", "phone": null, "username": "alireza", "createdAt": "2026-06-18T13:43:46.371Z", "updatedAt": "2026-06-18T13:44:06.836Z", "authChannel": "email", "authIdentity": "rohialireza111@gmail.com", "profileCompleted": true}]}	2026-06-18 13:44:06.838455+00
\.


--
-- Data for Name: app_release_events; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.app_release_events (id, version, environment, commit_sha, deployed_by, notes, created_at) FROM stdin;
65e56fd3-dc8c-456d-b4a1-f98f684a4158	phase9	production	\N	seed-script	production seed completed	2026-06-18 13:40:04.508137+00
\.


--
-- Data for Name: app_users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.app_users (id, phone_e164, email, display_name, avatar_url, city, role, status, risk_level, is_phone_verified, is_email_verified, marketing_consent, notification_settings, metadata, last_login_at, created_at, updated_at, deleted_at) FROM stdin;
06c1bce4-2175-4091-9783-54f242142d74	\N	seed-creator@ravaj.local	تیم رواج	\N	\N	creator	active	low	f	t	f	{}	{"source": "content-seed"}	\N	2026-06-18 13:40:42.04683+00	2026-06-18 13:40:42.04683+00	\N
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.audit_logs (id, actor_user_id, actor_admin_id, action, severity, target_type, target_id, before_value, after_value, reason, ip_address, user_agent, request_id, metadata, created_at) FROM stdin;
\.


--
-- Data for Name: auth_otp_challenges; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.auth_otp_challenges (id, phone_e164, code_hash, ip_address, user_agent, attempts, max_attempts, consumed_at, expires_at, created_at) FROM stdin;
\.


--
-- Data for Name: auth_sessions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.auth_sessions (id, user_id, session_hash, ip_address, user_agent, expires_at, revoked_at, created_at) FROM stdin;
\.


--
-- Data for Name: badge_assignments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.badge_assignments (id, badge_id, target_type, target_id, assigned_by_admin_id, reason, public_note, starts_at, ends_at, revoked_at, revoked_by_admin_id, revoke_reason, evidence_item_id, created_at) FROM stdin;
\.


--
-- Data for Name: badges; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.badges (id, target, slug, title, description, icon_key, is_trust_badge, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: banners; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.banners (id, slug, title, body, image_media_id, cta_label, cta_url, placement_key, segment_query, priority, status, starts_at, ends_at, created_by_admin_id, report, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: campaign_milestones; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.campaign_milestones (id, campaign_id, title, description, due_at, settlement_percent, status, evidence_item_id, reviewed_by_admin_id, reviewed_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: campaign_rewards; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.campaign_rewards (id, campaign_id, slug, title, description, amount, capacity, claimed_count, gift_type, delivery_note, is_active, sort_order, metadata, created_at, updated_at) FROM stdin;
4b2c4e88-73b6-42bd-bed6-6650f1db2917	48a996bc-f3b0-4468-95b9-1a6d28d8c17d	default	یک ماه رایگان	پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های اینستاگرامی.	640000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.318203+00	2026-06-18 13:40:42.318203+00
445a2a9f-d014-4caf-9e8e-ae12af91755b	20aca83b-fd02-463a-b4b7-914cdd6719b2	default	یک ماه رایگان	بسته‌ای برای تمرین خلاقیت، تمرکز و مهارت‌های پایه کودکان با بازی‌های مرحله‌ای.	290000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.33295+00	2026-06-18 13:40:42.33295+00
421ae789-ca64-4c43-9bdc-a70204b8f723	7c467302-b44e-4bfb-af3a-3cd088b85f79	default	اعتبار خرید	اپلیکیشنی برای ثبت خرج‌ها، تقسیم هزینه‌ها و تسویه شفاف در سفرهای گروهی.	530000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.348947+00	2026-06-18 13:40:42.348947+00
2b30c5e1-cb51-4ed1-9528-fbba7efa8267	dc896e8c-c18d-4ea5-87e0-3416d30ad2b4	default	تخفیف ویژه	جست‌وجو، مقایسه امتیاز و رزرو خدمات شهری برای تعمیر، نظافت و کارهای روزمره.	420000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.359366+00	2026-06-18 13:40:42.359366+00
9cb04986-9767-4fd7-8747-97ca42395f62	4a84d3cc-a0f9-4b8f-b062-a94d84a4c517	default	دسترسی زودتر	ابزاری برای ساخت، تست و انتشار افزونه‌های کوچک وب با قالب‌های آماده و بدون پیچیدگی.	620000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.395096+00	2026-06-18 13:40:42.395096+00
b224d613-5b7f-468d-bb87-e8a531d69f30	502ec71e-2b4a-41b0-970e-b18e25f14509	default	تخفیف ویژه	مقایسه قیمت کالاهای پرمصرف در فروشگاه‌های آنلاین و محلی با هشدار تغییر قیمت.	550000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.417892+00	2026-06-18 13:40:42.417892+00
507b1912-c047-47dd-9f1c-e81af9254f5b	70d49b7f-a934-4d1c-8293-dad4e24193ed	default	یک ماه رایگان	مدیریت نوبت، پیامک یادآوری و تقویم کاری برای سالن‌ها، کلینیک‌ها و آموزشگاه‌ها.	950000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.430903+00	2026-06-18 13:40:42.430903+00
9c5ac797-bf12-4864-b477-5673cd5b5a1e	70e9e1cb-3833-472b-916b-c419f61f6fbd	default	دسترسی زودتر	گجتی برای پایش نور، رطوبت و زمان آبیاری گیاهان آپارتمانی با هشدار موبایل.	340000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.441099+00	2026-06-18 13:40:42.441099+00
bb2bb841-6086-4995-843f-267cc20b80d2	b39e0d11-0fae-46cd-be3e-b0160510774f	default	تخفیف همراهی	دعوت به همراهی برای تولید ماگ هوشمند با یادآوری نوشیدن آب و دمای نوشیدنی	1513000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.454044+00	2026-06-18 13:40:42.454044+00
22931d10-7981-44db-b540-4ef94d844510	733f71a3-1a93-4800-b697-4494f40cf85e	default	دسترسی زودتر	چراغ رومیزی هوشمند که دعوت همراهی آن موفق شده و وارد برنامه ساخت شده است	1615000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.466287+00	2026-06-18 13:40:42.466287+00
5700deba-5fd0-44de-839d-cc6874347d95	b4109a5a-6de1-444a-b119-d1a27ec9b7e6	default	اعتبار خرید	محفظه نگهداری سبزی و مواد تازه که پس از موفقیت دعوت وارد ساخت شده است	1411000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.47795+00	2026-06-18 13:40:42.47795+00
fd3b6df4-c9c7-4049-9248-51626ec1f395	bd143c42-5865-4a05-b5ce-0828646efdf4	default	نسخه ویژه	دعوت همراهی برای کیف کار روزمره که به‌خاطر تأمین قطعه با تأخیر روبه‌رو شده است	1207000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.485511+00	2026-06-18 13:40:42.485511+00
bcbf9302-e74a-4ff8-89e4-fa10305e5687	cfa5d5e6-e080-4f7c-a1a8-358967250071	default	استفاده رایگان	دعوت همراهی برای دستیار کوچک رومیزی که اولین سری آن تحویل شده است	1598000	\N	0	early_access	\N	t	0	{"source": "static-seed"}	2026-06-18 13:40:42.499727+00	2026-06-18 13:40:42.499727+00
\.


--
-- Data for Name: campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.campaigns (id, creator_id, product_id, idea_id, slug, title, summary, description, type, status, risk_level, target_amount, min_success_amount, max_amount, capacity, amount_collected, amount_refunded, supporter_count, fee_percent, payment_enabled, payment_enabled_by_admin_id, payment_enabled_at, starts_at, ends_at, expected_delivery_at, late_policy, failure_policy, refund_policy, legal_notice, published_at, closed_at, metadata, created_at, updated_at) FROM stdin;
48a996bc-f3b0-4468-95b9-1a6d28d8c17d	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	180b38e7-b180-402b-bbf3-1cf920b15389	instagram-order-manager	پنل پاسخگویی فروشگاه	مدیریت سفارش اینستاگرام	پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های اینستاگرامی.	early_access	active	medium	6400000	\N	\N	\N	5000000	0	62	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.312229+00	\N	{"full": {"id": 1, "gift": "یک ماه رایگان", "goal": 6400000, "slug": "instagram-order-manager", "tone": "shop", "image": "/images/hamrahi/cards/instagram-order-manager.webp", "maker": "الهام اسدی", "stage": "دموی آماده", "title": "پنل پاسخگویی فروشگاه", "avatar": "ا", "badges": ["دعوت فعال", "نزدیک هدف"], "category": "فروشگاه", "daysLeft": 5, "subtitle": "مدیریت سفارش اینستاگرام", "verified": true, "collected": 5000000, "createdAt": "2026-05-26", "makerRole": "صاحب فروشگاه", "companions": 62, "description": "پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های اینستاگرامی."}, "source": "static-seed"}	2026-06-18 13:40:42.312229+00	2026-06-18 13:40:42.312229+00
20aca83b-fd02-463a-b4b7-914cdd6719b2	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	062714ec-4508-41e2-be42-7b6febe53e3a	kids-education-kit	کیت آموزشی کودک	بسته آموزشی تعاملی	بسته‌ای برای تمرین خلاقیت، تمرکز و مهارت‌های پایه کودکان با بازی‌های مرحله‌ای.	early_access	active	medium	2900000	\N	\N	\N	1850000	0	25	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.327295+00	\N	{"full": {"id": 2, "gift": "یک ماه رایگان", "goal": 2900000, "slug": "kids-education-kit", "tone": "education", "image": "/images/hamrahi/cards/kids-education-kit.webp", "maker": "مبینا راهی", "stage": "نمونه اولیه", "title": "کیت آموزشی کودک", "avatar": "م", "badges": ["دعوت فعال", "سازنده تاییدشده"], "category": "آموزش", "daysLeft": 9, "subtitle": "بسته آموزشی تعاملی", "verified": true, "collected": 1850000, "createdAt": "2026-05-25", "makerRole": "طراح آموزشی", "companions": 25, "description": "بسته‌ای برای تمرین خلاقیت، تمرکز و مهارت‌های پایه کودکان با بازی‌های مرحله‌ای."}, "source": "static-seed"}	2026-06-18 13:40:42.327295+00	2026-06-18 13:40:42.327295+00
7c467302-b44e-4bfb-af3a-3cd088b85f79	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	2d35e6a5-57fc-41c6-bf2b-054a7f764365	travel-cost-splitter	اپ تقسیم سفر گروهی	تقسیم هزینه سفر	اپلیکیشنی برای ثبت خرج‌ها، تقسیم هزینه‌ها و تسویه شفاف در سفرهای گروهی.	early_access	active	medium	5300000	\N	\N	\N	3400000	0	56	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.343491+00	\N	{"full": {"id": 3, "gift": "اعتبار خرید", "goal": 5300000, "slug": "travel-cost-splitter", "tone": "travel", "image": "/images/hamrahi/cards/travel-cost-splitter.webp", "maker": "سارا صمدی", "stage": "بتا", "title": "اپ تقسیم سفر گروهی", "avatar": "س", "badges": ["دعوت فعال", "دارای دمو"], "category": "حمل‌ونقل", "daysLeft": 4, "subtitle": "تقسیم هزینه سفر", "collected": 3400000, "createdAt": "2026-05-24", "makerRole": "بنیان‌گذار", "companions": 56, "description": "اپلیکیشنی برای ثبت خرج‌ها، تقسیم هزینه‌ها و تسویه شفاف در سفرهای گروهی."}, "source": "static-seed"}	2026-06-18 13:40:42.343491+00	2026-06-18 13:40:42.343491+00
dc896e8c-c18d-4ea5-87e0-3416d30ad2b4	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	2de540bc-7cf8-4611-a5e1-ea590b965bde	city-services-search	جست‌وجوی هوشمند خدمات شهری	پیدا کردن متخصص محلی	جست‌وجو، مقایسه امتیاز و رزرو خدمات شهری برای تعمیر، نظافت و کارهای روزمره.	early_access	active	medium	4200000	\N	\N	\N	2200000	0	40	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.356358+00	\N	{"full": {"id": 4, "gift": "تخفیف ویژه", "goal": 4200000, "slug": "city-services-search", "tone": "city", "image": "/images/hamrahi/cards/city-services-search.webp", "maker": "سجاد قاسمی", "stage": "نمونه اولیه", "title": "جست‌وجوی هوشمند خدمات شهری", "avatar": "س", "badges": ["تازه", "دعوت فعال"], "category": "خدمات شهری", "daysLeft": 13, "subtitle": "پیدا کردن متخصص محلی", "collected": 2200000, "createdAt": "2026-05-23", "makerRole": "طراح سرویس", "companions": 40, "description": "جست‌وجو، مقایسه امتیاز و رزرو خدمات شهری برای تعمیر، نظافت و کارهای روزمره."}, "source": "static-seed"}	2026-06-18 13:40:42.356358+00	2026-06-18 13:40:42.356358+00
4a84d3cc-a0f9-4b8f-b062-a94d84a4c517	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	1b371785-c27b-445c-8b09-cbf089dcf2ef	web-plugin-builder	پلتفرم ساخت افزونه وب	افزونه‌ساز ساده	ابزاری برای ساخت، تست و انتشار افزونه‌های کوچک وب با قالب‌های آماده و بدون پیچیدگی.	early_access	active	medium	6200000	\N	\N	\N	3700000	0	48	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.385363+00	\N	{"full": {"id": 5, "gift": "دسترسی زودتر", "goal": 6200000, "slug": "web-plugin-builder", "tone": "code", "image": "/images/hamrahi/cards/web-plugin-builder.webp", "maker": "نوید مرادی", "stage": "دموی آماده", "title": "پلتفرم ساخت افزونه وب", "avatar": "ن", "badges": ["دعوت فعال", "سازنده تاییدشده"], "category": "ابزار وب", "daysLeft": 7, "subtitle": "افزونه‌ساز ساده", "verified": true, "collected": 3700000, "createdAt": "2026-05-22", "makerRole": "توسعه‌دهنده", "companions": 48, "description": "ابزاری برای ساخت، تست و انتشار افزونه‌های کوچک وب با قالب‌های آماده و بدون پیچیدگی."}, "source": "static-seed"}	2026-06-18 13:40:42.385363+00	2026-06-18 13:40:42.385363+00
502ec71e-2b4a-41b0-970e-b18e25f14509	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	77331f20-42ff-4a7c-bbc6-dd774878c491	price-compare-store	سرویس مقایسه قیمت	مقایسه کالای فروشگاهی	مقایسه قیمت کالاهای پرمصرف در فروشگاه‌های آنلاین و محلی با هشدار تغییر قیمت.	early_access	active	medium	5500000	\N	\N	\N	4000000	0	80	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.412252+00	\N	{"full": {"id": 6, "gift": "تخفیف ویژه", "goal": 5500000, "slug": "price-compare-store", "tone": "price", "image": "/images/hamrahi/cards/price-compare-store.webp", "maker": "بهرام شفیعی", "stage": "بتا", "title": "سرویس مقایسه قیمت", "avatar": "ب", "badges": ["دارای دمو", "دعوت فعال"], "category": "مالی", "daysLeft": 10, "subtitle": "مقایسه کالای فروشگاهی", "collected": 4000000, "createdAt": "2026-05-21", "makerRole": "تحلیل‌گر محصول", "companions": 80, "description": "مقایسه قیمت کالاهای پرمصرف در فروشگاه‌های آنلاین و محلی با هشدار تغییر قیمت."}, "source": "static-seed"}	2026-06-18 13:40:42.412252+00	2026-06-18 13:40:42.412252+00
70d49b7f-a934-4d1c-8293-dad4e24193ed	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	1848b121-22c7-4980-a84e-36cff14173a3	appointment-manager	اپ مدیریت نوبت	نوبت‌دهی کسب‌وکارها	مدیریت نوبت، پیامک یادآوری و تقویم کاری برای سالن‌ها، کلینیک‌ها و آموزشگاه‌ها.	early_access	active	medium	9500000	\N	\N	\N	8300000	0	65	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.427431+00	\N	{"full": {"id": 7, "gift": "یک ماه رایگان", "goal": 9500000, "slug": "appointment-manager", "tone": "booking", "image": "/images/hamrahi/cards/appointment-manager.webp", "maker": "الهام دهقانی", "stage": "آماده عرضه", "title": "اپ مدیریت نوبت", "avatar": "ا", "badges": ["دعوت فعال", "تازه"], "category": "خدمات شهری", "daysLeft": 15, "subtitle": "نوبت‌دهی کسب‌وکارها", "collected": 8300000, "createdAt": "2026-05-20", "makerRole": "مدیر عملیات", "companions": 65, "description": "مدیریت نوبت، پیامک یادآوری و تقویم کاری برای سالن‌ها، کلینیک‌ها و آموزشگاه‌ها."}, "source": "static-seed"}	2026-06-18 13:40:42.427431+00	2026-06-18 13:40:42.427431+00
70e9e1cb-3833-472b-916b-c419f61f6fbd	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	e6d746e6-66da-4859-a1b9-e963dbf4ffa8	smart-plant-box	جعبه گیاه هوشمند	نگهداری هوشمند گیاه	گجتی برای پایش نور، رطوبت و زمان آبیاری گیاهان آپارتمانی با هشدار موبایل.	early_access	active	medium	3400000	\N	\N	\N	2750000	0	52	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.436281+00	\N	{"full": {"id": 8, "gift": "دسترسی زودتر", "goal": 3400000, "slug": "smart-plant-box", "tone": "plant", "image": "/images/hamrahi/cards/smart-plant-box.webp", "maker": "میلاد طاهری", "stage": "نمونه اولیه", "title": "جعبه گیاه هوشمند", "avatar": "م", "badges": ["دعوت فعال", "نزدیک هدف"], "category": "خانه و زندگی", "daysLeft": 6, "subtitle": "نگهداری هوشمند گیاه", "collected": 2750000, "createdAt": "2026-05-19", "makerRole": "طراح سخت‌افزار", "companions": 52, "description": "گجتی برای پایش نور، رطوبت و زمان آبیاری گیاهان آپارتمانی با هشدار موبایل."}, "source": "static-seed"}	2026-06-18 13:40:42.436281+00	2026-06-18 13:40:42.436281+00
b39e0d11-0fae-46cd-be3e-b0160510774f	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	fc87c3e9-d1c6-45f8-8796-acc97bde84a5	smart-mug-campaign	ماگ هوشمند	دعوت فعال	دعوت به همراهی برای تولید ماگ هوشمند با یادآوری نوشیدن آب و دمای نوشیدنی	early_access	active	medium	15130000	\N	\N	\N	9790000	0	86	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.44907+00	\N	{"full": {"id": 1000, "gift": "تخفیف همراهی", "goal": 15130000, "slug": "smart-mug-campaign", "tone": "shop", "image": "/images/hamrahi/cards/instagram-order-manager.webp", "maker": "تیم ماگ هوشمند", "stage": "در حال اجرا", "title": "ماگ هوشمند", "avatar": "م", "badges": ["کمپین جدید", "جذب همراه", "عرضه‌شده"], "category": "physical", "daysLeft": 10, "subtitle": "دعوت فعال", "verified": true, "collected": 9790000, "createdAt": "2026-06-04", "makerRole": "سازنده دعوت به همراهی", "companions": 86, "description": "دعوت به همراهی برای تولید ماگ هوشمند با یادآوری نوشیدن آب و دمای نوشیدنی"}, "source": "static-seed"}	2026-06-18 13:40:42.44907+00	2026-06-18 13:40:42.44907+00
733f71a3-1a93-4800-b697-4494f40cf85e	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	a34b19f7-18b8-4a7b-bfe8-9652f968964d	norino-campaign	نورینو	موفق‌شده	چراغ رومیزی هوشمند که دعوت همراهی آن موفق شده و وارد برنامه ساخت شده است	early_access	active	medium	16150000	\N	\N	\N	10450000	0	142	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.460985+00	\N	{"full": {"id": 1001, "gift": "دسترسی زودتر", "goal": 16150000, "slug": "norino-campaign", "tone": "shop", "image": "/images/hamrahi/cards/instagram-order-manager.webp", "maker": "تیم نورینو", "stage": "در حال اجرا", "title": "نورینو", "avatar": "ن", "badges": ["کمپین جدید", "موفق", "پیشنهادی"], "category": "physical", "daysLeft": 10, "subtitle": "موفق‌شده", "verified": true, "collected": 10450000, "createdAt": "2026-05-30", "makerRole": "سازنده دعوت به همراهی", "companions": 142, "description": "چراغ رومیزی هوشمند که دعوت همراهی آن موفق شده و وارد برنامه ساخت شده است"}, "source": "static-seed"}	2026-06-18 13:40:42.460985+00	2026-06-18 13:40:42.460985+00
b4109a5a-6de1-444a-b119-d1a27ec9b7e6	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	07a4014a-2851-49e3-9d29-3935a334998c	greenbox-campaign	باکس‌سبز	در حال ساخت	محفظه نگهداری سبزی و مواد تازه که پس از موفقیت دعوت وارد ساخت شده است	early_access	active	medium	14110000	\N	\N	\N	9130000	0	74	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.473592+00	\N	{"full": {"id": 1002, "gift": "اعتبار خرید", "goal": 14110000, "slug": "greenbox-campaign", "tone": "shop", "image": "/images/hamrahi/cards/instagram-order-manager.webp", "maker": "تیم باکس‌سبز", "stage": "در حال اجرا", "title": "باکس‌سبز", "avatar": "ب", "badges": ["کمپین جدید", "در حال اجرا"], "category": "physical", "daysLeft": 10, "subtitle": "در حال ساخت", "verified": true, "collected": 9130000, "createdAt": "2026-05-19", "makerRole": "سازنده دعوت به همراهی", "companions": 74, "description": "محفظه نگهداری سبزی و مواد تازه که پس از موفقیت دعوت وارد ساخت شده است"}, "source": "static-seed"}	2026-06-18 13:40:42.473592+00	2026-06-18 13:40:42.473592+00
bd143c42-5865-4a05-b5ce-0828646efdf4	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	0491fe25-48ee-452b-a293-20d7bed9bfef	kifyar-campaign	کیف‌یار	دارای تأخیر	دعوت همراهی برای کیف کار روزمره که به‌خاطر تأمین قطعه با تأخیر روبه‌رو شده است	early_access	active	medium	12070000	\N	\N	\N	7810000	0	69	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.483172+00	\N	{"full": {"id": 1003, "gift": "نسخه ویژه", "goal": 12070000, "slug": "kifyar-campaign", "tone": "shop", "image": "/images/hamrahi/cards/instagram-order-manager.webp", "maker": "تیم کیف‌یار", "stage": "در حال اجرا", "title": "کیف‌یار", "avatar": "ک", "badges": ["کمپین جدید", "در حال آماده‌سازی", "ظرفیت محدود"], "category": "physical", "daysLeft": 10, "subtitle": "دارای تأخیر", "verified": false, "collected": 7810000, "createdAt": "2026-05-12", "makerRole": "سازنده دعوت به همراهی", "companions": 69, "description": "دعوت همراهی برای کیف کار روزمره که به‌خاطر تأمین قطعه با تأخیر روبه‌رو شده است"}, "source": "static-seed"}	2026-06-18 13:40:42.483172+00	2026-06-18 13:40:42.483172+00
cfa5d5e6-e080-4f7c-a1a8-358967250071	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	38f22d2b-3ec3-4839-a0c4-5b33002ccc24	raino-mini-campaign	راینو مینی	تحویل‌شده	دعوت همراهی برای دستیار کوچک رومیزی که اولین سری آن تحویل شده است	early_access	active	medium	15980000	\N	\N	\N	10340000	0	131	7.00	t	\N	\N	\N	\N	\N	\N	\N	\N	\N	2026-06-18 13:40:42.496549+00	\N	{"full": {"id": 1004, "gift": "استفاده رایگان", "goal": 15980000, "slug": "raino-mini-campaign", "tone": "shop", "image": "/images/hamrahi/cards/instagram-order-manager.webp", "maker": "تیم راینو مینی", "stage": "در حال اجرا", "title": "راینو مینی", "avatar": "ر", "badges": ["کمپین جدید", "لانچ موفق", "پیشنهادی"], "category": "ai", "daysLeft": 10, "subtitle": "تحویل‌شده", "verified": true, "collected": 10340000, "createdAt": "2026-05-05", "makerRole": "سازنده دعوت به همراهی", "companions": 131, "description": "دعوت همراهی برای دستیار کوچک رومیزی که اولین سری آن تحویل شده است"}, "source": "static-seed"}	2026-06-18 13:40:42.496549+00	2026-06-18 13:40:42.496549+00
\.


--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.categories (id, parent_id, slug, title, description, sort_order, is_active, created_at, updated_at) FROM stdin;
c9ea372c-76f6-41de-9112-0cd0690c4cb9	\N	digital-tools	ابزار دیجیتال	نرم‌افزار، اپلیکیشن و ابزارهای آنلاین	10	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
dcbd68ac-8ae2-4a60-8ab2-2ee95dcc4b52	\N	home-products	محصولات خانگی	محصول‌های کاربردی خانه و سبک زندگی	20	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
45631d36-9270-482a-a23e-aaa01a54b2af	\N	handmade	دست‌ساز و هنری	صنایع دستی و محصولات مستقل	30	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
ba379959-2ca9-407a-9430-ebe65d8560bf	\N	education	آموزش و یادگیری	محصولات آموزشی و مهارتی	40	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
11d21045-2d0d-489d-8977-940a1c1e1948	\N	services	خدمات	خدمات کوچک، محلی یا تخصصی	50	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
8e5ca1fb-98f6-4519-beee-eb46e2e1b312	\N	غذا-و-رستوران	غذا و رستوران	\N	0	t	2026-06-18 13:40:42.056056+00	2026-06-18 13:40:42.056056+00
1a8878b4-93eb-4b4a-8940-eceea8306efb	\N	سفر-و-سبک-زندگی	سفر و سبک زندگی	\N	1	t	2026-06-18 13:40:42.067088+00	2026-06-18 13:40:42.067088+00
b390980e-a3c9-44d8-9c1b-a9746db72848	\N	ابزار-کسب-وکار	ابزار کسب‌وکار	\N	2	t	2026-06-18 13:40:42.074545+00	2026-06-18 13:40:42.074545+00
9002ffaf-be9d-41a5-a932-319872bab165	\N	فروش-و-بازاریابی	فروش و بازاریابی	\N	3	t	2026-06-18 13:40:42.084453+00	2026-06-18 13:40:42.084453+00
e6b6e4fe-a312-45fa-94ff-6aa01ee3c7ee	\N	فریلنسری-و-کسب-وکار	فریلنسری و کسب‌وکار	\N	4	t	2026-06-18 13:40:42.100439+00	2026-06-18 13:40:42.100439+00
08488293-391e-4531-b30d-e2fac2c26ea9	\N	مد-و-اکسسوری	مد و اکسسوری	\N	6	t	2026-06-18 13:40:42.116384+00	2026-06-18 13:40:42.116384+00
99614d66-d725-41c3-98d2-45996484855c	\N	گجت-و-ابزار-روزمره	گجت و ابزار روزمره	\N	7	t	2026-06-18 13:40:42.122478+00	2026-06-18 13:40:42.122478+00
d72805fd-caec-4aa0-8299-42f48f642a11	\N	خانه-و-محل-کار	خانه و محل کار	\N	8	t	2026-06-18 13:40:42.128447+00	2026-06-18 13:40:42.128447+00
273a20db-1f62-43d0-a488-618175db80b4	\N	اپلیکیشن	اپلیکیشن	\N	6	t	2026-06-18 13:40:42.134263+00	2026-06-18 13:40:42.178449+00
c750e56e-4f8b-4820-8e2c-e4da3bc05179	\N	کسب-وکار	کسب‌وکار	\N	10	t	2026-06-18 13:40:42.215357+00	2026-06-18 13:40:42.215357+00
12db8b4b-6a8c-483e-af09-a2e4514ee972	\N	محصول-فیزیکی	محصول فیزیکی	\N	14	t	2026-06-18 13:40:42.152607+00	2026-06-18 13:40:42.2608+00
5c3be3fc-68ca-4516-8077-1c3b5255a567	\N	خانه-و-سبک-زندگی	خانه و سبک زندگی	\N	15	t	2026-06-18 13:40:42.109023+00	2026-06-18 13:40:42.270141+00
fba3c383-51ef-4528-b3ad-84a540891407	\N	ابزار-دیجیتال	ابزار دیجیتال	\N	16	t	2026-06-18 13:40:42.168413+00	2026-06-18 13:40:42.282045+00
21e8463b-d92b-4dfb-a7c5-208f48780c0b	\N	وب-سایت	وب‌سایت	\N	17	t	2026-06-18 13:40:42.147375+00	2026-06-18 13:40:42.295862+00
\.


--
-- Data for Name: comments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.comments (id, user_id, entity_type, entity_id, parent_comment_id, body, status, risk_level, published_at, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: communication_campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.communication_campaigns (id, title, description, status, channels, segment_query, template_payload, scheduled_at, started_at, finished_at, created_by_admin_id, approved_by_admin_id, report, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: communication_recipients; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.communication_recipients (id, campaign_id, user_id, creator_id, channel, destination, status, sent_at, opened_at, clicked_at, error_message, metadata, created_at) FROM stdin;
\.


--
-- Data for Name: complaints; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.complaints (id, reporter_user_id, assigned_admin_id, ticket_id, entity_type, entity_id, complaint_type, title, description, status, priority, risk_level, decision, decided_by_admin_id, decided_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: creator_bank_accounts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.creator_bank_accounts (id, creator_id, owner_name, iban, bank_name, status, verified_by_admin_id, verified_at, rejection_reason, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: creator_contracts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.creator_contracts (id, creator_id, contract_number, title, file_key, status, starts_at, ends_at, signed_at, approved_by_admin_id, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: creators; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.creators (id, user_id, slug, brand_name, type, status, trust_level, bio, website_url, instagram_url, telegram_url, whatsapp, support_phone, support_email, city, address, response_sla_hours, verification_note, risk_level, metadata, created_at, updated_at, deleted_at) FROM stdin;
d5157832-e7f0-42e8-b48c-0da72ea7a944	06c1bce4-2175-4091-9783-54f242142d74	ravaj-seed-creators	سازندگان منتخب رواج	individual	verified	verified	پروفایل سیستمی برای داده‌های اولیه رواج	\N	\N	\N	\N	\N	support@ravaj.local	\N	\N	\N	\N	low	{"source": "content-seed"}	2026-06-18 13:40:42.051516+00	2026-06-18 13:40:42.051516+00	\N
\.


--
-- Data for Name: entity_events; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.entity_events (id, user_id, anonymous_fingerprint, entity_type, entity_id, event_type, source, url_path, referrer, ip_address, user_agent, metadata, created_at) FROM stdin;
\.


--
-- Data for Name: entity_follows; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.entity_follows (id, user_id, entity_type, entity_id, created_at) FROM stdin;
\.


--
-- Data for Name: entity_reactions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.entity_reactions (id, user_id, anonymous_fingerprint, entity_type, entity_id, reaction_type, created_at) FROM stdin;
\.


--
-- Data for Name: entity_saves; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.entity_saves (id, user_id, entity_type, entity_id, created_at) FROM stdin;
\.


--
-- Data for Name: evidence_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.evidence_items (id, entity_type, entity_id, evidence_type, title, description, file_key, visibility, review_status, level_confidentiality, uploaded_by_user_id, uploaded_by_admin_id, expires_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: feature_flags; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.feature_flags (id, key, description, is_enabled, rollout_percent, conditions, updated_by_admin_id, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: home_placements; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.home_placements (id, slot_key, target_type, target_id, title_override, description_override, cta_label, cta_url, sort_order, starts_at, ends_at, status, selected_by_admin_id, reason, report, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: ideas; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ideas (id, creator_id, need_id, product_id, slug, title, problem, solution, target_audience, stage, status, risk_level, demo_url, proposed_reward, estimated_delivery_at, follower_count, tester_count, willingness_count, metadata, published_at, created_at, updated_at, deleted_at) FROM stdin;
180b38e7-b180-402b-bbf3-1cf920b15389	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	instagram-order-manager-idea	پنل پاسخگویی فروشگاه	پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های اینستاگرامی.	مدیریت سفارش اینستاگرام	\N	prototype	published	medium	\N	یک ماه رایگان	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "instagram-order-manager"}	\N	2026-06-18 13:40:42.306839+00	2026-06-18 13:40:42.306839+00	\N
062714ec-4508-41e2-be42-7b6febe53e3a	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	kids-education-kit-idea	کیت آموزشی کودک	بسته‌ای برای تمرین خلاقیت، تمرکز و مهارت‌های پایه کودکان با بازی‌های مرحله‌ای.	بسته آموزشی تعاملی	\N	prototype	published	medium	\N	یک ماه رایگان	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "kids-education-kit"}	\N	2026-06-18 13:40:42.322342+00	2026-06-18 13:40:42.322342+00	\N
2d35e6a5-57fc-41c6-bf2b-054a7f764365	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	travel-cost-splitter-idea	اپ تقسیم سفر گروهی	اپلیکیشنی برای ثبت خرج‌ها، تقسیم هزینه‌ها و تسویه شفاف در سفرهای گروهی.	تقسیم هزینه سفر	\N	prototype	published	medium	\N	اعتبار خرید	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "travel-cost-splitter"}	\N	2026-06-18 13:40:42.33752+00	2026-06-18 13:40:42.33752+00	\N
2de540bc-7cf8-4611-a5e1-ea590b965bde	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	city-services-search-idea	جست‌وجوی هوشمند خدمات شهری	جست‌وجو، مقایسه امتیاز و رزرو خدمات شهری برای تعمیر، نظافت و کارهای روزمره.	پیدا کردن متخصص محلی	\N	prototype	published	medium	\N	تخفیف ویژه	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "city-services-search"}	\N	2026-06-18 13:40:42.353141+00	2026-06-18 13:40:42.353141+00	\N
1b371785-c27b-445c-8b09-cbf089dcf2ef	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	web-plugin-builder-idea	پلتفرم ساخت افزونه وب	ابزاری برای ساخت، تست و انتشار افزونه‌های کوچک وب با قالب‌های آماده و بدون پیچیدگی.	افزونه‌ساز ساده	\N	prototype	published	medium	\N	دسترسی زودتر	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "web-plugin-builder"}	\N	2026-06-18 13:40:42.375635+00	2026-06-18 13:40:42.375635+00	\N
77331f20-42ff-4a7c-bbc6-dd774878c491	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	price-compare-store-idea	سرویس مقایسه قیمت	مقایسه قیمت کالاهای پرمصرف در فروشگاه‌های آنلاین و محلی با هشدار تغییر قیمت.	مقایسه کالای فروشگاهی	\N	prototype	published	medium	\N	تخفیف ویژه	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "price-compare-store"}	\N	2026-06-18 13:40:42.407365+00	2026-06-18 13:40:42.407365+00	\N
1848b121-22c7-4980-a84e-36cff14173a3	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	appointment-manager-idea	اپ مدیریت نوبت	مدیریت نوبت، پیامک یادآوری و تقویم کاری برای سالن‌ها، کلینیک‌ها و آموزشگاه‌ها.	نوبت‌دهی کسب‌وکارها	\N	prototype	published	medium	\N	یک ماه رایگان	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "appointment-manager"}	\N	2026-06-18 13:40:42.423634+00	2026-06-18 13:40:42.423634+00	\N
e6d746e6-66da-4859-a1b9-e963dbf4ffa8	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	smart-plant-box-idea	جعبه گیاه هوشمند	گجتی برای پایش نور، رطوبت و زمان آبیاری گیاهان آپارتمانی با هشدار موبایل.	نگهداری هوشمند گیاه	\N	prototype	published	medium	\N	دسترسی زودتر	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "smart-plant-box"}	\N	2026-06-18 13:40:42.433818+00	2026-06-18 13:40:42.433818+00	\N
fc87c3e9-d1c6-45f8-8796-acc97bde84a5	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	smart-mug-campaign-idea	ماگ هوشمند	دعوت به همراهی برای تولید ماگ هوشمند با یادآوری نوشیدن آب و دمای نوشیدنی	دعوت فعال	\N	prototype	published	medium	\N	تخفیف همراهی	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "smart-mug-campaign"}	\N	2026-06-18 13:40:42.444196+00	2026-06-18 13:40:42.444196+00	\N
a34b19f7-18b8-4a7b-bfe8-9652f968964d	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	norino-campaign-idea	نورینو	چراغ رومیزی هوشمند که دعوت همراهی آن موفق شده و وارد برنامه ساخت شده است	موفق‌شده	\N	prototype	published	medium	\N	دسترسی زودتر	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "norino-campaign"}	\N	2026-06-18 13:40:42.458313+00	2026-06-18 13:40:42.458313+00	\N
07a4014a-2851-49e3-9d29-3935a334998c	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	greenbox-campaign-idea	باکس‌سبز	محفظه نگهداری سبزی و مواد تازه که پس از موفقیت دعوت وارد ساخت شده است	در حال ساخت	\N	prototype	published	medium	\N	اعتبار خرید	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "greenbox-campaign"}	\N	2026-06-18 13:40:42.469499+00	2026-06-18 13:40:42.469499+00	\N
0491fe25-48ee-452b-a293-20d7bed9bfef	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	kifyar-campaign-idea	کیف‌یار	دعوت همراهی برای کیف کار روزمره که به‌خاطر تأمین قطعه با تأخیر روبه‌رو شده است	دارای تأخیر	\N	prototype	published	medium	\N	نسخه ویژه	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "kifyar-campaign"}	\N	2026-06-18 13:40:42.480733+00	2026-06-18 13:40:42.480733+00	\N
38f22d2b-3ec3-4839-a0c4-5b33002ccc24	d5157832-e7f0-42e8-b48c-0da72ea7a944	\N	\N	raino-mini-campaign-idea	راینو مینی	دعوت همراهی برای دستیار کوچک رومیزی که اولین سری آن تحویل شده است	تحویل‌شده	\N	prototype	published	medium	\N	استفاده رایگان	\N	0	0	0	{"source": "campaign-seed", "campaignSlug": "raino-mini-campaign"}	\N	2026-06-18 13:40:42.487794+00	2026-06-18 13:40:42.487794+00	\N
\.


--
-- Data for Name: internal_notes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.internal_notes (id, entity_type, entity_id, admin_id, body, confidentiality, created_at) FROM stdin;
\.


--
-- Data for Name: ledger_entries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ledger_entries (id, payment_id, refund_id, settlement_id, creator_id, user_id, entry_type, debit_amount, credit_amount, currency, description, metadata, created_at) FROM stdin;
\.


--
-- Data for Name: manual_payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.manual_payments (id, payment_id, user_id, campaign_id, amount, paid_at, source_method, tracking_number, destination_account, receipt_file_key, status, reviewed_by_admin_id, reviewed_at, rejection_reason, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: media_assets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.media_assets (id, owner_user_id, creator_id, entity_type, entity_id, asset_type, usage_context, file_key, public_url, alt_text, mime_type, size_bytes, width, height, order_sort, visibility, review_status, ownership_status, rejection_reason, reviewed_by_admin_id, reviewed_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: need_signals; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.need_signals (id, need_id, user_id, anonymous_fingerprint, signal_type, suggested_amount, note, created_at) FROM stdin;
\.


--
-- Data for Name: needs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.needs (id, submitted_by_user_id, category_id, duplicate_of_need_id, slug, title, description, audience, current_solution, intensity, status, risk_level, wants_count, testers_count, willing_to_pay_count, follower_count, comment_count, share_count, published_at, metadata, created_at, updated_at, deleted_at) FROM stdin;
b71d84f6-1a2a-4144-a575-ac14d0239276	\N	273a20db-1f62-43d0-a488-618175db80b4	\N	group-travel-expense-app	اپلیکیشن تقسیم هزینه سفر گروهی	اپلیکیشنی که هزینه‌های سفر گروهی را ساده و شفاف بین همه تقسیم کند.	\N	\N	\N	published	low	734	87	34	0	0	0	2026-06-18 13:40:42.137469+00	{"full": {"id": 1, "slug": "group-travel-expense-app", "image": "/images/needs/cards/group-travel-cost-splitter.webp", "title": "اپلیکیشن تقسیم هزینه سفر گروهی", "status": "بدون راه‌حل", "category": "اپلیکیشن", "createdAt": "2026-05-23", "imageTone": "travel", "readyCount": 87, "description": "اپلیکیشنی که هزینه‌های سفر گروهی را ساده و شفاف بین همه تقسیم کند.", "supportCount": 734, "collectedAmount": 34000000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "group-travel-expense-app", "title": "اپلیکیشن تقسیم هزینه سفر گروهی", "author": "کاربران رواج", "payers": 29, "testers": 87, "category": "اپلیکیشن", "followers": 821, "description": "اپلیکیشنی که هزینه‌های سفر گروهی را ساده و شفاف بین همه تقسیم کند.", "medianPrice": 46322, "supportCount": 734, "weeklyGrowth": 16}, "source": "static-seed"}	2026-06-18 13:40:42.137469+00	2026-06-18 13:40:42.137469+00	\N
0fddde9c-b24f-4d7f-9618-ce920d4eb58f	\N	21e8463b-d92b-4dfb-a7c5-208f48780c0b	\N	local-services-price-comparison	ابزار مقایسه قیمت خدمات شهری	وب‌سایتی برای مقایسه قیمت و کیفیت خدمات شهری در محله‌های مختلف.	\N	\N	\N	trending	low	365	42	75	0	0	0	2026-06-18 13:40:42.150214+00	{"full": {"id": 2, "hot": true, "slug": "local-services-price-comparison", "image": "/images/needs/cards/local-services-price-compare.webp", "title": "ابزار مقایسه قیمت خدمات شهری", "status": "در حال ساخت", "category": "وب‌سایت", "createdAt": "2026-05-22", "imageTone": "city", "readyCount": 42, "description": "وب‌سایتی برای مقایسه قیمت و کیفیت خدمات شهری در محله‌های مختلف.", "supportCount": 365, "collectedAmount": 75000000}, "detail": {"tag": "نیاز فوری", "rank": "نیاز داغ در رواج", "slug": "local-services-price-comparison", "title": "ابزار مقایسه قیمت خدمات شهری", "author": "کاربران رواج", "payers": 14, "testers": 42, "category": "وب‌سایت", "followers": 407, "description": "وب‌سایتی برای مقایسه قیمت و کیفیت خدمات شهری در محله‌های مختلف.", "medianPrice": 205479, "supportCount": 365, "weeklyGrowth": 18}, "source": "static-seed"}	2026-06-18 13:40:42.150214+00	2026-06-18 13:40:42.150214+00	\N
5bf40f93-02ae-4b2d-ba3c-4833eae719be	\N	12db8b4b-6a8c-483e-af09-a2e4514ee972	\N	smart-finder-gadget	تگ هوشمند پیدا کردن اشیای گمشده	محصول کوچکی که به وسایل بند می‌شود و با موبایل مکانشان را پیدا می‌کنید.	\N	\N	\N	launched	low	487	193	127	0	0	0	2026-06-18 13:40:42.158606+00	{"full": {"id": 3, "slug": "smart-finder-gadget", "image": "/images/needs/cards/smart-lost-item-tracker.webp", "title": "تگ هوشمند پیدا کردن اشیای گمشده", "status": "محصول مرتبط دارد", "category": "محصول فیزیکی", "createdAt": "2026-05-20", "imageTone": "key", "readyCount": 193, "description": "محصول کوچکی که به وسایل بند می‌شود و با موبایل مکانشان را پیدا می‌کنید.", "supportCount": 487, "collectedAmount": 126800000}, "detail": {"tag": "آماده ساخت", "rank": "نیاز ثبت‌شده در رواج", "slug": "smart-finder-gadget", "title": "تگ هوشمند پیدا کردن اشیای گمشده", "author": "کاربران رواج", "payers": 64, "testers": 193, "category": "محصول فیزیکی", "followers": 680, "description": "محصول کوچکی که به وسایل بند می‌شود و با موبایل مکانشان را پیدا می‌کنید.", "medianPrice": 260370, "supportCount": 487, "weeklyGrowth": 11}, "source": "static-seed"}	2026-06-18 13:40:42.158606+00	2026-06-18 13:40:42.158606+00	\N
21c34891-4b76-4e74-bcc6-fcbfd7584003	\N	21e8463b-d92b-4dfb-a7c5-208f48780c0b	\N	local-business-booking-system	سامانه رزرو نوبت کسب‌وکارهای محلی	سامانه‌ای برای رزرو آنلاین نوبت در آرایشگاه‌ها، کلینیک‌ها و خدمات محلی.	\N	\N	\N	published	low	216	94	27	0	0	0	2026-06-18 13:40:42.166051+00	{"full": {"id": 4, "slug": "local-business-booking-system", "image": "/images/needs/cards/local-business-booking-system.webp", "title": "سامانه رزرو نوبت کسب‌وکارهای محلی", "status": "بدون راه‌حل", "category": "وب‌سایت", "createdAt": "2026-05-19", "imageTone": "shop", "readyCount": 94, "description": "سامانه‌ای برای رزرو آنلاین نوبت در آرایشگاه‌ها، کلینیک‌ها و خدمات محلی.", "supportCount": 216, "collectedAmount": 27000000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "local-business-booking-system", "title": "سامانه رزرو نوبت کسب‌وکارهای محلی", "author": "کاربران رواج", "payers": 31, "testers": 94, "category": "وب‌سایت", "followers": 310, "description": "سامانه‌ای برای رزرو آنلاین نوبت در آرایشگاه‌ها، کلینیک‌ها و خدمات محلی.", "medianPrice": 125000, "supportCount": 216, "weeklyGrowth": 5}, "source": "static-seed"}	2026-06-18 13:40:42.166051+00	2026-06-18 13:40:42.166051+00	\N
073b131b-94b2-4bbf-9478-28216ca43104	\N	fba3c383-51ef-4528-b3ad-84a540891407	\N	freelancer-online-invoice-tool	ابزار ساخت فاکتور آنلاین برای فریلنسرها	ابزار ساده و سریع برای ساخت فاکتور حرفه‌ای و ارسال برای مشتری.	\N	\N	\N	in_progress	low	312	125	43	0	0	0	2026-06-18 13:40:42.170238+00	{"full": {"id": 5, "slug": "freelancer-online-invoice-tool", "image": "/images/needs/cards/freelancer-online-invoice-tool.webp", "title": "ابزار ساخت فاکتور آنلاین برای فریلنسرها", "status": "در حال ساخت", "category": "ابزار دیجیتال", "createdAt": "2026-05-18", "imageTone": "invoice", "readyCount": 125, "description": "ابزار ساده و سریع برای ساخت فاکتور حرفه‌ای و ارسال برای مشتری.", "supportCount": 312, "collectedAmount": 42600000}, "detail": {"tag": "در حال بررسی", "rank": "نیاز ثبت‌شده در رواج", "slug": "freelancer-online-invoice-tool", "title": "ابزار ساخت فاکتور آنلاین برای فریلنسرها", "author": "کاربران رواج", "payers": 42, "testers": 125, "category": "ابزار دیجیتال", "followers": 437, "description": "ابزار ساده و سریع برای ساخت فاکتور حرفه‌ای و ارسال برای مشتری.", "medianPrice": 136538, "supportCount": 312, "weeklyGrowth": 7}, "source": "static-seed"}	2026-06-18 13:40:42.170238+00	2026-06-18 13:40:42.170238+00	\N
a53502a3-162e-48f6-b490-eec9e880db76	\N	273a20db-1f62-43d0-a488-618175db80b4	\N	subscription-manager-app	پلتفرم ساده مدیریت اشتراک‌ها	اپلیکیشنی برای مدیریت همه اشتراک‌ها و پرداخت‌ها و هشدار تمدید.	\N	\N	\N	published	low	281	110	37	0	0	0	2026-06-18 13:40:42.175844+00	{"full": {"id": 6, "slug": "subscription-manager-app", "image": "/images/needs/cards/subscription-manager-app.webp", "title": "پلتفرم ساده مدیریت اشتراک‌ها", "status": "بدون راه‌حل", "category": "اپلیکیشن", "createdAt": "2026-05-16", "imageTone": "wallet", "readyCount": 110, "description": "اپلیکیشنی برای مدیریت همه اشتراک‌ها و پرداخت‌ها و هشدار تمدید.", "supportCount": 281, "collectedAmount": 36500000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "subscription-manager-app", "title": "پلتفرم ساده مدیریت اشتراک‌ها", "author": "کاربران رواج", "payers": 37, "testers": 110, "category": "اپلیکیشن", "followers": 391, "description": "اپلیکیشنی برای مدیریت همه اشتراک‌ها و پرداخت‌ها و هشدار تمدید.", "medianPrice": 129893, "supportCount": 281, "weeklyGrowth": 6}, "source": "static-seed"}	2026-06-18 13:40:42.175844+00	2026-06-18 13:40:42.175844+00	\N
19b71ee5-154d-468c-819c-a9c81f2ebe7c	\N	273a20db-1f62-43d0-a488-618175db80b4	\N	family-medicine-manager-app	اپلیکیشن مدیریت داروهای خانواده	یادآوری مصرف دارو، ثبت نسخه‌ها و هشدار تداخل برای اعضای خانواده.	\N	\N	\N	trending	low	429	76	58	0	0	0	2026-06-18 13:40:42.182626+00	{"full": {"id": 7, "hot": true, "slug": "family-medicine-manager-app", "image": "/images/needs/cards/family-medicine-manager-app.webp", "title": "اپلیکیشن مدیریت داروهای خانواده", "status": "در حال ساخت", "category": "اپلیکیشن", "createdAt": "2026-05-14", "imageTone": "wallet", "readyCount": 76, "description": "یادآوری مصرف دارو، ثبت نسخه‌ها و هشدار تداخل برای اعضای خانواده.", "supportCount": 429, "collectedAmount": 58300000}, "detail": {"tag": "نیاز فوری", "rank": "نیاز داغ در رواج", "slug": "family-medicine-manager-app", "title": "اپلیکیشن مدیریت داروهای خانواده", "author": "کاربران رواج", "payers": 25, "testers": 76, "category": "اپلیکیشن", "followers": 505, "description": "یادآوری مصرف دارو، ثبت نسخه‌ها و هشدار تداخل برای اعضای خانواده.", "medianPrice": 135897, "supportCount": 429, "weeklyGrowth": 18}, "source": "static-seed"}	2026-06-18 13:40:42.182626+00	2026-06-18 13:40:42.182626+00	\N
972cf4a5-9541-4f7e-abef-a716a2d15be6	\N	21e8463b-d92b-4dfb-a7c5-208f48780c0b	\N	local-carpool-finder	وب‌سایت پیدا کردن هم‌مسیر محلی	پلتفرمی برای پیدا کردن هم‌مسیرهای مطمئن در مسیرهای روزانه و شهری.	\N	\N	\N	published	low	354	52	32	0	0	0	2026-06-18 13:40:42.190189+00	{"full": {"id": 8, "slug": "local-carpool-finder", "image": "/images/needs/cards/local-carpool-finder.webp", "title": "وب‌سایت پیدا کردن هم‌مسیر محلی", "status": "بدون راه‌حل", "category": "وب‌سایت", "createdAt": "2026-05-13", "imageTone": "travel", "readyCount": 52, "description": "پلتفرمی برای پیدا کردن هم‌مسیرهای مطمئن در مسیرهای روزانه و شهری.", "supportCount": 354, "collectedAmount": 31500000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "local-carpool-finder", "title": "وب‌سایت پیدا کردن هم‌مسیر محلی", "author": "کاربران رواج", "payers": 17, "testers": 52, "category": "وب‌سایت", "followers": 406, "description": "پلتفرمی برای پیدا کردن هم‌مسیرهای مطمئن در مسیرهای روزانه و شهری.", "medianPrice": 88983, "supportCount": 354, "weeklyGrowth": 8}, "source": "static-seed"}	2026-06-18 13:40:42.190189+00	2026-06-18 13:40:42.190189+00	\N
bca2e28d-0522-41e3-b332-99ee14927dbf	\N	fba3c383-51ef-4528-b3ad-84a540891407	\N	freelancer-contract-management-tool	ابزار مدیریت قراردادهای فریلنسری	ساخت قرارداد ساده، پیگیری پرداخت‌ها و یادآوری تعهدات پروژه‌ها.	\N	\N	\N	launched	low	518	149	92	0	0	0	2026-06-18 13:40:42.198618+00	{"full": {"id": 9, "slug": "freelancer-contract-management-tool", "image": "/images/needs/cards/freelancer-contract-management-tool.webp", "title": "ابزار مدیریت قراردادهای فریلنسری", "status": "محصول مرتبط دارد", "category": "ابزار دیجیتال", "createdAt": "2026-05-12", "imageTone": "invoice", "readyCount": 149, "description": "ساخت قرارداد ساده، پیگیری پرداخت‌ها و یادآوری تعهدات پروژه‌ها.", "supportCount": 518, "collectedAmount": 91700000}, "detail": {"tag": "آماده ساخت", "rank": "نیاز ثبت‌شده در رواج", "slug": "freelancer-contract-management-tool", "title": "ابزار مدیریت قراردادهای فریلنسری", "author": "کاربران رواج", "payers": 50, "testers": 149, "category": "ابزار دیجیتال", "followers": 667, "description": "ساخت قرارداد ساده، پیگیری پرداخت‌ها و یادآوری تعهدات پروژه‌ها.", "medianPrice": 177027, "supportCount": 518, "weeklyGrowth": 12}, "source": "static-seed"}	2026-06-18 13:40:42.198618+00	2026-06-18 13:40:42.198618+00	\N
fa0445fe-171a-4eec-987f-bbccad07c434	\N	12db8b4b-6a8c-483e-af09-a2e4514ee972	\N	smart-indoor-plant-monitor	محصول هوشمند پایش گیاهان آپارتمانی	سنسور کوچک برای سنجش رطوبت خاک، نور و یادآوری زمان آبیاری.	\N	\N	\N	in_progress	low	641	88	102	0	0	0	2026-06-18 13:40:42.208339+00	{"full": {"id": 10, "slug": "smart-indoor-plant-monitor", "image": "/images/needs/cards/smart-indoor-plant-monitor.webp", "title": "محصول هوشمند پایش گیاهان آپارتمانی", "status": "در حال ساخت", "category": "محصول فیزیکی", "createdAt": "2026-05-11", "imageTone": "key", "readyCount": 88, "description": "سنسور کوچک برای سنجش رطوبت خاک، نور و یادآوری زمان آبیاری.", "supportCount": 641, "collectedAmount": 102400000}, "detail": {"tag": "در حال بررسی", "rank": "نیاز ثبت‌شده در رواج", "slug": "smart-indoor-plant-monitor", "title": "محصول هوشمند پایش گیاهان آپارتمانی", "author": "کاربران رواج", "payers": 29, "testers": 88, "category": "محصول فیزیکی", "followers": 729, "description": "سنسور کوچک برای سنجش رطوبت خاک، نور و یادآوری زمان آبیاری.", "medianPrice": 159750, "supportCount": 641, "weeklyGrowth": 14}, "source": "static-seed"}	2026-06-18 13:40:42.208339+00	2026-06-18 13:40:42.208339+00	\N
6e744554-75c1-48d6-8043-de73d6a5673a	\N	c750e56e-4f8b-4820-8e2c-e4da3bc05179	\N	instagram-order-tool	سامانه مدیریت سفارش فروشگاه‌های کوچک	مدیریت سفارش، موجودی، پیامک وضعیت و گزارش فروش برای فروشگاه‌ها.	\N	\N	\N	published	low	296	67	48	0	0	0	2026-06-18 13:40:42.220371+00	{"full": {"id": 11, "slug": "instagram-order-tool", "image": "/images/needs/cards/group-travel-cost-splitter.webp", "title": "سامانه مدیریت سفارش فروشگاه‌های کوچک", "status": "بدون راه‌حل", "category": "کسب‌وکار", "createdAt": "2026-05-10", "imageTone": "shop", "readyCount": 67, "description": "مدیریت سفارش، موجودی، پیامک وضعیت و گزارش فروش برای فروشگاه‌ها.", "supportCount": 296, "collectedAmount": 48400000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "instagram-order-tool", "title": "سامانه مدیریت سفارش فروشگاه‌های کوچک", "author": "کاربران رواج", "payers": 22, "testers": 67, "category": "کسب‌وکار", "followers": 363, "description": "مدیریت سفارش، موجودی، پیامک وضعیت و گزارش فروش برای فروشگاه‌ها.", "medianPrice": 163514, "supportCount": 296, "weeklyGrowth": 7}, "source": "static-seed"}	2026-06-18 13:40:42.220371+00	2026-06-18 13:40:42.220371+00	\N
8b29e73e-b2a4-441a-a45b-f7ad857654b5	\N	5c3be3fc-68ca-4516-8077-1c3b5255a567	\N	meal-planner-app	اپلیکیشن برنامه‌ریزی وعده‌های غذایی	پیشنهاد غذای هفتگی، لیست خرید و محاسبه هزینه مواد اولیه.	\N	\N	\N	launched	low	583	204	78	0	0	0	2026-06-18 13:40:42.233841+00	{"full": {"id": 12, "slug": "meal-planner-app", "image": "/images/needs/cards/local-services-price-compare.webp", "title": "اپلیکیشن برنامه‌ریزی وعده‌های غذایی", "status": "محصول مرتبط دارد", "category": "خانه و سبک زندگی", "createdAt": "2026-05-09", "imageTone": "city", "readyCount": 204, "description": "پیشنهاد غذای هفتگی، لیست خرید و محاسبه هزینه مواد اولیه.", "supportCount": 583, "collectedAmount": 78200000}, "detail": {"tag": "آماده ساخت", "rank": "نیاز ثبت‌شده در رواج", "slug": "meal-planner-app", "title": "اپلیکیشن برنامه‌ریزی وعده‌های غذایی", "author": "کاربران رواج", "payers": 68, "testers": 204, "category": "خانه و سبک زندگی", "followers": 787, "description": "پیشنهاد غذای هفتگی، لیست خرید و محاسبه هزینه مواد اولیه.", "medianPrice": 134134, "supportCount": 583, "weeklyGrowth": 13}, "source": "static-seed"}	2026-06-18 13:40:42.233841+00	2026-06-18 13:40:42.233841+00	\N
d1975f6f-00f9-41e1-bd6a-2d6e1e8ad845	\N	fba3c383-51ef-4528-b3ad-84a540891407	\N	social-media-analytics-dashboard	داشبورد ساده تحلیل شبکه‌های اجتماعی	نمایش رشد، بهترین پست‌ها و پیشنهاد زمان انتشار برای کسب‌وکارها.	\N	\N	\N	in_progress	low	472	121	67	0	0	0	2026-06-18 13:40:42.246456+00	{"full": {"id": 13, "slug": "social-media-analytics-dashboard", "image": "/images/needs/cards/smart-lost-item-tracker.webp", "title": "داشبورد ساده تحلیل شبکه‌های اجتماعی", "status": "در حال ساخت", "category": "ابزار دیجیتال", "createdAt": "2026-05-08", "imageTone": "city", "readyCount": 121, "description": "نمایش رشد، بهترین پست‌ها و پیشنهاد زمان انتشار برای کسب‌وکارها.", "supportCount": 472, "collectedAmount": 66800000}, "detail": {"tag": "در حال بررسی", "rank": "نیاز ثبت‌شده در رواج", "slug": "social-media-analytics-dashboard", "title": "داشبورد ساده تحلیل شبکه‌های اجتماعی", "author": "کاربران رواج", "payers": 40, "testers": 121, "category": "ابزار دیجیتال", "followers": 593, "description": "نمایش رشد، بهترین پست‌ها و پیشنهاد زمان انتشار برای کسب‌وکارها.", "medianPrice": 141525, "supportCount": 472, "weeklyGrowth": 10}, "source": "static-seed"}	2026-06-18 13:40:42.246456+00	2026-06-18 13:40:42.246456+00	\N
a3bd81ee-3550-4b63-9ae0-f86656ed091e	\N	21e8463b-d92b-4dfb-a7c5-208f48780c0b	\N	coworking-space-reservation	پلتفرم رزرو فضای کار اشتراکی	جستجو، مقایسه قیمت و رزرو میز یا اتاق جلسه در شهرهای مختلف.	\N	\N	\N	published	low	388	69	54	0	0	0	2026-06-18 13:40:42.256895+00	{"full": {"id": 14, "slug": "coworking-space-reservation", "image": "/images/needs/cards/local-business-booking-system.webp", "title": "پلتفرم رزرو فضای کار اشتراکی", "status": "بدون راه‌حل", "category": "وب‌سایت", "createdAt": "2026-05-07", "imageTone": "shop", "readyCount": 69, "description": "جستجو، مقایسه قیمت و رزرو میز یا اتاق جلسه در شهرهای مختلف.", "supportCount": 388, "collectedAmount": 54200000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "coworking-space-reservation", "title": "پلتفرم رزرو فضای کار اشتراکی", "author": "کاربران رواج", "payers": 23, "testers": 69, "category": "وب‌سایت", "followers": 457, "description": "جستجو، مقایسه قیمت و رزرو میز یا اتاق جلسه در شهرهای مختلف.", "medianPrice": 139691, "supportCount": 388, "weeklyGrowth": 9}, "source": "static-seed"}	2026-06-18 13:40:42.256895+00	2026-06-18 13:40:42.256895+00	\N
93d9e125-47d0-4f30-a4bb-bfc8922a6eca	\N	12db8b4b-6a8c-483e-af09-a2e4514ee972	\N	home-water-leak-alert-device	دستگاه کوچک هشدار نشتی آب خانه	سنسور ارزان برای تشخیص نشتی زیر سینک، ماشین لباسشویی و حمام.	\N	\N	\N	trending	low	753	176	139	0	0	0	2026-06-18 13:40:42.266086+00	{"full": {"id": 15, "hot": true, "slug": "home-water-leak-alert-device", "image": "/images/needs/cards/freelancer-online-invoice-tool.webp", "title": "دستگاه کوچک هشدار نشتی آب خانه", "status": "در حال ساخت", "category": "محصول فیزیکی", "createdAt": "2026-05-06", "imageTone": "key", "readyCount": 176, "description": "سنسور ارزان برای تشخیص نشتی زیر سینک، ماشین لباسشویی و حمام.", "supportCount": 753, "collectedAmount": 138900000}, "detail": {"tag": "نیاز فوری", "rank": "نیاز داغ در رواج", "slug": "home-water-leak-alert-device", "title": "دستگاه کوچک هشدار نشتی آب خانه", "author": "کاربران رواج", "payers": 59, "testers": 176, "category": "محصول فیزیکی", "followers": 929, "description": "سنسور ارزان برای تشخیص نشتی زیر سینک، ماشین لباسشویی و حمام.", "medianPrice": 184462, "supportCount": 753, "weeklyGrowth": 18}, "source": "static-seed"}	2026-06-18 13:40:42.266086+00	2026-06-18 13:40:42.266086+00	\N
a3807917-0805-45de-a2ac-6588a3179382	\N	5c3be3fc-68ca-4516-8077-1c3b5255a567	\N	home-chores-planner-app	اپلیکیشن ثبت و تقسیم کارهای خانه	تقسیم کارهای خانه بین اعضا، امتیازدهی و یادآوری کارهای تکراری.	\N	\N	\N	published	low	331	55	30	0	0	0	2026-06-18 13:40:42.274437+00	{"full": {"id": 16, "slug": "home-chores-planner-app", "image": "/images/needs/cards/subscription-manager-app.webp", "title": "اپلیکیشن ثبت و تقسیم کارهای خانه", "status": "بدون راه‌حل", "category": "خانه و سبک زندگی", "createdAt": "2026-05-05", "imageTone": "wallet", "readyCount": 55, "description": "تقسیم کارهای خانه بین اعضا، امتیازدهی و یادآوری کارهای تکراری.", "supportCount": 331, "collectedAmount": 29800000}, "detail": {"tag": "حل‌نشده", "rank": "نیاز ثبت‌شده در رواج", "slug": "home-chores-planner-app", "title": "اپلیکیشن ثبت و تقسیم کارهای خانه", "author": "کاربران رواج", "payers": 18, "testers": 55, "category": "خانه و سبک زندگی", "followers": 386, "description": "تقسیم کارهای خانه بین اعضا، امتیازدهی و یادآوری کارهای تکراری.", "medianPrice": 90030, "supportCount": 331, "weeklyGrowth": 7}, "source": "static-seed"}	2026-06-18 13:40:42.274437+00	2026-06-18 13:40:42.274437+00	\N
9051bebe-16c0-43bd-873c-2f9c0fe4a148	\N	fba3c383-51ef-4528-b3ad-84a540891407	\N	no-code-product-page-builder	ابزار ساخت صفحه معرفی محصول بدون کدنویسی	ساخت لندینگ پیج، فرم انتظار و اتصال به پرداخت با چند کلیک.	\N	\N	\N	launched	low	612	213	156	0	0	0	2026-06-18 13:40:42.290688+00	{"full": {"id": 17, "slug": "no-code-product-page-builder", "image": "/images/needs/cards/family-medicine-manager-app.webp", "title": "ابزار ساخت صفحه معرفی محصول بدون کدنویسی", "status": "محصول مرتبط دارد", "category": "ابزار دیجیتال", "createdAt": "2026-05-04", "imageTone": "invoice", "readyCount": 213, "description": "ساخت لندینگ پیج، فرم انتظار و اتصال به پرداخت با چند کلیک.", "supportCount": 612, "collectedAmount": 156300000}, "detail": {"tag": "آماده ساخت", "rank": "نیاز ثبت‌شده در رواج", "slug": "no-code-product-page-builder", "title": "ابزار ساخت صفحه معرفی محصول بدون کدنویسی", "author": "کاربران رواج", "payers": 71, "testers": 213, "category": "ابزار دیجیتال", "followers": 825, "description": "ساخت لندینگ پیج، فرم انتظار و اتصال به پرداخت با چند کلیک.", "medianPrice": 255392, "supportCount": 612, "weeklyGrowth": 14}, "source": "static-seed"}	2026-06-18 13:40:42.290688+00	2026-06-18 13:40:42.290688+00	\N
163bc95c-f90b-4859-9406-73474b29ec5d	\N	21e8463b-d92b-4dfb-a7c5-208f48780c0b	\N	local-private-tutor-finder	سامانه پیدا کردن مربی خصوصی محلی	جستجو و رزرو مربی آموزشی، ورزشی یا هنری نزدیک محل زندگی.	\N	\N	\N	in_progress	low	407	92	60	0	0	0	2026-06-18 13:40:42.301634+00	{"full": {"id": 18, "slug": "local-private-tutor-finder", "image": "/images/needs/cards/local-carpool-finder.webp", "title": "سامانه پیدا کردن مربی خصوصی محلی", "status": "در حال ساخت", "category": "وب‌سایت", "createdAt": "2026-05-03", "imageTone": "travel", "readyCount": 92, "description": "جستجو و رزرو مربی آموزشی، ورزشی یا هنری نزدیک محل زندگی.", "supportCount": 407, "collectedAmount": 60400000}, "detail": {"tag": "در حال بررسی", "rank": "نیاز ثبت‌شده در رواج", "slug": "local-private-tutor-finder", "title": "سامانه پیدا کردن مربی خصوصی محلی", "author": "کاربران رواج", "payers": 31, "testers": 92, "category": "وب‌سایت", "followers": 499, "description": "جستجو و رزرو مربی آموزشی، ورزشی یا هنری نزدیک محل زندگی.", "medianPrice": 148403, "supportCount": 407, "weeklyGrowth": 9}, "source": "static-seed"}	2026-06-18 13:40:42.301634+00	2026-06-18 13:40:42.301634+00	\N
\.


--
-- Data for Name: notification_templates; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notification_templates (id, key, channel, title, body, variables, is_active, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notifications (id, user_id, creator_id, title, body, link_url, channel, read_at, metadata, created_at) FROM stdin;
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payments (id, user_id, campaign_id, reward_id, product_id, title, description, amount, currency, status, method, provider, provider_authority, provider_reference_id, receipt_number, gateway_url, callback_payload, verified_at, failed_at, refunded_amount, ip_address, user_agent, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: product_edit_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.product_edit_requests (id, product_id, requested_by_user_id, status, old_snapshot, new_snapshot, risk_level, reviewed_by_admin_id, reason_internal, reason_public, reviewed_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: product_versions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.product_versions (id, product_id, version_number, snapshot, created_by_user_id, created_by_admin_id, reason, created_at) FROM stdin;
\.


--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.products (id, creator_id, category_id, slug, title, subtitle, summary, description, story, lifecycle, status, risk_level, payment_mode, price_amount, price_label, currency, inventory_status, city, shipping_scope, contact_method, external_contact_type, external_contact_value, external_payment_risk, warning_enabled, cover_media_id, published_at, paused_at, removed_at, view_count, reaction_count, save_count, follow_count, request_count, share_count, metadata, created_at, updated_at, deleted_at) FROM stdin;
8cd5685f-2c6a-48ff-9e50-481a166aaf6c	d5157832-e7f0-42e8-b48c-0da72ea7a944	8e5ca1fb-98f6-4519-beee-eb46e2e1b312	rezervyar	رزرویار	وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها	وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها	رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند. کاربران می‌توانند میز دلخواه خود را انتخاب کنند و بدون تماس تلفنی درخواست رزرو ثبت کنند.	\N	released	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.062589+00	\N	\N	0	50	0	20	0	0	{"card": {"id": 1, "name": "رزرویار", "rank": 1, "slug": "rezervyar", "type": "وب‌سایت", "image": "/images/products/rezervyar/rezervyar-analytics.png", "status": "فعال", "category": "غذا و رستوران", "subtitle": "وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها", "releasedAt": "۲۸ اردیبهشت ۱۴۰۳", "description": "رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند. کاربران می‌توانند میز دلخواه خود را انتخاب کنند و بدون تماس تلفنی درخواست رزرو ثبت کنند.", "supportCount": 1873, "todaySupport": 20, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "website", "name": "رزرویار", "slug": "rezervyar", "stats": {"rank": "7", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["محصول منتخب", "داغ امروز", "پاسخ‌گویی بالا"], "status": "active", "creator": {"bio": "سازنده ابزارهای ساده برای مدیریت رزرو و ارتباط بهتر رستوران‌ها با مشتریان.", "name": "تیم رزرویار", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "RZ", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://rezervyar.ir/demo", "gallery": [{"alt": "تحلیل‌ها و گزارش‌ها - تصویر 1", "src": "/images/products/rezervyar/rezervyar-analytics.png", "title": "تحلیل‌ها و گزارش‌ها"}, {"alt": "جریان رزرو آنلاین - تصویر 2", "src": "/images/products/rezervyar/rezervyar-booking-flow.png", "title": "جریان رزرو آنلاین"}, {"alt": "داشبورد مدیریت - تصویر 3", "src": "/images/products/rezervyar/rezervyar-dashboard.png", "title": "داشبورد مدیریت"}, {"alt": "نمای موبایل - تصویر 4", "src": "/images/products/rezervyar/rezervyar-mobile.png", "title": "نمای موبایل"}, {"alt": "اعلان‌ها و یادآوری‌ها - تصویر 5", "src": "/images/products/rezervyar/rezervyar-notifications.png", "title": "اعلان‌ها و یادآوری‌ها"}, {"alt": "جستجو و فیلتر رزرو - تصویر 6", "src": "/images/products/rezervyar/rezervyar-search.png", "title": "جستجو و فیلتر رزرو"}], "tagline": "وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه رزرویار", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "غذا و رستوران", "features": ["رزرو آنلاین میز بدون تماس تلفنی", "نمایش ظرفیت میزها و زمان‌های آزاد", "یادآوری خودکار رزرو برای مشتری", "داشبورد مدیریت درخواست‌ها برای رستوران"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۱۲ خرداد ۱۴۰۳", "description": "رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند. کاربران می‌توانند میز دلخواه خود را انتخاب کنند و بدون تماس تلفنی درخواست رزرو ثبت کنند.", "discussions": [{"id": "rezervyar-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "rezervyar-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "rezervyar-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://rezervyar.ir", "productInfo": [{"label": "نوع محصول", "value": "وب‌سایت / سرویس"}, {"label": "دسته‌بندی", "value": "غذا و رستوران"}, {"label": "وضعیت", "value": "فعال"}, {"label": "مدل دسترسی", "value": "رایگان برای کاربران / اشتراک برای کسب‌وکارها"}, {"label": "لینک رسمی", "value": "rezervyar.ir"}, {"label": "پلتفرم", "value": "وب"}, {"label": "زبان", "value": "فارسی"}, {"label": "معرفی در رواج", "value": "۲۸ اردیبهشت ۱۴۰۳"}, {"label": "آخرین آپدیت", "value": "۱۲ خرداد ۱۴۰۳"}], "subCategory": "وب‌سایت / سرویس", "suitableFor": ["کافه‌ها و رستوران‌ها", "صاحبان کسب‌وکارهای غذایی", "مشتریانی که رزرو سریع می‌خواهند"], "introducedAt": "۲۸ اردیبهشت ۱۴۰۳", "primaryCtaUrl": "https://rezervyar.ir", "primaryCtaLabel": "بازدید از وب‌سایت", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-violet-500 to-purple-600", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}], "secondaryCtaLabel": "مشاهده معرفی"}, "source": "static-seed"}	2026-06-18 13:40:42.062589+00	2026-06-18 13:40:42.062589+00	\N
e53454eb-62c4-4d1d-a183-b9d8cc56cfb8	d5157832-e7f0-42e8-b48c-0da72ea7a944	1a8878b4-93eb-4b4a-8940-eceea8306efb	safar-kharj	سفرخرج	اپلیکیشن مدیریت هزینه سفر گروهی و شخصی	اپلیکیشن مدیریت هزینه سفر گروهی و شخصی	سفرخرج کمک می‌کند هزینه‌های سفر را بین اعضای گروه تقسیم کنید، پرداخت‌ها را ببینید و بدانید هر نفر چقدر باید پرداخت کند یا دریافت کند.	\N	beta	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.069982+00	\N	\N	0	150	0	100	0	0	{"card": {"id": 2, "name": "سفرخرج", "rank": 2, "slug": "safar-kharj", "type": "اپلیکیشن", "image": "/images/products/safar-kharj/1.svg", "status": "بتا", "category": "سفر و سبک زندگی", "subtitle": "اپلیکیشن مدیریت هزینه سفر گروهی و شخصی", "releasedAt": "۵ خرداد ۱۴۰۳", "description": "سفرخرج کمک می‌کند هزینه‌های سفر را بین اعضای گروه تقسیم کنید، پرداخت‌ها را ببینید و بدانید هر نفر چقدر باید پرداخت کند یا دریافت کند.", "supportCount": 1873, "todaySupport": 24, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "app", "name": "سفرخرج", "slug": "safar-kharj", "stats": {"rank": "12", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["بتای فعال", "محبوب کاربران سفر", "بازخوردپذیر"], "status": "beta", "creator": {"bio": "تیمی کوچک برای ساخت ابزارهای سبک سفر و مدیریت هزینه‌های روزمره.", "name": "تیم سفرخرج", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "SK", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/safar-kharj/demo", "gallery": [{"alt": "اسکرین‌شات اپ - تصویر 1", "src": "/images/products/safar-kharj/1.svg", "title": "اسکرین‌شات اپ"}, {"alt": "تقسیم هزینه - تصویر 2", "src": "/images/products/safar-kharj/2.svg", "title": "تقسیم هزینه"}, {"alt": "گزارش سفر - تصویر 3", "src": "/images/products/safar-kharj/3.svg", "title": "گزارش سفر"}], "tagline": "اپلیکیشن مدیریت هزینه سفر گروهی و شخصی", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه سفرخرج", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "سفر و سبک زندگی", "features": ["ثبت هزینه با چند لمس", "تقسیم خودکار بین اعضای سفر", "خروجی ساده برای تسویه حساب", "نمایش بدهکاری و طلبکاری هر نفر"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۲۱ خرداد ۱۴۰۳", "description": "سفرخرج کمک می‌کند هزینه‌های سفر را بین اعضای گروه تقسیم کنید، پرداخت‌ها را ببینید و بدانید هر نفر چقدر باید پرداخت کند یا دریافت کند.", "discussions": [{"id": "safar-kharj-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "safar-kharj-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "safar-kharj-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/safar-kharj", "productInfo": [{"label": "نوع محصول", "value": "اپلیکیشن موبایل"}, {"label": "دسته‌بندی", "value": "سفر و سبک زندگی"}, {"label": "وضعیت", "value": "بتا"}, {"label": "پلتفرم", "value": "Android / iOS"}, {"label": "نسخه", "value": "0.9.2"}, {"label": "مدل دسترسی", "value": "فریمیوم"}, {"label": "لینک رسمی", "value": "example.com/safar-kharj"}, {"label": "آخرین آپدیت", "value": "۲۱ خرداد ۱۴۰۳"}], "subCategory": "اپلیکیشن موبایل", "suitableFor": ["گروه‌های سفر", "خانواده‌ها", "دوستان و هم‌سفرها"], "introducedAt": "۵ خرداد ۱۴۰۳", "primaryCtaUrl": "https://example.com/safar-kharj", "primaryCtaLabel": "مشاهده / نصب اپلیکیشن", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-sky-500 to-indigo-600", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.069982+00	2026-06-18 13:40:42.069982+00	\N
ea6590c8-229f-438c-b6f4-466b3f9f64cd	d5157832-e7f0-42e8-b48c-0da72ea7a944	b390980e-a3c9-44d8-9c1b-a9746db72848	modiryar	مدیریار	SaaS ساده برای مدیریت کارها، مشتریان و تیم‌های کوچک	SaaS ساده برای مدیریت کارها، مشتریان و تیم‌های کوچک	مدیریار یک پنل تحت وب برای تیم‌های کوچک است که پیگیری کارها، مشتریان، وضعیت پروژه و یادآوری‌ها را در یک داشبورد ساده جمع می‌کند.	\N	released	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.078486+00	\N	\N	0	250	0	180	0	0	{"card": {"id": 3, "name": "مدیریار", "rank": 3, "slug": "modiryar", "type": "ابزار دیجیتال", "image": "/images/products/modiryar/1.svg", "status": "فعال", "category": "ابزار کسب‌وکار", "subtitle": "SaaS ساده برای مدیریت کارها، مشتریان و تیم‌های کوچک", "releasedAt": "۱۸ اردیبهشت ۱۴۰۳", "description": "مدیریار یک پنل تحت وب برای تیم‌های کوچک است که پیگیری کارها، مشتریان، وضعیت پروژه و یادآوری‌ها را در یک داشبورد ساده جمع می‌کند.", "supportCount": 1873, "todaySupport": 28, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "saas", "name": "مدیریار", "slug": "modiryar", "stats": {"rank": "5", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["ابزار منتخب", "مناسب تیم‌ها", "آپدیت منظم"], "status": "active", "creator": {"bio": "سازنده ابزارهای مدیریتی سبک برای کسب‌وکارهای کوچک.", "name": "تیم مدیریار", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "MY", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/modiryar/demo", "gallery": [{"alt": "پنل مدیریتی - تصویر 1", "src": "/images/products/modiryar/1.svg", "title": "پنل مدیریتی"}, {"alt": "نمای کارها - تصویر 2", "src": "/images/products/modiryar/2.svg", "title": "نمای کارها"}, {"alt": "گزارش تیم - تصویر 3", "src": "/images/products/modiryar/3.svg", "title": "گزارش تیم"}], "tagline": "SaaS ساده برای مدیریت کارها، مشتریان و تیم‌های کوچک", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه مدیریار", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "ابزار کسب‌وکار", "features": ["داشبورد کارها", "مدیریت مشتریان", "یادآوری فعالیت‌ها", "گزارش پیشرفت پروژه"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۱۷ خرداد ۱۴۰۳", "description": "مدیریار یک پنل تحت وب برای تیم‌های کوچک است که پیگیری کارها، مشتریان، وضعیت پروژه و یادآوری‌ها را در یک داشبورد ساده جمع می‌کند.", "discussions": [{"id": "modiryar-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "modiryar-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "modiryar-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/modiryar", "productInfo": [{"label": "نوع محصول", "value": "SaaS / ابزار تحت وب"}, {"label": "دسته‌بندی", "value": "ابزار کسب‌وکار"}, {"label": "وضعیت", "value": "فعال"}, {"label": "مدل قیمت‌گذاری", "value": "پلن رایگان + اشتراک ماهانه"}, {"label": "پلتفرم", "value": "وب"}, {"label": "لینک رسمی", "value": "example.com/modiryar"}, {"label": "آخرین آپدیت", "value": "۱۷ خرداد ۱۴۰۳"}], "subCategory": "SaaS / ابزار تحت وب", "suitableFor": ["تیم‌های کوچک", "فریلنسرها", "کسب‌وکارهای خدماتی"], "introducedAt": "۱۸ اردیبهشت ۱۴۰۳", "primaryCtaUrl": "https://example.com/modiryar/demo", "primaryCtaLabel": "مشاهده دمو", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-cyan-500 to-blue-600", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.078486+00	2026-06-18 13:40:42.078486+00	\N
ff1f8329-d993-44ef-8089-2ebbe2fa17d5	d5157832-e7f0-42e8-b48c-0da72ea7a944	9002ffaf-be9d-41a5-a932-319872bab165	hooshyar-foroosh	هوش‌یار فروش	ابزار هوش مصنوعی برای تولید پاسخ فروش و پیگیری مشتری	ابزار هوش مصنوعی برای تولید پاسخ فروش و پیگیری مشتری	هوش‌یار فروش با گرفتن توضیح محصول و نیاز مشتری، متن پیشنهادی برای پاسخ، پیگیری و معرفی محصول تولید می‌کند.	\N	beta	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.095476+00	\N	\N	0	350	0	260	0	0	{"card": {"id": 4, "name": "هوش‌یار فروش", "rank": 4, "slug": "hooshyar-foroosh", "type": "ابزار دیجیتال", "image": "/images/products/hooshyar-foroosh/1.svg", "status": "بتا", "category": "فروش و بازاریابی", "subtitle": "ابزار هوش مصنوعی برای تولید پاسخ فروش و پیگیری مشتری", "releasedAt": "۲۲ خرداد ۱۴۰۳", "description": "هوش‌یار فروش با گرفتن توضیح محصول و نیاز مشتری، متن پیشنهادی برای پاسخ، پیگیری و معرفی محصول تولید می‌کند.", "supportCount": 1873, "todaySupport": 32, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "ai", "name": "هوش‌یار فروش", "slug": "hooshyar-foroosh", "stats": {"rank": "15", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["بتای جذاب", "محصول AI", "نیازمند بازخورد"], "status": "beta", "creator": {"bio": "سازنده ابزارهای هوش مصنوعی برای تیم‌های کوچک فروش و پشتیبانی.", "name": "تیم هوش‌یار", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "AI", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/hooshyar-foroosh/demo", "gallery": [{"alt": "نمونه خروجی - تصویر 1", "src": "/images/products/hooshyar-foroosh/1.svg", "title": "نمونه خروجی"}, {"alt": "فرم ورودی - تصویر 2", "src": "/images/products/hooshyar-foroosh/2.svg", "title": "فرم ورودی"}, {"alt": "تحلیل پیام - تصویر 3", "src": "/images/products/hooshyar-foroosh/3.svg", "title": "تحلیل پیام"}], "tagline": "ابزار هوش مصنوعی برای تولید پاسخ فروش و پیگیری مشتری", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه هوش‌یار فروش", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "فروش و بازاریابی", "features": ["تولید پاسخ فروش", "پیشنهاد پیام پیگیری", "خلاصه نیاز مشتری", "شخصی‌سازی لحن پیام"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۲۵ خرداد ۱۴۰۳", "description": "هوش‌یار فروش با گرفتن توضیح محصول و نیاز مشتری، متن پیشنهادی برای پاسخ، پیگیری و معرفی محصول تولید می‌کند.", "discussions": [{"id": "hooshyar-foroosh-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "hooshyar-foroosh-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "hooshyar-foroosh-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/hooshyar-foroosh", "productInfo": [{"label": "نوع محصول", "value": "ابزار هوش مصنوعی"}, {"label": "دسته‌بندی", "value": "فروش و بازاریابی"}, {"label": "وضعیت", "value": "بتا"}, {"label": "ورودی", "value": "توضیح محصول و پیام مشتری"}, {"label": "خروجی", "value": "پاسخ پیشنهادی و متن پیگیری"}, {"label": "مدل دسترسی", "value": "تست رایگان محدود"}, {"label": "لینک رسمی", "value": "example.com/hooshyar-foroosh"}], "subCategory": "ابزار هوش مصنوعی", "suitableFor": ["تیم‌های فروش", "فروشگاه‌های آنلاین", "کسب‌وکارهای خدماتی"], "introducedAt": "۲۲ خرداد ۱۴۰۳", "primaryCtaUrl": "https://example.com/hooshyar-foroosh/demo", "primaryCtaLabel": "تست ابزار", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-fuchsia-500 to-violet-600", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.095476+00	2026-06-18 13:40:42.095476+00	\N
40c016a1-5969-4d4f-80fe-eed72f612a5d	d5157832-e7f0-42e8-b48c-0da72ea7a944	e6b6e4fe-a312-45fa-94ff-6aa01ee3c7ee	factorino	فاکتورینو	وب‌سایت ساخت فاکتور سریع برای فریلنسرها و کسب‌وکارهای کوچک	وب‌سایت ساخت فاکتور سریع برای فریلنسرها و کسب‌وکارهای کوچک	فاکتورینو به کاربر اجازه می‌دهد فاکتور ساده بسازد، آیتم‌ها را وارد کند و خروجی PDF آماده ارسال دریافت کند.	\N	released	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.105011+00	\N	\N	0	450	0	340	0	0	{"card": {"id": 5, "name": "فاکتورینو", "rank": 5, "slug": "factorino", "type": "وب‌سایت", "image": "/images/products/factorino/1.svg", "status": "فعال", "category": "فریلنسری و کسب‌وکار", "subtitle": "وب‌سایت ساخت فاکتور سریع برای فریلنسرها و کسب‌وکارهای کوچک", "releasedAt": "۱۰ خرداد ۱۴۰۳", "description": "فاکتورینو به کاربر اجازه می‌دهد فاکتور ساده بسازد، آیتم‌ها را وارد کند و خروجی PDF آماده ارسال دریافت کند.", "supportCount": 1873, "todaySupport": 36, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "website", "name": "فاکتورینو", "slug": "factorino", "stats": {"rank": "9", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["کاربردی", "ساده و سریع", "مناسب فریلنسرها"], "status": "active", "creator": {"bio": "تیمی برای ساده‌سازی کارهای مالی روزمره فریلنسرها.", "name": "تیم فاکتورینو", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "FI", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/factorino/demo", "gallery": [{"alt": "ساخت فاکتور - تصویر 1", "src": "/images/products/factorino/1.svg", "title": "ساخت فاکتور"}, {"alt": "خروجی PDF - تصویر 2", "src": "/images/products/factorino/2.svg", "title": "خروجی PDF"}, {"alt": "پنل ساده - تصویر 3", "src": "/images/products/factorino/3.svg", "title": "پنل ساده"}], "tagline": "وب‌سایت ساخت فاکتور سریع برای فریلنسرها و کسب‌وکارهای کوچک", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه فاکتورینو", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "فریلنسری و کسب‌وکار", "features": ["ساخت سریع فاکتور", "خروجی PDF", "قالب فارسی", "ذخیره اطلاعات مشتری"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۲۰ خرداد ۱۴۰۳", "description": "فاکتورینو به کاربر اجازه می‌دهد فاکتور ساده بسازد، آیتم‌ها را وارد کند و خروجی PDF آماده ارسال دریافت کند.", "discussions": [{"id": "factorino-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "factorino-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "factorino-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/factorino", "productInfo": [{"label": "نوع محصول", "value": "وب‌سایت ابزار مالی"}, {"label": "دسته‌بندی", "value": "فریلنسری و کسب‌وکار"}, {"label": "وضعیت", "value": "فعال"}, {"label": "مدل دسترسی", "value": "رایگان / پولی"}, {"label": "خروجی", "value": "PDF"}, {"label": "لینک رسمی", "value": "example.com/factorino"}], "subCategory": "وب‌سایت ابزار مالی", "suitableFor": ["فریلنسرها", "مشاورها", "کسب‌وکارهای کوچک"], "introducedAt": "۱۰ خرداد ۱۴۰۳", "primaryCtaUrl": "https://example.com/factorino", "primaryCtaLabel": "بازدید از وب‌سایت", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-emerald-500 to-lime-600", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.105011+00	2026-06-18 13:40:42.105011+00	\N
7413679b-838b-4758-a861-6c21c1e72d06	d5157832-e7f0-42e8-b48c-0da72ea7a944	5c3be3fc-68ca-4516-8077-1c3b5255a567	luman-desk-lamp	چراغ مطالعه لومان	چراغ مطالعه فیزیکی با نور قابل تنظیم برای میز کار	چراغ مطالعه فیزیکی با نور قابل تنظیم برای میز کار	لومان یک چراغ مطالعه مینیمال برای میز کار است که نور گرم و سرد، پایه قابل تنظیم و طراحی سبک دارد.	\N	released	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.112873+00	\N	\N	0	550	0	420	0	0	{"card": {"id": 6, "name": "چراغ مطالعه لومان", "rank": 6, "slug": "luman-desk-lamp", "type": "محصول فیزیکی", "image": "/images/products/luman-desk-lamp/1.svg", "status": "آماده استفاده", "category": "خانه و سبک زندگی", "subtitle": "چراغ مطالعه فیزیکی با نور قابل تنظیم برای میز کار", "releasedAt": "۲ خرداد ۱۴۰۳", "description": "لومان یک چراغ مطالعه مینیمال برای میز کار است که نور گرم و سرد، پایه قابل تنظیم و طراحی سبک دارد.", "supportCount": 1873, "todaySupport": 40, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "physical", "name": "چراغ مطالعه لومان", "slug": "luman-desk-lamp", "stats": {"rank": "18", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["تصاویر واقعی", "آماده فروش", "ارسال سریع"], "status": "ready", "creator": {"bio": "تولیدکننده محصولات مینیمال برای میز کار و فضای خانه.", "name": "کارگاه لومان", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "LU", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/luman-desk-lamp/details", "gallery": [{"alt": "عکس واقعی محصول - تصویر 1", "src": "/images/products/luman-desk-lamp/1.svg", "title": "عکس واقعی محصول"}, {"alt": "زاویه کنار - تصویر 2", "src": "/images/products/luman-desk-lamp/2.svg", "title": "زاویه کنار"}, {"alt": "استفاده روی میز - تصویر 3", "src": "/images/products/luman-desk-lamp/3.svg", "title": "استفاده روی میز"}], "tagline": "چراغ مطالعه فیزیکی با نور قابل تنظیم برای میز کار", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه چراغ مطالعه لومان", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "خانه و سبک زندگی", "features": ["نور قابل تنظیم", "پایه سبک", "مصرف کم", "طراحی مینیمال"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۱۶ خرداد ۱۴۰۳", "description": "لومان یک چراغ مطالعه مینیمال برای میز کار است که نور گرم و سرد، پایه قابل تنظیم و طراحی سبک دارد.", "discussions": [{"id": "luman-desk-lamp-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "luman-desk-lamp-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "luman-desk-lamp-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/luman-desk-lamp", "productInfo": [{"label": "نوع محصول", "value": "محصول فیزیکی"}, {"label": "دسته‌بندی", "value": "خانه و سبک زندگی"}, {"label": "وضعیت", "value": "آماده فروش"}, {"label": "قیمت", "value": "۱,۲۹۰,۰۰۰ تومان"}, {"label": "موجودی", "value": "محدود"}, {"label": "شهر ارسال", "value": "تهران"}, {"label": "زمان ارسال", "value": "۲ تا ۴ روز کاری"}, {"label": "ضمانت / مرجوعی", "value": "۷ روز ضمانت سلامت"}, {"label": "لینک رسمی", "value": "example.com/luman-desk-lamp"}], "subCategory": "محصول فیزیکی", "suitableFor": ["میز کار", "دانشجوها", "اتاق مطالعه"], "introducedAt": "۲ خرداد ۱۴۰۳", "primaryCtaUrl": "https://example.com/luman-desk-lamp", "primaryCtaLabel": "مشاهده جزئیات خرید", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-amber-400 to-orange-500", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.112873+00	2026-06-18 13:40:42.112873+00	\N
6a0981ee-08c2-49e8-9c66-3837a34bb31e	d5157832-e7f0-42e8-b48c-0da72ea7a944	08488293-391e-4531-b30d-e2fac2c26ea9	minimal-leather-bag	کیف چرمی مینیمال	کیف دست‌ساز چرمی برای استفاده روزمره و هدیه	کیف دست‌ساز چرمی برای استفاده روزمره و هدیه	کیف چرمی مینیمال با طراحی ساده، دوخت دستی و امکان انتخاب رنگ برای سفارش شخصی‌سازی‌شده عرضه می‌شود.	\N	waiting_launch	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.119044+00	\N	\N	0	650	0	500	0	0	{"card": {"id": 7, "name": "کیف چرمی مینیمال", "rank": 7, "slug": "minimal-leather-bag", "type": "محصول فیزیکی", "image": "/images/products/minimal-leather-bag/1.svg", "status": "آماده فروش", "category": "مد و اکسسوری", "subtitle": "کیف دست‌ساز چرمی برای استفاده روزمره و هدیه", "releasedAt": "۸ خرداد ۱۴۰۳", "description": "کیف چرمی مینیمال با طراحی ساده، دوخت دستی و امکان انتخاب رنگ برای سفارش شخصی‌سازی‌شده عرضه می‌شود.", "supportCount": 1873, "todaySupport": 44, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "physical", "name": "کیف چرمی مینیمال", "slug": "minimal-leather-bag", "stats": {"rank": "23", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["دست‌ساز", "پیش‌فروش", "قابل شخصی‌سازی"], "status": "preorder", "creator": {"bio": "طراح و تولیدکننده محصولات چرمی دست‌ساز با تیراژ محدود.", "name": "استودیو چرم مینیمال", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "LB", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/minimal-leather-bag/preorder", "gallery": [{"alt": "نمای اصلی - تصویر 1", "src": "/images/products/minimal-leather-bag/1.svg", "title": "نمای اصلی"}, {"alt": "جزئیات دوخت - تصویر 2", "src": "/images/products/minimal-leather-bag/2.svg", "title": "جزئیات دوخت"}, {"alt": "رنگ‌بندی - تصویر 3", "src": "/images/products/minimal-leather-bag/3.svg", "title": "رنگ‌بندی"}], "tagline": "کیف دست‌ساز چرمی برای استفاده روزمره و هدیه", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه کیف چرمی مینیمال", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "مد و اکسسوری", "features": ["چرم طبیعی", "دوخت دستی", "رنگ‌بندی محدود", "امکان حک نام"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۱۹ خرداد ۱۴۰۳", "description": "کیف چرمی مینیمال با طراحی ساده، دوخت دستی و امکان انتخاب رنگ برای سفارش شخصی‌سازی‌شده عرضه می‌شود.", "discussions": [{"id": "minimal-leather-bag-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "minimal-leather-bag-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "minimal-leather-bag-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/minimal-leather-bag", "productInfo": [{"label": "نوع محصول", "value": "محصول فیزیکی / دست‌ساز"}, {"label": "دسته‌بندی", "value": "مد و اکسسوری"}, {"label": "وضعیت", "value": "پیش‌فروش"}, {"label": "قیمت یا بازه قیمت", "value": "۲ تا ۲.۸ میلیون تومان"}, {"label": "موجودی", "value": "تولید سفارشی"}, {"label": "شهر ارسال", "value": "اصفهان"}, {"label": "زمان ارسال", "value": "۷ تا ۱۰ روز کاری"}, {"label": "رنگ / سایز", "value": "مشکی، قهوه‌ای، عسلی"}, {"label": "لینک رسمی", "value": "example.com/minimal-leather-bag"}], "subCategory": "محصول دست‌ساز", "suitableFor": ["هدیه", "استفاده روزمره", "دوست‌داران محصولات دست‌ساز"], "introducedAt": "۸ خرداد ۱۴۰۳", "primaryCtaUrl": "https://example.com/minimal-leather-bag/preorder", "primaryCtaLabel": "مشاهده شرایط پیش‌فروش", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-stone-500 to-amber-700", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.119044+00	2026-06-18 13:40:42.119044+00	\N
5f0a112f-6289-4b03-9756-7c76cc8518d3	d5157832-e7f0-42e8-b48c-0da72ea7a944	99614d66-d725-41c3-98d2-45996484855c	smart-key-finder	کلیدیاب هوشمند	گجت کوچک برای پیدا کردن کلید، کیف و وسایل روزمره	گجت کوچک برای پیدا کردن کلید، کیف و وسایل روزمره	کلیدیاب هوشمند با اتصال به موبایل، مکان تقریبی وسایل را نشان می‌دهد و با صدای هشدار کمک می‌کند وسیله گم‌شده را سریع‌تر پیدا کنید.	\N	released	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.125222+00	\N	\N	0	750	0	580	0	0	{"card": {"id": 8, "name": "کلیدیاب هوشمند", "rank": 8, "slug": "smart-key-finder", "type": "محصول فیزیکی", "image": "/images/products/smart-key-finder/1.svg", "status": "آماده استفاده", "category": "گجت و ابزار روزمره", "subtitle": "گجت کوچک برای پیدا کردن کلید، کیف و وسایل روزمره", "releasedAt": "۱۵ خرداد ۱۴۰۳", "description": "کلیدیاب هوشمند با اتصال به موبایل، مکان تقریبی وسایل را نشان می‌دهد و با صدای هشدار کمک می‌کند وسیله گم‌شده را سریع‌تر پیدا کنید.", "supportCount": 1873, "todaySupport": 48, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "physical", "name": "کلیدیاب هوشمند", "slug": "smart-key-finder", "stats": {"rank": "31", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["گجت کاربردی", "آماده فروش", "سازگار با موبایل"], "status": "ready", "creator": {"bio": "تیم طراحی گجت‌های کوچک برای کاربردهای روزمره.", "name": "تیم گجتینو", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "KF", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/smart-key-finder/video", "gallery": [{"alt": "نمای محصول - تصویر 1", "src": "/images/products/smart-key-finder/1.svg", "title": "نمای محصول"}, {"alt": "اتصال به موبایل - تصویر 2", "src": "/images/products/smart-key-finder/2.svg", "title": "اتصال به موبایل"}, {"alt": "کاربرد روزمره - تصویر 3", "src": "/images/products/smart-key-finder/3.svg", "title": "کاربرد روزمره"}], "tagline": "گجت کوچک برای پیدا کردن کلید، کیف و وسایل روزمره", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه کلیدیاب هوشمند", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "گجت و ابزار روزمره", "features": ["هشدار صوتی", "اتصال بلوتوث", "باتری قابل تعویض", "اپلیکیشن همراه"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۲۷ خرداد ۱۴۰۳", "description": "کلیدیاب هوشمند با اتصال به موبایل، مکان تقریبی وسایل را نشان می‌دهد و با صدای هشدار کمک می‌کند وسیله گم‌شده را سریع‌تر پیدا کنید.", "discussions": [{"id": "smart-key-finder-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "smart-key-finder-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "smart-key-finder-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/smart-key-finder", "productInfo": [{"label": "نوع محصول", "value": "گجت فیزیکی"}, {"label": "دسته‌بندی", "value": "گجت و ابزار روزمره"}, {"label": "وضعیت", "value": "آماده فروش"}, {"label": "موجودی", "value": "موجود"}, {"label": "سازگاری", "value": "Android / iOS"}, {"label": "زمان ارسال", "value": "۳ تا ۵ روز کاری"}, {"label": "ضمانت", "value": "ضمانت سلامت کالا"}, {"label": "لینک رسمی", "value": "example.com/smart-key-finder"}], "subCategory": "گجت فیزیکی", "suitableFor": ["افراد پرمشغله", "مسافران", "کاربران موبایل"], "introducedAt": "۱۵ خرداد ۱۴۰۳", "primaryCtaUrl": "https://example.com/smart-key-finder", "primaryCtaLabel": "مشاهده جزئیات خرید", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-indigo-500 to-slate-700", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.125222+00	2026-06-18 13:40:42.125222+00	\N
f14f6e22-7bdc-4146-8fd0-41e518863d7b	d5157832-e7f0-42e8-b48c-0da72ea7a944	d72805fd-caec-4aa0-8299-42f48f642a11	desk-decor-pack	پک دکور میز کار	پک فیزیکی مینیمال برای مرتب‌سازی و زیباسازی میز کار	پک فیزیکی مینیمال برای مرتب‌سازی و زیباسازی میز کار	این پک شامل پایه یادداشت، نگهدارنده کابل، استند کوچک و چند آیتم دکور سبک برای میز کار است.	\N	out_of_stock	published	low	outside_ravaj	\N	\N	IRR	\N	\N	\N	\N	\N	\N	low	f	\N	2026-06-18 13:40:42.13114+00	\N	\N	0	850	0	660	0	0	{"card": {"id": 9, "name": "پک دکور میز کار", "rank": 9, "slug": "desk-decor-pack", "type": "محصول فیزیکی", "image": "/images/products/desk-decor-pack/1.svg", "status": "در حال ساخت", "category": "خانه و محل کار", "subtitle": "پک فیزیکی مینیمال برای مرتب‌سازی و زیباسازی میز کار", "releasedAt": "۲۰ اردیبهشت ۱۴۰۳", "description": "این پک شامل پایه یادداشت، نگهدارنده کابل، استند کوچک و چند آیتم دکور سبک برای میز کار است.", "supportCount": 1873, "todaySupport": 52, "followerCount": 986, "imageFallback": "linear-gradient(135deg, #7C3AED 0%, #9F67FF 48%, #D8C4FF 100%)", "discussionCount": 42}, "full": {"kind": "physical", "name": "پک دکور میز کار", "slug": "desk-decor-pack", "stats": {"rank": "40", "followers": "986", "supporters": "1,873", "discussions": "42"}, "badges": ["محبوب", "ناموجود", "در انتظار شارژ"], "status": "out-of-stock", "creator": {"bio": "سازنده محصولات ساده برای نظم و زیبایی فضای کار.", "name": "استودیو میزکار", "rating": "4.8", "products": "3", "followers": "2.4 هزار", "avatarText": "DP", "responseRate": "96%", "responseTime": "2 ساعت"}, "demoUrl": "https://example.com/desk-decor-pack/gallery", "gallery": [{"alt": "چیدمان روی میز - تصویر 1", "src": "/images/products/desk-decor-pack/1.svg", "title": "چیدمان روی میز"}, {"alt": "محتویات بسته - تصویر 2", "src": "/images/products/desk-decor-pack/2.svg", "title": "محتویات بسته"}, {"alt": "رنگ‌بندی - تصویر 3", "src": "/images/products/desk-decor-pack/3.svg", "title": "رنگ‌بندی"}], "tagline": "پک فیزیکی مینیمال برای مرتب‌سازی و زیباسازی میز کار", "updates": [{"date": "۱۲ خرداد ۱۴۰۳", "type": "بهبود صفحه", "title": "به‌روزرسانی صفحه پک دکور میز کار", "description": "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد."}, {"date": "۴ خرداد ۱۴۰۳", "type": "اعتمادسازی", "title": "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار", "description": "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود."}], "category": "خانه و محل کار", "features": ["چیدمان آماده میز", "اقلام سبک و کاربردی", "رنگ‌بندی خنثی", "مناسب هدیه"], "reactions": [{"key": "interesting", "icon": "😍", "count": "2431", "label": "جالبه"}, {"key": "use", "icon": "👍", "count": "1336", "label": "استفاده می‌کنم"}, {"key": "buy", "icon": "🛒", "count": "893", "label": "می‌خرم"}, {"key": "later", "icon": "⏱", "count": "762", "label": "بعداً بررسی می‌کنم"}, {"key": "more", "icon": "ℹ️", "count": "564", "label": "اطلاعات بیشتری می‌خوام"}], "lastUpdate": "۱ خرداد ۱۴۰۳", "description": "این پک شامل پایه یادداشت، نگهدارنده کابل، استند کوچک و چند آیتم دکور سبک برای میز کار است.", "discussions": [{"id": "desk-decor-pack-q1", "role": "کاربر", "tags": ["سوال"], "time": "۲ ساعت پیش", "user": "سارا محمدی", "likes": 12, "answer": "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.", "question": "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟"}, {"id": "desk-decor-pack-exp1", "role": "کاربر رواج", "tags": ["تجربه استفاده"], "time": "دیروز", "user": "علی رضایی", "likes": 8, "question": "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند."}, {"id": "desk-decor-pack-support1", "role": "سازنده", "tags": ["پشتیبانی"], "time": "۳ روز پیش", "user": "تیم سازنده", "likes": 5, "question": "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید."}], "officialUrl": "https://example.com/desk-decor-pack", "productInfo": [{"label": "نوع محصول", "value": "محصول فیزیکی"}, {"label": "دسته‌بندی", "value": "خانه و محل کار"}, {"label": "وضعیت", "value": "ناموجود"}, {"label": "محتویات بسته", "value": "۴ آیتم کاربردی"}, {"label": "شهر ارسال", "value": "تهران"}, {"label": "زمان شارژ", "value": "نامشخص"}, {"label": "لینک رسمی", "value": "example.com/desk-decor-pack"}], "subCategory": "پک فیزیکی", "suitableFor": ["میز کار خانگی", "کارمندان", "هدیه سازمانی"], "introducedAt": "۲۰ اردیبهشت ۱۴۰۳", "primaryCtaUrl": "https://example.com/desk-decor-pack/notify", "primaryCtaLabel": "خبرم کن وقتی موجود شد", "similarProducts": [{"name": "نمونه مشابه ۱", "accent": "from-slate-500 to-zinc-700", "rating": "4.6", "tagline": "محصولی مرتبط برای مقایسه سریع"}, {"name": "نمونه مشابه ۲", "accent": "from-emerald-500 to-teal-600", "rating": "4.4", "tagline": "گزینه‌ای هم‌دسته برای کاربران رواج"}, {"name": "نمونه مشابه ۳", "accent": "from-orange-400 to-rose-500", "rating": "4.3", "tagline": "محصولی با کاربرد نزدیک"}]}, "source": "static-seed"}	2026-06-18 13:40:42.13114+00	2026-06-18 13:40:42.13114+00	\N
\.


--
-- Data for Name: promotion_redemptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.promotion_redemptions (id, promotion_id, user_id, payment_id, discount_amount, redeemed_at) FROM stdin;
\.


--
-- Data for Name: promotions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.promotions (id, slug, title, description, code, discount_type, discount_value, max_discount_amount, min_order_amount, capacity, usage_count, per_user_limit, target_entity_type, target_entity_id, status, starts_at, ends_at, created_by_admin_id, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: refunds; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.refunds (id, payment_id, requested_by_user_id, requested_by_admin_id, amount, reason, status, decision_reason_internal, decision_reason_public, decided_by_admin_id, decided_at, done_at, provider_refund_id, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: review_queue_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.review_queue_items (id, queue_type, entity_type, entity_id, status, priority, risk_level, assigned_admin_id, assigned_team, due_at, locked_by_admin_id, locked_until, last_action_at, resolved_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: risk_flags; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.risk_flags (id, entity_type, entity_id, risk_level, flag_type, description, status, created_by_admin_id, resolved_by_admin_id, resolved_at, created_at) FROM stdin;
\.


--
-- Data for Name: saved_views; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.saved_views (id, admin_id, module, title, filters, columns, is_shared, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: sensitive_view_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sensitive_view_logs (id, admin_id, entity_type, entity_id, field_group, reason, ip_address, user_agent, created_at) FROM stdin;
\.


--
-- Data for Name: settlements; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.settlements (id, creator_id, campaign_id, milestone_id, bank_account_id, gross_amount, fee_amount, refund_reserve_amount, payable_amount, status, approved_by_admin_id, paid_by_admin_id, approved_at, paid_at, payment_tracking_number, pause_reason, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: share_links; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.share_links (id, user_id, entity_type, entity_id, code, channel, click_count, conversion_count, created_at) FROM stdin;
\.


--
-- Data for Name: system_settings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.system_settings (key, value, is_sensitive, updated_by_admin_id, updated_at) FROM stdin;
\.


--
-- Data for Name: tag_assignments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tag_assignments (id, tag_id, entity_type, entity_id, assigned_by_admin_id, reason, starts_at, ends_at, created_at) FROM stdin;
\.


--
-- Data for Name: tags; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tags (id, target, slug, title, color_key, description, is_sensitive, is_active, created_at, updated_at) FROM stdin;
d0911629-9efe-4622-9f57-f9a98bac1336	product	new	محصول جدید	green	محصول تازه اضافه‌شده یا تازه منتشر شده	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
2039f626-1ef2-479b-a5b1-5d9723a6892e	product	popular	محصول محبوب	purple	محصول با تعامل بالا	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
306a7b18-3a65-490d-9242-b135426b4142	product	released	محصول عرضه‌شده	green	قابل استفاده، خرید یا ثبت‌نام	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
d06360a7-92c0-4658-b1ed-cbf498996315	product	waiting-launch	محصول در انتظار عرضه	slate	معرفی شده ولی هنوز منتشر نشده	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
733ccd51-ec25-46bb-aa20-5635f9afb4cd	need	new	نیاز جدید	green	نیاز تازه ثبت‌شده توسط کاربران	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
a1488882-0d89-44d3-8dde-87204f6f7091	need	repeated	نیاز پرتکرار	purple	چند کاربر درخواست مشابه داشته‌اند	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
ed995e52-f687-4d9b-9509-9cbf2a7e2e38	need	urgent	نیاز فوری	orange	اولویت زمانی یا فشار بازار بالا	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
84bdf553-e16a-428c-8a7b-8da05777b2e6	campaign	active	کمپین در حال اجرا	blue	کمپین فعال و قابل همراهی	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
cd23d4b1-6d02-419d-8ca3-ae211691738e	campaign	limited	ظرفیت محدود	orange	فرصت محدود برای همراهی	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
00266434-ac30-4cf8-8974-391adad30611	campaign	successful	کمپین موفق	green	کمپین به هدف مشخص رسیده است	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
db1fa632-cee9-4815-ad66-23a04d33c0c4	launch	today	لانچ امروز	purple	محصول امروز معرفی یا منتشر می‌شود	f	t	2026-06-18 13:39:56.941088+00	2026-06-18 13:39:56.941088+00
\.


--
-- Data for Name: ticket_messages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ticket_messages (id, ticket_id, sender_user_id, sender_admin_id, body, is_internal, attachment_file_key, created_at) FROM stdin;
\.


--
-- Data for Name: tickets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tickets (id, created_by_user_id, created_by_admin_id, assigned_admin_id, subject, status, priority, related_entity_type, related_entity_id, last_message_at, closed_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Name: admin_decisions admin_decisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_decisions
    ADD CONSTRAINT admin_decisions_pkey PRIMARY KEY (id);


--
-- Name: admin_permissions admin_permissions_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_permissions
    ADD CONSTRAINT admin_permissions_key_key UNIQUE (key);


--
-- Name: admin_permissions admin_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_permissions
    ADD CONSTRAINT admin_permissions_pkey PRIMARY KEY (id);


--
-- Name: admin_role_permissions admin_role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_role_permissions
    ADD CONSTRAINT admin_role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: admin_roles admin_roles_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_roles
    ADD CONSTRAINT admin_roles_key_key UNIQUE (key);


--
-- Name: admin_roles admin_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_roles
    ADD CONSTRAINT admin_roles_pkey PRIMARY KEY (id);


--
-- Name: admin_user_roles admin_user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_user_roles
    ADD CONSTRAINT admin_user_roles_pkey PRIMARY KEY (admin_user_id, role_id);


--
-- Name: admin_users admin_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_pkey PRIMARY KEY (id);


--
-- Name: admin_users admin_users_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_user_id_key UNIQUE (user_id);


--
-- Name: api_rate_limits api_rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.api_rate_limits
    ADD CONSTRAINT api_rate_limits_pkey PRIMARY KEY (key);


--
-- Name: app_job_queue app_job_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_job_queue
    ADD CONSTRAINT app_job_queue_pkey PRIMARY KEY (id);


--
-- Name: app_kv_store app_kv_store_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_kv_store
    ADD CONSTRAINT app_kv_store_pkey PRIMARY KEY (namespace);


--
-- Name: app_release_events app_release_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_release_events
    ADD CONSTRAINT app_release_events_pkey PRIMARY KEY (id);


--
-- Name: app_users app_users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_email_key UNIQUE (email);


--
-- Name: app_users app_users_phone_e164_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_phone_e164_key UNIQUE (phone_e164);


--
-- Name: app_users app_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: auth_otp_challenges auth_otp_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_otp_challenges
    ADD CONSTRAINT auth_otp_challenges_pkey PRIMARY KEY (id);


--
-- Name: auth_sessions auth_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_pkey PRIMARY KEY (id);


--
-- Name: auth_sessions auth_sessions_session_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_session_hash_key UNIQUE (session_hash);


--
-- Name: badge_assignments badge_assignments_badge_id_target_type_target_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badge_assignments
    ADD CONSTRAINT badge_assignments_badge_id_target_type_target_id_key UNIQUE (badge_id, target_type, target_id);


--
-- Name: badge_assignments badge_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badge_assignments
    ADD CONSTRAINT badge_assignments_pkey PRIMARY KEY (id);


--
-- Name: badges badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_pkey PRIMARY KEY (id);


--
-- Name: badges badges_target_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_target_slug_key UNIQUE (target, slug);


--
-- Name: banners banners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_pkey PRIMARY KEY (id);


--
-- Name: banners banners_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_slug_key UNIQUE (slug);


--
-- Name: campaign_milestones campaign_milestones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_milestones
    ADD CONSTRAINT campaign_milestones_pkey PRIMARY KEY (id);


--
-- Name: campaign_rewards campaign_rewards_campaign_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_rewards
    ADD CONSTRAINT campaign_rewards_campaign_id_slug_key UNIQUE (campaign_id, slug);


--
-- Name: campaign_rewards campaign_rewards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_rewards
    ADD CONSTRAINT campaign_rewards_pkey PRIMARY KEY (id);


--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);


--
-- Name: campaigns campaigns_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_slug_key UNIQUE (slug);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);


--
-- Name: comments comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);


--
-- Name: communication_campaigns communication_campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_campaigns
    ADD CONSTRAINT communication_campaigns_pkey PRIMARY KEY (id);


--
-- Name: communication_recipients communication_recipients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_recipients
    ADD CONSTRAINT communication_recipients_pkey PRIMARY KEY (id);


--
-- Name: complaints complaints_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_pkey PRIMARY KEY (id);


--
-- Name: creator_bank_accounts creator_bank_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_bank_accounts
    ADD CONSTRAINT creator_bank_accounts_pkey PRIMARY KEY (id);


--
-- Name: creator_contracts creator_contracts_contract_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_contracts
    ADD CONSTRAINT creator_contracts_contract_number_key UNIQUE (contract_number);


--
-- Name: creator_contracts creator_contracts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_contracts
    ADD CONSTRAINT creator_contracts_pkey PRIMARY KEY (id);


--
-- Name: creators creators_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creators
    ADD CONSTRAINT creators_pkey PRIMARY KEY (id);


--
-- Name: creators creators_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creators
    ADD CONSTRAINT creators_slug_key UNIQUE (slug);


--
-- Name: creators creators_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creators
    ADD CONSTRAINT creators_user_id_key UNIQUE (user_id);


--
-- Name: entity_events entity_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_events
    ADD CONSTRAINT entity_events_pkey PRIMARY KEY (id);


--
-- Name: entity_follows entity_follows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_follows
    ADD CONSTRAINT entity_follows_pkey PRIMARY KEY (id);


--
-- Name: entity_follows entity_follows_user_id_entity_type_entity_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_follows
    ADD CONSTRAINT entity_follows_user_id_entity_type_entity_id_key UNIQUE (user_id, entity_type, entity_id);


--
-- Name: entity_reactions entity_reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_reactions
    ADD CONSTRAINT entity_reactions_pkey PRIMARY KEY (id);


--
-- Name: entity_saves entity_saves_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_saves
    ADD CONSTRAINT entity_saves_pkey PRIMARY KEY (id);


--
-- Name: entity_saves entity_saves_user_id_entity_type_entity_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_saves
    ADD CONSTRAINT entity_saves_user_id_entity_type_entity_id_key UNIQUE (user_id, entity_type, entity_id);


--
-- Name: evidence_items evidence_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_items
    ADD CONSTRAINT evidence_items_pkey PRIMARY KEY (id);


--
-- Name: feature_flags feature_flags_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_key_key UNIQUE (key);


--
-- Name: feature_flags feature_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (id);


--
-- Name: home_placements home_placements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.home_placements
    ADD CONSTRAINT home_placements_pkey PRIMARY KEY (id);


--
-- Name: ideas ideas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ideas
    ADD CONSTRAINT ideas_pkey PRIMARY KEY (id);


--
-- Name: ideas ideas_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ideas
    ADD CONSTRAINT ideas_slug_key UNIQUE (slug);


--
-- Name: internal_notes internal_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internal_notes
    ADD CONSTRAINT internal_notes_pkey PRIMARY KEY (id);


--
-- Name: ledger_entries ledger_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_pkey PRIMARY KEY (id);


--
-- Name: manual_payments manual_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manual_payments
    ADD CONSTRAINT manual_payments_pkey PRIMARY KEY (id);


--
-- Name: media_assets media_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (id);


--
-- Name: need_signals need_signals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.need_signals
    ADD CONSTRAINT need_signals_pkey PRIMARY KEY (id);


--
-- Name: needs needs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.needs
    ADD CONSTRAINT needs_pkey PRIMARY KEY (id);


--
-- Name: needs needs_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.needs
    ADD CONSTRAINT needs_slug_key UNIQUE (slug);


--
-- Name: notification_templates notification_templates_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_templates
    ADD CONSTRAINT notification_templates_key_key UNIQUE (key);


--
-- Name: notification_templates notification_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_templates
    ADD CONSTRAINT notification_templates_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: payments payments_receipt_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_receipt_number_key UNIQUE (receipt_number);


--
-- Name: product_edit_requests product_edit_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_edit_requests
    ADD CONSTRAINT product_edit_requests_pkey PRIMARY KEY (id);


--
-- Name: product_versions product_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_versions
    ADD CONSTRAINT product_versions_pkey PRIMARY KEY (id);


--
-- Name: product_versions product_versions_product_id_version_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_versions
    ADD CONSTRAINT product_versions_product_id_version_number_key UNIQUE (product_id, version_number);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: products products_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_slug_key UNIQUE (slug);


--
-- Name: promotion_redemptions promotion_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotion_redemptions
    ADD CONSTRAINT promotion_redemptions_pkey PRIMARY KEY (id);


--
-- Name: promotion_redemptions promotion_redemptions_promotion_id_user_id_payment_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotion_redemptions
    ADD CONSTRAINT promotion_redemptions_promotion_id_user_id_payment_id_key UNIQUE (promotion_id, user_id, payment_id);


--
-- Name: promotions promotions_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_code_key UNIQUE (code);


--
-- Name: promotions promotions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_pkey PRIMARY KEY (id);


--
-- Name: promotions promotions_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_slug_key UNIQUE (slug);


--
-- Name: refunds refunds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_pkey PRIMARY KEY (id);


--
-- Name: review_queue_items review_queue_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_queue_items
    ADD CONSTRAINT review_queue_items_pkey PRIMARY KEY (id);


--
-- Name: review_queue_items review_queue_items_queue_type_entity_type_entity_id_status_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_queue_items
    ADD CONSTRAINT review_queue_items_queue_type_entity_type_entity_id_status_key UNIQUE (queue_type, entity_type, entity_id, status);


--
-- Name: risk_flags risk_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.risk_flags
    ADD CONSTRAINT risk_flags_pkey PRIMARY KEY (id);


--
-- Name: saved_views saved_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saved_views
    ADD CONSTRAINT saved_views_pkey PRIMARY KEY (id);


--
-- Name: sensitive_view_logs sensitive_view_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sensitive_view_logs
    ADD CONSTRAINT sensitive_view_logs_pkey PRIMARY KEY (id);


--
-- Name: settlements settlements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_pkey PRIMARY KEY (id);


--
-- Name: share_links share_links_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.share_links
    ADD CONSTRAINT share_links_code_key UNIQUE (code);


--
-- Name: share_links share_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.share_links
    ADD CONSTRAINT share_links_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (key);


--
-- Name: tag_assignments tag_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tag_assignments
    ADD CONSTRAINT tag_assignments_pkey PRIMARY KEY (id);


--
-- Name: tag_assignments tag_assignments_tag_id_entity_type_entity_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tag_assignments
    ADD CONSTRAINT tag_assignments_tag_id_entity_type_entity_id_key UNIQUE (tag_id, entity_type, entity_id);


--
-- Name: tags tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);


--
-- Name: tags tags_target_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_target_slug_key UNIQUE (target, slug);


--
-- Name: ticket_messages ticket_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT ticket_messages_pkey PRIMARY KEY (id);


--
-- Name: tickets tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_pkey PRIMARY KEY (id);


--
-- Name: idx_admin_decisions_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_decisions_entity ON public.admin_decisions USING btree (entity_type, entity_id, created_at DESC);


--
-- Name: idx_app_job_queue_locked; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_job_queue_locked ON public.app_job_queue USING btree (locked_until) WHERE (status = 'running'::text);


--
-- Name: idx_app_job_queue_ready; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_job_queue_ready ON public.app_job_queue USING btree (queue_name, status, run_at) WHERE (status = 'pending'::text);


--
-- Name: idx_app_kv_store_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_kv_store_updated_at ON public.app_kv_store USING btree (updated_at DESC);


--
-- Name: idx_audit_logs_actor_admin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_actor_admin ON public.audit_logs USING btree (actor_admin_id, created_at DESC);


--
-- Name: idx_audit_logs_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_created ON public.audit_logs USING btree (created_at DESC);


--
-- Name: idx_audit_logs_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_target ON public.audit_logs USING btree (target_type, target_id, created_at DESC);


--
-- Name: idx_auth_otp_phone_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auth_otp_phone_created ON public.auth_otp_challenges USING btree (phone_e164, created_at DESC);


--
-- Name: idx_auth_sessions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auth_sessions_user ON public.auth_sessions USING btree (user_id, expires_at DESC);


--
-- Name: idx_badge_assignments_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_badge_assignments_target ON public.badge_assignments USING btree (target_type, target_id, revoked_at);


--
-- Name: idx_campaigns_creator; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_creator ON public.campaigns USING btree (creator_id, created_at DESC);


--
-- Name: idx_campaigns_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_public ON public.campaigns USING btree (status, published_at DESC);


--
-- Name: idx_campaigns_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_search ON public.campaigns USING gin ((((((title || ' '::text) || COALESCE(summary, ''::text)) || ' '::text) || description)) public.gin_trgm_ops);


--
-- Name: idx_comments_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_comments_entity ON public.comments USING btree (entity_type, entity_id, status, created_at DESC);


--
-- Name: idx_communication_recipients_campaign; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_communication_recipients_campaign ON public.communication_recipients USING btree (campaign_id, status);


--
-- Name: idx_complaints_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_entity ON public.complaints USING btree (entity_type, entity_id, status, created_at DESC);


--
-- Name: idx_complaints_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_status ON public.complaints USING btree (status, priority, created_at DESC);


--
-- Name: idx_creators_slug_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_creators_slug_trgm ON public.creators USING gin (slug public.gin_trgm_ops);


--
-- Name: idx_creators_status_trust; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_creators_status_trust ON public.creators USING btree (status, trust_level);


--
-- Name: idx_entity_events_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_entity_events_entity ON public.entity_events USING btree (entity_type, entity_id, event_type, created_at DESC);


--
-- Name: idx_entity_events_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_entity_events_user ON public.entity_events USING btree (user_id, created_at DESC);


--
-- Name: idx_entity_follows_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_entity_follows_user ON public.entity_follows USING btree (user_id, created_at DESC);


--
-- Name: idx_entity_reactions_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_entity_reactions_entity ON public.entity_reactions USING btree (entity_type, entity_id, created_at DESC);


--
-- Name: idx_entity_saves_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_entity_saves_user ON public.entity_saves USING btree (user_id, created_at DESC);


--
-- Name: idx_evidence_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_evidence_entity ON public.evidence_items USING btree (entity_type, entity_id, created_at DESC);


--
-- Name: idx_home_placements_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_home_placements_active ON public.home_placements USING btree (slot_key, status, starts_at, ends_at);


--
-- Name: idx_ideas_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ideas_public ON public.ideas USING btree (status, stage, published_at DESC);


--
-- Name: idx_internal_notes_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_internal_notes_entity ON public.internal_notes USING btree (entity_type, entity_id, created_at DESC);


--
-- Name: idx_ledger_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ledger_created ON public.ledger_entries USING btree (created_at DESC);


--
-- Name: idx_ledger_payment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ledger_payment ON public.ledger_entries USING btree (payment_id);


--
-- Name: idx_media_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_media_entity ON public.media_assets USING btree (entity_type, entity_id, order_sort);


--
-- Name: idx_need_signals_need; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_need_signals_need ON public.need_signals USING btree (need_id, signal_type, created_at DESC);


--
-- Name: idx_needs_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_needs_public ON public.needs USING btree (status, published_at DESC);


--
-- Name: idx_needs_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_needs_search ON public.needs USING gin ((((title || ' '::text) || description)) public.gin_trgm_ops);


--
-- Name: idx_notifications_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user ON public.notifications USING btree (user_id, read_at, created_at DESC);


--
-- Name: idx_payments_campaign; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_campaign ON public.payments USING btree (campaign_id, status, created_at DESC);


--
-- Name: idx_payments_provider_ref; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_provider_ref ON public.payments USING btree (provider, provider_reference_id);


--
-- Name: idx_payments_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_status ON public.payments USING btree (status, created_at DESC);


--
-- Name: idx_payments_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_user ON public.payments USING btree (user_id, created_at DESC);


--
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_category ON public.products USING btree (category_id, status);


--
-- Name: idx_products_creator; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_creator ON public.products USING btree (creator_id, created_at DESC);


--
-- Name: idx_products_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_public ON public.products USING btree (status, lifecycle, published_at DESC);


--
-- Name: idx_products_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_search ON public.products USING gin ((((((title || ' '::text) || COALESCE(summary, ''::text)) || ' '::text) || COALESCE(description, ''::text))) public.gin_trgm_ops);


--
-- Name: idx_refunds_payment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refunds_payment ON public.refunds USING btree (payment_id, created_at DESC);


--
-- Name: idx_refunds_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refunds_status ON public.refunds USING btree (status, created_at DESC);


--
-- Name: idx_review_queue_work; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_review_queue_work ON public.review_queue_items USING btree (status, priority, due_at NULLS FIRST);


--
-- Name: idx_risk_flags_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_risk_flags_entity ON public.risk_flags USING btree (entity_type, entity_id, status, created_at DESC);


--
-- Name: idx_sensitive_view_logs_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sensitive_view_logs_entity ON public.sensitive_view_logs USING btree (entity_type, entity_id, created_at DESC);


--
-- Name: idx_settlements_creator; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_settlements_creator ON public.settlements USING btree (creator_id, status, created_at DESC);


--
-- Name: idx_share_links_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_share_links_entity ON public.share_links USING btree (entity_type, entity_id);


--
-- Name: idx_tag_assignments_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tag_assignments_entity ON public.tag_assignments USING btree (entity_type, entity_id);


--
-- Name: idx_ticket_messages_ticket; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ticket_messages_ticket ON public.ticket_messages USING btree (ticket_id, created_at);


--
-- Name: idx_tickets_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tickets_status ON public.tickets USING btree (status, priority, created_at DESC);


--
-- Name: idx_tickets_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tickets_user ON public.tickets USING btree (created_by_user_id, created_at DESC);


--
-- Name: uidx_creator_verified_iban; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uidx_creator_verified_iban ON public.creator_bank_accounts USING btree (creator_id) WHERE (status = 'approved'::public.review_status);


--
-- Name: uidx_entity_reaction_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uidx_entity_reaction_user ON public.entity_reactions USING btree (user_id, entity_type, entity_id, reaction_type) WHERE (user_id IS NOT NULL);


--
-- Name: uidx_need_signal_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uidx_need_signal_user ON public.need_signals USING btree (need_id, user_id, signal_type) WHERE (user_id IS NOT NULL);


--
-- Name: v_campaign_financials _RETURN; Type: RULE; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW public.v_campaign_financials AS
 SELECT c.id AS campaign_id,
    c.slug,
    c.title,
    c.status,
    c.creator_id,
    COALESCE(sum(p.amount) FILTER (WHERE (p.status = ANY (ARRAY['success'::public.payment_status, 'partially_refunded'::public.payment_status, 'refunded'::public.payment_status]))), (0)::numeric) AS gross_paid_amount,
    COALESCE(sum(p.refunded_amount), (0)::numeric) AS refunded_amount,
    COALESCE(sum((p.amount - p.refunded_amount)) FILTER (WHERE (p.status = ANY (ARRAY['success'::public.payment_status, 'partially_refunded'::public.payment_status]))), (0)::numeric) AS net_success_amount,
    count(p.id) FILTER (WHERE (p.status = ANY (ARRAY['success'::public.payment_status, 'partially_refunded'::public.payment_status, 'refunded'::public.payment_status]))) AS supporter_count
   FROM (public.campaigns c
     LEFT JOIN public.payments p ON ((p.campaign_id = c.id)))
  GROUP BY c.id;


--
-- Name: v_creator_financials _RETURN; Type: RULE; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW public.v_creator_financials AS
 SELECT cr.id AS creator_id,
    cr.slug,
    cr.brand_name,
    COALESCE(sum(v.net_success_amount), (0)::numeric) AS net_campaign_amount,
    COALESCE(sum(s.payable_amount) FILTER (WHERE (s.status = 'paid'::public.settlement_status)), (0)::numeric) AS paid_settlement_amount,
    COALESCE(sum(s.payable_amount) FILTER (WHERE (s.status = ANY (ARRAY['pending'::public.settlement_status, 'approved'::public.settlement_status, 'paused'::public.settlement_status, 'blocked'::public.settlement_status]))), (0)::numeric) AS pending_settlement_amount
   FROM ((public.creators cr
     LEFT JOIN public.v_campaign_financials v ON ((v.creator_id = cr.id)))
     LEFT JOIN public.settlements s ON ((s.creator_id = cr.id)))
  GROUP BY cr.id;


--
-- Name: admin_users trg_admin_users_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_admin_users_updated_at BEFORE UPDATE ON public.admin_users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: app_users trg_app_users_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_app_users_updated_at BEFORE UPDATE ON public.app_users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: badges trg_badges_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_badges_updated_at BEFORE UPDATE ON public.badges FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: banners trg_banners_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_banners_updated_at BEFORE UPDATE ON public.banners FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: campaign_milestones trg_campaign_milestones_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_campaign_milestones_updated_at BEFORE UPDATE ON public.campaign_milestones FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: campaign_rewards trg_campaign_rewards_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_campaign_rewards_updated_at BEFORE UPDATE ON public.campaign_rewards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: campaigns trg_campaigns_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: categories trg_categories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: comments trg_comments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_comments_updated_at BEFORE UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: communication_campaigns trg_communication_campaigns_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_communication_campaigns_updated_at BEFORE UPDATE ON public.communication_campaigns FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: complaints trg_complaints_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_complaints_updated_at BEFORE UPDATE ON public.complaints FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: creator_bank_accounts trg_creator_bank_accounts_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_creator_bank_accounts_updated_at BEFORE UPDATE ON public.creator_bank_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: creator_contracts trg_creator_contracts_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_creator_contracts_updated_at BEFORE UPDATE ON public.creator_contracts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: creators trg_creators_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_creators_updated_at BEFORE UPDATE ON public.creators FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: evidence_items trg_evidence_items_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_evidence_items_updated_at BEFORE UPDATE ON public.evidence_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: feature_flags trg_feature_flags_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_feature_flags_updated_at BEFORE UPDATE ON public.feature_flags FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: home_placements trg_home_placements_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_home_placements_updated_at BEFORE UPDATE ON public.home_placements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: ideas trg_ideas_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_ideas_updated_at BEFORE UPDATE ON public.ideas FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: manual_payments trg_manual_payments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_manual_payments_updated_at BEFORE UPDATE ON public.manual_payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: media_assets trg_media_assets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_media_assets_updated_at BEFORE UPDATE ON public.media_assets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: needs trg_needs_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_needs_updated_at BEFORE UPDATE ON public.needs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: notification_templates trg_notification_templates_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notification_templates_updated_at BEFORE UPDATE ON public.notification_templates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: payments trg_payments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: product_edit_requests trg_product_edit_requests_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_product_edit_requests_updated_at BEFORE UPDATE ON public.product_edit_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: products trg_products_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: promotions trg_promotions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_promotions_updated_at BEFORE UPDATE ON public.promotions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: refunds trg_refunds_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_refunds_updated_at BEFORE UPDATE ON public.refunds FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: review_queue_items trg_review_queue_items_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_review_queue_items_updated_at BEFORE UPDATE ON public.review_queue_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: saved_views trg_saved_views_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_saved_views_updated_at BEFORE UPDATE ON public.saved_views FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: settlements trg_settlements_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_settlements_updated_at BEFORE UPDATE ON public.settlements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: tags trg_tags_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_tags_updated_at BEFORE UPDATE ON public.tags FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: tickets trg_tickets_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_tickets_updated_at BEFORE UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: admin_decisions admin_decisions_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_decisions
    ADD CONSTRAINT admin_decisions_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admin_users(id) ON DELETE RESTRICT;


--
-- Name: admin_decisions admin_decisions_second_approved_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_decisions
    ADD CONSTRAINT admin_decisions_second_approved_by_admin_id_fkey FOREIGN KEY (second_approved_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: admin_role_permissions admin_role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_role_permissions
    ADD CONSTRAINT admin_role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.admin_permissions(id) ON DELETE CASCADE;


--
-- Name: admin_role_permissions admin_role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_role_permissions
    ADD CONSTRAINT admin_role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.admin_roles(id) ON DELETE CASCADE;


--
-- Name: admin_user_roles admin_user_roles_admin_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_user_roles
    ADD CONSTRAINT admin_user_roles_admin_user_id_fkey FOREIGN KEY (admin_user_id) REFERENCES public.admin_users(id) ON DELETE CASCADE;


--
-- Name: admin_user_roles admin_user_roles_assigned_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_user_roles
    ADD CONSTRAINT admin_user_roles_assigned_by_admin_id_fkey FOREIGN KEY (assigned_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: admin_user_roles admin_user_roles_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_user_roles
    ADD CONSTRAINT admin_user_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.admin_roles(id) ON DELETE RESTRICT;


--
-- Name: admin_users admin_users_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_users
    ADD CONSTRAINT admin_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: audit_logs audit_logs_actor_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_admin_id_fkey FOREIGN KEY (actor_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: audit_logs audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: auth_sessions auth_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: badge_assignments badge_assignments_assigned_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badge_assignments
    ADD CONSTRAINT badge_assignments_assigned_by_admin_id_fkey FOREIGN KEY (assigned_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: badge_assignments badge_assignments_badge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badge_assignments
    ADD CONSTRAINT badge_assignments_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE CASCADE;


--
-- Name: badge_assignments badge_assignments_evidence_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badge_assignments
    ADD CONSTRAINT badge_assignments_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_items(id) ON DELETE SET NULL;


--
-- Name: badge_assignments badge_assignments_revoked_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badge_assignments
    ADD CONSTRAINT badge_assignments_revoked_by_admin_id_fkey FOREIGN KEY (revoked_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: banners banners_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: banners banners_image_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_image_media_id_fkey FOREIGN KEY (image_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;


--
-- Name: campaign_milestones campaign_milestones_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_milestones
    ADD CONSTRAINT campaign_milestones_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;


--
-- Name: campaign_milestones campaign_milestones_evidence_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_milestones
    ADD CONSTRAINT campaign_milestones_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_items(id) ON DELETE SET NULL;


--
-- Name: campaign_milestones campaign_milestones_reviewed_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_milestones
    ADD CONSTRAINT campaign_milestones_reviewed_by_admin_id_fkey FOREIGN KEY (reviewed_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: campaign_rewards campaign_rewards_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_rewards
    ADD CONSTRAINT campaign_rewards_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;


--
-- Name: campaigns campaigns_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE RESTRICT;


--
-- Name: campaigns campaigns_idea_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_idea_id_fkey FOREIGN KEY (idea_id) REFERENCES public.ideas(id) ON DELETE SET NULL;


--
-- Name: campaigns campaigns_payment_enabled_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_payment_enabled_by_admin_id_fkey FOREIGN KEY (payment_enabled_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: campaigns campaigns_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: categories categories_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: comments comments_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.comments(id) ON DELETE CASCADE;


--
-- Name: comments comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: communication_campaigns communication_campaigns_approved_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_campaigns
    ADD CONSTRAINT communication_campaigns_approved_by_admin_id_fkey FOREIGN KEY (approved_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: communication_campaigns communication_campaigns_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_campaigns
    ADD CONSTRAINT communication_campaigns_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: communication_recipients communication_recipients_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_recipients
    ADD CONSTRAINT communication_recipients_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.communication_campaigns(id) ON DELETE CASCADE;


--
-- Name: communication_recipients communication_recipients_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_recipients
    ADD CONSTRAINT communication_recipients_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE SET NULL;


--
-- Name: communication_recipients communication_recipients_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_recipients
    ADD CONSTRAINT communication_recipients_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: complaints complaints_assigned_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_assigned_admin_id_fkey FOREIGN KEY (assigned_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: complaints complaints_decided_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_decided_by_admin_id_fkey FOREIGN KEY (decided_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: complaints complaints_reporter_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_reporter_user_id_fkey FOREIGN KEY (reporter_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: complaints complaints_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints
    ADD CONSTRAINT complaints_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.tickets(id) ON DELETE SET NULL;


--
-- Name: creator_bank_accounts creator_bank_accounts_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_bank_accounts
    ADD CONSTRAINT creator_bank_accounts_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE CASCADE;


--
-- Name: creator_bank_accounts creator_bank_accounts_verified_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_bank_accounts
    ADD CONSTRAINT creator_bank_accounts_verified_by_admin_id_fkey FOREIGN KEY (verified_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: creator_contracts creator_contracts_approved_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_contracts
    ADD CONSTRAINT creator_contracts_approved_by_admin_id_fkey FOREIGN KEY (approved_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: creator_contracts creator_contracts_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creator_contracts
    ADD CONSTRAINT creator_contracts_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE CASCADE;


--
-- Name: creators creators_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.creators
    ADD CONSTRAINT creators_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: entity_events entity_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_events
    ADD CONSTRAINT entity_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: entity_follows entity_follows_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_follows
    ADD CONSTRAINT entity_follows_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: entity_reactions entity_reactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_reactions
    ADD CONSTRAINT entity_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: entity_saves entity_saves_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entity_saves
    ADD CONSTRAINT entity_saves_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: evidence_items evidence_items_uploaded_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_items
    ADD CONSTRAINT evidence_items_uploaded_by_admin_id_fkey FOREIGN KEY (uploaded_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: evidence_items evidence_items_uploaded_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.evidence_items
    ADD CONSTRAINT evidence_items_uploaded_by_user_id_fkey FOREIGN KEY (uploaded_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: feature_flags feature_flags_updated_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feature_flags
    ADD CONSTRAINT feature_flags_updated_by_admin_id_fkey FOREIGN KEY (updated_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: home_placements home_placements_selected_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.home_placements
    ADD CONSTRAINT home_placements_selected_by_admin_id_fkey FOREIGN KEY (selected_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: ideas ideas_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ideas
    ADD CONSTRAINT ideas_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE SET NULL;


--
-- Name: ideas ideas_need_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ideas
    ADD CONSTRAINT ideas_need_id_fkey FOREIGN KEY (need_id) REFERENCES public.needs(id) ON DELETE SET NULL;


--
-- Name: ideas ideas_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ideas
    ADD CONSTRAINT ideas_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: internal_notes internal_notes_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.internal_notes
    ADD CONSTRAINT internal_notes_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admin_users(id) ON DELETE RESTRICT;


--
-- Name: ledger_entries ledger_entries_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE SET NULL;


--
-- Name: ledger_entries ledger_entries_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE SET NULL;


--
-- Name: ledger_entries ledger_entries_refund_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_refund_id_fkey FOREIGN KEY (refund_id) REFERENCES public.refunds(id) ON DELETE SET NULL;


--
-- Name: ledger_entries ledger_entries_settlement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_settlement_id_fkey FOREIGN KEY (settlement_id) REFERENCES public.settlements(id) ON DELETE SET NULL;


--
-- Name: ledger_entries ledger_entries_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: manual_payments manual_payments_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manual_payments
    ADD CONSTRAINT manual_payments_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE SET NULL;


--
-- Name: manual_payments manual_payments_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manual_payments
    ADD CONSTRAINT manual_payments_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE SET NULL;


--
-- Name: manual_payments manual_payments_reviewed_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manual_payments
    ADD CONSTRAINT manual_payments_reviewed_by_admin_id_fkey FOREIGN KEY (reviewed_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: manual_payments manual_payments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manual_payments
    ADD CONSTRAINT manual_payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: media_assets media_assets_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE SET NULL;


--
-- Name: media_assets media_assets_owner_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: media_assets media_assets_reviewed_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_reviewed_by_admin_id_fkey FOREIGN KEY (reviewed_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: need_signals need_signals_need_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.need_signals
    ADD CONSTRAINT need_signals_need_id_fkey FOREIGN KEY (need_id) REFERENCES public.needs(id) ON DELETE CASCADE;


--
-- Name: need_signals need_signals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.need_signals
    ADD CONSTRAINT need_signals_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: needs needs_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.needs
    ADD CONSTRAINT needs_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: needs needs_duplicate_of_need_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.needs
    ADD CONSTRAINT needs_duplicate_of_need_id_fkey FOREIGN KEY (duplicate_of_need_id) REFERENCES public.needs(id) ON DELETE SET NULL;


--
-- Name: needs needs_submitted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.needs
    ADD CONSTRAINT needs_submitted_by_user_id_fkey FOREIGN KEY (submitted_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: payments payments_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE SET NULL;


--
-- Name: payments payments_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;


--
-- Name: payments payments_reward_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_reward_id_fkey FOREIGN KEY (reward_id) REFERENCES public.campaign_rewards(id) ON DELETE SET NULL;


--
-- Name: payments payments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: product_edit_requests product_edit_requests_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_edit_requests
    ADD CONSTRAINT product_edit_requests_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: product_edit_requests product_edit_requests_requested_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_edit_requests
    ADD CONSTRAINT product_edit_requests_requested_by_user_id_fkey FOREIGN KEY (requested_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: product_edit_requests product_edit_requests_reviewed_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_edit_requests
    ADD CONSTRAINT product_edit_requests_reviewed_by_admin_id_fkey FOREIGN KEY (reviewed_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: product_versions product_versions_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_versions
    ADD CONSTRAINT product_versions_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: product_versions product_versions_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_versions
    ADD CONSTRAINT product_versions_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: product_versions product_versions_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_versions
    ADD CONSTRAINT product_versions_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: products products_cover_media_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_cover_media_id_fkey FOREIGN KEY (cover_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;


--
-- Name: products products_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE RESTRICT;


--
-- Name: promotion_redemptions promotion_redemptions_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotion_redemptions
    ADD CONSTRAINT promotion_redemptions_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE SET NULL;


--
-- Name: promotion_redemptions promotion_redemptions_promotion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotion_redemptions
    ADD CONSTRAINT promotion_redemptions_promotion_id_fkey FOREIGN KEY (promotion_id) REFERENCES public.promotions(id) ON DELETE RESTRICT;


--
-- Name: promotion_redemptions promotion_redemptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotion_redemptions
    ADD CONSTRAINT promotion_redemptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: promotions promotions_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: refunds refunds_decided_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_decided_by_admin_id_fkey FOREIGN KEY (decided_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: refunds refunds_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE RESTRICT;


--
-- Name: refunds refunds_requested_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_requested_by_admin_id_fkey FOREIGN KEY (requested_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: refunds refunds_requested_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_requested_by_user_id_fkey FOREIGN KEY (requested_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: review_queue_items review_queue_items_assigned_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_queue_items
    ADD CONSTRAINT review_queue_items_assigned_admin_id_fkey FOREIGN KEY (assigned_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: review_queue_items review_queue_items_locked_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_queue_items
    ADD CONSTRAINT review_queue_items_locked_by_admin_id_fkey FOREIGN KEY (locked_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: risk_flags risk_flags_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.risk_flags
    ADD CONSTRAINT risk_flags_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: risk_flags risk_flags_resolved_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.risk_flags
    ADD CONSTRAINT risk_flags_resolved_by_admin_id_fkey FOREIGN KEY (resolved_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: saved_views saved_views_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saved_views
    ADD CONSTRAINT saved_views_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admin_users(id) ON DELETE CASCADE;


--
-- Name: sensitive_view_logs sensitive_view_logs_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sensitive_view_logs
    ADD CONSTRAINT sensitive_view_logs_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admin_users(id) ON DELETE RESTRICT;


--
-- Name: settlements settlements_approved_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_approved_by_admin_id_fkey FOREIGN KEY (approved_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: settlements settlements_bank_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_bank_account_id_fkey FOREIGN KEY (bank_account_id) REFERENCES public.creator_bank_accounts(id) ON DELETE SET NULL;


--
-- Name: settlements settlements_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE SET NULL;


--
-- Name: settlements settlements_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.creators(id) ON DELETE RESTRICT;


--
-- Name: settlements settlements_milestone_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_milestone_id_fkey FOREIGN KEY (milestone_id) REFERENCES public.campaign_milestones(id) ON DELETE SET NULL;


--
-- Name: settlements settlements_paid_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.settlements
    ADD CONSTRAINT settlements_paid_by_admin_id_fkey FOREIGN KEY (paid_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: share_links share_links_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.share_links
    ADD CONSTRAINT share_links_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: system_settings system_settings_updated_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_updated_by_admin_id_fkey FOREIGN KEY (updated_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: tag_assignments tag_assignments_assigned_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tag_assignments
    ADD CONSTRAINT tag_assignments_assigned_by_admin_id_fkey FOREIGN KEY (assigned_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: tag_assignments tag_assignments_tag_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tag_assignments
    ADD CONSTRAINT tag_assignments_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.tags(id) ON DELETE CASCADE;


--
-- Name: ticket_messages ticket_messages_sender_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT ticket_messages_sender_admin_id_fkey FOREIGN KEY (sender_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: ticket_messages ticket_messages_sender_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT ticket_messages_sender_user_id_fkey FOREIGN KEY (sender_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: ticket_messages ticket_messages_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT ticket_messages_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.tickets(id) ON DELETE CASCADE;


--
-- Name: tickets tickets_assigned_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_assigned_admin_id_fkey FOREIGN KEY (assigned_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: tickets tickets_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.admin_users(id) ON DELETE SET NULL;


--
-- Name: tickets tickets_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict yXojQuHTLMOduBgv44nwdOfT9OI3n9W4pAY6uhzVXsQdIHJfKWVw7T2w6K4sAmq


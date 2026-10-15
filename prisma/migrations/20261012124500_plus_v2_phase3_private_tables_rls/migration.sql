ALTER TABLE public."plus_v2_chat_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plus_v2_chat_threads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plus_v2_chat_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plus_v2_partner_offers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plus_v2_offer_redemptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plus_v2_selection_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plus_v2_discover_preferences" ENABLE ROW LEVEL SECURITY;

DO $rawag$
DECLARE
  client_role TEXT;
BEGIN
  FOR client_role IN
    SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')
  LOOP
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON TABLE public."plus_v2_chat_settings", public."plus_v2_chat_threads", public."plus_v2_chat_messages", public."plus_v2_partner_offers", public."plus_v2_offer_redemptions", public."plus_v2_selection_requests", public."plus_v2_discover_preferences" FROM %I',
      client_role
    );
  END LOOP;
END
$rawag$;

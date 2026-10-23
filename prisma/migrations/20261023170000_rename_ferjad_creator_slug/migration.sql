DO $rename_ferjad_slug$
DECLARE
  previous_slug CONSTANT text := 'personal-cmvdgze2n0009jg072oozb5tc';
  desired_slug CONSTANT text := 'فرجاد-سامانه-شریف';
  expected_user_id CONSTANT text := 'cmvdgze2n0009jg072oozb5tc';
  target_workspace_id text;
BEGIN
  SELECT w.id
  INTO target_workspace_id
  FROM "workspaces" AS w
  WHERE w.slug = previous_slug
    AND w.type::text = 'personal'
    AND w.status::text = 'active'
    AND w."createdByUserId" = expected_user_id
  FOR UPDATE;

  IF target_workspace_id IS NULL THEN
    RAISE EXCEPTION 'Expected active personal creator workspace not found; no slug changed';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "workspaces" WHERE slug = desired_slug AND id <> target_workspace_id
  ) OR EXISTS (
    SELECT 1 FROM "workspace_slug_aliases" WHERE slug = desired_slug AND "workspaceId" <> target_workspace_id
  ) THEN
    RAISE EXCEPTION 'Requested creator slug is reserved by a different workspace';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "workspace_slug_aliases" WHERE slug = previous_slug AND "workspaceId" <> target_workspace_id
  ) THEN
    RAISE EXCEPTION 'Previous creator slug alias belongs to a different workspace';
  END IF;

  INSERT INTO "workspace_slug_aliases" ("id", "workspaceId", "slug", "createdAt")
  VALUES (gen_random_uuid()::text, target_workspace_id, previous_slug, CURRENT_TIMESTAMP)
  ON CONFLICT ("slug") DO NOTHING;

  DELETE FROM "workspace_slug_aliases"
  WHERE "workspaceId" = target_workspace_id AND slug = desired_slug;

  UPDATE "workspaces"
  SET slug = desired_slug, "updatedAt" = CURRENT_TIMESTAMP
  WHERE id = target_workspace_id AND slug = previous_slug;

  IF NOT EXISTS (
    SELECT 1 FROM "workspaces" WHERE id = target_workspace_id AND slug = desired_slug
  ) OR NOT EXISTS (
    SELECT 1 FROM "workspace_slug_aliases"
    WHERE "workspaceId" = target_workspace_id AND slug = previous_slug
  ) THEN
    RAISE EXCEPTION 'Creator slug transition postcondition failed';
  END IF;
END
$rename_ferjad_slug$;

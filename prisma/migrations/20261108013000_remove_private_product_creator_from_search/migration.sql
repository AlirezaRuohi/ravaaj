-- Products may store a private account name in creatorName for internal ownership.
-- Its appearance in generated search columns made public searches an identity
-- side channel even when API payloads were redacted. Recompute both indexes
-- from strictly public product fields. PostgreSQL 17+ supports SET EXPRESSION.
-- The original stored generated columns and their indexes remain intact.
ALTER TABLE products
  ALTER COLUMN search_document SET EXPRESSION AS (
    to_tsvector(
      'simple'::regconfig,
      COALESCE(title, '') || ' ' ||
      COALESCE(tagline, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(category, '') || ' ' ||
      COALESCE(kind, '') || ' ' ||
      COALESCE(slug, '')
    )
  ),
  ALTER COLUMN search_text_normalized SET EXPRESSION AS (
    public.normalize_search_text(
      COALESCE(title, '') || ' ' ||
      COALESCE(tagline, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(category, '') || ' ' ||
      COALESCE(kind, '') || ' ' ||
      COALESCE(slug, '') || ' ' ||
      COALESCE(tags::text, '')
    )
  );

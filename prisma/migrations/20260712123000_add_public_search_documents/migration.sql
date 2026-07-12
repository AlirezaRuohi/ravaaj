-- Persistent PostgreSQL full-text documents keep public search bounded and
-- index-backed. These generated columns are intentionally unmanaged by Prisma;
-- Prisma continues to read/write the source fields normally.
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS search_document tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'simple'::regconfig,
      COALESCE(title, '') || ' ' ||
      COALESCE(tagline, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(category, '') || ' ' ||
      COALESCE(kind, '') || ' ' ||
      COALESCE("creatorName", '') || ' ' ||
      COALESCE(slug, '')
    )
  ) STORED;

ALTER TABLE needs
  ADD COLUMN IF NOT EXISTS search_document tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'simple'::regconfig,
      COALESCE(title, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(category, '') || ' ' ||
      COALESCE(audience, '') || ' ' ||
      COALESCE(problem, '') || ' ' ||
      COALESCE(solution, '') || ' ' ||
      COALESCE(slug, '')
    )
  ) STORED;

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS search_document tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'simple'::regconfig,
      COALESCE(title, '') || ' ' ||
      COALESCE(summary, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(type, '') || ' ' ||
      COALESCE(slug, '')
    )
  ) STORED;

CREATE INDEX IF NOT EXISTS products_search_document_gin_idx
  ON products USING GIN (search_document);
CREATE INDEX IF NOT EXISTS needs_search_document_gin_idx
  ON needs USING GIN (search_document);
CREATE INDEX IF NOT EXISTS campaigns_search_document_gin_idx
  ON campaigns USING GIN (search_document);

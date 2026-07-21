-- Improve Persian public search with normalized text, typo tolerance and
-- index-backed trigram matching. The columns remain unmanaged by Prisma.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION public.normalize_search_text(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT btrim(
    regexp_replace(
      translate(
        translate(
          lower(COALESCE(input, '')),
          'يىكۀةؤإأٱئآ۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩ًٌٍَُِّْٰٕٓٔ',
          'ییکههوااایا01234567890123456789'
        ),
        '‌‍⁠﻿',
        '    '
      ),
      '[^0-9a-zآ-ی]+',
      ' ',
      'g'
    )
  );
$$;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS search_title_normalized text
  GENERATED ALWAYS AS (public.normalize_search_text(title)) STORED,
  ADD COLUMN IF NOT EXISTS search_text_normalized text
  GENERATED ALWAYS AS (
    public.normalize_search_text(
      COALESCE(title, '') || ' ' ||
      COALESCE(tagline, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(category, '') || ' ' ||
      COALESCE(kind, '') || ' ' ||
      COALESCE("creatorName", '') || ' ' ||
      COALESCE(slug, '') || ' ' ||
      COALESCE(tags::text, '')
    )
  ) STORED;

ALTER TABLE needs
  ADD COLUMN IF NOT EXISTS search_title_normalized text
  GENERATED ALWAYS AS (public.normalize_search_text(title)) STORED,
  ADD COLUMN IF NOT EXISTS search_text_normalized text
  GENERATED ALWAYS AS (
    public.normalize_search_text(
      COALESCE(title, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(category, '') || ' ' ||
      COALESCE(audience, '') || ' ' ||
      COALESCE("currentSolution", '') || ' ' ||
      COALESCE(problem, '') || ' ' ||
      COALESCE(solution, '') || ' ' ||
      COALESCE(slug, '') || ' ' ||
      COALESCE(metadata ->> 'tags', '') || ' ' ||
      COALESCE(metadata ->> 'keywords', '')
    )
  ) STORED;

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS search_title_normalized text
  GENERATED ALWAYS AS (public.normalize_search_text(title)) STORED,
  ADD COLUMN IF NOT EXISTS search_text_normalized text
  GENERATED ALWAYS AS (
    public.normalize_search_text(
      COALESCE(title, '') || ' ' ||
      COALESCE(summary, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(type, '') || ' ' ||
      COALESCE(slug, '') || ' ' ||
      COALESCE(metadata ->> 'tags', '') || ' ' ||
      COALESCE(metadata ->> 'keywords', '')
    )
  ) STORED;

CREATE INDEX IF NOT EXISTS products_search_title_trgm_idx
  ON products USING GIN (search_title_normalized gin_trgm_ops);
CREATE INDEX IF NOT EXISTS products_search_text_trgm_idx
  ON products USING GIN (search_text_normalized gin_trgm_ops);

CREATE INDEX IF NOT EXISTS needs_search_title_trgm_idx
  ON needs USING GIN (search_title_normalized gin_trgm_ops);
CREATE INDEX IF NOT EXISTS needs_search_text_trgm_idx
  ON needs USING GIN (search_text_normalized gin_trgm_ops);

CREATE INDEX IF NOT EXISTS campaigns_search_title_trgm_idx
  ON campaigns USING GIN (search_title_normalized gin_trgm_ops);
CREATE INDEX IF NOT EXISTS campaigns_search_text_trgm_idx
  ON campaigns USING GIN (search_text_normalized gin_trgm_ops);

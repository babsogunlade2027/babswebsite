-- Preserve complete existing website documents as CMS-managed source content.
ALTER TABLE pages ADD COLUMN source_path TEXT;
ALTER TABLE pages ADD COLUMN source_html TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_pages_source_path ON pages(source_path) WHERE source_path IS NOT NULL;
ALTER TABLE articles ADD COLUMN source_path TEXT;
ALTER TABLE articles ADD COLUMN source_html TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_articles_source_path ON articles(source_path) WHERE source_path IS NOT NULL;

ALTER TABLE public.content_reports
  DROP CONSTRAINT IF EXISTS content_reports_status_check;

ALTER TABLE public.content_reports
  ADD CONSTRAINT content_reports_status_check
  CHECK (status IN ('pending', 'dismissed', 'removed', 'escalated'));

ALTER TABLE public.schema_migrations
  ENABLE ROW LEVEL SECURITY;

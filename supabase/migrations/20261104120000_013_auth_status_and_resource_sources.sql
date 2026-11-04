ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS status TEXT;

UPDATE public.users
SET status = CASE WHEN is_suspended THEN 'suspended' ELSE 'active' END
WHERE status IS NULL;

ALTER TABLE public.users
  ALTER COLUMN status SET DEFAULT 'active',
  ALTER COLUMN status SET NOT NULL;

UPDATE public.users
SET role = 'student'
WHERE role NOT IN ('student', 'admin');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND conname = 'users_role_allowed_check'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_role_allowed_check CHECK (role IN ('student', 'moderator', 'admin'));
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND conname = 'users_role_allowed_check'
  ) THEN
    ALTER TABLE public.users
      DROP CONSTRAINT users_role_allowed_check;
    ALTER TABLE public.users
      ADD CONSTRAINT users_role_allowed_check CHECK (role IN ('student', 'moderator', 'admin'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND conname = 'users_status_allowed_check'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_status_allowed_check CHECK (status IN ('active', 'suspended'));
  END IF;
END
$$;

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS module TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS ip_address TEXT;

UPDATE public.audit_logs
SET module = COALESCE(module, entity_type, 'system'),
    description = COALESCE(description, action, 'Recorded security event');

ALTER TABLE public.audit_logs
  ALTER COLUMN module SET DEFAULT 'system',
  ALTER COLUMN module SET NOT NULL,
  ALTER COLUMN description SET DEFAULT '',
  ALTER COLUMN description SET NOT NULL;

ALTER TABLE public.course_resources
  ADD COLUMN IF NOT EXISTS source_note TEXT;

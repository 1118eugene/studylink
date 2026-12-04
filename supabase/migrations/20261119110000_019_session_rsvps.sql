CREATE TABLE IF NOT EXISTS public.session_rsvps (
  session_id BIGINT NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('attending', 'maybe', 'not_attending')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, user_id)
);

CREATE INDEX IF NOT EXISTS session_rsvps_user_updated_idx
  ON public.session_rsvps (user_id, updated_at DESC);

ALTER TABLE public.session_rsvps ENABLE ROW LEVEL SECURITY;

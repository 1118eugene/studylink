CREATE TABLE IF NOT EXISTS learning_activity (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_id BIGINT REFERENCES resources(id) ON DELETE SET NULL,
  resource_title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_activity_user_created
  ON learning_activity(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_learning_activity_created
  ON learning_activity(created_at DESC);

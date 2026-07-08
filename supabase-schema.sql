-- Down app schema
-- Run this in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  duration_hours NUMERIC DEFAULT 2,
  target_week TEXT,
  created_by TEXT NOT NULL,
  status TEXT DEFAULT 'open',
  decided_time TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY,
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  submitted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS availabilities (
  id UUID PRIMARY KEY,
  participant_id UUID REFERENCES participants(id) ON DELETE CASCADE,
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  time_slots JSONB,
  raw_constraints TEXT,
  ai_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Security: enable RLS with NO policies = deny-all for anon/authenticated keys.
-- Our server uses the service role key, which bypasses RLS, so the app is
-- unaffected — but a leaked anon key can't read or write anything.
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE availabilities ENABLE ROW LEVEL SECURITY;

-- Data retention: purge sessions older than 45 days, daily at 04:00.
-- participants / availabilities are removed automatically via ON DELETE CASCADE.
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule('purge-old-sessions')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-old-sessions');

SELECT cron.schedule(
  'purge-old-sessions',
  '0 4 * * *',
  $$ DELETE FROM sessions WHERE created_at < NOW() - INTERVAL '45 days' $$
);

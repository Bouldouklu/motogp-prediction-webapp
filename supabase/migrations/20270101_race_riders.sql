-- Per-race rider list (roadmap 2027 #3).
-- A race with no rows here falls back to all active riders.

CREATE TABLE IF NOT EXISTS race_riders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  race_id UUID NOT NULL REFERENCES races(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES riders(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (race_id, rider_id)
);

CREATE INDEX IF NOT EXISTS idx_race_riders_race_id ON race_riders(race_id);

ALTER TABLE race_riders ENABLE ROW LEVEL SECURITY;

-- Public read; writes go through the service role (admin API routes only).
DROP POLICY IF EXISTS "Public can read race_riders" ON race_riders;
CREATE POLICY "Public can read race_riders" ON race_riders
  FOR SELECT USING (true);

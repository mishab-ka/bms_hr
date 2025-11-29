-- =====================================================
-- HR STAFF ACTIVITY TRACKING MIGRATION
-- Purpose: Track app state changes and user activities
-- to prevent time manipulation
-- =====================================================

-- Create activity log table
CREATE TABLE IF NOT EXISTS hr_staff_activity_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attendance_id UUID NOT NULL REFERENCES hr_staff_attendance(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL, -- 'app_resumed', 'app_backgrounded', 'call_made', 'lead_updated', 'activity_confirmed'
  activity_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB, -- Additional data like call_id, lead_id, etc.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_activity_log_staff ON hr_staff_activity_log(staff_user_id);
CREATE INDEX idx_activity_log_attendance ON hr_staff_activity_log(attendance_id);
CREATE INDEX idx_activity_log_timestamp ON hr_staff_activity_log(activity_timestamp);
CREATE INDEX idx_activity_log_type ON hr_staff_activity_log(activity_type);

-- Add active time tracking columns to attendance table
ALTER TABLE hr_staff_attendance 
ADD COLUMN IF NOT EXISTS active_work_seconds INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS background_seconds INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_activity_time TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS productivity_score INTEGER DEFAULT 100; -- 0-100 based on active time vs calls made

-- Create function to calculate active time
CREATE OR REPLACE FUNCTION calculate_active_time(attendance_uuid UUID)
RETURNS TABLE (
  active_seconds INTEGER,
  background_seconds INTEGER,
  total_seconds INTEGER,
  active_percentage INTEGER
) AS $$
DECLARE
  v_active_seconds INTEGER := 0;
  v_background_seconds INTEGER := 0;
  v_last_timestamp TIMESTAMPTZ;
  v_current_state TEXT := 'active';
  activity RECORD;
BEGIN
  -- Get first activity timestamp
  SELECT activity_timestamp INTO v_last_timestamp
  FROM hr_staff_activity_log
  WHERE attendance_id = attendance_uuid
  ORDER BY activity_timestamp ASC
  LIMIT 1;
  
  IF v_last_timestamp IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0, 100;
    RETURN;
  END IF;
  
  -- Loop through activities and calculate time
  FOR activity IN 
    SELECT * FROM hr_staff_activity_log
    WHERE attendance_id = attendance_uuid
    ORDER BY activity_timestamp ASC
  LOOP
    DECLARE
      v_duration INTEGER;
    BEGIN
      v_duration := EXTRACT(EPOCH FROM (activity.activity_timestamp - v_last_timestamp))::INTEGER;
      
      IF v_current_state = 'active' THEN
        v_active_seconds := v_active_seconds + v_duration;
      ELSE
        v_background_seconds := v_background_seconds + v_duration;
      END IF;
      
      -- Update state
      IF activity.activity_type = 'app_backgrounded' THEN
        v_current_state := 'background';
      ELSIF activity.activity_type = 'app_resumed' THEN
        v_current_state := 'active';
      END IF;
      
      v_last_timestamp := activity.activity_timestamp;
    END;
  END LOOP;
  
  -- Add time from last activity to now if attendance is still active
  DECLARE
    v_is_active BOOLEAN;
    v_now TIMESTAMPTZ := NOW();
  BEGIN
    SELECT is_active INTO v_is_active
    FROM hr_staff_attendance
    WHERE id = attendance_uuid;
    
    IF v_is_active AND v_current_state = 'active' THEN
      v_active_seconds := v_active_seconds + EXTRACT(EPOCH FROM (v_now - v_last_timestamp))::INTEGER;
    END IF;
  END;
  
  RETURN QUERY SELECT 
    v_active_seconds,
    v_background_seconds,
    v_active_seconds + v_background_seconds AS total_seconds,
    CASE 
      WHEN (v_active_seconds + v_background_seconds) > 0 
      THEN (v_active_seconds * 100 / (v_active_seconds + v_background_seconds))::INTEGER
      ELSE 100
    END AS active_percentage;
END;
$$ LANGUAGE plpgsql;

-- Create function to calculate productivity score
CREATE OR REPLACE FUNCTION calculate_productivity_score(attendance_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
  v_active_percentage INTEGER;
  v_calls_made INTEGER;
  v_hours_worked NUMERIC;
  v_calls_per_hour NUMERIC;
  v_score INTEGER;
BEGIN
  -- Get active percentage
  SELECT active_percentage INTO v_active_percentage
  FROM calculate_active_time(attendance_uuid);
  
  -- Get calls made during this attendance
  SELECT COUNT(*) INTO v_calls_made
  FROM hr_call_tracking ct
  JOIN hr_staff_attendance a ON ct.staff_user_id = a.staff_user_id
  WHERE a.id = attendance_uuid
  AND ct.created_at >= a.clock_in_time
  AND (a.clock_out_time IS NULL OR ct.created_at <= a.clock_out_time);
  
  -- Get hours worked
  SELECT 
    EXTRACT(EPOCH FROM (COALESCE(clock_out_time, NOW()) - clock_in_time)) / 3600
  INTO v_hours_worked
  FROM hr_staff_attendance
  WHERE id = attendance_uuid;
  
  -- Calculate calls per hour
  IF v_hours_worked > 0 THEN
    v_calls_per_hour := v_calls_made / v_hours_worked;
  ELSE
    v_calls_per_hour := 0;
  END IF;
  
  -- Calculate score (50% active time, 50% productivity)
  -- Active time: 0-50 points
  -- Calls per hour: 0-50 points (5+ calls/hour = 50 points)
  v_score := (v_active_percentage / 2) + LEAST(v_calls_per_hour * 10, 50);
  
  RETURN v_score;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update active time on clock out
CREATE OR REPLACE FUNCTION update_attendance_active_time()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.clock_out_time IS NOT NULL AND OLD.clock_out_time IS NULL THEN
    -- Calculate and update active time
    UPDATE hr_staff_attendance
    SET 
      active_work_seconds = (SELECT active_seconds FROM calculate_active_time(NEW.id)),
      background_seconds = (SELECT background_seconds FROM calculate_active_time(NEW.id)),
      productivity_score = calculate_productivity_score(NEW.id)
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_active_time
AFTER UPDATE OF clock_out_time ON hr_staff_attendance
FOR EACH ROW
EXECUTE FUNCTION update_attendance_active_time();

-- Create view for manager dashboard
CREATE OR REPLACE VIEW hr_staff_productivity_view AS
SELECT 
  a.id AS attendance_id,
  a.staff_user_id,
  u.name AS staff_name,
  a.clock_in_time,
  a.clock_out_time,
  a.total_work_duration_seconds,
  a.active_work_seconds,
  a.background_seconds,
  a.productivity_score,
  CASE 
    WHEN a.total_work_duration_seconds > 0 
    THEN (a.active_work_seconds * 100 / a.total_work_duration_seconds)
    ELSE 100
  END AS active_percentage,
  COUNT(DISTINCT ct.id) AS calls_made,
  COUNT(DISTINCT ct.id) FILTER (WHERE ct.status = 'joined') AS successful_calls,
  CASE 
    WHEN a.total_work_duration_seconds > 0 
    THEN ROUND((COUNT(DISTINCT ct.id)::NUMERIC / (a.total_work_duration_seconds / 3600.0))::NUMERIC, 2)
    ELSE 0
  END AS calls_per_hour
FROM hr_staff_attendance a
JOIN users u ON a.staff_user_id = u.id
LEFT JOIN hr_call_tracking ct ON ct.staff_user_id = a.staff_user_id 
  AND ct.created_at >= a.clock_in_time
  AND (a.clock_out_time IS NULL OR ct.created_at <= a.clock_out_time)
GROUP BY a.id, u.name;

-- Add RLS policies
ALTER TABLE hr_staff_activity_log ENABLE ROW LEVEL SECURITY;

-- Staff can view their own activity logs
CREATE POLICY "Staff can view own activity logs"
  ON hr_staff_activity_log
  FOR SELECT
  USING (
    staff_user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role IN ('hr_manager', 'admin')
    )
  );

-- Only system can insert activity logs (done via API)
CREATE POLICY "Staff can insert own activity logs"
  ON hr_staff_activity_log
  FOR INSERT
  WITH CHECK (staff_user_id = auth.uid());

-- Grant permissions
GRANT SELECT ON hr_staff_activity_log TO authenticated;
GRANT INSERT ON hr_staff_activity_log TO authenticated;
GRANT SELECT ON hr_staff_productivity_view TO authenticated;

COMMENT ON TABLE hr_staff_activity_log IS 'Tracks app state changes and user activities for time tracking accuracy';
COMMENT ON FUNCTION calculate_active_time IS 'Calculates active vs background time for an attendance session';
COMMENT ON FUNCTION calculate_productivity_score IS 'Calculates productivity score (0-100) based on active time and calls made';
COMMENT ON VIEW hr_staff_productivity_view IS 'Manager view of staff productivity with active time tracking';

-- HR STAFF ACTIVITY TRACKING MIGRATION
-- Purpose: Track app state changes and user activities
-- to prevent time manipulation
-- =====================================================

-- Create activity log table
CREATE TABLE IF NOT EXISTS hr_staff_activity_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attendance_id UUID NOT NULL REFERENCES hr_staff_attendance(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL, -- 'app_resumed', 'app_backgrounded', 'call_made', 'lead_updated', 'activity_confirmed'
  activity_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB, -- Additional data like call_id, lead_id, etc.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_activity_log_staff ON hr_staff_activity_log(staff_user_id);
CREATE INDEX idx_activity_log_attendance ON hr_staff_activity_log(attendance_id);
CREATE INDEX idx_activity_log_timestamp ON hr_staff_activity_log(activity_timestamp);
CREATE INDEX idx_activity_log_type ON hr_staff_activity_log(activity_type);

-- Add active time tracking columns to attendance table
ALTER TABLE hr_staff_attendance 
ADD COLUMN IF NOT EXISTS active_work_seconds INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS background_seconds INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_activity_time TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS productivity_score INTEGER DEFAULT 100; -- 0-100 based on active time vs calls made

-- Create function to calculate active time
CREATE OR REPLACE FUNCTION calculate_active_time(attendance_uuid UUID)
RETURNS TABLE (
  active_seconds INTEGER,
  background_seconds INTEGER,
  total_seconds INTEGER,
  active_percentage INTEGER
) AS $$
DECLARE
  v_active_seconds INTEGER := 0;
  v_background_seconds INTEGER := 0;
  v_last_timestamp TIMESTAMPTZ;
  v_current_state TEXT := 'active';
  activity RECORD;
BEGIN
  -- Get first activity timestamp
  SELECT activity_timestamp INTO v_last_timestamp
  FROM hr_staff_activity_log
  WHERE attendance_id = attendance_uuid
  ORDER BY activity_timestamp ASC
  LIMIT 1;
  
  IF v_last_timestamp IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0, 100;
    RETURN;
  END IF;
  
  -- Loop through activities and calculate time
  FOR activity IN 
    SELECT * FROM hr_staff_activity_log
    WHERE attendance_id = attendance_uuid
    ORDER BY activity_timestamp ASC
  LOOP
    DECLARE
      v_duration INTEGER;
    BEGIN
      v_duration := EXTRACT(EPOCH FROM (activity.activity_timestamp - v_last_timestamp))::INTEGER;
      
      IF v_current_state = 'active' THEN
        v_active_seconds := v_active_seconds + v_duration;
      ELSE
        v_background_seconds := v_background_seconds + v_duration;
      END IF;
      
      -- Update state
      IF activity.activity_type = 'app_backgrounded' THEN
        v_current_state := 'background';
      ELSIF activity.activity_type = 'app_resumed' THEN
        v_current_state := 'active';
      END IF;
      
      v_last_timestamp := activity.activity_timestamp;
    END;
  END LOOP;
  
  -- Add time from last activity to now if attendance is still active
  DECLARE
    v_is_active BOOLEAN;
    v_now TIMESTAMPTZ := NOW();
  BEGIN
    SELECT is_active INTO v_is_active
    FROM hr_staff_attendance
    WHERE id = attendance_uuid;
    
    IF v_is_active AND v_current_state = 'active' THEN
      v_active_seconds := v_active_seconds + EXTRACT(EPOCH FROM (v_now - v_last_timestamp))::INTEGER;
    END IF;
  END;
  
  RETURN QUERY SELECT 
    v_active_seconds,
    v_background_seconds,
    v_active_seconds + v_background_seconds AS total_seconds,
    CASE 
      WHEN (v_active_seconds + v_background_seconds) > 0 
      THEN (v_active_seconds * 100 / (v_active_seconds + v_background_seconds))::INTEGER
      ELSE 100
    END AS active_percentage;
END;
$$ LANGUAGE plpgsql;

-- Create function to calculate productivity score
CREATE OR REPLACE FUNCTION calculate_productivity_score(attendance_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
  v_active_percentage INTEGER;
  v_calls_made INTEGER;
  v_hours_worked NUMERIC;
  v_calls_per_hour NUMERIC;
  v_score INTEGER;
BEGIN
  -- Get active percentage
  SELECT active_percentage INTO v_active_percentage
  FROM calculate_active_time(attendance_uuid);
  
  -- Get calls made during this attendance
  SELECT COUNT(*) INTO v_calls_made
  FROM hr_call_tracking ct
  JOIN hr_staff_attendance a ON ct.staff_user_id = a.staff_user_id
  WHERE a.id = attendance_uuid
  AND ct.created_at >= a.clock_in_time
  AND (a.clock_out_time IS NULL OR ct.created_at <= a.clock_out_time);
  
  -- Get hours worked
  SELECT 
    EXTRACT(EPOCH FROM (COALESCE(clock_out_time, NOW()) - clock_in_time)) / 3600
  INTO v_hours_worked
  FROM hr_staff_attendance
  WHERE id = attendance_uuid;
  
  -- Calculate calls per hour
  IF v_hours_worked > 0 THEN
    v_calls_per_hour := v_calls_made / v_hours_worked;
  ELSE
    v_calls_per_hour := 0;
  END IF;
  
  -- Calculate score (50% active time, 50% productivity)
  -- Active time: 0-50 points
  -- Calls per hour: 0-50 points (5+ calls/hour = 50 points)
  v_score := (v_active_percentage / 2) + LEAST(v_calls_per_hour * 10, 50);
  
  RETURN v_score;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update active time on clock out
CREATE OR REPLACE FUNCTION update_attendance_active_time()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.clock_out_time IS NOT NULL AND OLD.clock_out_time IS NULL THEN
    -- Calculate and update active time
    UPDATE hr_staff_attendance
    SET 
      active_work_seconds = (SELECT active_seconds FROM calculate_active_time(NEW.id)),
      background_seconds = (SELECT background_seconds FROM calculate_active_time(NEW.id)),
      productivity_score = calculate_productivity_score(NEW.id)
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_active_time
AFTER UPDATE OF clock_out_time ON hr_staff_attendance
FOR EACH ROW
EXECUTE FUNCTION update_attendance_active_time();

-- Create view for manager dashboard
CREATE OR REPLACE VIEW hr_staff_productivity_view AS
SELECT 
  a.id AS attendance_id,
  a.staff_user_id,
  u.name AS staff_name,
  a.clock_in_time,
  a.clock_out_time,
  a.total_work_duration_seconds,
  a.active_work_seconds,
  a.background_seconds,
  a.productivity_score,
  CASE 
    WHEN a.total_work_duration_seconds > 0 
    THEN (a.active_work_seconds * 100 / a.total_work_duration_seconds)
    ELSE 100
  END AS active_percentage,
  COUNT(DISTINCT ct.id) AS calls_made,
  COUNT(DISTINCT ct.id) FILTER (WHERE ct.status = 'joined') AS successful_calls,
  CASE 
    WHEN a.total_work_duration_seconds > 0 
    THEN ROUND((COUNT(DISTINCT ct.id)::NUMERIC / (a.total_work_duration_seconds / 3600.0))::NUMERIC, 2)
    ELSE 0
  END AS calls_per_hour
FROM hr_staff_attendance a
JOIN users u ON a.staff_user_id = u.id
LEFT JOIN hr_call_tracking ct ON ct.staff_user_id = a.staff_user_id 
  AND ct.created_at >= a.clock_in_time
  AND (a.clock_out_time IS NULL OR ct.created_at <= a.clock_out_time)
GROUP BY a.id, u.name;

-- Add RLS policies
ALTER TABLE hr_staff_activity_log ENABLE ROW LEVEL SECURITY;

-- Staff can view their own activity logs
CREATE POLICY "Staff can view own activity logs"
  ON hr_staff_activity_log
  FOR SELECT
  USING (
    staff_user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() 
      AND role IN ('hr_manager', 'admin')
    )
  );

-- Only system can insert activity logs (done via API)
CREATE POLICY "Staff can insert own activity logs"
  ON hr_staff_activity_log
  FOR INSERT
  WITH CHECK (staff_user_id = auth.uid());

-- Grant permissions
GRANT SELECT ON hr_staff_activity_log TO authenticated;
GRANT INSERT ON hr_staff_activity_log TO authenticated;
GRANT SELECT ON hr_staff_productivity_view TO authenticated;

COMMENT ON TABLE hr_staff_activity_log IS 'Tracks app state changes and user activities for time tracking accuracy';
COMMENT ON FUNCTION calculate_active_time IS 'Calculates active vs background time for an attendance session';
COMMENT ON FUNCTION calculate_productivity_score IS 'Calculates productivity score (0-100) based on active time and calls made';
COMMENT ON VIEW hr_staff_productivity_view IS 'Manager view of staff productivity with active time tracking';


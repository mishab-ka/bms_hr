-- =====================================================
-- Staff Assignments Table Migration
-- =====================================================
-- Purpose: Track manager-staff assignments and active status
-- Created: 2024
-- =====================================================

-- Drop existing table if exists (be careful in production!)
-- DROP TABLE IF EXISTS hr_staff_assignments CASCADE;

-- Create hr_staff_assignments table
CREATE TABLE IF NOT EXISTS hr_staff_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hr_manager_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hr_staff_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  assigned_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  -- Ensure one manager can only assign one staff member once
  CONSTRAINT unique_manager_staff UNIQUE(hr_manager_user_id, hr_staff_user_id)
);

-- =====================================================
-- Indexes for Performance
-- =====================================================

-- Index on manager_id for quick lookup of all staff assigned to a manager
CREATE INDEX IF NOT EXISTS idx_staff_assignments_manager 
ON hr_staff_assignments(hr_manager_user_id);

-- Index on staff_id for quick lookup of who assigned a staff member
CREATE INDEX IF NOT EXISTS idx_staff_assignments_staff 
ON hr_staff_assignments(hr_staff_user_id);

-- Index on is_active for filtering active/inactive staff
CREATE INDEX IF NOT EXISTS idx_staff_assignments_active 
ON hr_staff_assignments(is_active);

-- Composite index for common query pattern
CREATE INDEX IF NOT EXISTS idx_staff_assignments_manager_active 
ON hr_staff_assignments(hr_manager_user_id, is_active);

-- =====================================================
-- Triggers for Automatic Timestamp Updates
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_hr_staff_assignments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function before update
DROP TRIGGER IF EXISTS trigger_update_hr_staff_assignments_updated_at 
ON hr_staff_assignments;

CREATE TRIGGER trigger_update_hr_staff_assignments_updated_at
BEFORE UPDATE ON hr_staff_assignments
FOR EACH ROW
EXECUTE FUNCTION update_hr_staff_assignments_updated_at();

-- =====================================================
-- Row Level Security (RLS) Policies
-- =====================================================

-- Enable RLS
ALTER TABLE hr_staff_assignments ENABLE ROW LEVEL SECURITY;

-- Policy: Managers can view their own assignments
CREATE POLICY "Managers can view their assignments"
ON hr_staff_assignments
FOR SELECT
USING (
  auth.uid() = hr_manager_user_id 
  OR 
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'admin'
  )
);

-- Policy: Managers can insert assignments for themselves
CREATE POLICY "Managers can create assignments"
ON hr_staff_assignments
FOR INSERT
WITH CHECK (
  auth.uid() = hr_manager_user_id 
  OR 
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'admin'
  )
);

-- Policy: Managers can update their own assignments
CREATE POLICY "Managers can update their assignments"
ON hr_staff_assignments
FOR UPDATE
USING (
  auth.uid() = hr_manager_user_id 
  OR 
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'admin'
  )
);

-- Policy: Staff can view assignments where they are assigned
CREATE POLICY "Staff can view their own assignments"
ON hr_staff_assignments
FOR SELECT
USING (auth.uid() = hr_staff_user_id);

-- =====================================================
-- Sample Data (Optional - for testing)
-- =====================================================

-- Uncomment below to insert sample data
/*
-- Get a manager user ID
DO $$
DECLARE
  manager_id UUID;
  staff_id UUID;
BEGIN
  -- Get first manager
  SELECT id INTO manager_id FROM users WHERE role = 'hr_manager' LIMIT 1;
  
  -- Get first staff
  SELECT id INTO staff_id FROM users WHERE role = 'hr_staff' LIMIT 1;
  
  -- Insert sample assignment if both exist
  IF manager_id IS NOT NULL AND staff_id IS NOT NULL THEN
    INSERT INTO hr_staff_assignments 
      (hr_manager_user_id, hr_staff_user_id, is_active, assigned_at)
    VALUES 
      (manager_id, staff_id, true, NOW())
    ON CONFLICT (hr_manager_user_id, hr_staff_user_id) 
    DO NOTHING;
  END IF;
END $$;
*/

-- =====================================================
-- Verification Queries
-- =====================================================

-- Check table structure
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'hr_staff_assignments'
-- ORDER BY ordinal_position;

-- Check indexes
-- SELECT indexname, indexdef
-- FROM pg_indexes
-- WHERE tablename = 'hr_staff_assignments';

-- Check constraints
-- SELECT constraint_name, constraint_type
-- FROM information_schema.table_constraints
-- WHERE table_name = 'hr_staff_assignments';

-- =====================================================
-- Useful Queries for Management
-- =====================================================

-- Get all active assignments for a manager
-- SELECT 
--   a.*,
--   s.name as staff_name,
--   s.email_id as staff_email
-- FROM hr_staff_assignments a
-- JOIN users s ON s.id = a.hr_staff_user_id
-- WHERE a.hr_manager_user_id = 'manager-uuid'
--   AND a.is_active = true;

-- Get assignment counts per manager
-- SELECT 
--   u.name as manager_name,
--   COUNT(*) as total_assignments,
--   SUM(CASE WHEN a.is_active THEN 1 ELSE 0 END) as active_assignments
-- FROM hr_staff_assignments a
-- JOIN users u ON u.id = a.hr_manager_user_id
-- GROUP BY u.name;

-- Get staff without assignments
-- SELECT 
--   u.id,
--   u.name,
--   u.email_id
-- FROM users u
-- WHERE u.role = 'hr_staff'
--   AND NOT EXISTS (
--     SELECT 1 FROM hr_staff_assignments
--     WHERE hr_staff_user_id = u.id
--   );

-- =====================================================
-- Rollback (if needed)
-- =====================================================

-- To rollback this migration:
-- DROP TRIGGER IF EXISTS trigger_update_hr_staff_assignments_updated_at ON hr_staff_assignments;
-- DROP FUNCTION IF EXISTS update_hr_staff_assignments_updated_at();
-- DROP TABLE IF EXISTS hr_staff_assignments CASCADE;

-- =====================================================
-- End of Migration
-- =====================================================

-- Staff Assignments Table Migration
-- =====================================================
-- Purpose: Track manager-staff assignments and active status
-- Created: 2024
-- =====================================================

-- Drop existing table if exists (be careful in production!)
-- DROP TABLE IF EXISTS hr_staff_assignments CASCADE;

-- Create hr_staff_assignments table
CREATE TABLE IF NOT EXISTS hr_staff_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hr_manager_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hr_staff_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  assigned_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  -- Ensure one manager can only assign one staff member once
  CONSTRAINT unique_manager_staff UNIQUE(hr_manager_user_id, hr_staff_user_id)
);

-- =====================================================
-- Indexes for Performance
-- =====================================================

-- Index on manager_id for quick lookup of all staff assigned to a manager
CREATE INDEX IF NOT EXISTS idx_staff_assignments_manager 
ON hr_staff_assignments(hr_manager_user_id);

-- Index on staff_id for quick lookup of who assigned a staff member
CREATE INDEX IF NOT EXISTS idx_staff_assignments_staff 
ON hr_staff_assignments(hr_staff_user_id);

-- Index on is_active for filtering active/inactive staff
CREATE INDEX IF NOT EXISTS idx_staff_assignments_active 
ON hr_staff_assignments(is_active);

-- Composite index for common query pattern
CREATE INDEX IF NOT EXISTS idx_staff_assignments_manager_active 
ON hr_staff_assignments(hr_manager_user_id, is_active);

-- =====================================================
-- Triggers for Automatic Timestamp Updates
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_hr_staff_assignments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function before update
DROP TRIGGER IF EXISTS trigger_update_hr_staff_assignments_updated_at 
ON hr_staff_assignments;

CREATE TRIGGER trigger_update_hr_staff_assignments_updated_at
BEFORE UPDATE ON hr_staff_assignments
FOR EACH ROW
EXECUTE FUNCTION update_hr_staff_assignments_updated_at();

-- =====================================================
-- Row Level Security (RLS) Policies
-- =====================================================

-- Enable RLS
ALTER TABLE hr_staff_assignments ENABLE ROW LEVEL SECURITY;

-- Policy: Managers can view their own assignments
CREATE POLICY "Managers can view their assignments"
ON hr_staff_assignments
FOR SELECT
USING (
  auth.uid() = hr_manager_user_id 
  OR 
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'admin'
  )
);

-- Policy: Managers can insert assignments for themselves
CREATE POLICY "Managers can create assignments"
ON hr_staff_assignments
FOR INSERT
WITH CHECK (
  auth.uid() = hr_manager_user_id 
  OR 
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'admin'
  )
);

-- Policy: Managers can update their own assignments
CREATE POLICY "Managers can update their assignments"
ON hr_staff_assignments
FOR UPDATE
USING (
  auth.uid() = hr_manager_user_id 
  OR 
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.id = auth.uid() 
    AND users.role = 'admin'
  )
);

-- Policy: Staff can view assignments where they are assigned
CREATE POLICY "Staff can view their own assignments"
ON hr_staff_assignments
FOR SELECT
USING (auth.uid() = hr_staff_user_id);

-- =====================================================
-- Sample Data (Optional - for testing)
-- =====================================================

-- Uncomment below to insert sample data
/*
-- Get a manager user ID
DO $$
DECLARE
  manager_id UUID;
  staff_id UUID;
BEGIN
  -- Get first manager
  SELECT id INTO manager_id FROM users WHERE role = 'hr_manager' LIMIT 1;
  
  -- Get first staff
  SELECT id INTO staff_id FROM users WHERE role = 'hr_staff' LIMIT 1;
  
  -- Insert sample assignment if both exist
  IF manager_id IS NOT NULL AND staff_id IS NOT NULL THEN
    INSERT INTO hr_staff_assignments 
      (hr_manager_user_id, hr_staff_user_id, is_active, assigned_at)
    VALUES 
      (manager_id, staff_id, true, NOW())
    ON CONFLICT (hr_manager_user_id, hr_staff_user_id) 
    DO NOTHING;
  END IF;
END $$;
*/

-- =====================================================
-- Verification Queries
-- =====================================================

-- Check table structure
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'hr_staff_assignments'
-- ORDER BY ordinal_position;

-- Check indexes
-- SELECT indexname, indexdef
-- FROM pg_indexes
-- WHERE tablename = 'hr_staff_assignments';

-- Check constraints
-- SELECT constraint_name, constraint_type
-- FROM information_schema.table_constraints
-- WHERE table_name = 'hr_staff_assignments';

-- =====================================================
-- Useful Queries for Management
-- =====================================================

-- Get all active assignments for a manager
-- SELECT 
--   a.*,
--   s.name as staff_name,
--   s.email_id as staff_email
-- FROM hr_staff_assignments a
-- JOIN users s ON s.id = a.hr_staff_user_id
-- WHERE a.hr_manager_user_id = 'manager-uuid'
--   AND a.is_active = true;

-- Get assignment counts per manager
-- SELECT 
--   u.name as manager_name,
--   COUNT(*) as total_assignments,
--   SUM(CASE WHEN a.is_active THEN 1 ELSE 0 END) as active_assignments
-- FROM hr_staff_assignments a
-- JOIN users u ON u.id = a.hr_manager_user_id
-- GROUP BY u.name;

-- Get staff without assignments
-- SELECT 
--   u.id,
--   u.name,
--   u.email_id
-- FROM users u
-- WHERE u.role = 'hr_staff'
--   AND NOT EXISTS (
--     SELECT 1 FROM hr_staff_assignments
--     WHERE hr_staff_user_id = u.id
--   );

-- =====================================================
-- Rollback (if needed)
-- =====================================================

-- To rollback this migration:
-- DROP TRIGGER IF EXISTS trigger_update_hr_staff_assignments_updated_at ON hr_staff_assignments;
-- DROP FUNCTION IF EXISTS update_hr_staff_assignments_updated_at();
-- DROP TABLE IF EXISTS hr_staff_assignments CASCADE;

-- =====================================================
-- End of Migration
-- =====================================================


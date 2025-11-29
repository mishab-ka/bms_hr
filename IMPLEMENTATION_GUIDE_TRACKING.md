# 🚀 Quick Implementation Guide - Anti-Manipulation System

## Step 1: Database Setup (5 minutes)

### Option A: Supabase Dashboard
1. Go to your Supabase project
2. Click "SQL Editor"
3. Click "New Query"
4. Copy and paste the entire content of `supabase_activity_tracking_migration.sql`
5. Click "Run"
6. Wait for "Success" message

### Option B: Command Line
```bash
psql "your-supabase-connection-string" -f supabase_activity_tracking_migration.sql
```

## Step 2: Verify Installation (2 minutes)

Run this query in Supabase SQL Editor:
```sql
-- Check if tables were created
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('hr_staff_activity_log', 'hr_staff_productivity_view');

-- Should return 2 rows
```

## Step 3: Test the System (10 minutes)

### Test 1: App State Tracking
1. Open app on your test device
2. Login as HR staff
3. Click "Clock In" - Read and accept the notice
4. ✅ Verify: Timer starts
5. **Close the app** (swipe away or home button)
6. Wait 10 seconds
7. Reopen the app
8. ✅ Verify: Timer should have paused while app was closed

### Test 2: Idle Detection
1. Stay clocked in
2. Leave phone/app idle for 10 minutes (or reduce timer in code for testing)
3. ✅ Verify: Alert appears "Are you still working?"
4. Click "Yes, I'm Working"
5. ✅ Verify: Timer continues

### Test 3: Activity Tracking
1. While clocked in, go to "My Leads"
2. Make a call and save it
3. Check database:
```sql
SELECT * FROM hr_staff_activity_log 
WHERE activity_type = 'call_made' 
ORDER BY activity_timestamp DESC 
LIMIT 5;
```
4. ✅ Verify: New record appears

## Step 4: Create Manager Dashboard (Optional - Future Enhancement)

Currently, managers can query data directly. To create a UI dashboard:

```typescript
// In screens/manager/StaffProductivityScreen.tsx

const productivity = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .order('clock_in_time', { ascending: false });

// Display:
// - Staff name
// - Active percentage
// - Productivity score
// - Calls made
// - Timeline
```

## Step 5: Monitor and Adjust (Ongoing)

### Week 1: Monitor
- Check activity logs daily
- Look for any issues
- Gather staff feedback

### Adjustments You Can Make

**Change idle timeout** (currently 10 minutes):
```typescript
// In StaffDashboardScreen.tsx, line ~60
}, 10 * 60 * 1000); // Change 10 to desired minutes
```

**Change productivity score calculation**:
```sql
-- In migration file, function calculate_productivity_score
-- Adjust weights: currently 50% active time, 50% calls
-- You can change the formula
```

## 📊 Quick Reference: API Functions

### New Functions Added

```typescript
// Update app state (called automatically)
await staffAPI.updateAppState(userId, 'active' | 'background');

// Track activity (call when staff does something)
await staffAPI.trackActivity(userId, 'call_made' | 'activity_confirmed' | etc);

// Get active time stats
const stats = await staffAPI.getActiveTimeStats(userId, attendanceId);
// Returns: { totalTime, activeTime, backgroundTime, activePercentage }
```

## 🔍 Troubleshooting

### Timer not pausing when app closes
- Check: AppState listener is working
- Solution: Test on real device (may not work perfectly in simulator)
- Verify: Check activity_log table for 'app_backgrounded' events

### Idle alerts not appearing
- Check: Timer is set correctly (10 minutes by default)
- Solution: Reduce timeout for testing: `1 * 60 * 1000` (1 minute)
- Verify: Console logs show timer started

### No activity logs in database
- Check: RLS policies are correct
- Solution: Run migration again, ensure policies are created
- Verify: Test with direct SQL insert

### Low productivity scores for good workers
- Check: Are they making enough calls?
- Solution: Adjust productivity score formula
- Review: Active time might be low due to legitimate reasons

## 📈 Success Metrics

After 1 week, you should see:

✅ **Reduced Time Theft**
- Compare active time vs clocked time
- Target: >70% active time on average

✅ **Improved Productivity**
- Average calls per hour should increase
- Target: 3-5 calls per hour

✅ **Better Visibility**
- You know exactly who's working
- Can identify top performers

✅ **Fair Compensation**
- Pay based on active work time
- Honest workers are rewarded

## 🎯 Next Steps

### Immediate (Today)
- [ ] Run database migration
- [ ] Test on one device
- [ ] Verify activity logging works

### This Week
- [ ] Roll out to all staff
- [ ] Explain system transparently
- [ ] Monitor first week results

### This Month
- [ ] Analyze productivity data
- [ ] Adjust idle timeout if needed
- [ ] Create manager dashboard UI
- [ ] Set up weekly reports

### Future Enhancements
- [ ] Location tracking (optional)
- [ ] Screenshot capture (controversial)
- [ ] Integration with payroll
- [ ] Automated performance reviews
- [ ] Gamification (leaderboards)

## 💡 Pro Tips

1. **Be Transparent**: Tell staff about tracking upfront
2. **Start Gradually**: Monitor but don't punish immediately
3. **Use Data Wisely**: Look for patterns, not single incidents
4. **Reward Good Performance**: Recognize high productivity scores
5. **Regular Reviews**: Weekly check-ins with low scorers

## 📞 Need Help?

Common commands for monitoring:

```sql
-- See today's activity for a staff member
SELECT * FROM hr_staff_activity_log
WHERE staff_user_id = 'user-uuid'
AND activity_timestamp >= CURRENT_DATE
ORDER BY activity_timestamp DESC;

-- Check productivity scores
SELECT * FROM hr_staff_productivity_view
WHERE clock_in_time >= CURRENT_DATE
ORDER BY productivity_score ASC;

-- Find low performers
SELECT 
  staff_name,
  active_percentage,
  productivity_score,
  calls_made
FROM hr_staff_productivity_view
WHERE clock_in_time >= CURRENT_DATE - INTERVAL '7 days'
AND productivity_score < 60
ORDER BY productivity_score ASC;
```

---

**Remember**: The goal is not to punish staff, but to ensure fair work and fair pay. This system helps identify issues early and have constructive conversations with data to back it up.


## Step 1: Database Setup (5 minutes)

### Option A: Supabase Dashboard
1. Go to your Supabase project
2. Click "SQL Editor"
3. Click "New Query"
4. Copy and paste the entire content of `supabase_activity_tracking_migration.sql`
5. Click "Run"
6. Wait for "Success" message

### Option B: Command Line
```bash
psql "your-supabase-connection-string" -f supabase_activity_tracking_migration.sql
```

## Step 2: Verify Installation (2 minutes)

Run this query in Supabase SQL Editor:
```sql
-- Check if tables were created
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('hr_staff_activity_log', 'hr_staff_productivity_view');

-- Should return 2 rows
```

## Step 3: Test the System (10 minutes)

### Test 1: App State Tracking
1. Open app on your test device
2. Login as HR staff
3. Click "Clock In" - Read and accept the notice
4. ✅ Verify: Timer starts
5. **Close the app** (swipe away or home button)
6. Wait 10 seconds
7. Reopen the app
8. ✅ Verify: Timer should have paused while app was closed

### Test 2: Idle Detection
1. Stay clocked in
2. Leave phone/app idle for 10 minutes (or reduce timer in code for testing)
3. ✅ Verify: Alert appears "Are you still working?"
4. Click "Yes, I'm Working"
5. ✅ Verify: Timer continues

### Test 3: Activity Tracking
1. While clocked in, go to "My Leads"
2. Make a call and save it
3. Check database:
```sql
SELECT * FROM hr_staff_activity_log 
WHERE activity_type = 'call_made' 
ORDER BY activity_timestamp DESC 
LIMIT 5;
```
4. ✅ Verify: New record appears

## Step 4: Create Manager Dashboard (Optional - Future Enhancement)

Currently, managers can query data directly. To create a UI dashboard:

```typescript
// In screens/manager/StaffProductivityScreen.tsx

const productivity = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .order('clock_in_time', { ascending: false });

// Display:
// - Staff name
// - Active percentage
// - Productivity score
// - Calls made
// - Timeline
```

## Step 5: Monitor and Adjust (Ongoing)

### Week 1: Monitor
- Check activity logs daily
- Look for any issues
- Gather staff feedback

### Adjustments You Can Make

**Change idle timeout** (currently 10 minutes):
```typescript
// In StaffDashboardScreen.tsx, line ~60
}, 10 * 60 * 1000); // Change 10 to desired minutes
```

**Change productivity score calculation**:
```sql
-- In migration file, function calculate_productivity_score
-- Adjust weights: currently 50% active time, 50% calls
-- You can change the formula
```

## 📊 Quick Reference: API Functions

### New Functions Added

```typescript
// Update app state (called automatically)
await staffAPI.updateAppState(userId, 'active' | 'background');

// Track activity (call when staff does something)
await staffAPI.trackActivity(userId, 'call_made' | 'activity_confirmed' | etc);

// Get active time stats
const stats = await staffAPI.getActiveTimeStats(userId, attendanceId);
// Returns: { totalTime, activeTime, backgroundTime, activePercentage }
```

## 🔍 Troubleshooting

### Timer not pausing when app closes
- Check: AppState listener is working
- Solution: Test on real device (may not work perfectly in simulator)
- Verify: Check activity_log table for 'app_backgrounded' events

### Idle alerts not appearing
- Check: Timer is set correctly (10 minutes by default)
- Solution: Reduce timeout for testing: `1 * 60 * 1000` (1 minute)
- Verify: Console logs show timer started

### No activity logs in database
- Check: RLS policies are correct
- Solution: Run migration again, ensure policies are created
- Verify: Test with direct SQL insert

### Low productivity scores for good workers
- Check: Are they making enough calls?
- Solution: Adjust productivity score formula
- Review: Active time might be low due to legitimate reasons

## 📈 Success Metrics

After 1 week, you should see:

✅ **Reduced Time Theft**
- Compare active time vs clocked time
- Target: >70% active time on average

✅ **Improved Productivity**
- Average calls per hour should increase
- Target: 3-5 calls per hour

✅ **Better Visibility**
- You know exactly who's working
- Can identify top performers

✅ **Fair Compensation**
- Pay based on active work time
- Honest workers are rewarded

## 🎯 Next Steps

### Immediate (Today)
- [ ] Run database migration
- [ ] Test on one device
- [ ] Verify activity logging works

### This Week
- [ ] Roll out to all staff
- [ ] Explain system transparently
- [ ] Monitor first week results

### This Month
- [ ] Analyze productivity data
- [ ] Adjust idle timeout if needed
- [ ] Create manager dashboard UI
- [ ] Set up weekly reports

### Future Enhancements
- [ ] Location tracking (optional)
- [ ] Screenshot capture (controversial)
- [ ] Integration with payroll
- [ ] Automated performance reviews
- [ ] Gamification (leaderboards)

## 💡 Pro Tips

1. **Be Transparent**: Tell staff about tracking upfront
2. **Start Gradually**: Monitor but don't punish immediately
3. **Use Data Wisely**: Look for patterns, not single incidents
4. **Reward Good Performance**: Recognize high productivity scores
5. **Regular Reviews**: Weekly check-ins with low scorers

## 📞 Need Help?

Common commands for monitoring:

```sql
-- See today's activity for a staff member
SELECT * FROM hr_staff_activity_log
WHERE staff_user_id = 'user-uuid'
AND activity_timestamp >= CURRENT_DATE
ORDER BY activity_timestamp DESC;

-- Check productivity scores
SELECT * FROM hr_staff_productivity_view
WHERE clock_in_time >= CURRENT_DATE
ORDER BY productivity_score ASC;

-- Find low performers
SELECT 
  staff_name,
  active_percentage,
  productivity_score,
  calls_made
FROM hr_staff_productivity_view
WHERE clock_in_time >= CURRENT_DATE - INTERVAL '7 days'
AND productivity_score < 60
ORDER BY productivity_score ASC;
```

---

**Remember**: The goal is not to punish staff, but to ensure fair work and fair pay. This system helps identify issues early and have constructive conversations with data to back it up.


# 🌐 Web App API Reference - Staff Monitoring System

Complete API reference for your web application to monitor HR staff activity, productivity, and prevent time manipulation.

## 📋 Table of Contents
1. [Authentication](#authentication)
2. [Real-Time Monitoring](#real-time-monitoring)
3. [Activity Tracking](#activity-tracking)
4. [Productivity Analytics](#productivity-analytics)
5. [Staff Management](#staff-management)
6. [Reports & Export](#reports--export)

---

## 🔐 Authentication

### Login
```http
POST /auth/v1/token
Content-Type: application/json

{
  "email": "manager@company.com",
  "password": "password123",
  "grant_type": "password"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGci...",
  "token_type": "bearer",
  "expires_in": 3600,
  "refresh_token": "...",
  "user": {
    "id": "uuid",
    "email": "manager@company.com",
    "role": "hr_manager"
  }
}
```

### Verify User Role
```javascript
// Supabase Query
const { data: user } = await supabase
  .from('users')
  .select('id, name, email_id, role')
  .eq('id', userId)
  .single();

// Ensure role is 'hr_manager' or 'admin'
if (!['hr_manager', 'admin'].includes(user.role)) {
  throw new Error('Unauthorized');
}
```

---

## 👀 Real-Time Monitoring

### Get All Currently Active Staff
**Who's working RIGHT NOW?**

```javascript
// Supabase Query
const { data: activeStaff } = await supabase
  .from('hr_staff_attendance')
  .select(`
    id,
    staff_user_id,
    clock_in_time,
    active_work_seconds,
    background_seconds,
    last_activity_time,
    users:staff_user_id (
      name,
      email_id,
      phone_number
    )
  `)
  .eq('is_active', true)
  .gte('clock_in_time', new Date().toISOString().split('T')[0])
  .order('clock_in_time', { ascending: false });
```

**Response:**
```json
[
  {
    "id": "attendance-uuid-1",
    "staff_user_id": "user-uuid-1",
    "clock_in_time": "2024-01-15T09:00:00Z",
    "active_work_seconds": 7200,
    "background_seconds": 1800,
    "last_activity_time": "2024-01-15T11:30:45Z",
    "users": {
      "name": "John Doe",
      "email_id": "john@company.com",
      "phone_number": "1234567890"
    }
  }
]
```

**Display on Web:**
```javascript
// Calculate metrics
const totalSeconds = active_work_seconds + background_seconds;
const activePercentage = (active_work_seconds / totalSeconds * 100).toFixed(1);
const isCurrentlyActive = 
  (new Date() - new Date(last_activity_time)) < 60000; // < 1 minute ago

// UI Display
{
  "name": "John Doe",
  "status": isCurrentlyActive ? "🟢 Active" : "⚠️ Idle",
  "clockedIn": "2h 30m ago",
  "activeTime": "2h 0m",
  "activePercentage": "80%",
  "lastActivity": "30 seconds ago"
}
```

### Get Staff Activity Timeline
**What has a staff member been doing?**

```javascript
const { data: timeline } = await supabase
  .from('hr_staff_activity_log')
  .select('*')
  .eq('staff_user_id', staffUserId)
  .gte('activity_timestamp', todayStart)
  .order('activity_timestamp', { ascending: false })
  .limit(50);
```

**Response:**
```json
[
  {
    "id": "log-uuid-1",
    "staff_user_id": "user-uuid",
    "attendance_id": "attendance-uuid",
    "activity_type": "call_made",
    "activity_timestamp": "2024-01-15T10:45:30Z",
    "metadata": {
      "call_id": "call-uuid",
      "lead_name": "Jane Smith",
      "status": "hot_lead"
    }
  },
  {
    "activity_type": "app_backgrounded",
    "activity_timestamp": "2024-01-15T10:30:00Z"
  },
  {
    "activity_type": "app_resumed",
    "activity_timestamp": "2024-01-15T10:35:00Z"
  }
]
```

**Activity Types:**
- `app_resumed` - App opened/came to foreground
- `app_backgrounded` - App closed/went to background
- `call_made` - Staff made a call
- `lead_updated` - Staff updated a lead
- `activity_confirmed` - Staff confirmed they're working (idle alert)

### Real-Time Updates (WebSocket)
```javascript
// Subscribe to attendance changes
const subscription = supabase
  .channel('attendance-updates')
  .on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'hr_staff_attendance',
      filter: 'is_active=eq.true'
    },
    (payload) => {
      console.log('Staff attendance updated:', payload);
      updateDashboard(payload.new);
    }
  )
  .subscribe();

// Subscribe to activity logs
const activitySub = supabase
  .channel('activity-updates')
  .on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'hr_staff_activity_log'
    },
    (payload) => {
      console.log('New activity:', payload);
      addToTimeline(payload.new);
    }
  )
  .subscribe();
```

---

## 📊 Productivity Analytics

### Get Today's Productivity Dashboard
```javascript
const { data: productivity } = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .gte('clock_in_time', new Date().toISOString().split('T')[0])
  .order('productivity_score', { ascending: false });
```

**Response:**
```json
[
  {
    "attendance_id": "uuid",
    "staff_user_id": "uuid",
    "staff_name": "John Doe",
    "clock_in_time": "2024-01-15T09:00:00Z",
    "clock_out_time": null,
    "total_work_duration_seconds": 9000,
    "active_work_seconds": 7200,
    "background_seconds": 1800,
    "productivity_score": 85,
    "active_percentage": 80,
    "calls_made": 12,
    "successful_calls": 5,
    "calls_per_hour": 4.8
  }
]
```

### Calculate Productivity Metrics
```javascript
// Get detailed productivity for a staff member
const { data } = await supabase
  .rpc('calculate_productivity_score', {
    attendance_uuid: attendanceId
  });

// Returns: score (0-100)
// Formula: 50% active time + 50% call productivity
```

### Get Active vs Background Time
```javascript
const { data } = await supabase
  .rpc('calculate_active_time', {
    attendance_uuid: attendanceId
  });
```

**Response:**
```json
{
  "active_seconds": 7200,
  "background_seconds": 1800,
  "total_seconds": 9000,
  "active_percentage": 80
}
```

---

## 📈 Staff Management

### Get All Staff with Current Status
```javascript
const { data: allStaff } = await supabase
  .from('users')
  .select(`
    id,
    name,
    email_id,
    phone_number,
    role,
    created_at,
    hr_staff_attendance!staff_user_id (
      id,
      clock_in_time,
      clock_out_time,
      is_active,
      active_work_seconds,
      productivity_score
    )
  `)
  .eq('role', 'hr_staff')
  .order('name');
```

### Get Staff Performance History (Last 7 Days)
```javascript
const sevenDaysAgo = new Date();
sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

const { data: history } = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .eq('staff_user_id', staffUserId)
  .gte('clock_in_time', sevenDaysAgo.toISOString())
  .order('clock_in_time', { ascending: false });
```

### Get Low Performers Alert
```javascript
// Staff with productivity score < 60 today
const { data: lowPerformers } = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .gte('clock_in_time', new Date().toISOString().split('T')[0])
  .lt('productivity_score', 60)
  .order('productivity_score', { ascending: true });
```

### Get Staff with Low Active Time
```javascript
// Staff with active time < 60% today
const { data: lowActiveStaff } = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .gte('clock_in_time', new Date().toISOString().split('T')[0])
  .lt('active_percentage', 60)
  .order('active_percentage', { ascending: true });
```

---

## 📞 Call Tracking

### Get All Calls Today
```javascript
const { data: calls } = await supabase
  .from('hr_call_tracking')
  .select(`
    *,
    staff:staff_user_id (
      name,
      email_id
    )
  `)
  .gte('called_date', new Date().toISOString().split('T')[0])
  .order('created_at', { ascending: false });
```

### Get Calls by Staff Member
```javascript
const { data: staffCalls } = await supabase
  .from('hr_call_tracking')
  .select('*')
  .eq('staff_user_id', staffUserId)
  .gte('called_date', startDate)
  .lte('called_date', endDate)
  .order('created_at', { ascending: false });
```

### Get Conversion Metrics
```javascript
const { data: metrics } = await supabase
  .from('hr_call_tracking')
  .select('status')
  .eq('staff_user_id', staffUserId)
  .gte('called_date', new Date().toISOString().split('T')[0]);

const total = metrics.length;
const joined = metrics.filter(m => m.status === 'joined').length;
const conversionRate = ((joined / total) * 100).toFixed(1);
```

---

## 🚨 Alerts & Notifications

### Get Manipulation Alerts
```javascript
// Detect potential manipulation patterns
const alerts = [];

// Alert 1: Very low active time
const lowActiveTime = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .gte('clock_in_time', new Date().toISOString().split('T')[0])
  .lt('active_percentage', 40);

lowActiveTime.data?.forEach(staff => {
  alerts.push({
    type: 'LOW_ACTIVE_TIME',
    severity: 'HIGH',
    staff_name: staff.staff_name,
    message: `${staff.staff_name} has only ${staff.active_percentage}% active time`,
    data: staff
  });
});

// Alert 2: No calls for 2+ hours while clocked in
const idleStaff = await supabase
  .from('hr_staff_attendance')
  .select(`
    *,
    users:staff_user_id (name),
    hr_call_tracking (created_at)
  `)
  .eq('is_active', true)
  .gte('clock_in_time', twoHoursAgo);

idleStaff.data?.forEach(staff => {
  const recentCalls = staff.hr_call_tracking.filter(
    call => new Date(call.created_at) > twoHoursAgo
  );
  
  if (recentCalls.length === 0) {
    alerts.push({
      type: 'NO_ACTIVITY',
      severity: 'MEDIUM',
      staff_name: staff.users.name,
      message: `${staff.users.name} has not made any calls in 2+ hours`,
      data: staff
    });
  }
});

// Alert 3: Timer running overnight (potential forgot to clock out)
const overnightTimers = await supabase
  .from('hr_staff_attendance')
  .select('*, users:staff_user_id (name)')
  .eq('is_active', true)
  .lt('clock_in_time', yesterday);

overnightTimers.data?.forEach(staff => {
  alerts.push({
    type: 'OVERNIGHT_TIMER',
    severity: 'CRITICAL',
    staff_name: staff.users.name,
    message: `${staff.users.name} has timer running for ${Math.floor((Date.now() - new Date(staff.clock_in_time)) / 3600000)} hours`,
    data: staff
  });
});
```

---

## 📊 Reports & Export

### Daily Summary Report
```javascript
const { data: dailySummary } = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .gte('clock_in_time', new Date().toISOString().split('T')[0])
  .order('productivity_score', { ascending: false });

// Calculate totals
const summary = {
  date: new Date().toISOString().split('T')[0],
  total_staff: dailySummary.length,
  total_calls: dailySummary.reduce((sum, s) => sum + s.calls_made, 0),
  total_active_hours: dailySummary.reduce((sum, s) => sum + (s.active_work_seconds / 3600), 0),
  avg_productivity: (dailySummary.reduce((sum, s) => sum + s.productivity_score, 0) / dailySummary.length).toFixed(1),
  avg_active_percentage: (dailySummary.reduce((sum, s) => sum + s.active_percentage, 0) / dailySummary.length).toFixed(1),
  staff_details: dailySummary
};
```

### Weekly Performance Report
```javascript
const sevenDaysAgo = new Date();
sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

const { data: weeklyData } = await supabase
  .from('hr_staff_productivity_view')
  .select('*')
  .gte('clock_in_time', sevenDaysAgo.toISOString())
  .order('clock_in_time', { ascending: true });

// Group by staff and date
const staffPerformance = {};
weeklyData.forEach(record => {
  if (!staffPerformance[record.staff_user_id]) {
    staffPerformance[record.staff_user_id] = {
      name: record.staff_name,
      days_worked: 0,
      total_calls: 0,
      avg_productivity: 0,
      avg_active_percentage: 0,
      daily_records: []
    };
  }
  
  const staff = staffPerformance[record.staff_user_id];
  staff.days_worked++;
  staff.total_calls += record.calls_made;
  staff.daily_records.push(record);
});

// Calculate averages
Object.values(staffPerformance).forEach(staff => {
  staff.avg_productivity = (
    staff.daily_records.reduce((sum, r) => sum + r.productivity_score, 0) / 
    staff.days_worked
  ).toFixed(1);
  
  staff.avg_active_percentage = (
    staff.daily_records.reduce((sum, r) => sum + r.active_percentage, 0) / 
    staff.days_worked
  ).toFixed(1);
});
```

### Export to CSV
```javascript
function exportToCSV(data) {
  const headers = [
    'Date',
    'Staff Name',
    'Clock In',
    'Clock Out',
    'Total Hours',
    'Active Hours',
    'Active %',
    'Calls Made',
    'Successful Calls',
    'Calls/Hour',
    'Productivity Score'
  ];
  
  const rows = data.map(record => [
    record.clock_in_time.split('T')[0],
    record.staff_name,
    new Date(record.clock_in_time).toLocaleTimeString(),
    record.clock_out_time ? new Date(record.clock_out_time).toLocaleTimeString() : 'Still Working',
    (record.total_work_duration_seconds / 3600).toFixed(2),
    (record.active_work_seconds / 3600).toFixed(2),
    record.active_percentage,
    record.calls_made,
    record.successful_calls,
    record.calls_per_hour,
    record.productivity_score
  ]);
  
  const csv = [headers, ...rows]
    .map(row => row.join(','))
    .join('\n');
  
  return csv;
}
```

---

## 🔄 Common Use Cases

### Dashboard: Who's Working Now?
```javascript
async function getCurrentlyWorkingStaff() {
  const { data } = await supabase
    .from('hr_staff_attendance')
    .select(`
      id,
      clock_in_time,
      active_work_seconds,
      background_seconds,
      last_activity_time,
      users:staff_user_id (name)
    `)
    .eq('is_active', true)
    .gte('clock_in_time', new Date().toISOString().split('T')[0]);
  
  return data.map(staff => {
    const secondsSinceActivity = 
      (Date.now() - new Date(staff.last_activity_time).getTime()) / 1000;
    const isActive = secondsSinceActivity < 60; // Active in last minute
    
    return {
      name: staff.users.name,
      status: isActive ? 'Active' : 'Idle',
      activeTime: formatSeconds(staff.active_work_seconds),
      backgroundTime: formatSeconds(staff.background_seconds),
      lastActivity: formatTimeAgo(staff.last_activity_time)
    };
  });
}
```

### Find Underperformers
```javascript
async function findUnderperformers(minScore = 50) {
  const { data } = await supabase
    .from('hr_staff_productivity_view')
    .select('*')
    .gte('clock_in_time', new Date().toISOString().split('T')[0])
    .lt('productivity_score', minScore)
    .order('productivity_score', { ascending: true });
  
  return data;
}
```

### Staff Performance Comparison
```javascript
async function compareStaffPerformance(dateRange = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - dateRange);
  
  const { data } = await supabase
    .from('hr_staff_productivity_view')
    .select('*')
    .gte('clock_in_time', startDate.toISOString());
  
  // Group by staff
  const staffStats = {};
  data.forEach(record => {
    if (!staffStats[record.staff_user_id]) {
      staffStats[record.staff_user_id] = {
        name: record.staff_name,
        totalCalls: 0,
        avgProductivity: [],
        avgActivePercentage: [],
        daysWorked: 0
      };
    }
    
    const stats = staffStats[record.staff_user_id];
    stats.totalCalls += record.calls_made;
    stats.avgProductivity.push(record.productivity_score);
    stats.avgActivePercentage.push(record.active_percentage);
    stats.daysWorked++;
  });
  
  // Calculate averages and rank
  const rankings = Object.values(staffStats).map(staff => ({
    name: staff.name,
    totalCalls: staff.totalCalls,
    avgProductivity: (
      staff.avgProductivity.reduce((a, b) => a + b, 0) / staff.avgProductivity.length
    ).toFixed(1),
    avgActivePercentage: (
      staff.avgActivePercentage.reduce((a, b) => a + b, 0) / staff.avgActivePercentage.length
    ).toFixed(1),
    daysWorked: staff.daysWorked,
    avgCallsPerDay: (staff.totalCalls / staff.daysWorked).toFixed(1)
  }));
  
  // Sort by productivity
  rankings.sort((a, b) => b.avgProductivity - a.avgProductivity);
  
  return rankings;
}
```

---

## 🛠️ Helper Functions

```javascript
// Format seconds to HH:MM:SS
function formatSeconds(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Format time ago (e.g., "2 minutes ago")
function formatTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  
  if (seconds < 60) return `${seconds} seconds ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
}

// Calculate productivity color
function getProductivityColor(score) {
  if (score >= 80) return '#10B981'; // Green
  if (score >= 60) return '#F59E0B'; // Orange
  return '#EF4444'; // Red
}
```

---

## 🔐 Security & Permissions

All queries should include proper authorization:

```javascript
// Verify user is manager
const { data: user } = await supabase.auth.getUser();
const { data: profile } = await supabase
  .from('users')
  .select('role')
  .eq('id', user.id)
  .single();

if (!['hr_manager', 'admin'].includes(profile.role)) {
  throw new Error('Unauthorized');
}
```

---

## 📱 Integration Examples

### React Dashboard Component
```jsx
import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

export function StaffMonitoringDashboard() {
  const [activeStaff, setActiveStaff] = useState([]);
  
  useEffect(() => {
    loadActiveStaff();
    
    // Subscribe to real-time updates
    const subscription = supabase
      .channel('attendance-updates')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'hr_staff_attendance'
      }, () => {
        loadActiveStaff();
      })
      .subscribe();
    
    return () => subscription.unsubscribe();
  }, []);
  
  async function loadActiveStaff() {
    const { data } = await supabase
      .from('hr_staff_productivity_view')
      .select('*')
      .gte('clock_in_time', new Date().toISOString().split('T')[0])
      .order('productivity_score', { ascending: false });
    
    setActiveStaff(data || []);
  }
  
  return (
    <div className="dashboard">
      <h1>Currently Working Staff</h1>
      <div className="staff-grid">
        {activeStaff.map(staff => (
          <div key={staff.attendance_id} className="staff-card">
            <h3>{staff.staff_name}</h3>
            <div className="metrics">
              <div>Active Time: {formatSeconds(staff.active_work_seconds)}</div>
              <div>Active %: {staff.active_percentage}%</div>
              <div>Calls Made: {staff.calls_made}</div>
              <div className="productivity">
                Productivity: <span style={{ color: getProductivityColor(staff.productivity_score) }}>
                  {staff.productivity_score}/100
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## 🎯 Quick Start Checklist

1. ✅ Run database migration: `supabase_activity_tracking_migration.sql`
2. ✅ Set up Supabase client in your web app
3. ✅ Implement authentication
4. ✅ Create dashboard to show active staff
5. ✅ Add real-time subscriptions
6. ✅ Create reports page
7. ✅ Set up alerts for low performers

---

**This API reference provides everything your web app needs to monitor staff, detect manipulation, and ensure productivity!** 🚀


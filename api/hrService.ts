/**
 * Complete HR Service API
 * Based on MOBILE_APP_API_REFERENCE.md
 */
import { supabase } from "../lib/supabase";
import {
  getTodayDateString,
  getTodayStartIST,
  getTodayEndIST,
  formatDateTimeForDB,
  formatDateForDB,
  getDateRange,
  getStartOfDayIST,
  getEndOfDayIST,
  getTodayIST,
  formatDateForDisplay,
  formatDateTimeForDisplay,
  formatDurationHHMMSS,
  isToday,
} from "../lib/dateUtils";

// =====================================================
// AUTHENTICATION APIs
// =====================================================

export const authAPI = {
  /**
   * Login with email and password
   */
  login: async (email: string, password: string) => {
    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (authError) throw authError;

      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("id, name, email_id, role, phone_number")
        .eq("id", authData.user.id)
        .single();

      if (userError) throw userError;

      // Validate role
      if (!["hr_staff", "hr_manager", "admin"].includes(userData.role)) {
        throw new Error("Access denied. HR role required.");
      }

      return { success: true, user: userData };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Logout current user
   */
  logout: async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Get current session
   */
  getSession: async () => {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();
    return session;
  },

  /**
   * Check if user is logged in
   */
  isLoggedIn: async () => {
    const session = await authAPI.getSession();
    return !!session;
  },
};

// =====================================================
// HR STAFF APIs
// =====================================================

export const staffAPI = {
  /**
   * Get my assigned leads with filters
   */
  getMyLeads: async (userId: string, filters: any = {}) => {
    let query = supabase
      .from("hr_leads")
      .select("*")
      .eq("assigned_staff_user_id", userId)
      .order("created_at", { ascending: false });

    if (filters.status) {
      query = query.eq("status", filters.status);
    }

    if (filters.search) {
      query = query.or(
        `name.ilike.%${filters.search}%,phone.ilike.%${filters.search}%`
      );
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  /**
   * Get today's stats
   */
  getTodayStats: async (userId: string) => {
    const today = getTodayDateString();

    const { data, error } = await supabase
      .from("hr_staff_daily_stats")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("date", today)
      .maybeSingle();

    if (error) throw error;

    return (
      data || {
        total_calls: 0,
        successful_calls: 0,
        leads_joined: 0,
        hot_leads_generated: 0,
        conversion_rate: 0,
        total_call_duration: 0,
      }
    );
  },

  /**
   * Clock in
   */
  clockIn: async (userId: string) => {
    const { data, error} = await supabase
      .from("hr_staff_attendance")
      .insert([
        {
          staff_user_id: userId,
          clock_in_time: formatDateTimeForDB(),
          is_active: true,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Clock out
   */
  clockOut: async (userId: string) => {
    // Get active attendance
    const { data: attendance } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("is_active", true)
      .single();

    if (!attendance) throw new Error("No active clock-in found");

    // Calculate duration
    const clockOutTime = new Date();
    const clockInTime = new Date(attendance.clock_in_time);
    const durationSeconds = Math.floor(
      (clockOutTime.getTime() - clockInTime.getTime()) / 1000
    );

    // Update record
    const { data, error } = await supabase
      .from("hr_staff_attendance")
      .update({
        clock_out_time: formatDateTimeForDB(clockOutTime),
        total_work_duration_seconds: durationSeconds,
        is_active: false,
      })
      .eq("id", attendance.id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Check clock in status
   */
  checkClockInStatus: async (userId: string) => {
    const todayStart = getTodayStartIST();

    const { data, error } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .gte("clock_in_time", todayStart)
      .eq("is_active", true)
      .maybeSingle();

    if (error) throw error;

    return {
      isClockedIn: !!data,
      attendance: data,
      duration: data ? getDuration(data.clock_in_time) : 0,
    };
  },

  /**
   * Update app state (active/background) for tracking
   */
  updateAppState: async (userId: string, state: "active" | "background") => {
    // Get active attendance
    const { data: attendance } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("is_active", true)
      .single();

    if (!attendance) return;

    // Log state change in activity tracking
    const { error } = await supabase.from("hr_staff_activity_log").insert([
      {
        staff_user_id: userId,
        attendance_id: attendance.id,
        activity_type: state === "active" ? "app_resumed" : "app_backgrounded",
        activity_timestamp: formatDateTimeForDB(),
      },
    ]);

    if (error) {
      console.error("Error logging app state:", error);
    }
  },

  /**
   * Track user activity
   */
  trackActivity: async (userId: string, activityType: string) => {
    // Get active attendance
    const { data: attendance } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("is_active", true)
      .single();

    if (!attendance) return;

    // Log activity
    const { error } = await supabase.from("hr_staff_activity_log").insert([
      {
        staff_user_id: userId,
        attendance_id: attendance.id,
        activity_type: activityType,
        activity_timestamp: formatDateTimeForDB(),
      },
    ]);

    if (error) {
      console.error("Error tracking activity:", error);
    }
  },

  /**
   * Update active time in real-time
   */
  updateActiveTime: async (
    userId: string,
    attendanceId: string,
    activeSeconds: number
  ) => {
    const { error } = await supabase
      .from("hr_staff_attendance")
      .update({
        active_work_seconds: activeSeconds,
        last_activity_time: formatDateTimeForDB(),
      })
      .eq("id", attendanceId)
      .eq("staff_user_id", userId);

    if (error) throw error;
  },

  /**
   * Get active time statistics
   */
  getActiveTimeStats: async (userId: string, attendanceId: string) => {
    // Get all activity logs for this attendance
    const { data: activities } = await supabase
      .from("hr_staff_activity_log")
      .select("*")
      .eq("attendance_id", attendanceId)
      .order("activity_timestamp", { ascending: true });

    if (!activities || activities.length === 0) {
      return {
        totalTime: 0,
        activeTime: 0,
        backgroundTime: 0,
        inactiveTime: 0,
      };
    }

    // Calculate time spent in each state
    let activeTime = 0;
    let backgroundTime = 0;
    let lastTimestamp = new Date(activities[0].activity_timestamp);
    let currentState = "active";

    for (let i = 0; i < activities.length; i++) {
      const activity = activities[i];
      const timestamp = new Date(activity.activity_timestamp);
      const duration = timestamp.getTime() - lastTimestamp.getTime();

      if (currentState === "active") {
        activeTime += duration;
      } else {
        backgroundTime += duration;
      }

      // Update state
      if (activity.activity_type === "app_backgrounded") {
        currentState = "background";
      } else if (activity.activity_type === "app_resumed") {
        currentState = "active";
      }

      lastTimestamp = timestamp;
    }

    // Add time from last activity to now if still active
    if (currentState === "active") {
      activeTime += new Date().getTime() - lastTimestamp.getTime();
    }

    const totalTime = activeTime + backgroundTime;

    return {
      totalTime: Math.floor(totalTime / 1000), // in seconds
      activeTime: Math.floor(activeTime / 1000),
      backgroundTime: Math.floor(backgroundTime / 1000),
      activePercentage:
        totalTime > 0 ? Math.round((activeTime / totalTime) * 100) : 0,
    };
  },

  /**
   * Save call tracking
   */
  saveCallTracking: async (userId: string, callData: any) => {
    // 1. Insert call tracking
    const { data: callRecord, error: callError } = await supabase
      .from("hr_call_tracking")
      .insert([
        {
          lead_id: callData.leadId,
          staff_user_id: userId,
          name: callData.name,
          phone: callData.phone,
          status: callData.status,
          called_date: new Date().toISOString().split("T")[0],
          callback_date: callData.callbackDate || null,
          joining_date: callData.joiningDate || null,
          notes: callData.notes,
          source: callData.source,
          call_duration: callData.duration,
          created_at: new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (callError) throw callError;

    // 2. Update daily stats manually (in case trigger doesn't work)
    try {
      await staffAPI.updateDailyStats(userId);
    } catch (error) {
      console.error("Error updating daily stats:", error);
      // Don't throw - let the call save succeed even if stats update fails
    }

    // 3. Update lead if needed (including name, phone, status, dates)
    const updateData: any = {};
    if (callData.name) updateData.name = callData.name;
    if (callData.phone) updateData.phone = callData.phone;
    if (callData.status) updateData.status = callData.status;
    if (callData.joiningDate) updateData.joining_date = callData.joiningDate;
    if (callData.callbackDate) updateData.callback_date = callData.callbackDate;
    if (callData.source) updateData.source = callData.source;

    if (Object.keys(updateData).length > 0) {
      const { error: updateError } = await supabase
        .from("hr_leads")
        .update(updateData)
        .eq("id", callData.leadId);

      if (updateError) {
        console.error("Error updating lead:", updateError);
      }
    }

    // 3. Log activity
    await supabase.from("hr_lead_activities").insert([
      {
        lead_id: callData.leadId,
        staff_user_id: userId,
        activity_type: "call_completed",
        description: `Call completed - Status: ${callData.status}`,
        metadata: { duration: callData.duration },
      },
    ]);

    // 4. Trigger daily stats aggregation
    const today = new Date().toISOString().split("T")[0];
    await supabase.rpc("aggregate_daily_stats", {
      p_staff_user_id: userId,
      p_date: today,
    });

    return callRecord;
  },

  /**
   * Get call history
   */
  getCallHistory: async (userId: string, limit: number = 50) => {
    const { data, error } = await supabase
      .from("hr_call_tracking")
      .select("*")
      .eq("staff_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data;
  },

  /**
   * Get my WhatsApp numbers
   */
  getMyWhatsAppNumbers: async (userId: string) => {
    const { data, error } = await supabase
      .from("hr_whatsapp_numbers")
      .select("*")
      .eq("assigned_staff_user_id", userId)
      .eq("is_active", true);

    if (error) throw error;
    return data;
  },

  /**
   * Get daily history
   */
  getDailyHistory: async (userId: string, days: number = 7) => {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toISOString().split("T")[0];

    console.log(
      `Fetching daily history for user ${userId} from ${startDateStr}`
    );

    const { data, error } = await supabase
      .from("hr_staff_daily_stats")
      .select("*")
      .eq("staff_user_id", userId)
      .gte("date", startDateStr)
      .order("date", { ascending: false });

    if (error) {
      console.error("Error fetching daily history:", error);
      throw error;
    }

    console.log(`Fetched ${data?.length || 0} daily stat records`);

    // If no data in daily stats, try to aggregate from call tracking directly
    if (!data || data.length === 0) {
      console.log("No daily stats found, checking call tracking table...");

      const { data: calls, error: callsError } = await supabase
        .from("hr_call_tracking")
        .select("*")
        .eq("staff_user_id", userId)
        .gte("called_date", startDateStr)
        .order("called_date", { ascending: false });

      if (callsError) {
        console.error("Error fetching calls:", callsError);
        return [];
      }

      console.log(`Found ${calls?.length || 0} calls in tracking table`);

      if (!calls || calls.length === 0) {
        return [];
      }

      // Group calls by date and calculate stats
      const dailyStatsMap: { [date: string]: any } = {};

      calls.forEach((call) => {
        const date = call.called_date;

        if (!dailyStatsMap[date]) {
          dailyStatsMap[date] = {
            staff_user_id: userId,
            date,
            total_calls: 0,
            successful_calls: 0,
            failed_calls: 0,
            total_call_duration: 0,
            leads_joined: 0,
            hot_leads_generated: 0,
            callbacks_scheduled: 0,
          };
        }

        const stats = dailyStatsMap[date];
        stats.total_calls++;
        stats.total_call_duration += call.call_duration || 0;

        if (
          call.status === "hot_lead" ||
          call.status === "callback" ||
          call.status === "warm_lead"
        ) {
          stats.successful_calls++;
        }
        if (call.status === "not_interested" || call.status === "cold_lead") {
          stats.failed_calls++;
        }
        if (call.status === "joined") {
          stats.leads_joined++;
        }
        if (call.status === "hot_lead") {
          stats.hot_leads_generated++;
        }
        if (call.callback_date) {
          stats.callbacks_scheduled++;
        }
      });

      // Calculate averages and conversion rates
      const aggregatedStats = Object.values(dailyStatsMap).map(
        (stats: any) => ({
          ...stats,
          avg_call_duration:
            stats.total_calls > 0
              ? parseFloat(
                  (stats.total_call_duration / stats.total_calls).toFixed(2)
                )
              : 0,
          conversion_rate:
            stats.total_calls > 0
              ? parseFloat(
                  ((stats.successful_calls / stats.total_calls) * 100).toFixed(
                    2
                  )
                )
              : 0,
          leads_contacted: stats.total_calls,
        })
      );

      console.log("Aggregated stats from calls:", aggregatedStats);

      // Save to daily stats table for future use
      if (aggregatedStats.length > 0) {
        try {
          await supabase
            .from("hr_staff_daily_stats")
            .upsert(aggregatedStats, { onConflict: "staff_user_id,date" });
          console.log("Saved aggregated stats to daily_stats table");
        } catch (error) {
          console.error("Error saving aggregated stats:", error);
        }
      }

      return aggregatedStats;
    }

    return data;
  },

  /**
   * Manually update daily stats (in case trigger doesn't exist)
   */
  updateDailyStats: async (userId: string, date?: string) => {
    const targetDate = date || new Date().toISOString().split("T")[0];

    // Get all calls for this date
    const { data: calls, error: callsError } = await supabase
      .from("hr_call_tracking")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("called_date", targetDate);

    if (callsError) {
      console.error("Error fetching calls for daily stats:", callsError);
      return;
    }

    if (!calls || calls.length === 0) {
      console.log(
        `No calls found for ${targetDate}, skipping daily stats update`
      );
      return;
    }

    // Calculate stats
    const total_calls = calls.length;
    const successful_calls = calls.filter(
      (c) =>
        c.status === "hot_lead" ||
        c.status === "callback" ||
        c.status === "warm_lead"
    ).length;
    const failed_calls = calls.filter(
      (c) => c.status === "not_interested" || c.status === "cold_lead"
    ).length;
    const leads_joined = calls.filter((c) => c.status === "joined").length;
    const hot_leads_generated = calls.filter(
      (c) => c.status === "hot_lead"
    ).length;
    const callbacks_scheduled = calls.filter((c) => c.callback_date).length;
    const total_call_duration = calls.reduce(
      (sum, c) => sum + (c.call_duration || 0),
      0
    );
    const avg_call_duration =
      total_calls > 0 ? total_call_duration / total_calls : 0;
    const conversion_rate =
      total_calls > 0 ? (successful_calls / total_calls) * 100 : 0;

    // Status breakdown
    const statusBreakdown: { [key: string]: number } = {};
    calls.forEach((c) => {
      statusBreakdown[c.status] = (statusBreakdown[c.status] || 0) + 1;
    });

    // Source breakdown
    const sourceBreakdown: { [key: string]: number } = {};
    calls.forEach((c) => {
      if (c.source) {
        sourceBreakdown[c.source] = (sourceBreakdown[c.source] || 0) + 1;
      }
    });

    // Upsert daily stats
    const { error: upsertError } = await supabase
      .from("hr_staff_daily_stats")
      .upsert(
        {
          staff_user_id: userId,
          date: targetDate,
          total_calls,
          successful_calls,
          failed_calls,
          total_call_duration,
          avg_call_duration: parseFloat(avg_call_duration.toFixed(2)),
          leads_contacted: total_calls,
          hot_leads_generated,
          leads_joined,
          callbacks_scheduled,
          conversion_rate: parseFloat(conversion_rate.toFixed(2)),
          status_breakdown: statusBreakdown,
          source_breakdown: sourceBreakdown,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "staff_user_id,date" }
      );

    if (upsertError) {
      console.error("Error upserting daily stats:", upsertError);
      throw upsertError;
    }

    console.log(`Daily stats updated for ${userId} on ${targetDate}`);
  },

  /**
   * Get lead statuses
   */
  getLeadStatuses: async () => {
    const { data, error } = await supabase
      .from("hr_lead_statuses")
      .select("*")
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (error) throw error;
    return data;
  },

  /**
   * Get my targets
   */
  getMyTargets: async (userId: string) => {
    const today = new Date().toISOString().split("T")[0];

    const { data, error } = await supabase
      .from("hr_staff_targets")
      .select("*")
      .eq("staff_user_id", userId)
      .gte("end_date", today)
      .order("end_date", { ascending: true });

    if (error) throw error;
    return data;
  },
};

// =====================================================
// HR MANAGER APIs
// =====================================================

export const managerAPI = {
  /**
   * Get all staff
   */
  getAllStaff: async () => {
    const { data, error } = await supabase
      .from("users")
      .select("id, name, email_id, phone_number")
      .eq("role", "hr_staff")
      .order("name", { ascending: true });

    if (error) throw error;
    return data;
  },

  /**
   * Get staff with assignments
   */
  getStaffWithAssignments: async (managerId: string) => {
    // Check if user is HR Manager or Admin
    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("id", managerId)
      .single();

    if (
      !userData ||
      (userData.role !== "hr_manager" && userData.role !== "admin")
    ) {
      throw new Error("Unauthorized: Only managers can access staff records");
    }

    // Get all HR staff
    const { data: allStaff, error: allStaffError } = await supabase
      .from("users")
      .select("id, phone_number, name, email_id, role")
      .eq("role", "hr_staff")
      .order("name", { ascending: true });

    if (allStaffError) throw allStaffError;

    // Get staff assignments
    const { data: assignments, error: assignmentsError } = await supabase
      .from("hr_staff_assignments")
      .select("*")
      .eq("hr_manager_user_id", managerId)
      .order("assigned_at", { ascending: false });

    if (assignmentsError) throw assignmentsError;

    // Merge staff with their assignments
    const records =
      allStaff?.map((staff) => {
        const assignment = assignments?.find(
          (item) => item.hr_staff_user_id === staff.id
        );
        return {
          ...staff,
          assignmentId: assignment?.id ?? null,
          assignedAt: assignment?.assigned_at ?? null,
          is_active: assignment?.is_active ?? true, // Default to true if no assignment
        };
      }) || [];

    return records;
  },

  /**
   * Update staff active status
   */
  updateStaffStatus: async (
    managerId: string,
    staffId: string,
    isActive: boolean
  ) => {
    // Check if assignment exists
    const { data: existingAssignment } = await supabase
      .from("hr_staff_assignments")
      .select("id")
      .eq("hr_manager_user_id", managerId)
      .eq("hr_staff_user_id", staffId)
      .maybeSingle();

    if (existingAssignment) {
      // Update existing assignment
      const { data, error } = await supabase
        .from("hr_staff_assignments")
        .update({ is_active: isActive })
        .eq("id", existingAssignment.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      // Create new assignment
      const { data, error } = await supabase
        .from("hr_staff_assignments")
        .insert([
          {
            hr_manager_user_id: managerId,
            hr_staff_user_id: staffId,
            is_active: isActive,
            assigned_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (error) throw error;
      return data;
    }
  },

  /**
   * Bulk add leads
   */
  bulkAddLeads: async (
    phoneNumbers: string[],
    source: string = "manual",
    assignToStaffId?: string
  ) => {
    const leads = phoneNumbers.map((phone) => ({
      name: "Lead", // Default name to satisfy NOT NULL constraint
      phone: phone.trim(),
      source: source,
      status: "new",
      assigned_staff_user_id: assignToStaffId || null,
      created_at: new Date().toISOString(),
    }));

    const { data, error } = await supabase
      .from("hr_leads")
      .insert(leads)
      .select();

    if (error) throw error;
    return data;
  },

  /**
   * Delete a lead
   */
  deleteLead: async (leadId: string) => {
    const { error } = await supabase
      .from("hr_leads")
      .delete()
      .eq("id", leadId);

    if (error) throw error;
  },

  /**
   * Get staff details
   */
  getStaffDetails: async (staffId: string) => {
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("*")
      .eq("id", staffId)
      .single();

    if (userError) throw userError;

    // Get today's stats
    const today = new Date().toISOString().split("T")[0];
    const { data: todayStats } = await supabase
      .from("hr_staff_daily_stats")
      .select("*")
      .eq("staff_user_id", staffId)
      .eq("date", today)
      .maybeSingle();

    // Get assigned leads count
    const { count: leadsCount } = await supabase
      .from("hr_leads")
      .select("*", { count: "exact", head: true })
      .eq("assigned_staff_user_id", staffId);

    // Get assigned WhatsApp numbers
    const { data: whatsappNumbers } = await supabase
      .from("hr_whatsapp_numbers")
      .select("phone")
      .eq("assigned_staff_user_id", staffId)
      .eq("is_active", true);

    return {
      user,
      todayStats: todayStats || {},
      leadsCount: leadsCount || 0,
      whatsappNumbers: whatsappNumbers || [],
    };
  },

  /**
   * Get all leads with filters (without join)
   */
  getAllLeads: async (filters: any = {}) => {
    let query = supabase
      .from("hr_leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (filters.status) {
      query = query.eq("status", filters.status);
    }

    if (filters.staffId) {
      query = query.eq("assigned_staff_user_id", filters.staffId);
    }

    if (filters.search) {
      query = query.or(
        `name.ilike.%${filters.search}%,phone.ilike.%${filters.search}%`
      );
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  /**
   * Assign lead to staff
   */
  assignLeadToStaff: async (leadId: string, staffUserId: string) => {
    const { data, error } = await supabase
      .from("hr_leads")
      .update({ assigned_staff_user_id: staffUserId })
      .eq("id", leadId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Bulk assign leads
   */
  bulkAssignLeads: async (leadIds: string[], staffUserId: string) => {
    const { data, error } = await supabase
      .from("hr_leads")
      .update({ assigned_staff_user_id: staffUserId })
      .in("id", leadIds)
      .select();

    if (error) throw error;
    return data;
  },

  /**
   * Get team daily stats
   */
  getTeamDailyStats: async (
    startDate: string,
    staffId: string | null = null
  ) => {
    let query = supabase
      .from("hr_staff_daily_stats")
      .select("*")
      .gte("date", startDate)
      .order("date", { ascending: false });

    if (staffId) {
      query = query.eq("staff_user_id", staffId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  /**
   * Get live activity
   */
  getLiveActivity: async (hoursAgo: number = 24) => {
    const startTime = new Date(
      Date.now() - hoursAgo * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await supabase
      .from("hr_lead_activities")
      .select("*")
      .gte("created_at", startTime)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;
    return data || [];
  },

  /**
   * Get today's attendance
   */
  getTodayAttendance: async () => {
    const today = new Date().toISOString().split("T")[0];

    const { data, error } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .gte("clock_in_time", `${today}T00:00:00`)
      .order("clock_in_time", { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Create target
   */
  createTarget: async (targetData: any) => {
    const { data, error } = await supabase
      .from("hr_staff_targets")
      .insert([
        {
          staff_user_id: targetData.staffUserId,
          target_type: targetData.type,
          metric_name: targetData.metric,
          target_value: targetData.value,
          current_value: 0,
          start_date: targetData.startDate,
          end_date: targetData.endDate,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Update target
   */
  updateTarget: async (targetId: string, updates: any) => {
    const { data, error } = await supabase
      .from("hr_staff_targets")
      .update(updates)
      .eq("id", targetId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Delete target
   */
  deleteTarget: async (targetId: string) => {
    const { error } = await supabase
      .from("hr_staff_targets")
      .delete()
      .eq("id", targetId);

    if (error) throw error;
  },

  /**
   * Get all targets
   */
  getAllTargets: async (activeOnly: boolean = true) => {
    let query = supabase
      .from("hr_staff_targets")
      .select("*")
      .order("end_date", { ascending: true });

    if (activeOnly) {
      const today = new Date().toISOString().split("T")[0];
      query = query.gte("end_date", today);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  /**
   * Get joining calendar (without join)
   */
  getJoiningCalendar: async (startDate: string, endDate: string) => {
    const { data, error } = await supabase
      .from("hr_leads")
      .select("*")
      .not("joining_date", "is", null)
      .gte("joining_date", startDate)
      .lte("joining_date", endDate)
      .order("joining_date", { ascending: true });

    if (error) throw error;
    return data || [];
  },
};

// =====================================================
// UTILITY FUNCTIONS
// =====================================================

/**
 * Get duration in seconds from start time
 */
function getDuration(clockInTime: string): number {
  const now = new Date();
  const startTime = new Date(clockInTime);
  return Math.floor((now.getTime() - startTime.getTime()) / 1000);
}

/**
 * Format duration in seconds to readable string
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
}

/**
 * Format phone number
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("971")) {
    return `+${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(
      5,
      8
    )}-${cleaned.slice(8)}`;
  }
  return phone;
}

/**
 * Calculate conversion rate
 */
export function calculateConversionRate(
  successful: number,
  total: number
): number {
  if (total === 0) return 0;
  return Math.round((successful / total) * 100);
}

/**
 * Get status color
 */
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    joined: "#10B981",
    hot_lead: "#F59E0B",
    cold_lead: "#9003fc",
    callback: "#8B5CF6",
    conform: "#2ca628",
    not_interested: "#EF4444",
    call_not_picked: "#EF4444",
    new: "#3B82F6",
  };
  return colors[status] || "#6B7280";
}

// Re-export timezone-aware date utilities
export {
  getTodayDateString,
  getTodayIST,
  getTodayStartIST,
  getTodayEndIST,
  formatDateForDB,
  formatDateForDisplay,
  formatDateTimeForDisplay,
  formatDurationHHMMSS,
  getDateRange,
  isToday,
} from "../lib/dateUtils";

export default {
  auth: authAPI,
  staff: staffAPI,
  manager: managerAPI,
  utils: {
    formatDuration,
    formatPhoneNumber,
    calculateConversionRate,
    getStatusColor,
  },
};


    if (error) throw error;
  },

  /**
   * Get all targets
   */
  getAllTargets: async (activeOnly: boolean = true) => {
    let query = supabase
      .from("hr_staff_targets")
      .select("*")
      .order("end_date", { ascending: true });

    if (activeOnly) {
      const today = new Date().toISOString().split("T")[0];
      query = query.gte("end_date", today);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  /**
   * Get joining calendar (without join)
   */
  getJoiningCalendar: async (startDate: string, endDate: string) => {
    const { data, error } = await supabase
      .from("hr_leads")
      .select("*")
      .not("joining_date", "is", null)
      .gte("joining_date", startDate)
      .lte("joining_date", endDate)
      .order("joining_date", { ascending: true });

    if (error) throw error;
    return data || [];
  },
};

// =====================================================
// UTILITY FUNCTIONS
// =====================================================

/**
 * Get duration in seconds from start time
 */
function getDuration(clockInTime: string): number {
  const now = new Date();
  const startTime = new Date(clockInTime);
  return Math.floor((now.getTime() - startTime.getTime()) / 1000);
}

/**
 * Format duration in seconds to readable string
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
}

/**
 * Format phone number
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("971")) {
    return `+${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(
      5,
      8
    )}-${cleaned.slice(8)}`;
  }
  return phone;
}

/**
 * Calculate conversion rate
 */
export function calculateConversionRate(
  successful: number,
  total: number
): number {
  if (total === 0) return 0;
  return Math.round((successful / total) * 100);
}

/**
 * Get status color
 */
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    joined: "#10B981",
    hot_lead: "#F59E0B",
    cold_lead: "#9003fc",
    callback: "#8B5CF6",
    conform: "#2ca628",
    not_interested: "#EF4444",
    call_not_picked: "#EF4444",
    new: "#3B82F6",
  };
  return colors[status] || "#6B7280";
}

// Re-export timezone-aware date utilities
export {
  getTodayDateString,
  getTodayIST,
  getTodayStartIST,
  getTodayEndIST,
  formatDateForDB,
  formatDateForDisplay,
  formatDateTimeForDisplay,
  formatDurationHHMMSS,
  getDateRange,
  isToday,
} from "../lib/dateUtils";

export default {
  auth: authAPI,
  staff: staffAPI,
  manager: managerAPI,
  utils: {
    formatDuration,
    formatPhoneNumber,
    calculateConversionRate,
    getStatusColor,
  },
};

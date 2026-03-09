/**
 * Complete HR Service API
 * Based on MOBILE_APP_API_REFERENCE.md
 */
import {
  supabase,
  isRefreshTokenError,
  handleRefreshTokenError,
} from "../lib/supabase";
import { getTodayDateString as getTodayDateStringIST } from "../lib/dateUtils";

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
      // Force sign out - don't check session first, just try to sign out
      // This is more reliable on Android
      const { error } = await supabase.auth.signOut();

      // Even if there's an error, try to clear the session
      // On Android, sometimes the session is already cleared but signOut throws an error
      if (error) {
        const errorMessage = error.message || "";

        // If it's a session missing error, we're already logged out - that's success
        if (
          errorMessage.includes("session missing") ||
          errorMessage.includes("Auth session missing") ||
          errorMessage.includes("No active session")
        ) {
          console.log("Session already cleared - logout successful");
          return { success: true };
        }

        // For other errors, log but still try to proceed
        console.warn(
          "Sign out error (will still attempt logout):",
          error.message
        );
      }

      // Double-check: verify session is cleared
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        // Session still exists, try one more time
        console.log("Session still exists, attempting second sign out");
        await supabase.auth.signOut();
      }

      // Always return success - auth state listener will handle navigation
      // Even if there were errors, we want to allow logout
      return { success: true };
    } catch (error: any) {
      // Handle any errors gracefully
      const errorMessage = error?.message || "";

      if (
        errorMessage.includes("session missing") ||
        errorMessage.includes("Auth session missing") ||
        errorMessage.includes("No active session")
      ) {
        // Already logged out - this is actually success
        console.log("Session already cleared - logout successful");
        return { success: true };
      }

      // For other errors, log but still return success
      // The user wants to logout, so we should allow it
      console.error("Logout error (but allowing logout):", error);
      return { success: true };
    }
  },

  /**
   * Get current session
   */
  getSession: async () => {
    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      // Handle refresh token errors
      if (error) {
        if (isRefreshTokenError(error)) {
          await handleRefreshTokenError();
          return null;
        }
        throw error;
      }

      return session;
    } catch (error: any) {
      if (isRefreshTokenError(error)) {
        await handleRefreshTokenError();
        return null;
      }
      throw error;
    }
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
   * Get my assigned leads with filters and pagination
   */
  getMyLeads: async (
    userId: string,
    filters: any = {},
    page: number = 1,
    limit: number = 20
  ) => {
    let query = supabase
      .from("hr_leads")
      .select("*", { count: "exact" })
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

    // Apply pagination
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;
    return {
      data: data || [],
      total: count || 0,
      page,
      limit,
      hasMore: count ? from + (data?.length || 0) < count : false,
    };
  },

  /**
   * Get today's stats
   */
  getTodayStats: async (userId: string) => {
    const today = new Date().toISOString().split("T")[0];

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
    // Check if user is already clocked in - get the most recent one if multiple exist
    const today = new Date().toISOString().split("T")[0];
    const { data: existingAttendances } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .gte("clock_in_time", `${today}T00:00:00`)
      .eq("is_active", true)
      .order("clock_in_time", { ascending: false })
      .limit(1);

    if (existingAttendances && existingAttendances.length > 0) {
      // User is already clocked in, return the most recent record
      return existingAttendances[0];
    }

    // Create new clock in record
    const { data, error } = await supabase
      .from("hr_staff_attendance")
      .insert([
        {
          staff_user_id: userId,
          clock_in_time: new Date().toISOString(),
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
    // Get active attendance - get the most recent one if multiple exist
    const { data: attendances, error: fetchError } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("is_active", true)
      .order("clock_in_time", { ascending: false })
      .limit(1);

    if (fetchError) throw fetchError;
    if (!attendances || attendances.length === 0) {
      throw new Error("No active clock-in found");
    }

    const attendance = attendances[0];

    // If there are multiple active records, close all of them (data cleanup)
    if (attendances.length > 1) {
      console.warn(
        `Multiple active attendance records found for user ${userId}. Closing all.`
      );
      const clockOutTime = new Date();
      const attendanceIds = attendances.map((a) => a.id);

      // Close all active records except the most recent one (we'll handle that below)
      const otherIds = attendanceIds.slice(1);
      if (otherIds.length > 0) {
        await supabase
          .from("hr_staff_attendance")
          .update({
            clock_out_time: clockOutTime.toISOString(),
            is_active: false,
          })
          .in("id", otherIds);
      }
    }

    // Calculate duration for the most recent record
    const clockOutTime = new Date();
    const clockInTime = new Date(attendance.clock_in_time);
    const durationSeconds = Math.floor(
      (clockOutTime.getTime() - clockInTime.getTime()) / 1000
    );

    // Update the most recent record
    const { data, error } = await supabase
      .from("hr_staff_attendance")
      .update({
        clock_out_time: clockOutTime.toISOString(),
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
    const today = new Date().toISOString().split("T")[0];

    // Get the most recent active attendance if multiple exist
    const { data: attendances, error } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .gte("clock_in_time", `${today}T00:00:00`)
      .eq("is_active", true)
      .order("clock_in_time", { ascending: false })
      .limit(1);

    if (error) throw error;

    const data = attendances && attendances.length > 0 ? attendances[0] : null;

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
    // Get the most recent active attendance if multiple exist
    const { data: attendances, error: fetchError } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("is_active", true)
      .order("clock_in_time", { ascending: false })
      .limit(1);

    if (fetchError) {
      console.error(
        "Error fetching attendance for app state update:",
        fetchError
      );
      return;
    }
    if (!attendances || attendances.length === 0) return;

    const attendance = attendances[0];

    // Log state change in activity tracking
    const { error } = await supabase.from("hr_staff_activity_log").insert([
      {
        staff_user_id: userId,
        attendance_id: attendance.id,
        activity_type: state === "active" ? "app_resumed" : "app_backgrounded",
        activity_timestamp: new Date().toISOString(),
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
    // Get the most recent active attendance if multiple exist
    const { data: attendances, error: fetchError } = await supabase
      .from("hr_staff_attendance")
      .select("*")
      .eq("staff_user_id", userId)
      .eq("is_active", true)
      .order("clock_in_time", { ascending: false })
      .limit(1);

    if (fetchError) {
      console.error(
        "Error fetching attendance for activity tracking:",
        fetchError
      );
      return;
    }
    if (!attendances || attendances.length === 0) return;

    const attendance = attendances[0];

    // Log activity
    const { error } = await supabase.from("hr_staff_activity_log").insert([
      {
        staff_user_id: userId,
        attendance_id: attendance.id,
        activity_type: activityType,
        activity_timestamp: new Date().toISOString(),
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
        last_activity_time: new Date().toISOString(),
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
    // 1. Validate lead_id exists if provided
    let validLeadId: string | null = null;
    if (callData.leadId) {
      const { data: leadExists, error: leadCheckError } = await supabase
        .from("hr_leads")
        .select("id")
        .eq("id", callData.leadId)
        .maybeSingle();

      if (leadCheckError) {
        console.error("Error checking lead existence:", leadCheckError);
        // If check fails, set to null to avoid foreign key violation
        validLeadId = null;
      } else if (leadExists) {
        validLeadId = callData.leadId;
      } else {
        // Lead doesn't exist, set to null
        console.warn(
          `Lead with id ${callData.leadId} does not exist. Saving call without lead_id.`
        );
        validLeadId = null;
      }
    }

    // 2. Insert call tracking with validated lead_id
    const { data: callRecord, error: callError } = await supabase
      .from("hr_call_tracking")
      .insert([
        {
          lead_id: validLeadId,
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

    // 3. Update daily stats manually (in case trigger doesn't work)
    try {
      await staffAPI.updateDailyStats(userId);
    } catch (error) {
      console.error("Error updating daily stats:", error);
      // Don't throw - let the call save succeed even if stats update fails
    }

    // 4. Update lead with all fields (only if lead exists)
    if (validLeadId) {
      const updateData: any = {};
      if (callData.name) updateData.name = callData.name;
      if (callData.phone) updateData.phone = callData.phone;
      if (callData.status) updateData.status = callData.status;
      // Allow source to be set to empty string or null
      if (callData.source !== undefined) updateData.source = callData.source;
      // Allow joiningDate to be set to null (when cleared)
      if (callData.joiningDate !== undefined)
        updateData.joining_date = callData.joiningDate;
      // Allow callbackDate to be set to null (when cleared)
      if (callData.callbackDate !== undefined)
        updateData.callback_date = callData.callbackDate;
      // Allow notes to be empty
      if (callData.notes !== undefined) updateData.notes = callData.notes;
      updateData.updated_at = new Date().toISOString();

      if (Object.keys(updateData).length > 0) {
        const { error: updateError } = await supabase
          .from("hr_leads")
          .update(updateData)
          .eq("id", validLeadId);

        if (updateError) {
          console.error("Error updating lead:", updateError);
          // Throw error so user knows the update failed
          throw new Error(`Failed to update lead: ${updateError.message}`);
        }
      }

      // 5. Log activity (only if lead exists)
      try {
        await supabase.from("hr_lead_activities").insert([
          {
            lead_id: validLeadId,
            staff_user_id: userId,
            activity_type: "call_completed",
            description: `Call completed - Status: ${callData.status}`,
            metadata: { duration: callData.duration },
          },
        ]);
      } catch (activityError) {
        console.error("Error logging activity:", activityError);
        // Don't throw - call tracking was saved successfully
      }
    }

    // 6. Trigger daily stats aggregation
    const today = new Date().toISOString().split("T")[0];
    try {
      await supabase.rpc("aggregate_daily_stats", {
        p_staff_user_id: userId,
        p_date: today,
      });
    } catch (statsError) {
      console.error("Error aggregating daily stats:", statsError);
      // Don't throw - call tracking was saved successfully
    }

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

  /**
   * Get working hours for a date range (daily view)
   * Returns working hours data for the specified date range
   */
  getWorkingHoursRange: async (
    userId: string,
    startDate: string,
    endDate: string
  ) => {
    try {
      // Try using RPC function first (if database function exists)
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        "get_working_hours_range",
        {
          p_staff_user_id: userId,
          p_start_date: startDate,
          p_end_date: endDate,
        }
      );

      if (!rpcError && rpcData) {
        return rpcData;
      }

      // Fallback: Query directly from attendance table
      const { data: attendanceData, error: attendanceError } = await supabase
        .from("hr_staff_attendance")
        .select("*")
        .eq("staff_user_id", userId)
        .gte("clock_in_time", `${startDate}T00:00:00`)
        .lte("clock_in_time", `${endDate}T23:59:59`)
        .order("clock_in_time", { ascending: false });

      if (attendanceError) throw attendanceError;

      // Group by date and calculate hours
      const grouped: { [key: string]: any } = {};

      attendanceData?.forEach((record) => {
        const date = new Date(record.clock_in_time).toISOString().split("T")[0];

        if (!grouped[date]) {
          grouped[date] = {
            date,
            active_work_hours: 0,
            clock_in_time: null,
            clock_out_time: null,
            total_sessions: 0,
          };
        }

        const hours = (record.active_work_seconds || 0) / 3600.0;
        grouped[date].active_work_hours += hours;

        if (
          !grouped[date].clock_in_time ||
          record.clock_in_time < grouped[date].clock_in_time
        ) {
          grouped[date].clock_in_time = record.clock_in_time;
        }

        if (
          record.clock_out_time &&
          (!grouped[date].clock_out_time ||
            record.clock_out_time > grouped[date].clock_out_time)
        ) {
          grouped[date].clock_out_time = record.clock_out_time;
        }

        grouped[date].total_sessions += 1;
      });

      // Convert to array and round hours
      return Object.values(grouped).map((item: any) => ({
        ...item,
        active_work_hours: Math.round(item.active_work_hours * 100) / 100,
      }));
    } catch (error) {
      console.error("Error fetching working hours range:", error);
      throw error;
    }
  },

  /**
   * Get weekly working hours
   * Returns working hours data for the last 12 weeks
   */
  getWeeklyWorkingHours: async (userId: string, weekStart: Date) => {
    try {
      const weeks: any[] = [];
      const startDate = new Date(weekStart);

      // Get last 12 weeks
      for (let i = 0; i < 12; i++) {
        const weekStartDate = new Date(startDate);
        weekStartDate.setDate(weekStartDate.getDate() - i * 7);
        const weekEndDate = new Date(weekStartDate);
        weekEndDate.setDate(weekEndDate.getDate() + 6);

        const weekStartStr = weekStartDate.toISOString().split("T")[0];
        const weekEndStr = weekEndDate.toISOString().split("T")[0];

        // Query daily stats for this week
        const { data: dailyStats, error } = await supabase
          .from("hr_staff_daily_stats")
          .select("date, active_work_hours")
          .eq("staff_user_id", userId)
          .gte("date", weekStartStr)
          .lte("date", weekEndStr);

        if (error) throw error;

        const totalHours =
          dailyStats?.reduce(
            (sum, record) => sum + (record.active_work_hours || 0),
            0
          ) || 0;
        const daysWorked =
          dailyStats?.filter((record) => (record.active_work_hours || 0) > 0)
            .length || 0;

        weeks.push({
          week_start: weekStartStr,
          total_hours: Math.round(totalHours * 100) / 100,
          days_worked: daysWorked,
          avg_hours_per_day:
            daysWorked > 0
              ? Math.round((totalHours / daysWorked) * 100) / 100
              : 0,
        });
      }

      return weeks;
    } catch (error) {
      console.error("Error fetching weekly working hours:", error);
      throw error;
    }
  },

  /**
   * Get monthly working hours
   * Returns working hours data for the last 12 months
   */
  getMonthlyWorkingHours: async (userId: string) => {
    try {
      const months: any[] = [];
      const today = new Date();

      // Get last 12 months
      for (let i = 0; i < 12; i++) {
        const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const monthStart = new Date(year, month - 1, 1);
        const monthEnd = new Date(year, month, 0);

        const monthStartStr = monthStart.toISOString().split("T")[0];
        const monthEndStr = monthEnd.toISOString().split("T")[0];

        // Query daily stats for this month
        const { data: dailyStats, error } = await supabase
          .from("hr_staff_daily_stats")
          .select("date, active_work_hours")
          .eq("staff_user_id", userId)
          .gte("date", monthStartStr)
          .lte("date", monthEndStr);

        if (error) throw error;

        const totalHours =
          dailyStats?.reduce(
            (sum, record) => sum + (record.active_work_hours || 0),
            0
          ) || 0;
        const daysWorked =
          dailyStats?.filter((record) => (record.active_work_hours || 0) > 0)
            .length || 0;

        months.push({
          month: date.toLocaleString("default", { month: "long" }),
          year: year,
          total_hours: Math.round(totalHours * 100) / 100,
          days_worked: daysWorked,
          avg_hours_per_day:
            daysWorked > 0
              ? Math.round((totalHours / daysWorked) * 100) / 100
              : 0,
        });
      }

      return months;
    } catch (error) {
      console.error("Error fetching monthly working hours:", error);
      throw error;
    }
  },

  /**
   * Get daily task leads (leads less than 1 week old - created in the last 7 days)
   */
  getDailyTaskLeads: async (userId: string) => {
    try {
      // Calculate 7 days ago in IST (to exclude leads older than 1 week)
      const nowTime = new Date();
      const IST_OFFSET = 5.5 * 60 * 60 * 1000;
      const todayIST = new Date(nowTime.getTime() + IST_OFFSET);
      const sevenDaysAgoIST = new Date(todayIST);
      sevenDaysAgoIST.setUTCDate(sevenDaysAgoIST.getUTCDate() - 7);
      const sevenDaysAgo = sevenDaysAgoIST.toISOString().split("T")[0];

      // Get new leads that are less than 1 week old (created in the last 7 days)
      // created_at >= 7 days ago (to include all leads from the last 7 days, excluding older)
      const { data: newLeads, error: newLeadsError } = await supabase
        .from("hr_leads")
        .select("*")
        .eq("assigned_staff_user_id", userId)
        .eq("status", "new")
        .gte("created_at", `${sevenDaysAgo}T00:00:00`)
        .order("created_at", { ascending: false });

      if (newLeadsError) throw newLeadsError;

      // Get callback leads with callback_date less than 1 week old (within last 7 days)
      // callback_date >= 7 days ago (to include all callback dates from the last 7 days)
      const { data: callbackLeads, error: callbackLeadsError } = await supabase
        .from("hr_leads")
        .select("*")
        .eq("assigned_staff_user_id", userId)
        .not("callback_date", "is", null)
        .gte("callback_date", sevenDaysAgo)
        .order("callback_date", { ascending: true });

      if (callbackLeadsError) throw callbackLeadsError;

      // Get overdue leads: callback_date < today (past callback dates)
      const todayStr = todayIST.toISOString().split("T")[0];
      const { data: overdueLeads, error: overdueLeadsError } = await supabase
        .from("hr_leads")
        .select("*")
        .eq("assigned_staff_user_id", userId)
        .not("callback_date", "is", null)
        .lt("callback_date", todayStr)
        .gte("callback_date", sevenDaysAgo) // Only within last 7 days
        .order("callback_date", { ascending: true });

      if (overdueLeadsError) throw overdueLeadsError;

      return {
        newLeads: newLeads || [],
        callbackLeads: callbackLeads || [],
        overdueLeads: overdueLeads,
      };
    } catch (error) {
      console.error("Error fetching daily task leads:", error);
      throw error;
    }
  },

  /**
   * Get followup leads (call not picked) with attempt count and time-based filtering
   * Only shows leads that are less than 1 week old (created in the last 7 days)
   */
  getFollowupLeads: async (userId: string) => {
    try {
      // Calculate 7 days ago in IST (to exclude leads older than 1 week)
      const nowTime = new Date();
      const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
      const todayISTTime = new Date(nowTime.getTime() + IST_OFFSET_MS);
      const sevenDaysAgoIST = new Date(todayISTTime);
      sevenDaysAgoIST.setUTCDate(sevenDaysAgoIST.getUTCDate() - 7);
      const sevenDaysAgo = sevenDaysAgoIST.toISOString().split("T")[0];

      // Get call not picked leads that are less than 1 week old (created in the last 7 days)
      // created_at >= 7 days ago (to include all leads from the last 7 days, excluding older)
      const { data: followupLeads, error: leadsError } = await supabase
        .from("hr_leads")
        .select("*")
        .eq("assigned_staff_user_id", userId)
        .eq("status", "call_not_picked")
        .gte("created_at", `${sevenDaysAgo}T00:00:00`)
        .order("created_at", { ascending: false });

      if (leadsError) throw leadsError;

      // All followup leads are less than 1 week old (created in the last 7 days)
      const allFollowupLeads = followupLeads || [];

      if (allFollowupLeads.length === 0) {
        return [];
      }

      // Get all call tracking records for this staff with timestamps
      // Count all calls made to each phone number (to track total attempts)
      const { data: allCalls, error: callsError } = await supabase
        .from("hr_call_tracking")
        .select("phone, created_at, status")
        .eq("staff_user_id", userId)
        .order("created_at", { ascending: false });

      if (callsError) {
        console.error("Error fetching call tracking:", callsError);
        return [];
      }

      // Group calls by phone number and get last call_not_picked call time
      // Count only call_not_picked calls for attempt count
      const callData: {
        [phone: string]: {
          count: number;
          lastCallTime: Date | null;
          lastCallNotPickedTime: Date | null;
        };
      } = {};
      (allCalls || []).forEach((call) => {
        const phone = call.phone;
        if (!callData[phone]) {
          callData[phone] = {
            count: 0,
            lastCallTime: null,
            lastCallNotPickedTime: null,
          };
        }
        // Track the most recent call time
        if (!callData[phone].lastCallTime) {
          callData[phone].lastCallTime = new Date(call.created_at);
        }
        // Count only call_not_picked calls for attempt count
        if (call.status === "call_not_picked") {
          callData[phone].count += 1;
          // Track the most recent call_not_picked time
          if (
            !callData[phone].lastCallNotPickedTime ||
            new Date(call.created_at) > callData[phone].lastCallNotPickedTime
          ) {
            callData[phone].lastCallNotPickedTime = new Date(call.created_at);
          }
        }
      });

      // Get current time in IST
      const currentTime = new Date();
      const IST_OFFSET_CURRENT = 5.5 * 60 * 60 * 1000;
      const nowISTCurrent = new Date(
        currentTime.getTime() + IST_OFFSET_CURRENT
      );
      // Get IST hours (0-23)
      const currentHour = nowISTCurrent.getUTCHours();
      // Get IST date (YYYY-MM-DD)
      const currentDate = nowISTCurrent.toISOString().split("T")[0];

      // Filter leads based on attempt count and time rules
      const filteredLeads = (followupLeads || []).filter((lead) => {
        const phoneData = callData[lead.phone];
        if (!phoneData) return false; // No calls made yet

        const attemptCount = phoneData.count;
        // Use last call_not_picked time if available, otherwise use last call time
        const lastCallTime =
          phoneData.lastCallNotPickedTime || phoneData.lastCallTime;

        if (!lastCallTime) return false;

        // Calculate time difference in minutes
        const timeDiffMinutes = Math.floor(
          (currentTime.getTime() - lastCallTime.getTime()) / (1000 * 60)
        );

        // Apply time-based filtering rules
        if (attemptCount === 1) {
          // Show after 30 minutes
          return timeDiffMinutes >= 30;
        } else if (attemptCount === 2) {
          // Show after 1 hour
          return timeDiffMinutes >= 60;
        } else if (attemptCount === 3) {
          // Show in evening 4pm-6pm IST
          return currentHour >= 16 && currentHour < 18;
        } else if (attemptCount === 4) {
          // Show next day morning 10am IST
          const lastCallDateIST = new Date(
            lastCallTime.getTime() + IST_OFFSET_CURRENT
          );
          const lastCallDateStr = lastCallDateIST.toISOString().split("T")[0];

          // Calculate next day in IST
          const nextDayIST = new Date(lastCallDateIST);
          nextDayIST.setUTCDate(nextDayIST.getUTCDate() + 1);
          const nextDayStr = nextDayIST.toISOString().split("T")[0];

          // Check if current date is next day and time is after 10am
          return currentDate === nextDayStr && currentHour >= 10;
        } else if (attemptCount === 5) {
          // Show next day evening 4pm-6pm IST
          const lastCallDateIST = new Date(
            lastCallTime.getTime() + IST_OFFSET_CURRENT
          );
          const lastCallDateStr = lastCallDateIST.toISOString().split("T")[0];

          // Calculate next day in IST
          const nextDayIST = new Date(lastCallDateIST);
          nextDayIST.setUTCDate(nextDayIST.getUTCDate() + 1);
          const nextDayStr = nextDayIST.toISOString().split("T")[0];

          // Check if current date is next day and time is between 4pm-6pm
          return (
            currentDate === nextDayStr && currentHour >= 16 && currentHour < 18
          );
        } else if (attemptCount >= 6) {
          // Always show for 6+ attempts (will have button to mark as not_reachable)
          return true;
        }

        return false;
      });

      // Map filtered leads with attempt counts
      const leadsWithAttempts = filteredLeads.map((lead: any) => ({
        ...lead,
        attemptCount: callData[lead.phone]?.count || 0,
        lastCallTime:
          callData[lead.phone]?.lastCallNotPickedTime ||
          callData[lead.phone]?.lastCallTime ||
          null,
        isOverdue: false,
      }));

      return leadsWithAttempts;
    } catch (error) {
      console.error("Error fetching followup leads:", error);
      throw error;
    }
  },

  /**
   * Mark lead as not reachable (for 6+ attempts)
   */
  markLeadAsNotReachable: async (leadId: string) => {
    try {
      const { data, error } = await supabase
        .from("hr_leads")
        .update({
          status: "not_reachable",
          updated_at: new Date().toISOString(),
        })
        .eq("id", leadId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error marking lead as not reachable:", error);
      throw error;
    }
  },

  /**
   * Calculate and update daily working hours
   * Triggers the database function to recalculate working hours for a specific date
   */
  updateDailyWorkingHours: async (userId: string, date: string) => {
    try {
      // Try using RPC function first (if database function exists)
      const { data, error } = await supabase.rpc(
        "calculate_daily_working_hours",
        {
          p_staff_user_id: userId,
          p_date: date,
        }
      );

      if (error) {
        // If RPC function doesn't exist, manually calculate from attendance
        console.warn(
          "RPC function not available, calculating manually:",
          error.message
        );

        const { data: attendanceData, error: attendanceError } = await supabase
          .from("hr_staff_attendance")
          .select("active_work_seconds")
          .eq("staff_user_id", userId)
          .gte("clock_in_time", `${date}T00:00:00`)
          .lte("clock_in_time", `${date}T23:59:59`);

        if (attendanceError) throw attendanceError;

        const totalSeconds =
          attendanceData?.reduce(
            (sum, record) => sum + (record.active_work_seconds || 0),
            0
          ) || 0;
        const activeHours = Math.round((totalSeconds / 3600.0) * 100) / 100;

        // Update daily stats
        const { error: updateError } = await supabase
          .from("hr_staff_daily_stats")
          .upsert(
            {
              staff_user_id: userId,
              date: date,
              active_work_hours: activeHours,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "staff_user_id,date" }
          );

        if (updateError) throw updateError;

        return activeHours;
      }

      return data || 0;
    } catch (error) {
      console.error("Error updating daily working hours:", error);
      throw error;
    }
  },

  /**
   * Get conformed leads with joining dates (for staff - only assigned leads)
   */
  getConformedLeads: async (
    userId: string,
    filter: "today" | "tomorrow" | "this_week" | "this_month"
  ) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let startDate: Date;
      let endDate: Date;

      switch (filter) {
        case "today":
          startDate = new Date(today);
          endDate = new Date(today);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "tomorrow":
          startDate = new Date(today);
          startDate.setDate(startDate.getDate() + 1);
          endDate = new Date(startDate);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "this_week":
          startDate = new Date(today);
          const dayOfWeek = startDate.getDay();
          const diff =
            startDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Monday
          startDate.setDate(diff);
          startDate.setHours(0, 0, 0, 0);
          endDate = new Date(startDate);
          endDate.setDate(endDate.getDate() + 6);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "this_month":
          startDate = new Date(today.getFullYear(), today.getMonth(), 1);
          endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);
          endDate.setHours(23, 59, 59, 999);
          break;
        default:
          startDate = new Date(today);
          endDate = new Date(today);
      }

      const startDateStr = startDate.toISOString().split("T")[0];
      const endDateStr = endDate.toISOString().split("T")[0];

      const { data, error } = await supabase
        .from("hr_leads")
        .select("*")
        .eq("assigned_staff_user_id", userId)
        .eq("status", "conform")
        .not("joining_date", "is", null)
        .gte("joining_date", startDateStr)
        .lte("joining_date", endDateStr)
        .order("joining_date", { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error fetching conformed leads:", error);
      throw error;
    }
  },

  /**
   * Bulk add leads (assigned to the current staff user)
   */
  bulkAddLeads: async (
    userId: string,
    phoneNumbers: string[],
    source: string = "manual"
  ) => {
    try {
      const leadsToInsert = phoneNumbers.map((phone) => ({
        name: "Lead",
        phone: phone.trim(),
        source,
        status: "new",
        assigned_staff_user_id: userId,
        created_at: new Date().toISOString(),
      }));

      const { data, error } = await supabase
        .from("hr_leads")
        .insert(leadsToInsert)
        .select();

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error bulk adding leads:", error);
      throw error;
    }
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
   * Get all leads with filters and pagination
   */
  getAllLeads: async (
    filters: any = {},
    page: number = 1,
    limit: number = 20
  ) => {
    let query = supabase
      .from("hr_leads")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    // Support single status or array of statuses
    if (filters.status) {
      if (Array.isArray(filters.status) && filters.status.length > 0) {
        query = query.in("status", filters.status);
      } else if (typeof filters.status === "string") {
        query = query.eq("status", filters.status);
      }
    }

    // Support single staffId or array of staffIds
    if (filters.staffId) {
      if (Array.isArray(filters.staffId) && filters.staffId.length > 0) {
        query = query.in("assigned_staff_user_id", filters.staffId);
      } else if (typeof filters.staffId === "string") {
        query = query.eq("assigned_staff_user_id", filters.staffId);
      }
    }

    // Server-side search
    if (filters.search && filters.search.trim()) {
      query = query.or(
        `name.ilike.%${filters.search.trim()}%,phone.ilike.%${filters.search.trim()}%`
      );
    }

    // Apply pagination
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;
    return {
      data: data || [],
      total: count || 0,
      page,
      limit,
      hasMore: count ? from + (data?.length || 0) < count : false,
    };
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
   * Get team daily stats for a specific date
   */
  getTeamDailyStatsForDate: async (date: string) => {
    try {
      const { data, error } = await supabase
        .from("hr_staff_daily_stats")
        .select("*")
        .eq("date", date);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting team daily stats for date:", error);
      throw error;
    }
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

  /**
   * Get staff with assignments
   */
  getStaffWithAssignments: async (managerId: string) => {
    try {
      // Get manager info to verify authorization
      const { data: managerData, error: managerError } = await supabase
        .from("users")
        .select("role")
        .eq("id", managerId)
        .single();

      if (managerError) throw managerError;

      if (!["hr_manager", "admin"].includes(managerData.role)) {
        throw new Error("Access denied. Manager role required.");
      }

      // Get all HR staff
      const { data: staff, error: staffError } = await supabase
        .from("users")
        .select("id, name, email_id, phone_number, role")
        .eq("role", "hr_staff")
        .order("name", { ascending: true });

      if (staffError) throw staffError;

      // Get assignments for this manager
      const { data: assignments, error: assignmentsError } = await supabase
        .from("hr_staff_assignments")
        .select("*")
        .eq("hr_manager_user_id", managerId);

      if (assignmentsError) throw assignmentsError;

      // Merge staff with assignments
      const staffWithAssignments = (staff || []).map((s) => {
        const assignment = (assignments || []).find(
          (a) => a.hr_staff_user_id === s.id
        );

        return {
          ...s,
          assignmentId: assignment?.id || null,
          assignedAt: assignment?.assigned_at || null,
          is_active: assignment?.is_active ?? true, // Default to active if no assignment
        };
      });

      return staffWithAssignments;
    } catch (error) {
      console.error("Error getting staff with assignments:", error);
      throw error;
    }
  },

  /**
   * Update staff status (activate/deactivate)
   */
  updateStaffStatus: async (
    managerId: string,
    staffId: string,
    isActive: boolean
  ) => {
    try {
      // Check if assignment exists
      const { data: existingAssignment, error: checkError } = await supabase
        .from("hr_staff_assignments")
        .select("*")
        .eq("hr_manager_user_id", managerId)
        .eq("hr_staff_user_id", staffId)
        .maybeSingle();

      if (checkError) throw checkError;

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
    } catch (error) {
      console.error("Error updating staff status:", error);
      throw error;
    }
  },

  /**
   * Bulk add leads
   */
  bulkAddLeads: async (
    phoneNumbers: string[],
    source: string = "manual",
    assignToStaffId?: string | null
  ) => {
    try {
      const leadsToInsert = phoneNumbers.map((phone) => ({
        name: "Lead", // Default name to satisfy NOT NULL constraint
        phone: phone.trim(),
        source,
        status: "new",
        assigned_staff_user_id: assignToStaffId || null,
        created_at: new Date().toISOString(),
      }));

      const { data, error } = await supabase
        .from("hr_leads")
        .insert(leadsToInsert)
        .select();

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error bulk adding leads:", error);
      throw error;
    }
  },

  /**
   * Delete lead
   */
  /**
   * Update a lead (for managers)
   */
  updateLead: async (leadId: string, updateData: any) => {
    try {
      const dataToUpdate: any = {
        updated_at: new Date().toISOString(),
      };

      // Only include fields that are provided
      if (updateData.name !== undefined) dataToUpdate.name = updateData.name;
      if (updateData.phone !== undefined) dataToUpdate.phone = updateData.phone;
      if (updateData.status !== undefined)
        dataToUpdate.status = updateData.status;
      if (updateData.source !== undefined)
        dataToUpdate.source = updateData.source;
      if (updateData.callback_date !== undefined)
        dataToUpdate.callback_date = updateData.callback_date;
      if (updateData.joining_date !== undefined)
        dataToUpdate.joining_date = updateData.joining_date;
      if (updateData.notes !== undefined) dataToUpdate.notes = updateData.notes; // Allow empty notes
      if (updateData.assigned_staff_user_id !== undefined) {
        dataToUpdate.assigned_staff_user_id = updateData.assigned_staff_user_id;
      }

      const { data, error } = await supabase
        .from("hr_leads")
        .update(dataToUpdate)
        .eq("id", leadId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error updating lead:", error);
      throw error;
    }
  },

  /**
   * Delete a lead
   */
  deleteLead: async (leadId: string) => {
    try {
      const { error } = await supabase
        .from("hr_leads")
        .delete()
        .eq("id", leadId);

      if (error) throw error;
      return { success: true };
    } catch (error) {
      console.error("Error deleting lead:", error);
      throw error;
    }
  },

  /**
   * Get all conformed leads with joining dates (for manager - all staff's leads)
   */
  getConformedLeads: async (
    filter: "today" | "tomorrow" | "this_week" | "this_month"
  ) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let startDate: Date;
      let endDate: Date;

      switch (filter) {
        case "today":
          startDate = new Date(today);
          endDate = new Date(today);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "tomorrow":
          startDate = new Date(today);
          startDate.setDate(startDate.getDate() + 1);
          endDate = new Date(startDate);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "this_week":
          startDate = new Date(today);
          const dayOfWeek = startDate.getDay();
          const diff =
            startDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Monday
          startDate.setDate(diff);
          startDate.setHours(0, 0, 0, 0);
          endDate = new Date(startDate);
          endDate.setDate(endDate.getDate() + 6);
          endDate.setHours(23, 59, 59, 999);
          break;
        case "this_month":
          startDate = new Date(today.getFullYear(), today.getMonth(), 1);
          endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);
          endDate.setHours(23, 59, 59, 999);
          break;
        default:
          startDate = new Date(today);
          endDate = new Date(today);
      }

      const startDateStr = startDate.toISOString().split("T")[0];
      const endDateStr = endDate.toISOString().split("T")[0];

      const { data, error } = await supabase
        .from("hr_leads")
        .select("*")
        .eq("status", "conform")
        .not("joining_date", "is", null)
        .gte("joining_date", startDateStr)
        .lte("joining_date", endDateStr)
        .order("joining_date", { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error fetching conformed leads:", error);
      throw error;
    }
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

/**
 * Format hours to readable string (e.g., "8h 30m" or "45m")
 */
export function formatHours(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  if (h > 0) {
    return `${h}h ${m}m`;
  }
  return `${m}m`;
}

/**
 * Get today's date string
 */
export function getTodayDateString(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Get date range
 */
export function getDateRange(days: number): {
  startDate: string;
  endDate: string;
} {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  return {
    startDate: startDate.toISOString().split("T")[0],
    endDate: endDate.toISOString().split("T")[0],
  };
}

export default {
  auth: authAPI,
  staff: staffAPI,
  manager: managerAPI,
  utils: {
    formatDuration,
    formatPhoneNumber,
    calculateConversionRate,
    getStatusColor,
    formatHours,
    getTodayDateString,
    getDateRange,
  },
};

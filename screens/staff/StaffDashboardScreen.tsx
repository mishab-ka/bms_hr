import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  StatusBar,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing } from "../../lib/colors";
import StatCard from "../../components/StatCard";
import ActiveTimerDisplay from "../../components/ActiveTimerDisplay";
import { staffAPI } from "../../api/hrService";

interface StaffDashboardScreenProps {
  user: any;
  navigation: any;
}

export default function StaffDashboardScreen({
  user,
  navigation,
}: StaffDashboardScreenProps) {
  const [stats, setStats] = useState<any>(null);
  const [clockStatus, setClockStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const appState = useRef(AppState.currentState);
  const lastActivityTime = useRef(new Date());
  const inactivityTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  // App State Monitoring - Pause timer when app goes to background
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        if (appState.current.match(/active/) && nextAppState === "background") {
          // App went to background - pause timer if clocked in
          if (clockStatus?.isClockedIn) {
            console.log("App backgrounded - pausing timer");
            await handleAppStateChange("background");
          }
        } else if (
          appState.current.match(/inactive|background/) &&
          nextAppState === "active"
        ) {
          // App came to foreground - resume timer if clocked in
          if (clockStatus?.isClockedIn) {
            console.log("App resumed - resuming timer");
            await handleAppStateChange("active");
          }
          loadData(); // Refresh data when app comes back
        }

        appState.current = nextAppState;
      }
    );

    return () => {
      subscription.remove();
    };
  }, [clockStatus]);

  // Idle Detection - Track user activity
  useEffect(() => {
    if (clockStatus?.isClockedIn) {
      startInactivityTimer();
    } else {
      stopInactivityTimer();
    }

    return () => stopInactivityTimer();
  }, [clockStatus]);

  const startInactivityTimer = () => {
    stopInactivityTimer();
    // Alert after 10 minutes of inactivity
    inactivityTimer.current = setTimeout(() => {
      if (clockStatus?.isClockedIn) {
        Alert.alert(
          "Are you still working?",
          "No activity detected for 10 minutes. Are you still actively working?",
          [
            {
              text: "No, Clock Out",
              style: "destructive",
              onPress: () => handleClockInOut(),
            },
            {
              text: "Yes, I'm Working",
              onPress: () => {
                lastActivityTime.current = new Date();
                trackActivity("activity_confirmed");
                startInactivityTimer();
              },
            },
          ]
        );
      }
    }, 10 * 60 * 1000); // 10 minutes
  };

  const stopInactivityTimer = () => {
    if (inactivityTimer.current) {
      clearTimeout(inactivityTimer.current);
      inactivityTimer.current = null;
    }
  };

  const handleAppStateChange = async (state: "active" | "background") => {
    try {
      await staffAPI.updateAppState(user.id, state);
    } catch (error) {
      console.error("Error updating app state:", error);
    }
  };

  const trackActivity = async (activityType: string) => {
    try {
      await staffAPI.trackActivity(user.id, activityType);
      lastActivityTime.current = new Date();
    } catch (error) {
      console.error("Error tracking activity:", error);
    }
  };

  const loadData = async () => {
    try {
      const [todayStats, status] = await Promise.all([
        staffAPI.getTodayStats(user.id),
        staffAPI.checkClockInStatus(user.id),
      ]);
      setStats(todayStats);
      setClockStatus(status);
    } catch (error: any) {
      console.error("Error loading data:", error);
      Alert.alert("Error", "Failed to load dashboard data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleClockInOut = async () => {
    try {
      if (clockStatus.isClockedIn) {
        await staffAPI.clockOut(user.id);
        stopInactivityTimer();
        Alert.alert("Success", "Clocked out successfully");
      } else {
        // Show tracking notice on first clock in
        Alert.alert(
          "Clock In",
          "Your active work time will be tracked. Timer pauses when app is closed/backgrounded and resumes when you return. Inactivity alerts after 10 minutes.",
          [
            {
              text: "Cancel",
              style: "cancel",
            },
            {
              text: "Clock In",
              onPress: async () => {
                await staffAPI.clockIn(user.id);
                await handleAppStateChange("active");
                lastActivityTime.current = new Date();
                Alert.alert(
                  "Success",
                  "Clocked in successfully. Timer is active."
                );
                await loadData();
              },
            },
          ]
        );
        return; // Exit here to prevent double loading
      }
      await loadData();
    } catch (error: any) {
      Alert.alert("Error", error.message);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <MaterialCommunityIcons
          name="loading"
          size={48}
          color={colors.primary}
        />
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <View style={styles.headerGradient}>
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Welcome back! 👋</Text>
              <Text style={styles.userName}>{user?.name || "Team Member"}</Text>
            </View>
            <TouchableOpacity style={styles.notificationButton}>
              <Ionicons name="notifications-outline" size={28} color="#fff" />
              <View style={styles.notificationBadge} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Clock In/Out Card */}
        <View style={styles.clockCard}>
          <View style={styles.clockCardHeader}>
            <View style={styles.clockTitleContainer}>
              <Ionicons
                name="time-outline"
                size={24}
                color={colors.primary}
                style={styles.clockIcon}
              />
              <Text style={styles.clockCardTitle}>Work Timer</Text>
            </View>
            {clockStatus?.isClockedIn && (
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <Text style={styles.statusBadgeText}>Active</Text>
              </View>
            )}
          </View>

          {clockStatus?.isClockedIn ? (
            <View style={styles.timerContainer}>
              <ActiveTimerDisplay
                startTime={clockStatus.attendance.clock_in_time}
                userId={user.id}
                attendanceId={clockStatus.attendance.id}
              />
            </View>
          ) : (
            <View style={styles.notClockedContainer}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={48}
                color={colors.textSecondary}
              />
              <Text style={styles.notClockedText}>
                Ready to start your day?
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.clockButton}
            onPress={handleClockInOut}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={
                clockStatus?.isClockedIn
                  ? ["#f093fb", "#f5576c"]
                  : ["#4facfe", "#00f2fe"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.clockButtonGradient}
            >
              <Ionicons
                name={
                  clockStatus?.isClockedIn
                    ? "log-out-outline"
                    : "log-in-outline"
                }
                size={24}
                color="#fff"
                style={styles.buttonIcon}
              />
              <Text style={styles.clockButtonText}>
                {clockStatus?.isClockedIn ? "Clock Out" : "Clock In"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Today's Stats */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="stats-chart" size={20} color={colors.text} />{" "}
            Today's Performance
          </Text>

          <View style={styles.statsGrid}>
            <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statGradient}
              >
                <Ionicons name="call" size={32} color="#fff" />
              </LinearGradient>
              <Text style={styles.statValue}>{stats?.total_calls || 0}</Text>
              <Text style={styles.statLabel}>Total Calls</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
              <LinearGradient
                colors={["#11998e", "#38ef7d"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statGradient}
              >
                <Ionicons name="people" size={32} color="#fff" />
              </LinearGradient>
              <Text style={styles.statValue}>{stats?.leads_joined || 0}</Text>
              <Text style={styles.statLabel}>Leads Joined</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsGrid}>
            <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
              <LinearGradient
                colors={["#f093fb", "#f5576c"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statGradient}
              >
                <Ionicons name="flame" size={32} color="#fff" />
              </LinearGradient>
              <Text style={styles.statValue}>
                {stats?.hot_leads_generated || 0}
              </Text>
              <Text style={styles.statLabel}>Hot Leads</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
              <LinearGradient
                colors={["#4facfe", "#00f2fe"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statGradient}
              >
                <MaterialCommunityIcons
                  name="chart-line"
                  size={32}
                  color="#fff"
                />
              </LinearGradient>
              <Text style={styles.statValue}>
                {stats?.conversion_rate || 0}%
              </Text>
              <Text style={styles.statLabel}>Conversion</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="flash" size={20} color={colors.text} /> Quick
            Actions
          </Text>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate("MyLeads")}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.actionIconContainer,
                { backgroundColor: "#667eea20" },
              ]}
            >
              <Ionicons name="call-outline" size={28} color="#667eea" />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>My Leads</Text>
              <Text style={styles.actionSubtitle}>
                View and manage your leads
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={24}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate("Performance")}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.actionIconContainer,
                { backgroundColor: "#11998e20" },
              ]}
            >
              <MaterialCommunityIcons
                name="chart-box-outline"
                size={28}
                color="#11998e"
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>My Performance</Text>
              <Text style={styles.actionSubtitle}>
                Track your progress & stats
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={24}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#8B5CF6",
    paddingBottom: 20,
  },
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: "500",
  },

  // Header Styles
  headerGradient: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl + spacing.lg,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: {
    fontSize: 16,
    color: "#ffffff",
    opacity: 0.9,
    marginBottom: 4,
    fontWeight: "500",
  },
  userName: {
    fontSize: 28,
    fontWeight: "700",
    color: "#ffffff",
  },
  notificationButton: {
    position: "relative",
    padding: 8,
  },
  notificationBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#ff6b6b",
    borderWidth: 2,
    borderColor: "#667eea",
  },

  // Clock Card Styles
  clockCard: {
    backgroundColor: "#ffffff",
    marginHorizontal: spacing.lg,
    marginTop: -spacing.xl - spacing.md,
    borderRadius: 20,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  clockCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  clockTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  clockIcon: {
    marginRight: spacing.sm,
  },
  clockCardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#d4edda",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#28a745",
    marginRight: spacing.xs,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#155724",
  },
  timerContainer: {
    alignItems: "center",
    marginVertical: spacing.lg,
  },
  timerLabel: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  notClockedContainer: {
    alignItems: "center",
    paddingVertical: spacing.xl,
  },
  notClockedText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  clockButton: {
    borderRadius: 16,
    overflow: "hidden",
    marginTop: spacing.md,
  },
  clockButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
  },
  buttonIcon: {
    marginRight: spacing.sm,
  },
  clockButtonText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700",
  },

  // Stats Section
  statsSection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
    flexDirection: "row",
    alignItems: "center",
  },
  statsGrid: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: spacing.md,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statGradient: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  statValue: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: "500",
    textAlign: "center",
  },

  // Actions Section
  actionsSection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    padding: spacing.md,
    borderRadius: 16,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  actionIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  actionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: "400",
  },
});

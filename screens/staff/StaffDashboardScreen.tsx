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
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, typography } from "../../lib/colors";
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
  const [showAddLeadsModal, setShowAddLeadsModal] = useState(false);
  const [bulkNumbers, setBulkNumbers] = useState("");
  const [leadSource, setLeadSource] = useState("manual");
  const [submitting, setSubmitting] = useState(false);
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
      if (clockStatus?.isClockedIn) {
        // Clock out
        await staffAPI.clockOut(user.id);
        stopInactivityTimer();
        // Reload data immediately to update state
        await loadData();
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
                try {
                  await staffAPI.clockIn(user.id);
                  await handleAppStateChange("active");
                  lastActivityTime.current = new Date();
                  // Reload data immediately to update state
                  await loadData();
                  Alert.alert(
                    "Success",
                    "Clocked in successfully. Timer is active."
                  );
                } catch (clockInError: any) {
                  Alert.alert(
                    "Error",
                    clockInError.message || "Failed to clock in"
                  );
                }
              },
            },
          ]
        );
        return; // Exit here to prevent double loading
      }
    } catch (error: any) {
      console.error("Clock in/out error:", error);
      Alert.alert("Error", error.message || "Failed to process clock in/out");
      // Reload data even on error to ensure state is correct
      await loadData();
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleBulkAddLeads = async () => {
    const numbers = bulkNumbers
      .split("\n")
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
    if (numbers.length === 0) {
      Alert.alert("Required", "Enter at least one phone number.");
      return;
    }
    setSubmitting(true);
    try {
      let successCount = 0;
      const batchSize = 10;
      for (let i = 0; i < numbers.length; i += batchSize) {
        const batch = numbers.slice(i, i + batchSize);
        await staffAPI.bulkAddLeads(user.id, batch, leadSource);
        successCount += batch.length;
      }
      Alert.alert("Success", `Added ${successCount} lead(s) to your list.`);
      setBulkNumbers("");
      setLeadSource("manual");
      setShowAddLeadsModal(false);
      loadData();
    } catch (error: any) {
      console.error("Error adding leads:", error);
      Alert.alert("Error", error.message || "Failed to add leads");
    } finally {
      setSubmitting(false);
    }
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
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.addLeadsButton}
                onPress={() => setShowAddLeadsModal(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle" size={22} color="#fff" />
                <Text style={styles.addLeadsButtonText}>Add leads</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.notificationButton}>
                <Ionicons name="notifications-outline" size={28} color="#fff" />
                <View style={styles.notificationBadge} />
              </TouchableOpacity>
            </View>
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
                <Ionicons name="checkmark-circle" size={32} color="#fff" />
              </LinearGradient>
              <Text style={styles.statValue}>
                {(() => {
                  const breakdown = stats?.status_breakdown;
                  if (!breakdown || typeof breakdown !== "object") return 0;
                  return (
                    breakdown.conform ||
                    breakdown.confirmed ||
                    breakdown.joined ||
                    0
                  );
                })()}
              </Text>
              <Text style={styles.statLabel}>Confirmed</Text>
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
                colors={["#ff6b6b", "#ee5a6f"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statGradient}
              >
                <Ionicons name="close-circle" size={32} color="#fff" />
              </LinearGradient>
              <Text style={styles.statValue}>
                {(() => {
                  const breakdown = stats?.status_breakdown;
                  if (!breakdown || typeof breakdown !== "object") return 0;
                  return breakdown.not_interested || 0;
                })()}
              </Text>
              <Text style={styles.statLabel}>Not Interested</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Actions */}
        {/* <View style={styles.actionsSection}>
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
        </View> */}

        {/* Bulk Add Leads Modal */}
        <Modal
          visible={showAddLeadsModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowAddLeadsModal(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.modalOverlay}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  <Ionicons name="add-circle" size={24} color={colors.primary} />{" "}
                  Add Leads
                </Text>
                <TouchableOpacity onPress={() => setShowAddLeadsModal(false)}>
                  <Ionicons name="close" size={28} color={colors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.modalBody}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalDescription}>
                  Enter phone numbers (one per line). Leads will be added to your
                  list. You can paste multiple numbers at once.
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    <MaterialCommunityIcons name="source-branch" size={16} />{" "}
                    Source
                  </Text>
                  <View style={styles.sourceButtons}>
                    {[
                      "manual",
                      "website",
                      "referral",
                      "facebook",
                      "instagram",
                    ].map((source) => (
                      <TouchableOpacity
                        key={source}
                        style={[
                          styles.sourceButton,
                          leadSource === source && styles.sourceButtonActive,
                        ]}
                        onPress={() => setLeadSource(source)}
                      >
                        <Text
                          style={[
                            styles.sourceButtonText,
                            leadSource === source &&
                              styles.sourceButtonTextActive,
                          ]}
                        >
                          {source}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    <Ionicons name="call" size={16} /> Phone Numbers *
                  </Text>
                  <TextInput
                    style={styles.textArea}
                    value={bulkNumbers}
                    onChangeText={setBulkNumbers}
                    placeholder={`+971501234567\n+971509876543\n+971501122334\n...`}
                    placeholderTextColor={colors.textSecondary}
                    multiline
                    numberOfLines={10}
                    textAlignVertical="top"
                  />
                  <Text style={styles.helperText}>
                    {bulkNumbers.split("\n").filter((n) => n.trim()).length}{" "}
                    numbers entered
                  </Text>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleBulkAddLeads}
                  disabled={submitting}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={["#667eea", "#764ba2"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitButtonGradient}
                  >
                    {submitting ? (
                      <Text style={styles.submitButtonText}>Adding...</Text>
                    ) : (
                      <>
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color="#fff"
                        />
                        <Text style={styles.submitButtonText}>Add Leads</Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#8B5CF6",
    paddingBottom: Platform.OS === "android" ? 16 : 20,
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
    fontSize: Platform.OS === "android" ? 14 : 16,
    color: "#ffffff",
    opacity: 0.9,
    marginBottom: Platform.OS === "android" ? 3 : 4,
    fontWeight: "500",
  },
  userName: {
    fontSize: Platform.OS === "android" ? 24 : 28,
    fontWeight: "700",
    color: "#ffffff",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  addLeadsButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    gap: 6,
  },
  addLeadsButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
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
    borderRadius: Platform.OS === "android" ? 16 : 20,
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
    fontSize: Platform.OS === "android" ? 18 : 20,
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
    fontSize: Platform.OS === "android" ? 11 : 12,
    fontWeight: "600",
    color: "#155724",
  },
  timerContainer: {
    alignItems: "center",
    marginVertical: spacing.lg,
  },
  timerLabel: {
    marginTop: spacing.sm,
    fontSize: Platform.OS === "android" ? 12 : 14,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  notClockedContainer: {
    alignItems: "center",
    paddingVertical: spacing.xl,
  },
  notClockedText: {
    marginTop: spacing.md,
    fontSize: Platform.OS === "android" ? 14 : 16,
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
    fontSize: Platform.OS === "android" ? 16 : 18,
    fontWeight: "700",
  },

  // Stats Section
  statsSection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    fontSize: Platform.OS === "android" ? 18 : 20,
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
    width: Platform.OS === "android" ? 52 : 60,
    height: Platform.OS === "android" ? 52 : 60,
    borderRadius: Platform.OS === "android" ? 26 : 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  statValue: {
    fontSize: Platform.OS === "android" ? 24 : 28,
    fontWeight: "700",
    color: colors.text,
    marginBottom: Platform.OS === "android" ? 3 : 4,
  },
  statLabel: {
    fontSize: Platform.OS === "android" ? 11 : 13,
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
    width: Platform.OS === "android" ? 48 : 56,
    height: Platform.OS === "android" ? 48 : 56,
    borderRadius: Platform.OS === "android" ? 24 : 28,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.md,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: Platform.OS === "android" ? 15 : 17,
    fontWeight: "600",
    color: colors.text,
    marginBottom: Platform.OS === "android" ? 3 : 4,
  },
  actionSubtitle: {
    fontSize: Platform.OS === "android" ? 11 : 13,
    color: colors.textSecondary,
    fontWeight: "400",
  },

  // Add Leads Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  modalBody: {
    padding: spacing.lg,
  },
  modalDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  sourceButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  sourceButton: {
    backgroundColor: "#f0f0f0",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  sourceButtonActive: {
    backgroundColor: colors.primary,
  },
  sourceButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    textTransform: "capitalize",
  },
  sourceButtonTextActive: {
    color: "#fff",
  },
  textArea: {
    backgroundColor: "#f8f9fa",
    padding: spacing.md,
    borderRadius: 12,
    fontSize: 15,
    color: colors.text,
    minHeight: 200,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  helperText: {
    fontSize: 13,
    color: colors.primary,
    marginTop: spacing.sm,
    fontWeight: "600",
  },
  modalFooter: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    flexDirection: "row",
    gap: spacing.sm,
  },
  submitButton: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  submitButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  submitButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
});

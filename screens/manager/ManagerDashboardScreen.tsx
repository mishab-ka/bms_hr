import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  TouchableOpacity,
  StatusBar,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, typography } from "../../lib/colors";
import { managerAPI } from "../../api/hrService";
import { supabase } from "../../lib/supabase";

interface ManagerDashboardScreenProps {
  user: any;
  navigation: any;
}

type PeriodFilter = "daily" | "weekly" | "monthly";

export default function ManagerDashboardScreen({
  user,
  navigation,
}: ManagerDashboardScreenProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [teamStats, setTeamStats] = useState<any>(null);
  const [staffPerformance, setStaffPerformance] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("daily");

  useEffect(() => {
    loadData();
  }, [periodFilter]);

  const getDateRangeForPeriod = (period: PeriodFilter) => {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    switch (period) {
      case "daily":
        return { startDate: todayStr, endDate: todayStr };
      case "weekly": {
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - 6); // Last 7 days
        return {
          startDate: weekStart.toISOString().split("T")[0],
          endDate: todayStr,
        };
      }
      case "monthly": {
        const monthStart = new Date(today);
        monthStart.setDate(today.getDate() - 29); // Last 30 days
        return {
          startDate: monthStart.toISOString().split("T")[0],
          endDate: todayStr,
        };
      }
      default:
        return { startDate: todayStr, endDate: todayStr };
    }
  };

  const loadData = async () => {
    try {
      const { startDate, endDate } = getDateRangeForPeriod(periodFilter);

      // Load staff
      const staff = await managerAPI.getAllStaff();

      // Get call tracking data for the period
      const { data: calls, error: callsError } = await supabase
        .from("hr_call_tracking")
        .select("*")
        .gte("called_date", startDate)
        .lte("called_date", endDate);

      if (callsError) {
        console.error("Error fetching calls:", callsError);
        throw callsError;
      }

      // Aggregate stats per staff member
      const staffStatsMap: { [key: string]: any } = {};

      staff.forEach((s: any) => {
        staffStatsMap[s.id] = {
          staff_user_id: s.id,
          total_calls: 0,
          confirms: 0,
          leads_joined: 0,
          hot_leads_generated: 0,
          total_call_duration: 0,
        };
      });

      // Aggregate calls by staff
      (calls || []).forEach((call: any) => {
        const staffId = call.staff_user_id;
        if (!staffStatsMap[staffId]) {
          staffStatsMap[staffId] = {
            staff_user_id: staffId,
            total_calls: 0,
            confirms: 0,
            leads_joined: 0,
            hot_leads_generated: 0,
            total_call_duration: 0,
          };
        }

        const stats = staffStatsMap[staffId];
        stats.total_calls += 1;
        stats.total_call_duration += call.call_duration || 0;

        // Count confirms (status = "conform")
        if (call.status === "conform") {
          stats.confirms += 1;
        }

        // Count joined
        if (call.status === "joined") {
          stats.leads_joined += 1;
        }

        // Count hot leads
        if (call.status === "hot_lead") {
          stats.hot_leads_generated += 1;
        }
      });

      // Calculate success rate and merge with staff data
      const staffWithPerformance = staff.map((s: any) => {
        const stats = staffStatsMap[s.id] || {
          total_calls: 0,
          confirms: 0,
          leads_joined: 0,
          hot_leads_generated: 0,
          total_call_duration: 0,
        };

        // Calculate success rate: confirms / total_calls
        const successRate =
          stats.total_calls > 0
            ? Math.round((stats.confirms / stats.total_calls) * 100)
            : 0;

        return {
          ...s,
          stats: {
            ...stats,
            success_rate: successRate,
          },
        };
      });

      // Sort by success rate first, then by total calls
      const sortedStaff = staffWithPerformance.sort((a, b) => {
        // First sort by success rate (descending)
        if (b.stats.success_rate !== a.stats.success_rate) {
          return b.stats.success_rate - a.stats.success_rate;
        }
        // Then by total calls (descending)
        return b.stats.total_calls - a.stats.total_calls;
      });

      setStaffPerformance(sortedStaff);

      // Try to load activities (optional)
      try {
        const activities = await managerAPI.getLiveActivity(24);
        setRecentActivity(activities?.slice(0, 5) || []);
      } catch (activityError) {
        console.log("Activity feed not available:", activityError);
        setRecentActivity([]);
      }

      // Calculate team totals
      const totals = Object.values(staffStatsMap).reduce(
        (acc: any, stat: any) => ({
          total_calls: acc.total_calls + (stat.total_calls || 0),
          leads_joined: acc.leads_joined + (stat.leads_joined || 0),
          hot_leads: acc.hot_leads + (stat.hot_leads_generated || 0),
          confirms: acc.confirms + (stat.confirms || 0),
          active_staff:
            acc.active_staff + ((stat.total_calls || 0) > 0 ? 1 : 0),
        }),
        {
          total_calls: 0,
          leads_joined: 0,
          hot_leads: 0,
          confirms: 0,
          active_staff: 0,
        }
      );

      const avgSuccessRate =
        totals.total_calls > 0
          ? Math.round((totals.confirms / totals.total_calls) * 100)
          : 0;

      setTeamStats({
        ...totals,
        success_rate: avgSuccessRate,
        total_staff: staff.length,
      });
    } catch (error: any) {
      console.error("Error loading dashboard:", error);
      Alert.alert("Error", "Failed to load dashboard data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Loading...</Text>
      </View>
    );
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getPerformanceBadge = (calls: number, successRate: number) => {
    if (calls >= 50 && successRate >= 20)
      return { icon: "🔥", text: "Excellent", color: "#f5576c" };
    if (calls >= 30 && successRate >= 15)
      return { icon: "⭐", text: "Great", color: "#ffa726" };
    if (calls >= 10 && successRate >= 10)
      return { icon: "👍", text: "Good", color: "#66bb6a" };
    if (calls > 0) return { icon: "💪", text: "Active", color: "#42a5f5" };
    return { icon: "⏸️", text: "Idle", color: "#78909c" };
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Gradient Header */}
        <View
          style={[{ backgroundColor: colors.primary }, styles.headerGradient]}
        >
          <View style={styles.headerContent}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting} numberOfLines={1}>
                {user.name?.split(" ")[0] || "Manager"}
              </Text>
              <View style={styles.roleContainer}>
                <MaterialCommunityIcons
                  name="shield-crown"
                  size={14}
                  color="#fff"
                />
                <Text style={styles.subtitle}>Manager</Text>
              </View>
            </View>
            <View style={styles.headerAvatar}>
              <Text style={styles.headerAvatarText}>
                {getInitials(user.name || "M")}
              </Text>
            </View>
          </View>
        </View>

        {/* Team Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: "#667eea" }]}>
              <Ionicons name="call" size={20} color="#fff" />
              <Text style={styles.statValue}>
                {teamStats?.total_calls || 0}
              </Text>
              <Text style={styles.statLabel}>Calls</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: "#66bb6a" }]}>
              <Ionicons name="people" size={20} color="#fff" />
              <Text style={styles.statValue}>
                {teamStats?.leads_joined || 0}
              </Text>
              <Text style={styles.statLabel}>Joined</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: "#ffa726" }]}>
              <Ionicons name="flame" size={20} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.hot_leads || 0}</Text>
              <Text style={styles.statLabel}>Hot</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: "#42a5f5" }]}>
              <MaterialCommunityIcons
                name="account-group"
                size={20}
                color="#fff"
              />
              <Text style={styles.statValue}>
                {teamStats?.active_staff || 0}/{teamStats?.total_staff || 0}
              </Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
          </View>
        </View>

        {/* Staff Performance Section */}
        <View style={styles.performanceSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Ionicons name="trophy" size={18} color={colors.warning} />
              <Text style={styles.sectionTitle}>Team</Text>
            </View>
            {/* Period Filter */}
            <View style={styles.filterContainer}>
              <TouchableOpacity
                style={[
                  styles.filterButton,
                  periodFilter === "daily" && styles.filterButtonActive,
                ]}
                onPress={() => setPeriodFilter("daily")}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterButtonText,
                    periodFilter === "daily" && styles.filterButtonTextActive,
                  ]}
                >
                  Daily
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterButton,
                  periodFilter === "weekly" && styles.filterButtonActive,
                ]}
                onPress={() => setPeriodFilter("weekly")}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterButtonText,
                    periodFilter === "weekly" && styles.filterButtonTextActive,
                  ]}
                >
                  Weekly
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterButton,
                  periodFilter === "monthly" && styles.filterButtonActive,
                ]}
                onPress={() => setPeriodFilter("monthly")}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterButtonText,
                    periodFilter === "monthly" && styles.filterButtonTextActive,
                  ]}
                >
                  Monthly
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {staffPerformance.map((staff, index) => {
            const badge = getPerformanceBadge(
              staff.stats.total_calls,
              staff.stats.success_rate
            );
            const isTopPerformer = index < 3;

            return (
              <TouchableOpacity
                key={staff.id}
                style={[
                  styles.performanceCard,
                  isTopPerformer && styles.topPerformerCard,
                ]}
                activeOpacity={0.7}
                onPress={() => navigation.navigate("StaffManagement")}
              >
                <View style={styles.performanceLeft}>
                  {/* Rank Badge */}
                  <View style={styles.rankBadge}>
                    {isTopPerformer ? (
                      <Text style={styles.rankEmoji}>
                        {index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉"}
                      </Text>
                    ) : (
                      <Text style={styles.rankNumber}>#{index + 1}</Text>
                    )}
                  </View>

                  {/* Avatar */}
                  <LinearGradient
                    colors={
                      isTopPerformer
                        ? ["#f093fb", "#f5576c"]
                        : ["#667eea", "#764ba2"]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.performanceAvatar}
                  >
                    <Text style={styles.performanceAvatarText}>
                      {getInitials(staff.name)}
                    </Text>
                  </LinearGradient>

                  {/* Staff Info */}
                  <View style={styles.performanceInfo}>
                    <Text style={styles.performanceName} numberOfLines={1}>
                      {staff.name}
                    </Text>
                    <View style={styles.performanceBadge}>
                      <Text style={styles.performanceBadgeEmoji}>
                        {badge.icon}
                      </Text>
                      <Text
                        style={[
                          styles.performanceBadgeText,
                          { color: badge.color },
                        ]}
                      >
                        {badge.text}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Performance Metrics */}
                <View style={styles.performanceMetrics}>
                  <View style={styles.metricItem}>
                    <Ionicons name="call" size={14} color={colors.primary} />
                    <Text style={styles.metricValue}>
                      {staff.stats.total_calls || 0}
                    </Text>
                  </View>
                  <View style={styles.metricItem}>
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={14}
                      color="#2ca628"
                    />
                    <Text style={styles.metricValue}>
                      {staff.stats.confirms || 0}
                    </Text>
                  </View>
                  <View style={styles.conversionBadge}>
                    <Text style={styles.conversionText}>
                      {staff.stats.success_rate || 0}%
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}

          {staffPerformance.length === 0 && (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="account-off-outline"
                size={48}
                color={colors.textSecondary}
              />
              <Text style={styles.emptyTitle}>No Staff Data</Text>
              <Text style={styles.emptyText}>
                Staff performance will appear here once they start making calls
              </Text>
            </View>
          )}
        </View>

        {/* Quick Actions */}
        {/* <View style={styles.quickActions}>
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate("StaffManagement")}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.actionGradient}
              >
                <Ionicons name="people" size={24} color="#fff" />
                <Text style={styles.actionText}>Staff</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate("Analytics")}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={["#11998e", "#38ef7d"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.actionGradient}
              >
                <Ionicons name="stats-chart" size={24} color="#fff" />
                <Text style={styles.actionText}>Analytics</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View> */}

        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#8B5CF6",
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

  // Header Styles
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom:
      Platform.OS === "android" ? spacing.md + 16 : spacing.md + 20,
    borderBottomLeftRadius: Platform.OS === "android" ? 16 : 20,
    borderBottomRightRadius: Platform.OS === "android" ? 16 : 20,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: {
    fontSize: Platform.OS === "android" ? 18 : 20,
    fontWeight: "700",
    color: "#fff",
    marginBottom: Platform.OS === "android" ? 3 : 4,
  },
  roleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  subtitle: {
    fontSize: Platform.OS === "android" ? 11 : 12,
    color: "#fff",
    opacity: 0.9,
    fontWeight: "500",
  },
  headerAvatar: {
    width: Platform.OS === "android" ? 40 : 44,
    height: Platform.OS === "android" ? 40 : 44,
    borderRadius: Platform.OS === "android" ? 20 : 22,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.5)",
  },
  headerAvatarText: {
    fontSize: Platform.OS === "android" ? 14 : 16,
    fontWeight: "700",
    color: "#fff",
  },

  // Stats Container
  statsContainer: {
    paddingHorizontal: spacing.md,
    marginTop: -spacing.lg - 4,
    marginBottom: spacing.md,
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  statCard: {
    flex: 1,
    padding: spacing.sm + 2,
    borderRadius: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statValue: {
    fontSize: Platform.OS === "android" ? 19 : 22,
    fontWeight: "700",
    color: "#fff",
    marginTop: Platform.OS === "android" ? 3 : 4,
  },
  statLabel: {
    fontSize: Platform.OS === "android" ? 10 : 11,
    color: "#fff",
    opacity: 0.9,
    marginTop: Platform.OS === "android" ? 1 : 2,
    fontWeight: "600",
  },

  // Performance Section
  performanceSection: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  sectionHeader: {
    marginBottom: spacing.sm + 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flex: 1,
  },
  sectionTitle: {
    fontSize: Platform.OS === "android" ? 16 : 18,
    fontWeight: "700",
    color: colors.text,
  },
  filterContainer: {
    flexDirection: "row",
    gap: spacing.xs,
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 2,
  },
  filterButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
    minWidth: 60,
    alignItems: "center",
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
  },
  filterButtonText: {
    fontSize: Platform.OS === "android" ? 11 : 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  filterButtonTextActive: {
    color: "#fff",
  },
  sectionSubtitle: {
    fontSize: Platform.OS === "android" ? 11 : 12,
    color: colors.textSecondary,
    fontWeight: "500",
  },

  // Performance Card
  performanceCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: spacing.sm + 4,
    marginBottom: spacing.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  topPerformerCard: {
    borderWidth: 1.5,
    borderColor: "#ffa726",
    shadowOpacity: 0.1,
  },
  performanceLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  rankBadge: {
    width: Platform.OS === "android" ? 28 : 32,
    height: Platform.OS === "android" ? 28 : 32,
    borderRadius: Platform.OS === "android" ? 14 : 16,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.sm,
  },
  rankEmoji: {
    fontSize: Platform.OS === "android" ? 16 : 18,
  },
  rankNumber: {
    fontSize: Platform.OS === "android" ? 11 : 12,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  performanceAvatar: {
    width: Platform.OS === "android" ? 36 : 40,
    height: Platform.OS === "android" ? 36 : 40,
    borderRadius: Platform.OS === "android" ? 18 : 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.sm,
  },
  performanceAvatarText: {
    fontSize: Platform.OS === "android" ? 12 : 14,
    fontWeight: "700",
    color: "#fff",
  },
  performanceInfo: {
    flex: 1,
    justifyContent: "center",
  },
  performanceName: {
    fontSize: Platform.OS === "android" ? 13 : 14,
    fontWeight: "600",
    color: colors.text,
    marginBottom: Platform.OS === "android" ? 1 : 2,
  },
  performanceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  performanceBadgeEmoji: {
    fontSize: Platform.OS === "android" ? 11 : 12,
  },
  performanceBadgeText: {
    fontSize: Platform.OS === "android" ? 10 : 11,
    fontWeight: "600",
  },

  // Performance Metrics
  performanceMetrics: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metricItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  metricValue: {
    fontSize: Platform.OS === "android" ? 12 : 13,
    fontWeight: "700",
    color: colors.text,
  },
  conversionBadge: {
    backgroundColor: `${colors.success}15`,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: Platform.OS === "android" ? 2 : 3,
    borderRadius: 6,
  },
  conversionText: {
    fontSize: Platform.OS === "android" ? 10 : 11,
    fontWeight: "700",
    color: colors.success,
  },

  // Empty State
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl,
  },
  emptyTitle: {
    fontSize: Platform.OS === "android" ? 14 : 16,
    fontWeight: "700",
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: Platform.OS === "android" ? 11 : 13,
    color: colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: spacing.lg,
  },

  // Quick Actions
  quickActions: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  actionsGrid: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionCard: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  actionGradient: {
    paddingVertical: spacing.md - 2,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: {
    color: "#fff",
    fontSize: Platform.OS === "android" ? 11 : 12,
    fontWeight: "700",
    marginTop: Platform.OS === "android" ? 3 : 4,
  },
});

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing } from "../../lib/colors";
import { managerAPI } from "../../api/hrService";
import { supabase } from "../../lib/supabase";

interface TeamAnalyticsScreenProps {
  user: any;
  navigation: any;
}

export default function TeamAnalyticsScreen({
  user,
  navigation,
}: TeamAnalyticsScreenProps) {
  const [period, setPeriod] = useState<"today" | "week" | "month">("today");
  const [callData, setCallData] = useState<any[]>([]);
  const [staffNames, setStaffNames] = useState<{ [key: string]: string }>({});
  const [performanceData, setPerformanceData] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
  }, [period]);

  const loadData = async () => {
    try {
      // First, fetch staff list to get names
      await fetchStaffList();
      
      // Then fetch call tracking data
      await fetchCallTrackingData();
    } catch (error: any) {
      console.error("Error loading analytics:", error);
      Alert.alert("Error", "Failed to load analytics data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchStaffList = async () => {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("id, name, email_id")
        .eq("role", "hr_staff")
        .order("name", { ascending: true });

      if (error) throw error;

      // Create name mapping
      const nameMap: { [key: string]: string } = {};
      data?.forEach((staff) => {
        nameMap[staff.id] = staff.name || staff.email_id || "Unknown";
      });
      setStaffNames(nameMap);
    } catch (error: any) {
      console.error("Error fetching staff list:", error);
    }
  };

  const fetchCallTrackingData = async () => {
    try {
      // Calculate date range based on filter
      const now = new Date();
      let startDate: Date;

      switch (period) {
        case "today":
          startDate = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
          );
          break;
        case "week":
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "month":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
      }

      const { data, error } = await supabase
        .from("hr_call_tracking")
        .select("staff_user_id, call_duration, status, called_date, source")
        .gte("called_date", startDate.toISOString().split("T")[0])
        .order("called_date", { ascending: false });

      if (error) throw error;

      setCallData(data || []);
      processPerformanceData(data || [], now);
    } catch (error: any) {
      console.error("Error fetching call tracking data:", error);
      throw error;
    }
  };

  const processPerformanceData = (data: any[], now: Date) => {
    const staffMetrics: { [key: string]: any } = {};

    const todayString = now.toISOString().split("T")[0];
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const weekAgoString = weekAgo.toISOString().split("T")[0];
    const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthAgoString = monthAgo.toISOString().split("T")[0];

    // Process each call
    data.forEach((call) => {
      const staffId = call.staff_user_id;
      if (!staffMetrics[staffId]) {
        staffMetrics[staffId] = {
          id: staffId,
          name: staffNames[staffId] || "Unknown Staff",
          total_calls: 0,
          total_duration: 0,
          avg_duration: 0,
          successful_calls: 0,
          conversion_rate: 0,
          calls_today: 0,
          calls_this_week: 0,
          calls_this_month: 0,
          leads_joined: 0,
          hot_leads: 0,
          callbacks: 0,
          efficiency: 0,
        };
      }

      const callDateString = call.called_date;

      staffMetrics[staffId].total_calls++;
      staffMetrics[staffId].total_duration += call.call_duration || 0;

      // Count calls today
      if (callDateString === todayString) {
        staffMetrics[staffId].calls_today++;
      }

      // Count calls this week
      if (callDateString >= weekAgoString) {
        staffMetrics[staffId].calls_this_week++;
      }

      // Count calls this month
      if (callDateString >= monthAgoString) {
        staffMetrics[staffId].calls_this_month++;
      }

      // Count successful outcomes
      if (["joined", "hot_lead", "callback"].includes(call.status)) {
        staffMetrics[staffId].successful_calls++;
      }

      // Count specific statuses
      if (call.status === "joined") {
        staffMetrics[staffId].leads_joined++;
      }
      if (call.status === "hot_lead") {
        staffMetrics[staffId].hot_leads++;
      }
      if (call.status === "callback") {
        staffMetrics[staffId].callbacks++;
      }
    });

    // Calculate averages and rates
    Object.values(staffMetrics).forEach((staff: any) => {
      staff.avg_duration =
        staff.total_calls > 0
          ? Math.round(staff.total_duration / staff.total_calls)
          : 0;
      staff.conversion_rate =
        staff.total_calls > 0
          ? Math.round((staff.successful_calls / staff.total_calls) * 100)
          : 0;
      // Efficiency score
      staff.efficiency =
        staff.total_calls > 0
          ? Math.round(
              ((staff.leads_joined * 2 +
                staff.hot_leads * 1.5 +
                staff.callbacks) /
                staff.total_calls) *
                100
            )
          : 0;
    });

    const performanceArray = Object.values(staffMetrics);
    setPerformanceData(performanceArray);
    calculateTeamSummary(performanceArray, Object.keys(staffNames).length);
  };

  const calculateTeamSummary = (data: any[], totalStaff: number) => {
    const totals = data.reduce(
      (acc: any, staff: any) => ({
        total_calls: acc.total_calls + staff.total_calls,
        successful_calls: acc.successful_calls + staff.successful_calls,
        leads_joined: acc.leads_joined + staff.leads_joined,
        hot_leads: acc.hot_leads + staff.hot_leads,
        total_duration: acc.total_duration + staff.total_duration,
        callbacks: acc.callbacks + staff.callbacks,
      }),
      {
        total_calls: 0,
        successful_calls: 0,
        leads_joined: 0,
        hot_leads: 0,
        total_duration: 0,
        callbacks: 0,
      }
    );

    const conversion =
      totals.total_calls > 0
        ? Math.round((totals.leads_joined / totals.total_calls) * 100)
        : 0;

    const avgCallDuration =
      totals.total_calls > 0
        ? Math.round(totals.total_duration / totals.total_calls)
        : 0;

    const activeStaff = data.length;

    setSummary({
      ...totals,
      conversion,
      avgCallDuration,
      activeStaff,
      totalStaff,
    });
  };

  const getPerformanceGrade = (conversion: number) => {
    if (conversion >= 50)
      return { grade: "A+", color: "#10b981", icon: "trophy" };
    if (conversion >= 40)
      return { grade: "A", color: "#22c55e", icon: "medal" };
    if (conversion >= 30) return { grade: "B", color: "#f59e0b", icon: "star" };
    if (conversion >= 20)
      return { grade: "C", color: "#f97316", icon: "trending-up" };
    return { grade: "D", color: "#ef4444", icon: "trending-down" };
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Sort performance data by total calls
  const allPerformers = performanceData.sort(
    (a: any, b: any) => b.total_calls - a.total_calls
  );

  const topPerformers = allPerformers.slice(0, 5);

  const performanceGrade = summary
    ? getPerformanceGrade(summary.conversion)
    : null;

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
            <View>
              <Text style={styles.title}>Team Analytics</Text>
              <Text style={styles.subtitle}>Performance Overview</Text>
            </View>
            {performanceGrade && (
              <View style={styles.gradeBadge}>
                <Ionicons
                  name={performanceGrade.icon as any}
                  size={24}
                  color={performanceGrade.color}
                />
                <Text
                  style={[styles.gradeText, { color: performanceGrade.color }]}
                >
                  {performanceGrade.grade}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Period Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, period === "today" && styles.tabActive]}
            onPress={() => setPeriod("today")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="today"
              size={18}
              color={period === "today" ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                period === "today" && styles.tabTextActive,
              ]}
            >
              Today
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, period === "week" && styles.tabActive]}
            onPress={() => setPeriod("week")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="calendar-outline"
              size={18}
              color={period === "week" ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                period === "week" && styles.tabTextActive,
              ]}
            >
              Week
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, period === "month" && styles.tabActive]}
            onPress={() => setPeriod("month")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="calendar"
              size={18}
              color={period === "month" ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                period === "month" && styles.tabTextActive,
              ]}
            >
              Month
            </Text>
          </TouchableOpacity>
        </View>

        {/* Key Metrics Grid */}
        {summary && (
          <>
            <View style={styles.metricsSection}>
              <Text style={styles.sectionTitle}>
                <Ionicons name="stats-chart" size={20} color={colors.primary} />{" "}
                Key Metrics
              </Text>
              <View style={styles.metricsGrid}>
                <View
                  style={[styles.metricCard, { backgroundColor: "#667eea" }]}
                >
                  <Ionicons name="call" size={28} color="#fff" />
                  <Text style={styles.metricValue}>{summary.total_calls}</Text>
                  <Text style={styles.metricLabel}>Total Calls</Text>
                </View>
                <View
                  style={[styles.metricCard, { backgroundColor: "#66bb6a" }]}
                >
                  <Ionicons name="people" size={28} color="#fff" />
                  <Text style={styles.metricValue}>{summary.leads_joined}</Text>
                  <Text style={styles.metricLabel}>Joined</Text>
                </View>
              </View>
              <View style={styles.metricsGrid}>
                <View
                  style={[styles.metricCard, { backgroundColor: "#f5576c" }]}
                >
                  <Ionicons name="flame" size={28} color="#fff" />
                  <Text style={styles.metricValue}>{summary.hot_leads}</Text>
                  <Text style={styles.metricLabel}>Hot Leads</Text>
                </View>
                <View
                  style={[styles.metricCard, { backgroundColor: "#42a5f5" }]}
                >
                  <MaterialCommunityIcons
                    name="account-group"
                    size={28}
                    color="#fff"
                  />
                  <Text style={styles.metricValue}>
                    {summary.activeStaff}/{summary.totalStaff}
                  </Text>
                  <Text style={styles.metricLabel}>Active Staff</Text>
                </View>
              </View>
            </View>

            {/* Performance Overview */}
            <View style={styles.overviewSection}>
              <Text style={styles.sectionTitle}>
                <MaterialCommunityIcons
                  name="chart-box"
                  size={20}
                  color={colors.success}
                />{" "}
                Performance Overview
              </Text>
              <View style={styles.overviewCard}>
                <View style={styles.overviewRow}>
                  <View style={styles.overviewItem}>
                    <Text style={styles.overviewLabel}>Conversion Rate</Text>
                    <View style={styles.overviewValueContainer}>
                      <Text
                        style={[
                          styles.overviewValue,
                          { color: colors.success },
                        ]}
                      >
                        {summary.conversion}%
                      </Text>
                      <Ionicons
                        name={
                          summary.conversion >= 30
                            ? "trending-up"
                            : "trending-down"
                        }
                        size={20}
                        color={
                          summary.conversion >= 30
                            ? colors.success
                            : colors.danger
                        }
                      />
                    </View>
                  </View>
                  <View style={styles.divider} />
                  <View style={styles.overviewItem}>
                    <Text style={styles.overviewLabel}>Avg Call Time</Text>
                    <Text
                      style={[styles.overviewValue, { color: colors.info }]}
                    >
                      {formatDuration(summary.avgCallDuration)}
                    </Text>
                  </View>
                </View>
                <View style={styles.overviewRow}>
                  <View style={styles.overviewItem}>
                    <Text style={styles.overviewLabel}>Success Rate</Text>
                    <Text
                      style={[styles.overviewValue, { color: colors.primary }]}
                    >
                      {summary.total_calls > 0
                        ? Math.round(
                            (summary.successful_calls / summary.total_calls) *
                              100
                          )
                        : 0}
                      %
                    </Text>
                  </View>
                  <View style={styles.divider} />
                  <View style={styles.overviewItem}>
                    <Text style={styles.overviewLabel}>Callbacks Set</Text>
                    <Text
                      style={[styles.overviewValue, { color: colors.warning }]}
                    >
                      {summary.callbacks}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </>
        )}

        {/* Performance Matrix */}
        <View style={styles.matrixSection}>
          <Text style={styles.sectionTitle}>
            <MaterialCommunityIcons
              name="matrix"
              size={20}
              color={colors.warning}
            />{" "}
            Staff Performance Matrix
          </Text>
          {allPerformers.length > 0 ? (
            <>
              {allPerformers.map((staff: any, index: number) => {
                const isTop3 = index < 3;
                const gradeInfo = getPerformanceGrade(staff.conversion_rate);

                return (
                  <View
                    key={staff.id}
                    style={[styles.matrixCard, isTop3 && styles.matrixCardTop]}
                  >
                    <View style={styles.matrixHeader}>
                      <View style={styles.matrixLeft}>
                        {/* Rank Badge */}
                        <View
                          style={[
                            styles.rankBadge,
                            isTop3 && { backgroundColor: "#ffa726" },
                          ]}
                        >
                          {isTop3 ? (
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
                            isTop3
                              ? ["#f093fb", "#f5576c"]
                              : ["#667eea", "#764ba2"]
                          }
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.matrixAvatar}
                        >
                          <Text style={styles.matrixAvatarText}>
                            {getInitials(staff.name)}
                          </Text>
                        </LinearGradient>

                        {/* Staff Info */}
                        <View style={styles.matrixInfo}>
                          <Text style={styles.matrixName}>{staff.name}</Text>
                          <View style={styles.matrixGrade}>
                            <Ionicons
                              name={gradeInfo.icon as any}
                              size={14}
                              color={gradeInfo.color}
                            />
                            <Text
                              style={[
                                styles.matrixGradeText,
                                { color: gradeInfo.color },
                              ]}
                            >
                              Grade: {gradeInfo.grade}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Performance Metrics */}
                    <View style={styles.matrixMetrics}>
                      {/* Time-based breakdown */}
                      <View style={styles.metricRow}>
                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Total</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="call"
                              size={14}
                              color={colors.primary}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.total_calls}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Today</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="today"
                              size={14}
                              color={colors.info}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.calls_today}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Week</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="calendar-outline"
                              size={14}
                              color={colors.success}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.calls_this_week}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Month</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="calendar"
                              size={14}
                              color={colors.warning}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.calls_this_month}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Outcomes breakdown */}
                      <View style={[styles.metricRow, { marginTop: 8 }]}>
                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Joined</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="people"
                              size={14}
                              color={colors.success}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.leads_joined}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Hot</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="flame"
                              size={14}
                              color={colors.warning}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.hot_leads}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>CB's</Text>
                          <View style={styles.metricColValue}>
                            <MaterialCommunityIcons
                              name="phone-return"
                              size={14}
                              color={colors.info}
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.callbacks}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricCol}>
                          <Text style={styles.metricColLabel}>Success</Text>
                          <View style={styles.metricColValue}>
                            <Ionicons
                              name="checkmark-circle"
                              size={14}
                              color="#10b981"
                            />
                            <Text style={styles.metricColNumber}>
                              {staff.successful_calls}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Progress Bars */}
                    <View style={styles.progressSection}>
                      <View style={styles.progressItem}>
                        <Text style={styles.progressLabel}>
                          Conversion: {Math.round(staff.conversion_rate)}%
                        </Text>
                        <View style={styles.progressBar}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${Math.min(staff.conversion_rate, 100)}%`,
                                backgroundColor: gradeInfo.color,
                              },
                            ]}
                          />
                        </View>
                      </View>

                      <View style={styles.progressItem}>
                        <Text style={styles.progressLabel}>
                          Efficiency: {staff.efficiency}%
                        </Text>
                        <View style={styles.progressBar}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${Math.min(staff.efficiency, 100)}%`,
                                backgroundColor: colors.info,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    </View>

                    {/* Additional Stats */}
                    <View style={styles.additionalStats}>
                      <View style={styles.additionalStat}>
                        <MaterialCommunityIcons
                          name="clock-outline"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.additionalStatText}>
                          Avg: {formatDuration(staff.avg_duration)}
                        </Text>
                      </View>
                      <View style={styles.additionalStat}>
                        <MaterialCommunityIcons
                          name="calendar-today"
                          size={14}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.additionalStatText}>
                          Today: {staff.calls_today} | Week: {staff.calls_this_week}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          ) : (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons
                name="chart-box-outline"
                size={64}
                color={colors.textSecondary}
              />
              <Text style={styles.emptyTitle}>No Performance Data</Text>
              <Text style={styles.emptyText}>
                Performance data will appear here once staff start making calls
              </Text>
            </View>
          )}
        </View>

        <View style={{ height: 80 }} />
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

  // Header
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#fff",
    opacity: 0.9,
    fontWeight: "500",
  },
  gradeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  gradeText: {
    fontSize: 20,
    fontWeight: "700",
    marginTop: 4,
  },

  // Tabs
  tabsContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    marginHorizontal: spacing.lg,
    marginTop: -spacing.lg,
    borderRadius: 12,
    padding: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.sm,
    borderRadius: 8,
    gap: 6,
  },
  tabActive: {
    backgroundColor: `${colors.primary}15`,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: "700",
  },

  // Metrics Section
  metricsSection: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
  },
  metricsGrid: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  metricCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  metricValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginTop: spacing.sm,
  },
  metricLabel: {
    fontSize: 13,
    color: "#fff",
    opacity: 0.9,
    marginTop: 4,
    fontWeight: "600",
  },

  // Overview Section
  overviewSection: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  overviewCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  overviewRow: {
    flexDirection: "row",
    paddingVertical: spacing.md,
  },
  overviewItem: {
    flex: 1,
    alignItems: "center",
  },
  overviewLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    fontWeight: "500",
  },
  overviewValueContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  overviewValue: {
    fontSize: 24,
    fontWeight: "700",
  },
  divider: {
    width: 1,
    backgroundColor: "#e0e0e0",
  },

  // Matrix Section
  matrixSection: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  matrixCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  matrixCardTop: {
    borderWidth: 2,
    borderColor: "#ffa726",
  },
  matrixHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  matrixLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  rankBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  rankEmoji: {
    fontSize: 24,
  },
  rankNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  matrixAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  matrixAvatarText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  matrixInfo: {
    flex: 1,
  },
  matrixName: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  matrixGrade: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  matrixGradeText: {
    fontSize: 13,
    fontWeight: "600",
  },

  // Matrix Metrics
  matrixMetrics: {
    marginBottom: spacing.md,
  },
  metricRow: {
    flexDirection: "row",
    backgroundColor: "#f8f9fa",
    borderRadius: 12,
    padding: spacing.sm,
  },
  metricCol: {
    flex: 1,
    alignItems: "center",
  },
  metricColLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 4,
    fontWeight: "500",
  },
  metricColValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metricColNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },

  // Progress Bars
  progressSection: {
    marginBottom: spacing.sm,
  },
  progressItem: {
    marginBottom: spacing.sm,
  },
  progressLabel: {
    fontSize: 12,
    color: colors.text,
    fontWeight: "600",
    marginBottom: 4,
  },
  progressBar: {
    height: 8,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },

  // Additional Stats
  additionalStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
  },
  additionalStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  additionalStatText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: "500",
  },

  // Empty State
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 2,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: spacing.xl,
  },
});

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Platform,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, spacing } from "../../lib/colors";
import StatCard from "../../components/StatCard";
import DatePickerModal from "../../components/DatePickerModal";
import { staffAPI, getDateRange } from "../../api/hrService";

interface PerformanceScreenProps {
  user: any;
  navigation: any;
}

export default function PerformanceScreen({
  user,
  navigation,
}: PerformanceScreenProps) {
  const [period, setPeriod] = useState<"today" | "week" | "month" | "custom">(
    "today"
  );
  const [stats, setStats] = useState<any[]>([]);
  const [monthlyComparison, setMonthlyComparison] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState<Date | null>(null);
  const [customEndDate, setCustomEndDate] = useState<Date | null>(null);
  const [datePickerMode, setDatePickerMode] = useState<"start" | "end">(
    "start"
  );
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    loadData();
  }, [period, customStartDate, customEndDate]);

  useEffect(() => {
    loadMonthlyComparison();
  }, []);

  const handleSyncStats = async () => {
    setSyncing(true);
    try {
      console.log("Manually syncing stats...");
      
      // Import the updateDailyStats function
      const { staffAPI } = await import("../../api/hrService");
      
      // Update today's stats
      await staffAPI.updateDailyStats(user.id);
      
      // Also update last 7 days
      for (let i = 1; i <= 7; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];
        await staffAPI.updateDailyStats(user.id, dateStr);
      }
      
      Alert.alert("Success", "Stats synced successfully!");
      
      // Reload data
      await loadData();
      await loadMonthlyComparison();
    } catch (error: any) {
      console.error("Error syncing stats:", error);
      Alert.alert("Error", "Failed to sync stats: " + error.message);
    } finally {
      setSyncing(false);
    }
  };

  const loadData = async () => {
    try {
      let days = 0;
      let startDate = "";
      let endDate = "";

      if (period === "custom" && customStartDate && customEndDate) {
        startDate = customStartDate.toISOString().split("T")[0];
        endDate = customEndDate.toISOString().split("T")[0];
        // Calculate days between
        const diffTime = Math.abs(
          customEndDate.getTime() - customStartDate.getTime()
        );
        days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      } else {
        switch (period) {
          case "today":
            days = 0;
            break;
          case "week":
            days = 7;
            break;
          case "month":
            days = 30;
            break;
        }
      }

      console.log(`Loading performance data for ${period}, days: ${days}`);
      const data = await staffAPI.getDailyHistory(user.id, days);
      console.log(`Received ${data?.length || 0} daily stats:`, data);
      
      setStats(data || []);
      calculateSummary(data || []);
    } catch (error: any) {
      console.error("Error loading performance:", error);
      Alert.alert("Error", "Failed to load performance data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadMonthlyComparison = async () => {
    try {
      // Get last 6 months of data (180 days)
      const allData = await staffAPI.getDailyHistory(user.id, 180);

      if (!allData || allData.length === 0) {
        console.log("No data available for monthly comparison");
        setMonthlyComparison([]);
        return;
      }

      // Group data by month
      const monthlyData: { [key: string]: any[] } = {};
      
      allData.forEach((stat) => {
        const date = new Date(stat.date);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = [];
        }
        monthlyData[monthKey].push(stat);
      });

      // Create array for last 6 months
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        const monthStats = monthlyData[monthKey] || [];
        
        const total_calls = monthStats.reduce(
          (sum, stat) => sum + (stat.total_calls || 0),
          0
        );
        
        const successful_calls = monthStats.reduce(
          (sum, stat) => sum + (stat.successful_calls || 0),
          0
        );
        
        const leads_joined = monthStats.reduce(
          (sum, stat) => sum + (stat.leads_joined || 0),
          0
        );

        const conversion_rate = total_calls > 0 
          ? Math.round((successful_calls / total_calls) * 100)
          : 0;

        months.push({
          name: date.toLocaleDateString("en-US", {
            month: "short",
            year: "numeric",
          }),
          total_calls,
          leads_joined,
          conversion_rate,
        });
      }

      setMonthlyComparison(months);
    } catch (error) {
      console.error("Error loading monthly comparison:", error);
    }
  };

  const calculateSummary = (data: any[]) => {
    const totals = data.reduce(
      (acc, stat) => ({
        total_calls: acc.total_calls + (stat.total_calls || 0),
        successful_calls: acc.successful_calls + (stat.successful_calls || 0),
        leads_joined: acc.leads_joined + (stat.leads_joined || 0),
        hot_leads: acc.hot_leads + (stat.hot_leads_generated || 0),
      }),
      { total_calls: 0, successful_calls: 0, leads_joined: 0, hot_leads: 0 }
    );

    const conversion =
      totals.total_calls > 0
        ? Math.round((totals.successful_calls / totals.total_calls) * 100)
        : 0;

    setSummary({ ...totals, conversion });
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
    loadMonthlyComparison();
  };

  const handleDateSelection = () => {
    if (customStartDate && customEndDate) {
      if (customStartDate > customEndDate) {
        Alert.alert("Invalid Range", "Start date must be before end date");
        return;
      }
      setPeriod("custom");
      setShowDatePicker(false);
    } else {
      Alert.alert("Invalid Range", "Please select both start and end dates");
    }
  };

  const formatDate = (date: Date | null) => {
    if (!date) return "Select date";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getMaxValue = (data: any[], key: string) => {
    return Math.max(...data.map((item) => item[key] || 0), 1);
  };

  const getBarHeight = (value: number, maxValue: number) => {
    return `${Math.max((value / maxValue) * 100, 5)}%`;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerGradient}>
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Performance</Text>
              <Text style={styles.userName}>Track Your Progress</Text>
            </View>
            <View style={styles.headerButtons}>
              <TouchableOpacity
                style={styles.syncButton}
                onPress={handleSyncStats}
                disabled={syncing}
              >
                <Ionicons 
                  name={syncing ? "sync" : "refresh-outline"} 
                  size={22} 
                  color="#fff" 
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.customDateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Period Tabs */}
        <View style={styles.tabsCard}>
          <TouchableOpacity
            style={[styles.tab, period === "today" && styles.tabActive]}
            onPress={() => setPeriod("today")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="today"
              size={20}
              color={period === "today" ? "#fff" : colors.text}
            />
            <Text
              style={[styles.tabText, period === "today" && styles.tabTextActive]}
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
              name="calendar"
              size={20}
              color={period === "week" ? "#fff" : colors.text}
            />
            <Text
              style={[styles.tabText, period === "week" && styles.tabTextActive]}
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
              name="calendar-sharp"
              size={20}
              color={period === "month" ? "#fff" : colors.text}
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

          <TouchableOpacity
            style={[styles.tab, period === "custom" && styles.tabActive]}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
          >
            <Ionicons
              name="options"
              size={20}
              color={period === "custom" ? "#fff" : colors.text}
            />
            <Text
              style={[
                styles.tabText,
                period === "custom" && styles.tabTextActive,
              ]}
            >
              Custom
            </Text>
          </TouchableOpacity>
        </View>

        {/* Custom Date Range Display */}
        {period === "custom" && customStartDate && customEndDate && (
          <View style={styles.customRangeDisplay}>
            <Ionicons name="calendar" size={16} color={colors.primary} />
            <Text style={styles.customRangeText}>
              {formatDate(customStartDate)} - {formatDate(customEndDate)}
            </Text>
          </View>
        )}

        {/* Loading State */}
        {loading && (
          <View style={styles.loadingContainer}>
            <MaterialCommunityIcons
              name="loading"
              size={48}
              color={colors.primary}
            />
            <Text style={styles.loadingText}>Loading performance data...</Text>
          </View>
        )}

        {/* Summary Stats */}
        {!loading && summary && (
          <View style={styles.statsSection}>
            <Text style={styles.sectionTitle}>
              <MaterialCommunityIcons
                name="chart-box"
                size={20}
                color={colors.text}
              />{" "}
              Summary
            </Text>

            <View style={styles.statsGrid}>
              <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
                <LinearGradient
                  colors={["#667eea", "#764ba2"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.statGradient}
                >
                  <Ionicons name="call" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.total_calls}</Text>
                <Text style={styles.statLabel}>Total Calls</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
                <LinearGradient
                  colors={["#11998e", "#38ef7d"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.statGradient}
                >
                  <Ionicons name="checkmark-circle" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.successful_calls}</Text>
                <Text style={styles.statLabel}>Successful</Text>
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
                  <Ionicons name="people" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.leads_joined}</Text>
                <Text style={styles.statLabel}>Joined</Text>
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
                    size={28}
                    color="#fff"
                  />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.conversion}%</Text>
                <Text style={styles.statLabel}>Conversion</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* No Data Message */}
        {!loading && (!summary || summary.total_calls === 0) && (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="chart-timeline-variant"
              size={80}
              color={colors.textSecondary}
            />
            <Text style={styles.emptyTitle}>No Performance Data Yet</Text>
            <Text style={styles.emptyText}>
              Start making calls to see your performance stats here.
            </Text>
            <Text style={styles.emptySubtext}>
              Your daily stats will be tracked automatically.
            </Text>
          </View>
        )}

        {/* Monthly Comparison */}
        {!loading && monthlyComparison.length > 0 && (
          <View style={styles.comparisonSection}>
            <Text style={styles.sectionTitle}>
              <MaterialCommunityIcons
                name="chart-bar"
                size={20}
                color={colors.text}
              />{" "}
              Monthly Comparison
            </Text>

            {/* Calls Chart */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <Ionicons name="call" size={20} color="#667eea" />
                <Text style={styles.chartTitle}>Total Calls</Text>
              </View>
              <View style={styles.chart}>
                {monthlyComparison.map((month, index) => {
                  const maxCalls = getMaxValue(monthlyComparison, "total_calls");
                  const height = getBarHeight(month.total_calls, maxCalls);
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={styles.barWrapper}>
                        <Text style={styles.barValue}>{month.total_calls}</Text>
                        <LinearGradient
                          colors={["#667eea", "#764ba2"]}
                          style={[styles.bar, { height }]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{month.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Leads Joined Chart */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <Ionicons name="people" size={20} color="#11998e" />
                <Text style={styles.chartTitle}>Leads Joined</Text>
              </View>
              <View style={styles.chart}>
                {monthlyComparison.map((month, index) => {
                  const maxLeads = getMaxValue(
                    monthlyComparison,
                    "leads_joined"
                  );
                  const height = getBarHeight(month.leads_joined, maxLeads);
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={styles.barWrapper}>
                        <Text style={styles.barValue}>{month.leads_joined}</Text>
                        <LinearGradient
                          colors={["#11998e", "#38ef7d"]}
                          style={[styles.bar, { height }]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{month.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Conversion Rate Chart */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <MaterialCommunityIcons
                  name="chart-line"
                  size={20}
                  color="#4facfe"
                />
                <Text style={styles.chartTitle}>Conversion Rate</Text>
              </View>
              <View style={styles.chart}>
                {monthlyComparison.map((month, index) => {
                  const maxRate = getMaxValue(
                    monthlyComparison,
                    "conversion_rate"
                  );
                  const height = getBarHeight(month.conversion_rate, maxRate);
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={styles.barWrapper}>
                        <Text style={styles.barValue}>
                          {month.conversion_rate}%
                        </Text>
                        <LinearGradient
                          colors={["#4facfe", "#00f2fe"]}
                          style={[styles.bar, { height }]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{month.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Daily Breakdown */}
        <View style={styles.dailySection}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="list" size={20} color={colors.text} /> Daily
            Breakdown
          </Text>
          {stats.map((stat, index) => (
            <View key={index} style={styles.dailyCard}>
              <View style={styles.dailyCardHeader}>
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text style={styles.dailyDate}>{stat.date}</Text>
              </View>
              <View style={styles.dailyStats}>
                <View style={styles.dailyStat}>
                  <View style={styles.dailyStatIconContainer}>
                    <Ionicons name="call" size={16} color="#667eea" />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.total_calls || 0}
                  </Text>
                  <Text style={styles.dailyStatLabel}>Calls</Text>
                </View>
                <View style={styles.dailyStat}>
                  <View
                    style={[
                      styles.dailyStatIconContainer,
                      { backgroundColor: "#11998e20" },
                    ]}
                  >
                    <Ionicons name="checkmark-circle" size={16} color="#11998e" />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.successful_calls || 0}
                  </Text>
                  <Text style={styles.dailyStatLabel}>Success</Text>
                </View>
                <View style={styles.dailyStat}>
                  <View
                    style={[
                      styles.dailyStatIconContainer,
                      { backgroundColor: "#f5576c20" },
                    ]}
                  >
                    <Ionicons name="people" size={16} color="#f5576c" />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.leads_joined || 0}
                  </Text>
                  <Text style={styles.dailyStatLabel}>Joined</Text>
                </View>
                <View style={styles.dailyStat}>
                  <View
                    style={[
                      styles.dailyStatIconContainer,
                      { backgroundColor: "#4facfe20" },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="chart-line"
                      size={16}
                      color="#4facfe"
                    />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.conversion_rate || 0}%
                  </Text>
                  <Text style={styles.dailyStatLabel}>Conv.</Text>
                </View>
              </View>
            </View>
          ))}
          {stats.length === 0 && (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons
                name="chart-timeline-variant"
                size={80}
                color={colors.textSecondary}
              />
              <Text style={styles.emptyTitle}>No data yet</Text>
              <Text style={styles.emptyText}>
                Performance data will appear here
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Custom Date Range Modal */}
      <Modal
        visible={showDatePicker}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.dateModalContent}>
            <View style={styles.dateModalHeader}>
              <Text style={styles.dateModalTitle}>Custom Date Range</Text>
              <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                <Ionicons name="close" size={28} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.dateModalBody}>
              {/* Start Date */}
              <View style={styles.dateInputGroup}>
                <Text style={styles.dateLabel}>
                  <Ionicons name="calendar" size={16} /> Start Date
                </Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setDatePickerMode("start")}
                >
                  <Text style={styles.dateButtonText}>
                    {formatDate(customStartDate)}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {/* End Date */}
              <View style={styles.dateInputGroup}>
                <Text style={styles.dateLabel}>
                  <Ionicons name="calendar" size={16} /> End Date
                </Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setDatePickerMode("end")}
                >
                  <Text style={styles.dateButtonText}>
                    {formatDate(customEndDate)}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {/* Date Pickers */}
              {datePickerMode === "start" && (
                <DatePickerModal
                  visible={true}
                  selectedDate={customStartDate}
                  onDateSelect={(date) => {
                    setCustomStartDate(date);
                    setDatePickerMode(null);
                  }}
                  onClose={() => setDatePickerMode(null)}
                  maximumDate={customEndDate || new Date()}
                  title="Select Start Date"
                />
              )}
              
              {datePickerMode === "end" && (
                <DatePickerModal
                  visible={true}
                  selectedDate={customEndDate}
                  onDateSelect={(date) => {
                    setCustomEndDate(date);
                    setDatePickerMode(null);
                  }}
                  onClose={() => setDatePickerMode(null)}
                  minimumDate={customStartDate || undefined}
                  maximumDate={new Date()}
                  title="Select End Date"
                />
              )}
            </View>

            <View style={styles.dateModalFooter}>
              <TouchableOpacity
                style={styles.clearDatesButton}
                onPress={() => {
                  setCustomStartDate(null);
                  setCustomEndDate(null);
                }}
              >
                <Text style={styles.clearDatesText}>Clear</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.applyDatesButton}
                onPress={handleDateSelection}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={["#667eea", "#764ba2"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.applyDatesGradient}
                >
                  <Text style={styles.applyDatesText}>Apply Range</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  scrollContent: {
    paddingBottom: 100,
  },

  // Header Styles
  headerGradient: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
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
  headerButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  syncButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  customDateButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Tabs Styles
  tabsCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    marginHorizontal: spacing.lg,
    marginTop: -spacing.xl - spacing.md,
    borderRadius: 16,
    padding: spacing.xs,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    gap: spacing.xs,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    borderRadius: 12,
    backgroundColor: "#f8f9fa",
    gap: 6,
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  tabTextActive: {
    color: "#fff",
  },

  // Custom Range Display
  customRangeDisplay: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.primary}15`,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    gap: spacing.sm,
  },
  customRangeText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primary,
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
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: "500",
    textAlign: "center",
  },

  // Comparison Section
  comparisonSection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  chartCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  chart: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 150,
    gap: 4,
  },
  barContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  barWrapper: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    flex: 1,
  },
  bar: {
    width: "100%",
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    minHeight: 20,
  },
  barValue: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  barLabel: {
    fontSize: 9,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: "center",
    fontWeight: "600",
  },

  // Daily Section
  dailySection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  dailyCard: {
    backgroundColor: "#fff",
    padding: spacing.md,
    borderRadius: 16,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  dailyCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  dailyDate: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  dailyStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dailyStat: {
    alignItems: "center",
    gap: 4,
  },
  dailyStatIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#667eea20",
    alignItems: "center",
    justifyContent: "center",
  },
  dailyStatValue: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  dailyStatLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
    marginHorizontal: spacing.lg,
    backgroundColor: "#fff",
    borderRadius: 16,
    marginTop: spacing.lg,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
    marginHorizontal: spacing.lg,
    backgroundColor: "#fff",
    borderRadius: 16,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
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
    marginBottom: spacing.xs,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    fontStyle: "italic",
  },

  // Date Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  dateModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
  },
  dateModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  dateModalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  dateModalBody: {
    padding: spacing.lg,
  },
  dateInputGroup: {
    marginBottom: spacing.lg,
  },
  dateLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f8f9fa",
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  dateButtonText: {
    fontSize: 16,
    color: colors.text,
    fontWeight: "500",
  },
  dateModalFooter: {
    flexDirection: "row",
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    gap: spacing.md,
  },
  clearDatesButton: {
    flex: 1,
    padding: spacing.md + 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  clearDatesText: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
  },
  applyDatesButton: {
    flex: 2,
    borderRadius: 12,
    overflow: "hidden",
  },
  applyDatesGradient: {
    paddingVertical: spacing.md + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  applyDatesText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
});

  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Platform,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, spacing } from "../../lib/colors";
import StatCard from "../../components/StatCard";
import DatePickerModal from "../../components/DatePickerModal";
import { staffAPI, getDateRange } from "../../api/hrService";

interface PerformanceScreenProps {
  user: any;
  navigation: any;
}

export default function PerformanceScreen({
  user,
  navigation,
}: PerformanceScreenProps) {
  const [period, setPeriod] = useState<"today" | "week" | "month" | "custom">(
    "today"
  );
  const [stats, setStats] = useState<any[]>([]);
  const [monthlyComparison, setMonthlyComparison] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState<Date | null>(null);
  const [customEndDate, setCustomEndDate] = useState<Date | null>(null);
  const [datePickerMode, setDatePickerMode] = useState<"start" | "end">(
    "start"
  );
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    loadData();
  }, [period, customStartDate, customEndDate]);

  useEffect(() => {
    loadMonthlyComparison();
  }, []);

  const handleSyncStats = async () => {
    setSyncing(true);
    try {
      console.log("Manually syncing stats...");
      
      // Import the updateDailyStats function
      const { staffAPI } = await import("../../api/hrService");
      
      // Update today's stats
      await staffAPI.updateDailyStats(user.id);
      
      // Also update last 7 days
      for (let i = 1; i <= 7; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];
        await staffAPI.updateDailyStats(user.id, dateStr);
      }
      
      Alert.alert("Success", "Stats synced successfully!");
      
      // Reload data
      await loadData();
      await loadMonthlyComparison();
    } catch (error: any) {
      console.error("Error syncing stats:", error);
      Alert.alert("Error", "Failed to sync stats: " + error.message);
    } finally {
      setSyncing(false);
    }
  };

  const loadData = async () => {
    try {
      let days = 0;
      let startDate = "";
      let endDate = "";

      if (period === "custom" && customStartDate && customEndDate) {
        startDate = customStartDate.toISOString().split("T")[0];
        endDate = customEndDate.toISOString().split("T")[0];
        // Calculate days between
        const diffTime = Math.abs(
          customEndDate.getTime() - customStartDate.getTime()
        );
        days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      } else {
        switch (period) {
          case "today":
            days = 0;
            break;
          case "week":
            days = 7;
            break;
          case "month":
            days = 30;
            break;
        }
      }

      console.log(`Loading performance data for ${period}, days: ${days}`);
      const data = await staffAPI.getDailyHistory(user.id, days);
      console.log(`Received ${data?.length || 0} daily stats:`, data);
      
      setStats(data || []);
      calculateSummary(data || []);
    } catch (error: any) {
      console.error("Error loading performance:", error);
      Alert.alert("Error", "Failed to load performance data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadMonthlyComparison = async () => {
    try {
      // Get last 6 months of data (180 days)
      const allData = await staffAPI.getDailyHistory(user.id, 180);

      if (!allData || allData.length === 0) {
        console.log("No data available for monthly comparison");
        setMonthlyComparison([]);
        return;
      }

      // Group data by month
      const monthlyData: { [key: string]: any[] } = {};
      
      allData.forEach((stat) => {
        const date = new Date(stat.date);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = [];
        }
        monthlyData[monthKey].push(stat);
      });

      // Create array for last 6 months
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        const monthStats = monthlyData[monthKey] || [];
        
        const total_calls = monthStats.reduce(
          (sum, stat) => sum + (stat.total_calls || 0),
          0
        );
        
        const successful_calls = monthStats.reduce(
          (sum, stat) => sum + (stat.successful_calls || 0),
          0
        );
        
        const leads_joined = monthStats.reduce(
          (sum, stat) => sum + (stat.leads_joined || 0),
          0
        );

        const conversion_rate = total_calls > 0 
          ? Math.round((successful_calls / total_calls) * 100)
          : 0;

        months.push({
          name: date.toLocaleDateString("en-US", {
            month: "short",
            year: "numeric",
          }),
          total_calls,
          leads_joined,
          conversion_rate,
        });
      }

      setMonthlyComparison(months);
    } catch (error) {
      console.error("Error loading monthly comparison:", error);
    }
  };

  const calculateSummary = (data: any[]) => {
    const totals = data.reduce(
      (acc, stat) => ({
        total_calls: acc.total_calls + (stat.total_calls || 0),
        successful_calls: acc.successful_calls + (stat.successful_calls || 0),
        leads_joined: acc.leads_joined + (stat.leads_joined || 0),
        hot_leads: acc.hot_leads + (stat.hot_leads_generated || 0),
      }),
      { total_calls: 0, successful_calls: 0, leads_joined: 0, hot_leads: 0 }
    );

    const conversion =
      totals.total_calls > 0
        ? Math.round((totals.successful_calls / totals.total_calls) * 100)
        : 0;

    setSummary({ ...totals, conversion });
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
    loadMonthlyComparison();
  };

  const handleDateSelection = () => {
    if (customStartDate && customEndDate) {
      if (customStartDate > customEndDate) {
        Alert.alert("Invalid Range", "Start date must be before end date");
        return;
      }
      setPeriod("custom");
      setShowDatePicker(false);
    } else {
      Alert.alert("Invalid Range", "Please select both start and end dates");
    }
  };

  const formatDate = (date: Date | null) => {
    if (!date) return "Select date";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getMaxValue = (data: any[], key: string) => {
    return Math.max(...data.map((item) => item[key] || 0), 1);
  };

  const getBarHeight = (value: number, maxValue: number) => {
    return `${Math.max((value / maxValue) * 100, 5)}%`;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerGradient}>
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Performance</Text>
              <Text style={styles.userName}>Track Your Progress</Text>
            </View>
            <View style={styles.headerButtons}>
              <TouchableOpacity
                style={styles.syncButton}
                onPress={handleSyncStats}
                disabled={syncing}
              >
                <Ionicons 
                  name={syncing ? "sync" : "refresh-outline"} 
                  size={22} 
                  color="#fff" 
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.customDateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Period Tabs */}
        <View style={styles.tabsCard}>
          <TouchableOpacity
            style={[styles.tab, period === "today" && styles.tabActive]}
            onPress={() => setPeriod("today")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="today"
              size={20}
              color={period === "today" ? "#fff" : colors.text}
            />
            <Text
              style={[styles.tabText, period === "today" && styles.tabTextActive]}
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
              name="calendar"
              size={20}
              color={period === "week" ? "#fff" : colors.text}
            />
            <Text
              style={[styles.tabText, period === "week" && styles.tabTextActive]}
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
              name="calendar-sharp"
              size={20}
              color={period === "month" ? "#fff" : colors.text}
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

          <TouchableOpacity
            style={[styles.tab, period === "custom" && styles.tabActive]}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
          >
            <Ionicons
              name="options"
              size={20}
              color={period === "custom" ? "#fff" : colors.text}
            />
            <Text
              style={[
                styles.tabText,
                period === "custom" && styles.tabTextActive,
              ]}
            >
              Custom
            </Text>
          </TouchableOpacity>
        </View>

        {/* Custom Date Range Display */}
        {period === "custom" && customStartDate && customEndDate && (
          <View style={styles.customRangeDisplay}>
            <Ionicons name="calendar" size={16} color={colors.primary} />
            <Text style={styles.customRangeText}>
              {formatDate(customStartDate)} - {formatDate(customEndDate)}
            </Text>
          </View>
        )}

        {/* Loading State */}
        {loading && (
          <View style={styles.loadingContainer}>
            <MaterialCommunityIcons
              name="loading"
              size={48}
              color={colors.primary}
            />
            <Text style={styles.loadingText}>Loading performance data...</Text>
          </View>
        )}

        {/* Summary Stats */}
        {!loading && summary && (
          <View style={styles.statsSection}>
            <Text style={styles.sectionTitle}>
              <MaterialCommunityIcons
                name="chart-box"
                size={20}
                color={colors.text}
              />{" "}
              Summary
            </Text>

            <View style={styles.statsGrid}>
              <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
                <LinearGradient
                  colors={["#667eea", "#764ba2"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.statGradient}
                >
                  <Ionicons name="call" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.total_calls}</Text>
                <Text style={styles.statLabel}>Total Calls</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
                <LinearGradient
                  colors={["#11998e", "#38ef7d"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.statGradient}
                >
                  <Ionicons name="checkmark-circle" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.successful_calls}</Text>
                <Text style={styles.statLabel}>Successful</Text>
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
                  <Ionicons name="people" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.leads_joined}</Text>
                <Text style={styles.statLabel}>Joined</Text>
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
                    size={28}
                    color="#fff"
                  />
                </LinearGradient>
                <Text style={styles.statValue}>{summary.conversion}%</Text>
                <Text style={styles.statLabel}>Conversion</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* No Data Message */}
        {!loading && (!summary || summary.total_calls === 0) && (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="chart-timeline-variant"
              size={80}
              color={colors.textSecondary}
            />
            <Text style={styles.emptyTitle}>No Performance Data Yet</Text>
            <Text style={styles.emptyText}>
              Start making calls to see your performance stats here.
            </Text>
            <Text style={styles.emptySubtext}>
              Your daily stats will be tracked automatically.
            </Text>
          </View>
        )}

        {/* Monthly Comparison */}
        {!loading && monthlyComparison.length > 0 && (
          <View style={styles.comparisonSection}>
            <Text style={styles.sectionTitle}>
              <MaterialCommunityIcons
                name="chart-bar"
                size={20}
                color={colors.text}
              />{" "}
              Monthly Comparison
            </Text>

            {/* Calls Chart */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <Ionicons name="call" size={20} color="#667eea" />
                <Text style={styles.chartTitle}>Total Calls</Text>
              </View>
              <View style={styles.chart}>
                {monthlyComparison.map((month, index) => {
                  const maxCalls = getMaxValue(monthlyComparison, "total_calls");
                  const height = getBarHeight(month.total_calls, maxCalls);
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={styles.barWrapper}>
                        <Text style={styles.barValue}>{month.total_calls}</Text>
                        <LinearGradient
                          colors={["#667eea", "#764ba2"]}
                          style={[styles.bar, { height }]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{month.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Leads Joined Chart */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <Ionicons name="people" size={20} color="#11998e" />
                <Text style={styles.chartTitle}>Leads Joined</Text>
              </View>
              <View style={styles.chart}>
                {monthlyComparison.map((month, index) => {
                  const maxLeads = getMaxValue(
                    monthlyComparison,
                    "leads_joined"
                  );
                  const height = getBarHeight(month.leads_joined, maxLeads);
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={styles.barWrapper}>
                        <Text style={styles.barValue}>{month.leads_joined}</Text>
                        <LinearGradient
                          colors={["#11998e", "#38ef7d"]}
                          style={[styles.bar, { height }]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{month.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Conversion Rate Chart */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <MaterialCommunityIcons
                  name="chart-line"
                  size={20}
                  color="#4facfe"
                />
                <Text style={styles.chartTitle}>Conversion Rate</Text>
              </View>
              <View style={styles.chart}>
                {monthlyComparison.map((month, index) => {
                  const maxRate = getMaxValue(
                    monthlyComparison,
                    "conversion_rate"
                  );
                  const height = getBarHeight(month.conversion_rate, maxRate);
                  return (
                    <View key={index} style={styles.barContainer}>
                      <View style={styles.barWrapper}>
                        <Text style={styles.barValue}>
                          {month.conversion_rate}%
                        </Text>
                        <LinearGradient
                          colors={["#4facfe", "#00f2fe"]}
                          style={[styles.bar, { height }]}
                        />
                      </View>
                      <Text style={styles.barLabel}>{month.name}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Daily Breakdown */}
        <View style={styles.dailySection}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="list" size={20} color={colors.text} /> Daily
            Breakdown
          </Text>
          {stats.map((stat, index) => (
            <View key={index} style={styles.dailyCard}>
              <View style={styles.dailyCardHeader}>
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={colors.primary}
                />
                <Text style={styles.dailyDate}>{stat.date}</Text>
              </View>
              <View style={styles.dailyStats}>
                <View style={styles.dailyStat}>
                  <View style={styles.dailyStatIconContainer}>
                    <Ionicons name="call" size={16} color="#667eea" />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.total_calls || 0}
                  </Text>
                  <Text style={styles.dailyStatLabel}>Calls</Text>
                </View>
                <View style={styles.dailyStat}>
                  <View
                    style={[
                      styles.dailyStatIconContainer,
                      { backgroundColor: "#11998e20" },
                    ]}
                  >
                    <Ionicons name="checkmark-circle" size={16} color="#11998e" />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.successful_calls || 0}
                  </Text>
                  <Text style={styles.dailyStatLabel}>Success</Text>
                </View>
                <View style={styles.dailyStat}>
                  <View
                    style={[
                      styles.dailyStatIconContainer,
                      { backgroundColor: "#f5576c20" },
                    ]}
                  >
                    <Ionicons name="people" size={16} color="#f5576c" />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.leads_joined || 0}
                  </Text>
                  <Text style={styles.dailyStatLabel}>Joined</Text>
                </View>
                <View style={styles.dailyStat}>
                  <View
                    style={[
                      styles.dailyStatIconContainer,
                      { backgroundColor: "#4facfe20" },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="chart-line"
                      size={16}
                      color="#4facfe"
                    />
                  </View>
                  <Text style={styles.dailyStatValue}>
                    {stat.conversion_rate || 0}%
                  </Text>
                  <Text style={styles.dailyStatLabel}>Conv.</Text>
                </View>
              </View>
            </View>
          ))}
          {stats.length === 0 && (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons
                name="chart-timeline-variant"
                size={80}
                color={colors.textSecondary}
              />
              <Text style={styles.emptyTitle}>No data yet</Text>
              <Text style={styles.emptyText}>
                Performance data will appear here
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Custom Date Range Modal */}
      <Modal
        visible={showDatePicker}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.dateModalContent}>
            <View style={styles.dateModalHeader}>
              <Text style={styles.dateModalTitle}>Custom Date Range</Text>
              <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                <Ionicons name="close" size={28} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.dateModalBody}>
              {/* Start Date */}
              <View style={styles.dateInputGroup}>
                <Text style={styles.dateLabel}>
                  <Ionicons name="calendar" size={16} /> Start Date
                </Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setDatePickerMode("start")}
                >
                  <Text style={styles.dateButtonText}>
                    {formatDate(customStartDate)}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {/* End Date */}
              <View style={styles.dateInputGroup}>
                <Text style={styles.dateLabel}>
                  <Ionicons name="calendar" size={16} /> End Date
                </Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setDatePickerMode("end")}
                >
                  <Text style={styles.dateButtonText}>
                    {formatDate(customEndDate)}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {/* Date Pickers */}
              {datePickerMode === "start" && (
                <DatePickerModal
                  visible={true}
                  selectedDate={customStartDate}
                  onDateSelect={(date) => {
                    setCustomStartDate(date);
                    setDatePickerMode(null);
                  }}
                  onClose={() => setDatePickerMode(null)}
                  maximumDate={customEndDate || new Date()}
                  title="Select Start Date"
                />
              )}
              
              {datePickerMode === "end" && (
                <DatePickerModal
                  visible={true}
                  selectedDate={customEndDate}
                  onDateSelect={(date) => {
                    setCustomEndDate(date);
                    setDatePickerMode(null);
                  }}
                  onClose={() => setDatePickerMode(null)}
                  minimumDate={customStartDate || undefined}
                  maximumDate={new Date()}
                  title="Select End Date"
                />
              )}
            </View>

            <View style={styles.dateModalFooter}>
              <TouchableOpacity
                style={styles.clearDatesButton}
                onPress={() => {
                  setCustomStartDate(null);
                  setCustomEndDate(null);
                }}
              >
                <Text style={styles.clearDatesText}>Clear</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.applyDatesButton}
                onPress={handleDateSelection}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={["#667eea", "#764ba2"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.applyDatesGradient}
                >
                  <Text style={styles.applyDatesText}>Apply Range</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  scrollContent: {
    paddingBottom: 100,
  },

  // Header Styles
  headerGradient: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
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
  headerButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  syncButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  customDateButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Tabs Styles
  tabsCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    marginHorizontal: spacing.lg,
    marginTop: -spacing.xl - spacing.md,
    borderRadius: 16,
    padding: spacing.xs,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    gap: spacing.xs,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    borderRadius: 12,
    backgroundColor: "#f8f9fa",
    gap: 6,
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  tabTextActive: {
    color: "#fff",
  },

  // Custom Range Display
  customRangeDisplay: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.primary}15`,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    gap: spacing.sm,
  },
  customRangeText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primary,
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
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: "500",
    textAlign: "center",
  },

  // Comparison Section
  comparisonSection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  chartCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  chart: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 150,
    gap: 4,
  },
  barContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  barWrapper: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    flex: 1,
  },
  bar: {
    width: "100%",
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    minHeight: 20,
  },
  barValue: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  barLabel: {
    fontSize: 9,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: "center",
    fontWeight: "600",
  },

  // Daily Section
  dailySection: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  dailyCard: {
    backgroundColor: "#fff",
    padding: spacing.md,
    borderRadius: 16,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  dailyCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  dailyDate: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  dailyStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dailyStat: {
    alignItems: "center",
    gap: 4,
  },
  dailyStatIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#667eea20",
    alignItems: "center",
    justifyContent: "center",
  },
  dailyStatValue: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  dailyStatLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
    marginHorizontal: spacing.lg,
    backgroundColor: "#fff",
    borderRadius: 16,
    marginTop: spacing.lg,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
    marginHorizontal: spacing.lg,
    backgroundColor: "#fff",
    borderRadius: 16,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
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
    marginBottom: spacing.xs,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    fontStyle: "italic",
  },

  // Date Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  dateModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
  },
  dateModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  dateModalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  dateModalBody: {
    padding: spacing.lg,
  },
  dateInputGroup: {
    marginBottom: spacing.lg,
  },
  dateLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.sm,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f8f9fa",
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  dateButtonText: {
    fontSize: 16,
    color: colors.text,
    fontWeight: "500",
  },
  dateModalFooter: {
    flexDirection: "row",
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    gap: spacing.md,
  },
  clearDatesButton: {
    flex: 1,
    padding: spacing.md + 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  clearDatesText: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
  },
  applyDatesButton: {
    flex: 2,
    borderRadius: 12,
    overflow: "hidden",
  },
  applyDatesGradient: {
    paddingVertical: spacing.md + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  applyDatesText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
});

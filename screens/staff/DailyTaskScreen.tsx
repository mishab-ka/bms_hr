import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  StatusBar,
  Linking,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, spacing } from "../../lib/colors";
import LeadCard from "../../components/LeadCard";
import { staffAPI, managerAPI } from "../../api/hrService";
import CallTrackingModal from "../../components/CallTrackingModal";

interface DailyTaskScreenProps {
  user: any;
  navigation: any;
}

export default function DailyTaskScreen({
  user,
  navigation,
}: DailyTaskScreenProps) {
  const [activeTab, setActiveTab] = useState<"daily" | "followup" | "calendar">(
    "daily"
  );
  const [newLeads, setNewLeads] = useState<any[]>([]);
  const [callbackLeads, setCallbackLeads] = useState<any[]>([]);
  const [overdueLeads, setOverdueLeads] = useState<any[]>([]);
  const [followupLeads, setFollowupLeads] = useState<any[]>([]);
  const [calendarLeads, setCalendarLeads] = useState<any[]>([]);
  const [calendarFilter, setCalendarFilter] = useState<
    "today" | "tomorrow" | "this_week" | "this_month"
  >("today");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [showCallModal, setShowCallModal] = useState(false);

  useEffect(() => {
    loadData();
  }, [activeTab, calendarFilter]);

  const loadData = async () => {
    try {
      setLoading(true);
      if (activeTab === "daily") {
        const result = await staffAPI.getDailyTaskLeads(user.id);
        setNewLeads(result.newLeads || []);
        setCallbackLeads(result.callbackLeads || []);
        setOverdueLeads(result.overdueLeads || []);
      } else if (activeTab === "followup") {
        const result = await staffAPI.getFollowupLeads(user.id);
        setFollowupLeads(result || []);
      } else if (activeTab === "calendar") {
        // Check if user is manager or staff
        const isManager = user.role === "hr_manager" || user.role === "admin";
        if (isManager) {
          const result = await managerAPI.getConformedLeads(calendarFilter);
          setCalendarLeads(result || []);
        } else {
          const result = await staffAPI.getConformedLeads(
            user.id,
            calendarFilter
          );
          setCalendarLeads(result || []);
        }
      }
    } catch (error: any) {
      console.error("Error loading daily task data:", error);
      Alert.alert("Error", "Failed to load daily tasks");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleLeadPress = (lead: any) => {
    setSelectedLead(lead);
    setShowCallModal(true);
  };

  const handleCallSaved = () => {
    setShowCallModal(false);
    setSelectedLead(null);
    loadData();
  };

  const handleMarkAsNotReachable = async (lead: any) => {
    Alert.alert(
      "Mark as Not Reachable",
      "Are you sure you want to mark this lead as not reachable? This action cannot be undone.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm",
          style: "destructive",
          onPress: async () => {
            try {
              await staffAPI.markLeadAsNotReachable(lead.id);
              Alert.alert("Success", "Lead marked as not reachable");
              loadData();
            } catch (error: any) {
              console.error("Error marking lead as not reachable:", error);
              Alert.alert("Error", "Failed to update lead status");
            }
          },
        },
      ]
    );
  };

  const handleWhatsApp = (lead: any) => {
    const phoneNumber = lead.phone.replace(/[^0-9]/g, "");
    const name = lead.name;
    let finalname = "";
    if (name === "Lead") {
      finalname = "Sir";
    } else {
      finalname = name;
    }
    const message = encodeURIComponent(
      `Hi ${finalname}, I'm calling from Tawaaq Fleet HR team regarding your application.`
    );
    Linking.openURL(`whatsapp://send?phone=${phoneNumber}&text=${message}`);
  };

  // Filter and sort leads: new leads first, then today's callbacks, then past week callbacks
  const getFilteredDailyLeads = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const oneWeekAgo = new Date(today);
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    // Separate leads into categories with deduplication
    const newLeadsList: any[] = [];
    const todayCallbacks: any[] = [];
    const pastWeekCallbacks: any[] = [];
    const processedIds = new Set<string>();

    // First, add ALL new leads (highest priority) - show them first regardless of callback_date
    newLeads.forEach((lead) => {
      if (processedIds.has(lead.id)) return;
      newLeadsList.push(lead);
      processedIds.add(lead.id);
    });

    // Then, add callback leads with today's date
    callbackLeads.forEach((lead) => {
      if (processedIds.has(lead.id)) return;

      const callbackDate = lead.callback_date || lead.callbackDate;
      if (!callbackDate) return;

      const leadCallbackDate = new Date(callbackDate);
      leadCallbackDate.setHours(0, 0, 0, 0);

      if (leadCallbackDate.getTime() === today.getTime()) {
        todayCallbacks.push(lead);
        processedIds.add(lead.id);
      }
    });

    // Finally, add callback leads from past week
    callbackLeads.forEach((lead) => {
      if (processedIds.has(lead.id)) return;

      const callbackDate = lead.callback_date || lead.callbackDate;
      if (!callbackDate) return;

      const leadCallbackDate = new Date(callbackDate);
      leadCallbackDate.setHours(0, 0, 0, 0);

      if (leadCallbackDate < today && leadCallbackDate >= oneWeekAgo) {
        pastWeekCallbacks.push(lead);
        processedIds.add(lead.id);
      }
    });

    // Add overdue leads (callback_date < today, already filtered by API to be within past week)
    overdueLeads.forEach((lead) => {
      if (processedIds.has(lead.id)) return;
      pastWeekCallbacks.push(lead);
      processedIds.add(lead.id);
    });

    // Return in priority order: new leads, today's callbacks, past week callbacks
    return [...newLeadsList, ...todayCallbacks, ...pastWeekCallbacks];
  };

  const renderDailyTaskContent = () => {
    const filteredLeads = getFilteredDailyLeads();

    if (loading && !refreshing) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      );
    }

    if (filteredLeads.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="check-circle-outline"
            size={80}
            color={colors.textSecondary}
          />
          <Text style={styles.emptyTitle}>No tasks for today</Text>
          <Text style={styles.emptyText}>
            All caught up! No new leads or callbacks scheduled for today.
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={filteredLeads}
        keyExtractor={(item, index) =>
          item?.id ? `${item.id}-${index}` : `lead-${index}`
        }
        renderItem={({ item }) => {
          const isCallback = callbackLeads.some((cb) => cb.id === item.id);
          const isOverdue = overdueLeads.some((ov) => ov.id === item.id);
          return (
            <View>
              {isOverdue && (
                <View style={styles.overdueBadge}>
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={colors.danger}
                  />
                  <Text style={styles.overdueBadgeText}>Overdue</Text>
                </View>
              )}
              {isCallback && !isOverdue && (
                <View style={styles.callbackBadge}>
                  <Ionicons name="calendar" size={16} color={colors.warning} />
                  <Text style={styles.callbackBadgeText}>Callback Today</Text>
                </View>
              )}
              <LeadCard
                lead={item}
                onPress={() => handleLeadPress(item)}
                onCall={() => handleLeadPress(item)}
                onWhatsApp={() => handleWhatsApp(item)}
              />
            </View>
          );
        }}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />
    );
  };

  const renderFollowupContent = () => {
    if (loading && !refreshing) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      );
    }

    if (followupLeads.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons
            name="phone-off-outline"
            size={80}
            color={colors.textSecondary}
          />
          <Text style={styles.emptyTitle}>No followup leads</Text>
          <Text style={styles.emptyText}>
            No call not picked leads to follow up on.
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={followupLeads}
        keyExtractor={(item, index) =>
          item?.id ? `${item.id}-${index}` : `lead-${index}`
        }
        renderItem={({ item }) => (
          <View>
            {item.isOverdue && (
              <View style={styles.overdueBadge}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={styles.overdueBadgeText}>Overdue</Text>
              </View>
            )}
            <View style={styles.attemptBadge}>
              <Ionicons name="call-outline" size={16} color={colors.danger} />
              <Text style={styles.attemptBadgeText}>
                {item.attemptCount || 0} Attempt
                {item.attemptCount !== 1 ? "s" : ""} Made
              </Text>
            </View>
            <LeadCard
              lead={item}
              onPress={() => handleLeadPress(item)}
              onCall={() => handleLeadPress(item)}
              onWhatsApp={() => handleWhatsApp(item)}
            />
            {item.attemptCount >= 6 && (
              <TouchableOpacity
                style={styles.notReachableButton}
                onPress={() => handleMarkAsNotReachable(item)}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={["#EF4444", "#DC2626"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.notReachableButtonGradient}
                >
                  <Ionicons name="close-circle" size={20} color="#fff" />
                  <Text style={styles.notReachableButtonText}>
                    Mark as Not Reachable
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        )}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />
    );
  };

  const renderCalendarContent = () => {
    if (loading && !refreshing) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      );
    }

    return (
      <View style={styles.calendarContainer}>
        {/* Filter Buttons */}
        <View style={styles.filterContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollContent}
          >
            <TouchableOpacity
              style={[
                styles.filterButton,
                calendarFilter === "today" && styles.filterButtonActive,
              ]}
              onPress={() => setCalendarFilter("today")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  calendarFilter === "today" && styles.filterButtonTextActive,
                ]}
              >
                Today
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterButton,
                calendarFilter === "tomorrow" && styles.filterButtonActive,
              ]}
              onPress={() => setCalendarFilter("tomorrow")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  calendarFilter === "tomorrow" &&
                    styles.filterButtonTextActive,
                ]}
              >
                Tomorrow
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterButton,
                calendarFilter === "this_week" && styles.filterButtonActive,
              ]}
              onPress={() => setCalendarFilter("this_week")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  calendarFilter === "this_week" &&
                    styles.filterButtonTextActive,
                ]}
              >
                This Week
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterButton,
                calendarFilter === "this_month" && styles.filterButtonActive,
              ]}
              onPress={() => setCalendarFilter("this_month")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  calendarFilter === "this_month" &&
                    styles.filterButtonTextActive,
                ]}
              >
                This Month
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Leads List */}
        {calendarLeads.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="calendar-check"
              size={80}
              color={colors.textSecondary}
            />
            <Text style={styles.emptyTitle}>No conformed leads</Text>
            <Text style={styles.emptyText}>
              No leads with joining dates for the selected period.
            </Text>
          </View>
        ) : (
          <FlatList
            data={calendarLeads}
            keyExtractor={(item, index) =>
              item?.id ? `${item.id}-${index}` : `calendar-lead-${index}`
            }
            renderItem={({ item }) => (
              <View>
                <View style={styles.joiningDateBadge}>
                  <Ionicons name="calendar" size={16} color={colors.primary} />
                  <Text style={styles.joiningDateBadgeText}>
                    Joining: {item.joining_date || "N/A"}
                  </Text>
                </View>
                <LeadCard
                  lead={item}
                  onPress={() => handleLeadPress(item)}
                  onCall={() => handleLeadPress(item)}
                  onWhatsApp={() => handleWhatsApp(item)}
                />
              </View>
            )}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <View style={styles.container}>
        {/* Header */}
        <View
          style={[{ backgroundColor: colors.primary }, styles.headerGradient]}
        >
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.title}>Daily Tasks</Text>
              <Text style={styles.subtitle}>
                {activeTab === "daily"
                  ? `${getFilteredDailyLeads().length} tasks`
                  : activeTab === "followup"
                  ? `${followupLeads.length} followups`
                  : `${calendarLeads.length} conformed leads`}
              </Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "daily" && styles.tabActive]}
            onPress={() => setActiveTab("daily")}
          >
            <Ionicons
              name="today"
              size={20}
              color={
                activeTab === "daily" ? colors.primary : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "daily" && styles.tabTextActive,
              ]}
            >
              Daily Task
            </Text>
            {activeTab === "daily" && <View style={styles.tabIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === "followup" && styles.tabActive]}
            onPress={() => setActiveTab("followup")}
          >
            <Ionicons
              name="refresh"
              size={20}
              color={
                activeTab === "followup" ? colors.primary : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "followup" && styles.tabTextActive,
              ]}
            >
              Followup
            </Text>
            {activeTab === "followup" && <View style={styles.tabIndicator} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === "calendar" && styles.tabActive]}
            onPress={() => setActiveTab("calendar")}
          >
            <Ionicons
              name="calendar"
              size={20}
              color={
                activeTab === "calendar" ? colors.primary : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "calendar" && styles.tabTextActive,
              ]}
            >
              Calendar
            </Text>
            {activeTab === "calendar" && <View style={styles.tabIndicator} />}
          </TouchableOpacity>
        </View>

        {/* Content */}
        {activeTab === "daily"
          ? renderDailyTaskContent()
          : activeTab === "followup"
          ? renderFollowupContent()
          : renderCalendarContent()}

        {/* Call Tracking Modal */}
        {selectedLead && (
          <CallTrackingModal
            visible={showCallModal}
            lead={selectedLead}
            userId={user.id}
            onClose={() => {
              setShowCallModal(false);
              setSelectedLead(null);
            }}
            onSave={handleCallSaved}
          />
        )}
      </View>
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
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: "#fff",
    opacity: 0.9,
    fontWeight: "500",
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    marginHorizontal: spacing.lg,
    marginTop: -spacing.lg,
    borderRadius: 12,
    padding: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    borderRadius: 8,
    position: "relative",
    gap: 6,
  },
  tabActive: {
    backgroundColor: `${colors.primary}10`,
  },
  tabText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primary,
  },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  list: {
    padding: spacing.lg,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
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
  },
  callbackBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.warning}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.lg,
    gap: 6,
  },
  callbackBadgeText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.warning,
  },
  overdueBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.danger}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.lg,
    gap: 6,
  },
  overdueBadgeText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
  },
  attemptBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.danger}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.lg,
    gap: 6,
  },
  attemptBadgeText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
  },
  notReachableButton: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  notReachableButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    gap: 8,
  },
  notReachableButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  calendarContainer: {
    flex: 1,
  },
  filterContainer: {
    backgroundColor: "#fff",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  filterScrollContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  filterButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginRight: spacing.sm,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  filterButtonTextActive: {
    color: "#fff",
  },
  joiningDateBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.primary}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.lg,
    gap: 6,
  },
  joiningDateBadgeText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary,
  },
});

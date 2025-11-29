import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  ScrollView,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, spacing } from "../../lib/colors";
import LeadCard from "../../components/LeadCard";
import { staffAPI } from "../../api/hrService";
import CallTrackingModal from "../../components/CallTrackingModal";

interface MyLeadsScreenProps {
  user: any;
  navigation: any;
}

export default function MyLeadsScreen({
  user,
  navigation,
}: MyLeadsScreenProps) {
  const [leads, setLeads] = useState<any[]>([]);
  const [filteredLeads, setFilteredLeads] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [showCallModal, setShowCallModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);

  useEffect(() => {
    loadLeads();
  }, []);

  useEffect(() => {
    filterLeads();
  }, [search, statusFilter, priorityFilter, dateFilter, leads]);

  const loadLeads = async () => {
    try {
      const data = await staffAPI.getMyLeads(user.id, {});
      setLeads(data);
      setFilteredLeads(data);
    } catch (error: any) {
      console.error("Error loading leads:", error);
      Alert.alert("Error", "Failed to load leads");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filterLeads = () => {
    let filtered = leads;

    if (search) {
      filtered = filtered.filter(
        (lead) =>
          lead.name?.toLowerCase().includes(search.toLowerCase()) ||
          lead.phone?.includes(search)
      );
    }

    if (statusFilter) {
      filtered = filtered.filter((lead) => lead.status === statusFilter);
    }

    if (priorityFilter) {
      if (priorityFilter === "high") {
        filtered = filtered.filter(
          (lead) => lead.status === "hot_lead" || lead.status === "callback"
        );
      } else if (priorityFilter === "medium") {
        filtered = filtered.filter((lead) => lead.status === "new");
      } else if (priorityFilter === "low") {
        filtered = filtered.filter(
          (lead) =>
            lead.status === "cold_lead" || lead.status === "not_interested"
        );
      }
    }

    if (dateFilter) {
      filtered = filtered.filter((lead) => {
        if (!lead.created_at) return false;

        try {
          // Get lead date in IST (convert from UTC)
          const leadDate = new Date(lead.created_at);
          if (isNaN(leadDate.getTime())) return false;

          // Convert to IST by adding 5:30 hours offset
          const IST_OFFSET = 5.5 * 60 * 60 * 1000; // 5 hours 30 minutes in milliseconds
          const leadDateIST = new Date(leadDate.getTime() + IST_OFFSET);

          // Get today's date in IST
          const now = new Date();
          const todayIST = new Date(now.getTime() + IST_OFFSET);

          // Format dates as YYYY-MM-DD for comparison
          const leadDateStr = leadDateIST.toISOString().split("T")[0];
          const todayStr = todayIST.toISOString().split("T")[0];

          if (dateFilter === "today") {
            return leadDateStr === todayStr;
          } else if (dateFilter === "yesterday") {
            const yesterdayIST = new Date(
              todayIST.getTime() - 24 * 60 * 60 * 1000
            );
            const yesterdayStr = yesterdayIST.toISOString().split("T")[0];
            return leadDateStr === yesterdayStr;
          } else if (dateFilter === "week") {
            const weekAgoIST = new Date(
              todayIST.getTime() - 7 * 24 * 60 * 60 * 1000
            );
            return leadDateIST >= weekAgoIST;
          } else if (dateFilter === "month") {
            const monthAgoIST = new Date(
              todayIST.getTime() - 30 * 24 * 60 * 60 * 1000
            );
            return leadDateIST >= monthAgoIST;
          }
          return true;
        } catch (error) {
          console.error("Error filtering lead by date:", error);
          return false;
        }
      });
    }

    setFilteredLeads(filtered);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadLeads();
  };

  const handleLeadPress = (lead: any) => {
    setSelectedLead(lead);
    setShowCallModal(true);
  };

  const handleCallSaved = () => {
    setShowCallModal(false);
    setSelectedLead(null);
    loadLeads();
  };

  const clearFilters = () => {
    setStatusFilter("");
    setPriorityFilter("");
    setDateFilter("");
    setShowFilterModal(false);
  };

  const hasActiveFilters = statusFilter || priorityFilter || dateFilter;

  const statusOptions = [
    { id: "hot_lead", label: "Hot Lead", color: "#f5576c", icon: "flame" },
    { id: "callback", label: "Callback", color: "#4facfe", icon: "call" },
    {
      id: "new",
      label: "New",
      color: "#667eea",
      icon: "add-circle",
    },
    { id: "cold_lead", label: "Cold Lead", color: "#78909c", icon: "snow" },
    {
      id: "not_interested",
      label: "Not Interested",
      color: "#ef5350",
      icon: "close-circle",
    },
    {
      id: "conform",
      label: "Conform",
      color: "#59cf55",
      icon: "checkmark",
    },
    {
      id: "joined",
      label: "Joined",
      color: "#66bb6a",
      icon: "checkmark-circle",
    },
  ];

  const priorityOptions = [
    {
      id: "high",
      label: "High Priority",
      color: "#f5576c",
      icon: "alert-circle",
    },
    {
      id: "medium",
      label: "Medium Priority",
      color: "#ffa726",
      icon: "information-circle",
    },
    {
      id: "low",
      label: "Low Priority",
      color: "#78909c",
      icon: "remove-circle",
    },
  ];

  const dateOptions = [
    { id: "today", label: "Today", color: "#667eea", icon: "today" },
    { id: "yesterday", label: "Yesterday", color: "#4facfe", icon: "calendar" },
    {
      id: "week",
      label: "Last 7 Days",
      color: "#11998e",
      icon: "calendar-outline",
    },
    {
      id: "month",
      label: "Last 30 Days",
      color: "#ffa726",
      icon: "calendar-sharp",
    },
  ];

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
              <Text style={styles.title}>My Leads</Text>
              <Text style={styles.subtitle}>
                {filteredLeads.length} leads total
              </Text>
            </View>
            <TouchableOpacity
              style={styles.filterIconButton}
              onPress={() => setShowFilterModal(true)}
            >
              <Ionicons name="options-outline" size={24} color="#fff" />
              {hasActiveFilters && <View style={styles.filterBadge} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={20} color={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name or phone..."
              value={search}
              onChangeText={setSearch}
              placeholderTextColor={colors.textSecondary}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons
                  name="close-circle"
                  size={20}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Active Filter Chips */}
          {hasActiveFilters && (
            <View style={styles.activeFiltersContainer}>
              {statusFilter && (
                <View style={styles.activeFilterChip}>
                  <MaterialCommunityIcons
                    name="filter"
                    size={14}
                    color={colors.primary}
                  />
                  <Text style={styles.activeFilterText}>
                    {statusOptions.find((s) => s.id === statusFilter)?.label}
                  </Text>
                  <TouchableOpacity onPress={() => setStatusFilter("")}>
                    <Ionicons name="close" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              )}
              {priorityFilter && (
                <View style={styles.activeFilterChip}>
                  <MaterialCommunityIcons
                    name="flag"
                    size={14}
                    color={colors.primary}
                  />
                  <Text style={styles.activeFilterText}>
                    {
                      priorityOptions.find((p) => p.id === priorityFilter)
                        ?.label
                    }
                  </Text>
                  <TouchableOpacity onPress={() => setPriorityFilter("")}>
                    <Ionicons name="close" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              )}
              {dateFilter && (
                <View style={styles.activeFilterChip}>
                  <MaterialCommunityIcons
                    name="calendar"
                    size={14}
                    color={colors.primary}
                  />
                  <Text style={styles.activeFilterText}>
                    {dateOptions.find((d) => d.id === dateFilter)?.label}
                  </Text>
                  <TouchableOpacity onPress={() => setDateFilter("")}>
                    <Ionicons name="close" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              )}
              <TouchableOpacity
                style={styles.clearAllButton}
                onPress={clearFilters}
              >
                <Text style={styles.clearAllText}>Clear All</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Leads List */}
        <FlatList
          data={filteredLeads}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <LeadCard
              lead={item}
              onPress={() => handleLeadPress(item)}
              onCall={() => handleLeadPress(item)}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons
                name="account-search-outline"
                size={80}
                color={colors.textSecondary}
              />
              <Text style={styles.emptyTitle}>No leads found</Text>
              <Text style={styles.emptyText}>
                {search || statusFilter
                  ? "Try adjusting your search or filters"
                  : "Your leads will appear here"}
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />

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

        {/* Filter Modal */}
        <Modal
          visible={showFilterModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowFilterModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Filter Leads</Text>
                <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                  <Ionicons name="close" size={28} color={colors.text} />
                </TouchableOpacity>
              </View>

              {/* Filter Options */}
              <ScrollView
                style={styles.modalBody}
                showsVerticalScrollIndicator={false}
              >
                {/* Status Section */}
                <Text style={styles.filterSectionTitle}>
                  <Ionicons name="filter" size={18} color={colors.text} /> By
                  Status
                </Text>

                {/* All Status Option */}
                <TouchableOpacity
                  style={[
                    styles.filterOption,
                    !statusFilter && styles.filterOptionActive,
                  ]}
                  onPress={() => setStatusFilter("")}
                >
                  <View style={styles.filterOptionLeft}>
                    <View
                      style={[
                        styles.filterIconContainer,
                        { backgroundColor: "#667eea20" },
                      ]}
                    >
                      <Ionicons name="apps" size={24} color="#667eea" />
                    </View>
                    <Text
                      style={[
                        styles.filterOptionText,
                        !statusFilter && styles.filterOptionTextActive,
                      ]}
                    >
                      All Status
                    </Text>
                  </View>
                  {!statusFilter && (
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>

                {/* Status Options */}
                {statusOptions.map((option) => (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.filterOption,
                      statusFilter === option.id && styles.filterOptionActive,
                    ]}
                    onPress={() => setStatusFilter(option.id)}
                  >
                    <View style={styles.filterOptionLeft}>
                      <View
                        style={[
                          styles.filterIconContainer,
                          { backgroundColor: `${option.color}20` },
                        ]}
                      >
                        <Ionicons
                          name={option.icon as any}
                          size={24}
                          color={option.color}
                        />
                      </View>
                      <Text
                        style={[
                          styles.filterOptionText,
                          statusFilter === option.id &&
                            styles.filterOptionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </View>
                    {statusFilter === option.id && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))}

                {/* Priority Section */}
                <Text
                  style={[styles.filterSectionTitle, { marginTop: spacing.lg }]}
                >
                  <Ionicons name="flag" size={18} color={colors.text} /> By
                  Priority
                </Text>

                {/* All Priority Option */}
                <TouchableOpacity
                  style={[
                    styles.filterOption,
                    !priorityFilter && styles.filterOptionActive,
                  ]}
                  onPress={() => setPriorityFilter("")}
                >
                  <View style={styles.filterOptionLeft}>
                    <View
                      style={[
                        styles.filterIconContainer,
                        { backgroundColor: "#667eea20" },
                      ]}
                    >
                      <Ionicons name="apps" size={24} color="#667eea" />
                    </View>
                    <Text
                      style={[
                        styles.filterOptionText,
                        !priorityFilter && styles.filterOptionTextActive,
                      ]}
                    >
                      All Priorities
                    </Text>
                  </View>
                  {!priorityFilter && (
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>

                {/* Priority Options */}
                {priorityOptions.map((option) => (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.filterOption,
                      priorityFilter === option.id && styles.filterOptionActive,
                    ]}
                    onPress={() => setPriorityFilter(option.id)}
                  >
                    <View style={styles.filterOptionLeft}>
                      <View
                        style={[
                          styles.filterIconContainer,
                          { backgroundColor: `${option.color}20` },
                        ]}
                      >
                        <Ionicons
                          name={option.icon as any}
                          size={24}
                          color={option.color}
                        />
                      </View>
                      <Text
                        style={[
                          styles.filterOptionText,
                          priorityFilter === option.id &&
                            styles.filterOptionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </View>
                    {priorityFilter === option.id && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))}

                {/* Date Section */}
                <Text
                  style={[styles.filterSectionTitle, { marginTop: spacing.lg }]}
                >
                  <Ionicons name="calendar" size={18} color={colors.text} /> By
                  Date
                </Text>

                {/* All Date Option */}
                <TouchableOpacity
                  style={[
                    styles.filterOption,
                    !dateFilter && styles.filterOptionActive,
                  ]}
                  onPress={() => setDateFilter("")}
                >
                  <View style={styles.filterOptionLeft}>
                    <View
                      style={[
                        styles.filterIconContainer,
                        { backgroundColor: "#667eea20" },
                      ]}
                    >
                      <Ionicons name="apps" size={24} color="#667eea" />
                    </View>
                    <Text
                      style={[
                        styles.filterOptionText,
                        !dateFilter && styles.filterOptionTextActive,
                      ]}
                    >
                      All Dates
                    </Text>
                  </View>
                  {!dateFilter && (
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>

                {/* Date Options */}
                {dateOptions.map((option) => (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.filterOption,
                      dateFilter === option.id && styles.filterOptionActive,
                    ]}
                    onPress={() => setDateFilter(option.id)}
                  >
                    <View style={styles.filterOptionLeft}>
                      <View
                        style={[
                          styles.filterIconContainer,
                          { backgroundColor: `${option.color}20` },
                        ]}
                      >
                        <Ionicons
                          name={option.icon as any}
                          size={24}
                          color={option.color}
                        />
                      </View>
                      <Text
                        style={[
                          styles.filterOptionText,
                          dateFilter === option.id &&
                            styles.filterOptionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </View>
                    {dateFilter === option.id && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Modal Footer */}
              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.applyButton}
                  onPress={() => setShowFilterModal(false)}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={["#667eea", "#764ba2"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.applyButtonGradient}
                  >
                    <Text style={styles.applyButtonText}>Apply Filter</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
  filterIconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  filterBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#ff6b6b",
    borderWidth: 2,
    borderColor: colors.primary,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    marginTop: -spacing.lg,
    marginBottom: spacing.md,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: 16,
    color: colors.text,
    marginLeft: spacing.sm,
  },
  activeFiltersContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: spacing.sm,
    gap: 8,
  },
  activeFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.primary}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    gap: 6,
  },
  activeFilterText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary,
  },
  clearAllButton: {
    backgroundColor: `${colors.danger}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    justifyContent: "center",
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
  },
  list: {
    padding: spacing.lg,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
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

  // Filter Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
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
  filterSectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
  },
  filterOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
    borderRadius: 12,
    marginBottom: spacing.sm,
    backgroundColor: "#f8f9fa",
  },
  filterOptionActive: {
    backgroundColor: `${colors.primary}10`,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  filterOptionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  filterIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  filterOptionText: {
    fontSize: 16,
    fontWeight: "500",
    color: colors.text,
  },
  filterOptionTextActive: {
    fontWeight: "700",
    color: colors.primary,
  },
  modalFooter: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  applyButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  applyButtonGradient: {
    paddingVertical: spacing.md + 2,
    alignItems: "center",
    justifyContent: "center",
  },
  applyButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
});

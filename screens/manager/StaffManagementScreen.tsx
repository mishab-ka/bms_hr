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
  TextInput,
  Modal,
  ScrollView,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing } from "../../lib/colors";
import { managerAPI } from "../../api/hrService";
import CallTrackingModal from "../../components/CallTrackingModal";

interface StaffManagementScreenProps {
  user: any;
  navigation: any;
}

export default function StaffManagementScreen({
  user,
  navigation,
}: StaffManagementScreenProps) {
  // Tab state
  const [activeTab, setActiveTab] = useState<"staff" | "leads">("staff");

  // Staff state
  const [staff, setStaff] = useState<any[]>([]);
  const [filteredStaff, setFilteredStaff] = useState<any[]>([]);
  const [staffSearch, setStaffSearch] = useState("");
  const [staffFilter, setStaffFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );

  // Leads state
  const [leads, setLeads] = useState<any[]>([]);
  const [filteredLeads, setFilteredLeads] = useState<any[]>([]);
  const [leadsSearch, setLeadsSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [staffUsers, setStaffUsers] = useState<any[]>([]);

  // Leads filter state
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<string[]>([]);
  const [showLeadsFilterModal, setShowLeadsFilterModal] = useState(false);

  // Leads pagination state
  const [leadsPage, setLeadsPage] = useState(1);
  const [leadsHasMore, setLeadsHasMore] = useState(true);
  const [leadsLoadingMore, setLeadsLoadingMore] = useState(false);
  const [totalLeads, setTotalLeads] = useState(0);

  // Modal state
  const [showAddLeadsModal, setShowAddLeadsModal] = useState(false);
  const [showEditLeadModal, setShowEditLeadModal] = useState(false);
  const [bulkNumbers, setBulkNumbers] = useState("");
  const [leadSource, setLeadSource] = useState("manual");

  // Loading states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    filterStaff();
  }, [staffSearch, staffFilter, staff]);

  // Debounced search effect - reload from server when search changes
  useEffect(() => {
    if (activeTab === "leads") {
      const searchTimeout = setTimeout(() => {
        // Reset pagination and reload when search changes
        setLeadsPage(1);
        setLeadsHasMore(true);
        setLeads([]);
        setFilteredLeads([]);
        loadLeads(true);
      }, leadsSearch ? 500 : 0); // 500ms debounce for search, immediate for clear

      return () => clearTimeout(searchTimeout);
    }
  }, [leadsSearch, activeTab]);

  // Reload when filters change
  useEffect(() => {
    if (activeTab === "leads") {
      setLeadsPage(1);
      setLeadsHasMore(true);
      setLeads([]);
      setFilteredLeads([]);
      loadLeads(true);
    }
  }, [selectedStatus, selectedStaff, activeTab]);

  const loadData = async () => {
    if (activeTab === "staff") {
      await loadStaff();
    } else {
      await loadLeads();
    }
  };

  const loadStaff = async () => {
    try {
      // Get staff with assignments using proper API
      const data = await managerAPI.getStaffWithAssignments(user.id);

      // Enrich with today's stats
      const today = new Date().toISOString().split("T")[0];
      const statsData = await managerAPI.getTeamDailyStatsForDate(today);

      const enrichedStaff = data.map((s: any) => {
        const stats = statsData.find(
          (stat: any) => stat.staff_user_id === s.id
        );
        return {
          ...s,
          todayStats: stats || {},
        };
      });

      setStaff(enrichedStaff);
      setFilteredStaff(enrichedStaff);
    } catch (error: any) {
      console.error("Error loading staff:", error);
      Alert.alert("Error", "Failed to load staff data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadLeads = async (reset: boolean = false) => {
    try {
      const currentPage = reset ? 1 : leadsPage;
      const filters: any = {};

      // Apply server-side search
      if (leadsSearch && leadsSearch.trim()) {
        filters.search = leadsSearch.trim();
      }

      // Apply server-side status filter (supports array)
      if (selectedStatus.length > 0) {
        filters.status = selectedStatus.length === 1 ? selectedStatus[0] : selectedStatus;
      }

      // Apply server-side staff filter (supports array)
      if (selectedStaff.length > 0) {
        filters.staffId = selectedStaff.length === 1 ? selectedStaff[0] : selectedStaff;
      }

      const [result, staffData] = await Promise.all([
        managerAPI.getAllLeads(filters, currentPage, 20),
        managerAPI.getAllStaff(),
      ]);

      // Deduplicate by ID to prevent duplicate keys
      const deduplicateLeads = (existing: any[], newItems: any[]) => {
        const existingIds = new Set(existing.map((item) => item.id));
        const uniqueNewItems = newItems.filter((item) => !existingIds.has(item.id));
        return [...existing, ...uniqueNewItems];
      };

      if (reset) {
        setLeads(result.data);
        setLeadsPage(2);
        setLeadsHasMore(result.hasMore);
        setTotalLeads(result.total);
        setFilteredLeads(result.data);
      } else {
        setLeads((prev) => {
          const merged = deduplicateLeads(prev, result.data);
          setFilteredLeads(merged);
          return merged;
        });
        setLeadsPage((prev) => prev + 1);
        setLeadsHasMore(result.hasMore);
      }

      setStaffUsers(staffData);
    } catch (error: any) {
      console.error("Error loading leads:", error);
      Alert.alert("Error", "Failed to load leads");
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLeadsLoadingMore(false);
    }
  };

  const loadMoreLeads = () => {
    if (!leadsLoadingMore && leadsHasMore) {
      setLeadsLoadingMore(true);
      loadLeads(false);
    }
  };

  const filterStaff = () => {
    let filtered = staff;

    // Search filter
    if (staffSearch) {
      filtered = filtered.filter(
        (s) =>
          s.name?.toLowerCase().includes(staffSearch.toLowerCase()) ||
          s.email_id?.toLowerCase().includes(staffSearch.toLowerCase())
      );
    }

    // Active/Inactive filter
    if (staffFilter === "active") {
      filtered = filtered.filter((s) => s.is_active !== false);
    } else if (staffFilter === "inactive") {
      filtered = filtered.filter((s) => s.is_active === false);
    }

    setFilteredStaff(filtered);
  };

  // Client-side filtering is no longer needed - all filtering is server-side

  const toggleStatusFilter = (status: string) => {
    if (selectedStatus.includes(status)) {
      setSelectedStatus(selectedStatus.filter((s) => s !== status));
    } else {
      setSelectedStatus([...selectedStatus, status]);
    }
  };

  const toggleStaffFilter = (staffId: string) => {
    if (selectedStaff.includes(staffId)) {
      setSelectedStaff(selectedStaff.filter((s) => s !== staffId));
    } else {
      setSelectedStaff([...selectedStaff, staffId]);
    }
  };

  const clearLeadsFilters = () => {
    setSelectedStatus([]);
    setSelectedStaff([]);
  };

  const applyLeadsFilters = () => {
    setShowLeadsFilterModal(false);
    // Filters are applied automatically via useEffect
  };

  const getActiveFiltersCount = () => {
    return selectedStatus.length + selectedStaff.length;
  };

  const toggleStaffStatus = async (staffId: string, currentStatus: boolean) => {
    try {
      const newStatus = !currentStatus;

      // Update status via API
      await managerAPI.updateStaffStatus(user.id, staffId, newStatus);

      // Update local state
      const updated = staff.map((s) =>
        s.id === staffId ? { ...s, is_active: newStatus } : s
      );
      setStaff(updated);

      Alert.alert(
        "Success",
        `Staff member ${newStatus ? "activated" : "deactivated"} successfully`
      );
    } catch (error: any) {
      console.error("Error updating staff status:", error);
      Alert.alert("Error", error.message || "Failed to update staff status");
    }
  };

  const handleBulkAddLeads = async () => {
    if (!bulkNumbers.trim()) {
      Alert.alert("Error", "Please enter at least one phone number");
      return;
    }

    setSubmitting(true);
    try {
      const numbers = bulkNumbers
        .split("\n")
        .map((n) => n.trim())
        .filter((n) => n.length > 0);

      if (numbers.length === 0) {
        Alert.alert("Error", "No valid phone numbers found");
        return;
      }

      // Get active staff members
      const activeStaff = staff.filter((s) => s.is_active !== false);

      if (activeStaff.length === 0) {
        Alert.alert(
          "Warning",
          "No active staff members found. Leads will be unassigned."
        );
      }

      // Distribute leads equally among active staff
      const leadsToAdd = numbers.map((phone, index) => {
        let assignedStaffId = null;

        if (activeStaff.length > 0) {
          // Round-robin assignment to distribute equally
          const staffIndex = index % activeStaff.length;
          assignedStaffId = activeStaff[staffIndex].id;
        }

        return {
          phone,
          staffId: assignedStaffId,
        };
      });

      // Add leads in batches with staff assignment
      let successCount = 0;
      const batchSize = 10;

      for (let i = 0; i < leadsToAdd.length; i += batchSize) {
        const batch = leadsToAdd.slice(i, i + batchSize);
        const batchNumbers = batch.map((l) => l.phone);
        const batchStaffIds = batch.map((l) => l.staffId);

        // Add leads one by one with specific staff assignment
        for (let j = 0; j < batchNumbers.length; j++) {
          try {
            await managerAPI.bulkAddLeads(
              [batchNumbers[j]],
              leadSource,
              batchStaffIds[j]
            );
            successCount++;
          } catch (error) {
            console.error(`Error adding lead ${batchNumbers[j]}:`, error);
          }
        }
      }

      Alert.alert(
        "Success",
        `Successfully imported ${successCount} leads!\n${
          activeStaff.length > 0
            ? `Distributed among ${activeStaff.length} active staff members.`
            : "Leads are unassigned (no active staff)."
        }`
      );

      setBulkNumbers("");
      setLeadSource("manual");
      setShowAddLeadsModal(false);
      setLeadsPage(1);
      setLeadsHasMore(true);
      loadLeads(true);
    } catch (error: any) {
      console.error("Error adding leads:", error);
      Alert.alert("Error", error.message || "Failed to add leads");
    } finally {
      setSubmitting(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (activeTab === "leads") {
      setLeadsPage(1);
      setLeadsHasMore(true);
      loadLeads(true);
    } else {
      loadData();
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getStaffName = (staffUserId?: string) => {
    if (!staffUserId) return null;
    const staffUser = staffUsers.find((s) => s.id === staffUserId);
    return staffUser?.name || staffUser?.email_id || null;
  };

  const renderStaffCard = ({ item }: { item: any }) => (
    <View style={styles.staffCard}>
      <View style={styles.staffHeader}>
        <LinearGradient
          colors={["#667eea", "#764ba2"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
        </LinearGradient>
        <View style={styles.staffInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.staffName}>{item.name}</Text>
            {item.is_active && (
              <View style={styles.activeBadge}>
                <View style={styles.activeDot} />
                <Text style={styles.activeText}>Active</Text>
              </View>
            )}
          </View>
          <Text style={styles.staffEmail}>{item.email_id}</Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Ionicons name="call" size={20} color={colors.primary} />
          <Text style={styles.statValue}>
            {item.todayStats?.total_calls || 0}
          </Text>
          <Text style={styles.statLabel}>Calls</Text>
        </View>
        <View style={styles.stat}>
          <Ionicons name="people" size={20} color={colors.success} />
          <Text style={styles.statValue}>
            {item.todayStats?.leads_joined || 0}
          </Text>
          <Text style={styles.statLabel}>Joined</Text>
        </View>
        <View style={styles.stat}>
          <Ionicons name="flame" size={20} color={colors.warning} />
          <Text style={styles.statValue}>
            {item.todayStats?.hot_leads_generated || 0}
          </Text>
          <Text style={styles.statLabel}>Hot Leads</Text>
        </View>
      </View>

      <View style={styles.staffActions}>
        <View style={styles.statusToggle}>
          <Text style={styles.statusLabel}>
            {item.is_active ? "Active" : "Inactive"}
          </Text>
          <Switch
            value={item.is_active !== false}
            onValueChange={() => toggleStaffStatus(item.id, item.is_active)}
            trackColor={{ false: "#ccc", true: colors.success }}
            thumbColor="#fff"
          />
        </View>
        <TouchableOpacity
          style={styles.viewButton}
          onPress={() => {
            Alert.alert(
              item.name,
              `Email: ${item.email_id}\nPhone: ${
                item.phone_number || "N/A"
              }\nStatus: ${item.is_active ? "Active" : "Inactive"}`
            );
          }}
        >
          <Ionicons name="information-circle" size={18} color="#fff" />
          <Text style={styles.viewButtonText}>Details</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const handleDeleteLead = async (leadId: string) => {
    Alert.alert("Delete Lead", "Are you sure you want to delete this lead?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await managerAPI.deleteLead(leadId);
            Alert.alert("Success", "Lead deleted successfully");
            setLeadsPage(1);
            setLeadsHasMore(true);
            loadLeads(true);
          } catch (error: any) {
            console.error("Error deleting lead:", error);
            Alert.alert("Error", "Failed to delete lead");
          }
        },
      },
    ]);
  };

  const renderLeadCard = ({ item }: { item: any }) => {
    const staffName = getStaffName(item.assigned_staff_user_id);
    const createdDate = new Date(item.created_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    return (
      <View style={styles.leadTableRow}>
        {/* Phone Number Column - 40% */}
        <View style={styles.phoneColumn}>
          <Text style={styles.leadTablePhone} numberOfLines={1}>
            {item.phone}
          </Text>
          {staffName && (
            <Text style={styles.leadTableStaff} numberOfLines={1}>
              {staffName}
            </Text>
          )}
        </View>

        {/* Status Column - 25% */}
        <View style={styles.statusColumn}>
          <View
            style={[
              styles.leadTableStatus,
              { backgroundColor: `${getStatusColor(item.status)}20` },
            ]}
          >
            <Text
              style={[
                styles.leadTableStatusText,
                { color: getStatusColor(item.status) },
              ]}
              numberOfLines={1}
            >
              {item.status?.replace("_", " ")}
            </Text>
          </View>
        </View>

        {/* Created Date Column - 20% */}
        <View style={styles.dateColumn}>
          <Text style={styles.leadTableDate} numberOfLines={1}>
            {createdDate}
          </Text>
        </View>

        {/* Actions Column - 15% */}
        <View style={styles.actionsColumn}>
          <TouchableOpacity
            style={styles.leadActionButton}
            onPress={() => {
              setSelectedLead(item);
              setShowEditLeadModal(true);
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.leadActionButton, styles.leadDeleteButton]}
            onPress={() => handleDeleteLead(item.id)}
            activeOpacity={0.7}
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const getStatusColor = (status: string) => {
    const colors: { [key: string]: string } = {
      hot_lead: "#f5576c",
      callback: "#4facfe",
      new: "#667eea",
      cold_lead: "#78909c",
      not_interested: "#ef5350",
      conform: "#59cf55",
      joined: "#66bb6a",
    };
    return colors[status] || "#667eea";
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <View style={styles.container}>
        {/* Header */}
        <View
          style={[{ backgroundColor: colors.primary }, styles.headerGradient]}
        >
          <Text style={styles.title}>Management Center</Text>
          <Text style={styles.subtitle}>Staff & Leads</Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "staff" && styles.activeTab]}
            onPress={() => {
              setActiveTab("staff");
              loadStaff();
            }}
          >
            <Ionicons
              name="people"
              size={20}
              color={
                activeTab === "staff" ? colors.primary : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "staff" && styles.activeTabText,
              ]}
            >
              Staff ({staff.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === "leads" && styles.activeTab]}
            onPress={() => {
              setActiveTab("leads");
              setLeadsPage(1);
              setLeadsHasMore(true);
              loadLeads(true);
            }}
          >
            <Ionicons
              name="list"
              size={20}
              color={
                activeTab === "leads" ? colors.primary : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.tabText,
                activeTab === "leads" && styles.activeTabText,
              ]}
            >
              All               Leads ({totalLeads || filteredLeads.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Staff Tab Content */}
        {activeTab === "staff" && (
          <>
            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <View style={styles.searchInputContainer}>
                <Ionicons
                  name="search"
                  size={20}
                  color={colors.textSecondary}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search staff by name or email..."
                  value={staffSearch}
                  onChangeText={setStaffSearch}
                  placeholderTextColor={colors.textSecondary}
                />
                {staffSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setStaffSearch("")}>
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Filter Chips */}
            <View style={styles.filterChips}>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  staffFilter === "all" && styles.filterChipActive,
                ]}
                onPress={() => setStaffFilter("all")}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    staffFilter === "all" && styles.filterChipTextActive,
                  ]}
                >
                  All ({staff.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  staffFilter === "active" && styles.filterChipActive,
                ]}
                onPress={() => setStaffFilter("active")}
              >
                <View style={styles.activeDot} />
                <Text
                  style={[
                    styles.filterChipText,
                    staffFilter === "active" && styles.filterChipTextActive,
                  ]}
                >
                  Active ({staff.filter((s) => s.is_active !== false).length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  staffFilter === "inactive" && styles.filterChipActive,
                ]}
                onPress={() => setStaffFilter("inactive")}
              >
                <View style={styles.inactiveDot} />
                <Text
                  style={[
                    styles.filterChipText,
                    staffFilter === "inactive" && styles.filterChipTextActive,
                  ]}
                >
                  Inactive ({staff.filter((s) => s.is_active === false).length})
                </Text>
              </TouchableOpacity>
            </View>

            {/* Staff List */}
            <FlatList
              data={filteredStaff}
              keyExtractor={(item) => item.id}
              renderItem={renderStaffCard}
              contentContainerStyle={styles.list}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <MaterialCommunityIcons
                    name="account-off-outline"
                    size={64}
                    color={colors.textSecondary}
                  />
                  <Text style={styles.emptyText}>No staff members found</Text>
                </View>
              }
              showsVerticalScrollIndicator={false}
            />
          </>
        )}

        {/* Leads Tab Content */}
        {activeTab === "leads" && (
          <>
            {/* Search Bar with Filter Button */}
            <View style={styles.searchContainer}>
              <View style={styles.searchInputContainer}>
                <Ionicons
                  name="search"
                  size={20}
                  color={colors.textSecondary}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search leads by name or phone..."
                  value={leadsSearch}
                  onChangeText={setLeadsSearch}
                  placeholderTextColor={colors.textSecondary}
                />
                {leadsSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setLeadsSearch("")}>
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={[
                  styles.filterButton,
                  getActiveFiltersCount() > 0 && styles.filterButtonActive,
                ]}
                onPress={() => setShowLeadsFilterModal(true)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="filter"
                  size={20}
                  color={getActiveFiltersCount() > 0 ? "#fff" : colors.primary}
                />
                {getActiveFiltersCount() > 0 && (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>
                      {getActiveFiltersCount()}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Active Filters Display */}
            {getActiveFiltersCount() > 0 && (
              <View style={styles.activeFiltersContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.activeFiltersScroll}
                >
                  {selectedStatus.map((status) => (
                    <View key={status} style={styles.activeFilterChip}>
                      <Text style={styles.activeFilterText}>
                        {status.replace("_", " ")}
                      </Text>
                      <TouchableOpacity
                        onPress={() => toggleStatusFilter(status)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color={colors.primary}
                        />
                      </TouchableOpacity>
                    </View>
                  ))}
                  {selectedStaff.map((staffId) => {
                    const staffName = getStaffName(staffId);
                    return (
                      <View key={staffId} style={styles.activeFilterChip}>
                        <Ionicons
                          name="person"
                          size={12}
                          color={colors.primary}
                        />
                        <Text style={styles.activeFilterText}>{staffName}</Text>
                        <TouchableOpacity
                          onPress={() => toggleStaffFilter(staffId)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={16}
                            color={colors.primary}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                  <TouchableOpacity
                    onPress={clearLeadsFilters}
                    style={styles.clearAllButton}
                  >
                    <Text style={styles.clearAllText}>Clear All</Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            )}

            {/* Leads List */}
            <FlatList
              data={filteredLeads}
              keyExtractor={(item, index) => item?.id || `lead-${index}`}
              renderItem={renderLeadCard}
              contentContainerStyle={styles.list}
              ListHeaderComponent={
                filteredLeads.length > 0 ? (
                  <View style={styles.tableHeader}>
                    <View style={styles.phoneColumn}>
                      <Text style={styles.tableHeaderText}>PHONE / STAFF</Text>
                    </View>
                    <View style={styles.statusColumn}>
                      <Text style={styles.tableHeaderText}>STATUS</Text>
                    </View>
                    <View style={styles.dateColumn}>
                      <Text style={styles.tableHeaderText}>DATE</Text>
                    </View>
                    <View style={styles.actionsColumn}>
                      <Text style={styles.tableHeaderText}>ACTIONS</Text>
                    </View>
                  </View>
                ) : null
              }
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
              onEndReached={loadMoreLeads}
              onEndReachedThreshold={0.5}
              ListFooterComponent={
                leadsLoadingMore ? (
                  <View style={styles.loadMoreContainer}>
                    <Text style={styles.loadMoreText}>Loading more leads...</Text>
                  </View>
                ) : leadsHasMore ? (
                  <View style={styles.loadMoreContainer}>
                    <Text style={styles.loadMoreText}>
                      Scroll down to load more
                    </Text>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <MaterialCommunityIcons
                    name="account-search-outline"
                    size={64}
                    color={colors.textSecondary}
                  />
                  <Text style={styles.emptyText}>No leads found</Text>
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => setShowAddLeadsModal(true)}
                  >
                    <Text style={styles.addButtonText}>+ Add Leads</Text>
                  </TouchableOpacity>
                </View>
              }
              showsVerticalScrollIndicator={false}
            />

            {/* Floating Add Button */}
            {filteredLeads.length > 0 && (
              <TouchableOpacity
                style={styles.fab}
                onPress={() => setShowAddLeadsModal(true)}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={["#667eea", "#764ba2"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.fabGradient}
                >
                  <Ionicons name="add" size={32} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            )}

            {/* Leads Filter Modal */}
            <Modal
              visible={showLeadsFilterModal}
              animationType="slide"
              transparent={true}
              onRequestClose={() => setShowLeadsFilterModal(false)}
            >
              <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>
                      <Ionicons
                        name="filter"
                        size={24}
                        color={colors.primary}
                      />{" "}
                      Filter Leads
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowLeadsFilterModal(false)}
                    >
                      <Ionicons name="close" size={28} color={colors.text} />
                    </TouchableOpacity>
                  </View>

                  <ScrollView
                    style={styles.modalBody}
                    showsVerticalScrollIndicator={false}
                  >
                    {/* Status Filter */}
                    <View style={styles.filterSection}>
                      <Text style={styles.filterSectionTitle}>
                        <MaterialCommunityIcons
                          name="tag-multiple"
                          size={18}
                          color={colors.primary}
                        />{" "}
                        Status
                      </Text>
                      <View style={styles.filterOptionsGrid}>
                        {[
                          { value: "new", label: "New", color: "#667eea" },
                          {
                            value: "hot_lead",
                            label: "Hot Lead",
                            color: "#f5576c",
                          },
                          {
                            value: "callback",
                            label: "Callback",
                            color: "#4facfe",
                          },
                          {
                            value: "cold_lead",
                            label: "Cold Lead",
                            color: "#78909c",
                          },
                          {
                            value: "not_interested",
                            label: "Not Interested",
                            color: "#ef5350",
                          },
                          {
                            value: "conform",
                            label: "Confirm",
                            color: "#59cf55",
                          },
                          {
                            value: "joined",
                            label: "Joined",
                            color: "#66bb6a",
                          },
                          {
                            value: "contacted",
                            label: "Contacted",
                            color: "#42a5f5",
                          },
                        ].map((status) => (
                          <TouchableOpacity
                            key={status.value}
                            style={[
                              styles.filterOption,
                              selectedStatus.includes(status.value) && {
                                backgroundColor: `${status.color}15`,
                                borderColor: status.color,
                                borderWidth: 2,
                              },
                            ]}
                            onPress={() => toggleStatusFilter(status.value)}
                            activeOpacity={0.7}
                          >
                            <View
                              style={[
                                styles.filterOptionDot,
                                { backgroundColor: status.color },
                              ]}
                            />
                            <Text
                              style={[
                                styles.filterOptionText,
                                selectedStatus.includes(status.value) && {
                                  color: status.color,
                                  fontWeight: "700",
                                },
                              ]}
                            >
                              {status.label}
                            </Text>
                            {selectedStatus.includes(status.value) && (
                              <Ionicons
                                name="checkmark-circle"
                                size={18}
                                color={status.color}
                              />
                            )}
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Staff Filter */}
                    <View style={styles.filterSection}>
                      <Text style={styles.filterSectionTitle}>
                        <Ionicons
                          name="people"
                          size={18}
                          color={colors.success}
                        />{" "}
                        Assigned Staff
                      </Text>
                      <View style={styles.filterOptionsList}>
                        {staffUsers.map((staff) => (
                          <TouchableOpacity
                            key={staff.id}
                            style={[
                              styles.staffFilterOption,
                              selectedStaff.includes(staff.id) && {
                                backgroundColor: `${colors.success}15`,
                                borderColor: colors.success,
                                borderWidth: 2,
                              },
                            ]}
                            onPress={() => toggleStaffFilter(staff.id)}
                            activeOpacity={0.7}
                          >
                            <LinearGradient
                              colors={
                                selectedStaff.includes(staff.id)
                                  ? ["#66bb6a", "#43a047"]
                                  : ["#667eea", "#764ba2"]
                              }
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 1 }}
                              style={styles.staffFilterAvatar}
                            >
                              <Text style={styles.staffFilterAvatarText}>
                                {getInitials(staff.name)}
                              </Text>
                            </LinearGradient>
                            <View style={styles.staffFilterInfo}>
                              <Text
                                style={[
                                  styles.staffFilterName,
                                  selectedStaff.includes(staff.id) && {
                                    color: colors.success,
                                    fontWeight: "700",
                                  },
                                ]}
                              >
                                {staff.name}
                              </Text>
                              <Text style={styles.staffFilterEmail}>
                                {staff.email_id}
                              </Text>
                            </View>
                            {selectedStaff.includes(staff.id) && (
                              <Ionicons
                                name="checkmark-circle"
                                size={24}
                                color={colors.success}
                              />
                            )}
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  </ScrollView>

                  <View style={styles.modalFooter}>
                    <TouchableOpacity
                      style={styles.clearButton}
                      onPress={clearLeadsFilters}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={colors.danger}
                      />
                      <Text style={styles.clearButtonText}>Clear All</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.applyButton}
                      onPress={applyLeadsFilters}
                      activeOpacity={0.8}
                    >
                      <LinearGradient
                        colors={["#667eea", "#764ba2"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.applyButtonGradient}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color="#fff"
                        />
                        <Text style={styles.applyButtonText}>
                          Apply Filters ({getActiveFiltersCount()})
                        </Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </Modal>
          </>
        )}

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
                  <Ionicons
                    name="add-circle"
                    size={24}
                    color={colors.primary}
                  />{" "}
                  Bulk Add Leads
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
                  Enter phone numbers (one per line). You can paste multiple
                  numbers at once.
                </Text>

                {/* Source Selection */}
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

                {/* Phone Numbers Textarea */}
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

        {/* Edit Lead Modal */}
        {selectedLead && (
          <CallTrackingModal
            visible={showEditLeadModal}
            lead={selectedLead}
            userId={user.id}
            isManager={true}
            onClose={() => {
              setShowEditLeadModal(false);
              setSelectedLead(null);
            }}
            onSave={() => {
              setShowEditLeadModal(false);
              setSelectedLead(null);
              setLeadsPage(1);
              setLeadsHasMore(true);
              loadLeads(true);
            }}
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

  // Header
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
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
  activeTab: {
    backgroundColor: `${colors.primary}15`,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  activeTabText: {
    color: colors.primary,
    fontWeight: "700",
  },

  // Search
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
    alignItems: "center",
  },
  searchInputContainer: {
    flex: 1,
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
  filterButton: {
    width: 48,
    height: 48,
    backgroundColor: "#fff",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    position: "relative",
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
  },
  filterBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: colors.danger,
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
  },

  // Active Filters
  activeFiltersContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  activeFiltersScroll: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  activeFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.primary}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  activeFilterText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary,
    textTransform: "capitalize",
  },
  clearAllButton: {
    backgroundColor: `${colors.danger}15`,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.danger,
  },

  // Filter Chips
  filterChips: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  filterChipActive: {
    backgroundColor: `${colors.primary}15`,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.primary,
    fontWeight: "700",
  },

  // Lists
  list: {
    padding: spacing.lg,
    paddingBottom: 100,
  },

  // Table Header
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: `${colors.primary}10`,
    borderRadius: 8,
  },
  tableHeaderText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
    letterSpacing: 0.5,
  },

  // Staff Card
  staffCard: {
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
  staffHeader: {
    flexDirection: "row",
    marginBottom: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
  },
  staffInfo: {
    flex: 1,
    justifyContent: "center",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: 4,
  },
  staffName: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  staffEmail: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.success}15`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  inactiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.textSecondary,
  },
  activeText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.success,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#f0f0f0",
    marginBottom: spacing.md,
  },
  stat: {
    alignItems: "center",
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  staffActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  viewButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    gap: 6,
  },
  viewButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },

  // Lead Table Row
  leadTableRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    marginBottom: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },

  // Column widths for table layout
  phoneColumn: {
    flex: 2.2,
    paddingRight: spacing.sm,
  },
  statusColumn: {
    flex: 1.3,
    paddingRight: spacing.sm,
  },
  dateColumn: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  actionsColumn: {
    flexDirection: "row",
    gap: 4,
    width: 68,
    justifyContent: "flex-end",
  },

  // Text styles
  leadTablePhone: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 2,
  },
  leadTableStaff: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  leadTableStatus: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  leadTableStatusText: {
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  leadTableDate: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: "600",
  },

  // Action buttons
  leadActionButton: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: `${colors.primary}10`,
    alignItems: "center",
    justifyContent: "center",
  },
  leadDeleteButton: {
    backgroundColor: `${colors.danger}10`,
  },

  // Empty State
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl * 3,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.textSecondary,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  loadMoreContainer: {
    paddingVertical: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  loadMoreText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  addButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: spacing.md,
  },
  addButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  // Floating Action Button
  fab: {
    position: "absolute",
    bottom: 100,
    right: spacing.xl,
    width: 64,
    height: 64,
    borderRadius: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  fabGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  // Modal Styles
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

  // Filter Modal Styles
  filterSection: {
    marginBottom: spacing.xl,
  },
  filterSectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
  },
  filterOptionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  filterOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "transparent",
  },
  filterOptionDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  filterOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },

  // Staff Filter Options
  filterOptionsList: {
    gap: spacing.md,
  },
  staffFilterOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "transparent",
  },
  staffFilterAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  staffFilterAvatarText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  staffFilterInfo: {
    flex: 1,
  },
  staffFilterName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  staffFilterEmail: {
    fontSize: 13,
    color: colors.textSecondary,
  },

  // Filter Modal Footer
  clearButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: `${colors.danger}15`,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 12,
    gap: spacing.sm,
    flex: 1,
  },
  clearButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.danger,
  },
  applyButton: {
    flex: 2,
    borderRadius: 12,
    overflow: "hidden",
  },
  applyButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  applyButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
});

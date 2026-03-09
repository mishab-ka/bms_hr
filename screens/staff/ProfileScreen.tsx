import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing } from "../../lib/colors";
import { authAPI, staffAPI } from "../../api/hrService";

interface ProfileScreenProps {
  user: any;
  navigation: any;
}

export default function ProfileScreen({
  user,
  navigation,
}: ProfileScreenProps) {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const todayStats = await staffAPI.getTodayStats(user.id);
      setStats(todayStats);
    } catch (error) {
      console.error("Error loading stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    if (loggingOut) return; // Prevent multiple logout attempts

    Alert.alert("Logout", "Are you sure you want to logout?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Logout",
        style: "destructive",
        onPress: () => {
          performLogout();
        },
      },
    ]);
  };

  const performLogout = async () => {
    try {
      setLoggingOut(true);

      // Force logout - clear session and navigate
      const result = await authAPI.logout();

      if (!result.success) {
        throw new Error("Logout failed");
      }

      // Always reset logging state first
      setLoggingOut(false);

      // Navigation will be handled by App.tsx auth state change
      // On Android, give a bit more time for auth state to update
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Force navigation if still on this screen (fallback for Android)
      // This ensures logout works even if auth state change doesn't fire
      if (navigation) {
        try {
          navigation.reset({
            index: 0,
            routes: [{ name: "SignIn" }],
          });
        } catch (navError) {
          console.log("Navigation reset handled by auth state change");
        }
      }
    } catch (error: any) {
      console.error("Logout error:", error);
      setLoggingOut(false); // Always reset on error
      Alert.alert(
        "Logout Failed",
        error.message || "Unable to logout. Please try again.",
        [{ text: "OK" }]
      );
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

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header with Gradient */}
        <View
          style={[{ backgroundColor: colors.primary }, styles.headerGradient]}
        >
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getInitials(user.name || "U")}
              </Text>
            </View>
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            </View>
          </View>
          <Text style={styles.name}>{user.name}</Text>
          <View style={styles.roleContainer}>
            <MaterialCommunityIcons
              name="account-star"
              size={16}
              color="#fff"
            />
            <Text style={styles.role}>HR Staff Member</Text>
          </View>
        </View>

        {/* Contact Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoIconContainer}>
              <Ionicons name="mail" size={20} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user.email_id}</Text>
            </View>
          </View>

          {user.phone_number && (
            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Ionicons name="call" size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{user.phone_number}</Text>
              </View>
            </View>
          )}

          <View style={styles.infoRow}>
            <View style={styles.infoIconContainer}>
              <Ionicons
                name="shield-checkmark"
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Account Status</Text>
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>Active</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Today's Performance */}
        {!loading && stats && (
          <View style={styles.performanceCard}>
            <Text style={styles.cardTitle}>
              <Ionicons name="trophy" size={20} color={colors.warning} />{" "}
              Today's Performance
            </Text>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Ionicons name="call" size={24} color={colors.primary} />
                <Text style={styles.statValue}>{stats.total_calls || 0}</Text>
                <Text style={styles.statLabel}>Calls Made</Text>
              </View>
              <View style={styles.statItem}>
                <Ionicons name="people" size={24} color={colors.success} />
                <Text style={styles.statValue}>{stats.leads_joined || 0}</Text>
                <Text style={styles.statLabel}>Joined</Text>
              </View>
              <View style={styles.statItem}>
                <Ionicons name="flame" size={24} color={colors.warning} />
                <Text style={styles.statValue}>
                  {stats.hot_leads_generated || 0}
                </Text>
                <Text style={styles.statLabel}>Hot Leads</Text>
              </View>
            </View>
          </View>
        )}

        {/* Settings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings</Text>

          <TouchableOpacity style={styles.menuCard} activeOpacity={0.7}>
            <View
              style={[
                styles.menuIconContainer,
                { backgroundColor: "#667eea20" },
              ]}
            >
              <Ionicons name="notifications" size={24} color="#667eea" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuText}>Notifications</Text>
              <Text style={styles.menuSubtext}>Push & Email alerts</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuCard} activeOpacity={0.7}>
            <View
              style={[
                styles.menuIconContainer,
                { backgroundColor: "#10B98120" },
              ]}
            >
              <Ionicons name="lock-closed" size={24} color="#10B981" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuText}>Privacy & Security</Text>
              <Text style={styles.menuSubtext}>Change password, 2FA</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuCard} activeOpacity={0.7}>
            <View
              style={[
                styles.menuIconContainer,
                { backgroundColor: "#F59E0B20" },
              ]}
            >
              <Ionicons name="language" size={24} color="#F59E0B" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuText}>Language & Region</Text>
              <Text style={styles.menuSubtext}>English (India)</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        </View>

        {/* Support Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>

          <TouchableOpacity style={styles.menuCard} activeOpacity={0.7}>
            <View
              style={[
                styles.menuIconContainer,
                { backgroundColor: "#3B82F620" },
              ]}
            >
              <Ionicons name="help-circle" size={24} color="#3B82F6" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuText}>Help Center</Text>
              <Text style={styles.menuSubtext}>FAQs and tutorials</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuCard} activeOpacity={0.7}>
            <View
              style={[
                styles.menuIconContainer,
                { backgroundColor: "#8B5CF620" },
              ]}
            >
              <Ionicons name="information-circle" size={24} color="#8B5CF6" />
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuText}>About</Text>
              <Text style={styles.menuSubtext}>Version 1.0.0</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={[
            styles.logoutButton,
            loggingOut && styles.logoutButtonDisabled,
          ]}
          onPress={handleLogout}
          activeOpacity={0.8}
          disabled={loggingOut}
        >
          <LinearGradient
            colors={
              loggingOut ? ["#9CA3AF", "#6B7280"] : ["#f093fb", "#f5576c"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.logoutButtonGradient}
          >
            {loggingOut ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={24} color="#fff" />
                <Text style={styles.logoutButtonText}>Logout</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Made with ❤️ for BMS HR Team</Text>
          <Text style={styles.footerSubtext}>
            © 2024 BMS. All rights reserved.
          </Text>
        </View>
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

  // Header Styles
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl + spacing.lg,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: spacing.md,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "rgba(255, 255, 255, 0.5)",
  },
  avatarText: {
    fontSize: 48,
    fontWeight: "700",
    color: "#fff",
  },
  verifiedBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 2,
  },
  name: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: spacing.xs,
  },
  roleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 20,
  },
  role: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
  },

  // Info Card
  infoCard: {
    backgroundColor: "#fff",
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
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${colors.primary}15`,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 16,
    color: colors.text,
    fontWeight: "600",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  statusText: {
    fontSize: 16,
    color: colors.success,
    fontWeight: "600",
  },

  // Performance Card
  performanceCard: {
    backgroundColor: "#fff",
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    borderRadius: 20,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
  },
  statsGrid: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    marginTop: spacing.sm,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    fontWeight: "500",
  },

  // Menu Sections
  section: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.md,
  },
  menuCard: {
    flexDirection: "row",
    alignItems: "center",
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
  menuIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  menuContent: {
    flex: 1,
  },
  menuText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  menuSubtext: {
    fontSize: 13,
    color: colors.textSecondary,
  },

  // Logout Button
  logoutButton: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.xl,
    borderRadius: 16,
    overflow: "hidden",
  },
  logoutButtonDisabled: {
    opacity: 0.7,
  },
  logoutButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md + 4,
    gap: spacing.sm,
  },
  logoutButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },

  // Footer
  footer: {
    alignItems: "center",
    paddingVertical: spacing.xl,
    marginTop: spacing.lg,
  },
  footerText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});

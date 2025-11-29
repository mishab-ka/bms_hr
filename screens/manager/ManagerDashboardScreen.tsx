import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Alert, TouchableOpacity, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from '../../lib/colors';
import { managerAPI } from '../../api/hrService';

interface ManagerDashboardScreenProps {
  user: any;
  navigation: any;
}

export default function ManagerDashboardScreen({ user, navigation }: ManagerDashboardScreenProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [teamStats, setTeamStats] = useState<any>(null);
  const [staffPerformance, setStaffPerformance] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Load staff and today's stats
      const [staff, dailyStats] = await Promise.all([
        managerAPI.getAllStaff(),
        managerAPI.getTeamDailyStats(today),
      ]);

      // Merge staff with their performance data
      const staffWithPerformance = staff.map((s: any) => {
        const stats = dailyStats.find((stat: any) => stat.staff_user_id === s.id);
        return {
          ...s,
          stats: stats || {
            total_calls: 0,
            leads_joined: 0,
            hot_leads_generated: 0,
            conversion_rate: 0,
            total_call_duration: 0,
          },
        };
      });

      // Sort by total calls (performance indicator)
      const sortedStaff = staffWithPerformance.sort(
        (a, b) => (b.stats.total_calls || 0) - (a.stats.total_calls || 0)
      );

      setStaffPerformance(sortedStaff);
      
      // Try to load activities (optional)
      try {
        const activities = await managerAPI.getLiveActivity(24);
        setRecentActivity(activities?.slice(0, 5) || []);
      } catch (activityError) {
        console.log('Activity feed not available:', activityError);
        setRecentActivity([]);
      }

      // Calculate team totals
      const totals = dailyStats.reduce(
        (acc: any, stat: any) => ({
          total_calls: acc.total_calls + (stat.total_calls || 0),
          leads_joined: acc.leads_joined + (stat.leads_joined || 0),
          hot_leads: acc.hot_leads + (stat.hot_leads_generated || 0),
          active_staff: acc.active_staff + ((stat.total_calls || 0) > 0 ? 1 : 0),
        }),
        { total_calls: 0, leads_joined: 0, hot_leads: 0, active_staff: 0 }
      );

      const avgConversion = dailyStats.length > 0
        ? Math.round(
            dailyStats.reduce((acc: number, stat: any) => acc + (stat.conversion_rate || 0), 0) /
              dailyStats.length
          )
        : 0;

      setTeamStats({ 
        ...totals, 
        conversion: avgConversion,
        total_staff: staff.length,
      });

    } catch (error: any) {
      console.error('Error loading dashboard:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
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
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getPerformanceBadge = (calls: number) => {
    if (calls >= 50) return { icon: '🔥', text: 'Excellent', color: '#f5576c' };
    if (calls >= 30) return { icon: '⭐', text: 'Great', color: '#ffa726' };
    if (calls >= 10) return { icon: '👍', text: 'Good', color: '#66bb6a' };
    if (calls > 0) return { icon: '💪', text: 'Active', color: '#42a5f5' };
    return { icon: '⏸️', text: 'Idle', color: '#78909c' };
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Gradient Header */}
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Welcome, {user.name}!</Text>
              <View style={styles.roleContainer}>
                <MaterialCommunityIcons name="shield-crown" size={16} color="#fff" />
                <Text style={styles.subtitle}>HR Manager Portal</Text>
              </View>
            </View>
            <View style={styles.headerAvatar}>
              <Text style={styles.headerAvatarText}>{getInitials(user.name || 'M')}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Team Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: '#667eea' }]}>
              <Ionicons name="call" size={28} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.total_calls || 0}</Text>
              <Text style={styles.statLabel}>Total Calls</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#66bb6a' }]}>
              <Ionicons name="people" size={28} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.leads_joined || 0}</Text>
              <Text style={styles.statLabel}>Joined</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: '#ffa726' }]}>
              <Ionicons name="flame" size={28} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.hot_leads || 0}</Text>
              <Text style={styles.statLabel}>Hot Leads</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#42a5f5' }]}>
              <MaterialCommunityIcons name="account-group" size={28} color="#fff" />
              <Text style={styles.statValue}>
                {teamStats?.active_staff || 0}/{teamStats?.total_staff || 0}
              </Text>
              <Text style={styles.statLabel}>Active Staff</Text>
            </View>
          </View>
        </View>

        {/* Staff Performance Section */}
        <View style={styles.performanceSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="trophy" size={20} color={colors.warning} /> Team Performance
            </Text>
            <Text style={styles.sectionSubtitle}>Today's Rankings</Text>
          </View>

          {staffPerformance.map((staff, index) => {
            const badge = getPerformanceBadge(staff.stats.total_calls);
            const isTopPerformer = index < 3;
            
            return (
              <TouchableOpacity
                key={staff.id}
                style={[
                  styles.performanceCard,
                  isTopPerformer && styles.topPerformerCard,
                ]}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('StaffManagement')}
              >
                <View style={styles.performanceLeft}>
                  {/* Rank Badge */}
                  <View style={styles.rankBadge}>
                    {isTopPerformer ? (
                      <Text style={styles.rankEmoji}>
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                      </Text>
                    ) : (
                      <Text style={styles.rankNumber}>#{index + 1}</Text>
                    )}
                  </View>

                  {/* Avatar */}
                  <LinearGradient
                    colors={
                      isTopPerformer
                        ? ['#f093fb', '#f5576c']
                        : ['#667eea', '#764ba2']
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
                      <Text style={styles.performanceBadgeEmoji}>{badge.icon}</Text>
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
                    <Ionicons name="call" size={16} color={colors.primary} />
                    <Text style={styles.metricValue}>
                      {staff.stats.total_calls || 0}
                    </Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Ionicons name="people" size={16} color={colors.success} />
                    <Text style={styles.metricValue}>
                      {staff.stats.leads_joined || 0}
                    </Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Ionicons name="flame" size={16} color={colors.warning} />
                    <Text style={styles.metricValue}>
                      {staff.stats.hot_leads_generated || 0}
                    </Text>
                  </View>
                  <View style={styles.conversionBadge}>
                    <Text style={styles.conversionText}>
                      {staff.stats.conversion_rate || 0}%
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
                size={64}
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
        <View style={styles.quickActions}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="flash" size={20} color={colors.primary} /> Quick Actions
          </Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('StaffManagement')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#667eea', '#764ba2']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.actionGradient}
              >
                <Ionicons name="people" size={32} color="#fff" />
                <Text style={styles.actionText}>Manage Staff</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('Analytics')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#11998e', '#38ef7d']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.actionGradient}
              >
                <Ionicons name="stats-chart" size={32} color="#fff" />
                <Text style={styles.actionText}>Analytics</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#8B5CF6',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },

  // Header Styles
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: {
    fontSize: 26,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 6,
  },
  roleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    fontWeight: '500',
  },
  headerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  headerAvatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },

  // Stats Container
  statsContainer: {
    paddingHorizontal: spacing.lg,
    marginTop: -spacing.xl - spacing.md,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: spacing.sm,
  },
  statLabel: {
    fontSize: 13,
    color: '#fff',
    opacity: 0.9,
    marginTop: 4,
    fontWeight: '600',
  },

  // Performance Section
  performanceSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },

  // Performance Card
  performanceCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  topPerformerCard: {
    borderWidth: 2,
    borderColor: '#ffa726',
    shadowOpacity: 0.15,
  },
  performanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rankBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rankEmoji: {
    fontSize: 24,
  },
  rankNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  performanceAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  performanceAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  performanceInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  performanceName: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  performanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  performanceBadgeEmoji: {
    fontSize: 14,
  },
  performanceBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Performance Metrics
  performanceMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  conversionBadge: {
    backgroundColor: `${colors.success}15`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
  },
  conversionText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.success,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },

  // Quick Actions
  quickActions: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  actionCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  actionGradient: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
});


import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from '../../lib/colors';
import { managerAPI } from '../../api/hrService';

interface ManagerDashboardScreenProps {
  user: any;
  navigation: any;
}

export default function ManagerDashboardScreen({ user, navigation }: ManagerDashboardScreenProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [teamStats, setTeamStats] = useState<any>(null);
  const [staffPerformance, setStaffPerformance] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Load staff and today's stats
      const [staff, dailyStats] = await Promise.all([
        managerAPI.getAllStaff(),
        managerAPI.getTeamDailyStats(today),
      ]);

      // Merge staff with their performance data
      const staffWithPerformance = staff.map((s: any) => {
        const stats = dailyStats.find((stat: any) => stat.staff_user_id === s.id);
        return {
          ...s,
          stats: stats || {
            total_calls: 0,
            leads_joined: 0,
            hot_leads_generated: 0,
            conversion_rate: 0,
            total_call_duration: 0,
          },
        };
      });

      // Sort by total calls (performance indicator)
      const sortedStaff = staffWithPerformance.sort(
        (a, b) => (b.stats.total_calls || 0) - (a.stats.total_calls || 0)
      );

      setStaffPerformance(sortedStaff);
      
      // Try to load activities (optional)
      try {
        const activities = await managerAPI.getLiveActivity(24);
        setRecentActivity(activities?.slice(0, 5) || []);
      } catch (activityError) {
        console.log('Activity feed not available:', activityError);
        setRecentActivity([]);
      }

      // Calculate team totals
      const totals = dailyStats.reduce(
        (acc: any, stat: any) => ({
          total_calls: acc.total_calls + (stat.total_calls || 0),
          leads_joined: acc.leads_joined + (stat.leads_joined || 0),
          hot_leads: acc.hot_leads + (stat.hot_leads_generated || 0),
          active_staff: acc.active_staff + ((stat.total_calls || 0) > 0 ? 1 : 0),
        }),
        { total_calls: 0, leads_joined: 0, hot_leads: 0, active_staff: 0 }
      );

      const avgConversion = dailyStats.length > 0
        ? Math.round(
            dailyStats.reduce((acc: number, stat: any) => acc + (stat.conversion_rate || 0), 0) /
              dailyStats.length
          )
        : 0;

      setTeamStats({ 
        ...totals, 
        conversion: avgConversion,
        total_staff: staff.length,
      });

    } catch (error: any) {
      console.error('Error loading dashboard:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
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
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getPerformanceBadge = (calls: number) => {
    if (calls >= 50) return { icon: '🔥', text: 'Excellent', color: '#f5576c' };
    if (calls >= 30) return { icon: '⭐', text: 'Great', color: '#ffa726' };
    if (calls >= 10) return { icon: '👍', text: 'Good', color: '#66bb6a' };
    if (calls > 0) return { icon: '💪', text: 'Active', color: '#42a5f5' };
    return { icon: '⏸️', text: 'Idle', color: '#78909c' };
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Gradient Header */}
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Welcome, {user.name}!</Text>
              <View style={styles.roleContainer}>
                <MaterialCommunityIcons name="shield-crown" size={16} color="#fff" />
                <Text style={styles.subtitle}>HR Manager Portal</Text>
              </View>
            </View>
            <View style={styles.headerAvatar}>
              <Text style={styles.headerAvatarText}>{getInitials(user.name || 'M')}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Team Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: '#667eea' }]}>
              <Ionicons name="call" size={28} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.total_calls || 0}</Text>
              <Text style={styles.statLabel}>Total Calls</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#66bb6a' }]}>
              <Ionicons name="people" size={28} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.leads_joined || 0}</Text>
              <Text style={styles.statLabel}>Joined</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: '#ffa726' }]}>
              <Ionicons name="flame" size={28} color="#fff" />
              <Text style={styles.statValue}>{teamStats?.hot_leads || 0}</Text>
              <Text style={styles.statLabel}>Hot Leads</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#42a5f5' }]}>
              <MaterialCommunityIcons name="account-group" size={28} color="#fff" />
              <Text style={styles.statValue}>
                {teamStats?.active_staff || 0}/{teamStats?.total_staff || 0}
              </Text>
              <Text style={styles.statLabel}>Active Staff</Text>
            </View>
          </View>
        </View>

        {/* Staff Performance Section */}
        <View style={styles.performanceSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="trophy" size={20} color={colors.warning} /> Team Performance
            </Text>
            <Text style={styles.sectionSubtitle}>Today's Rankings</Text>
          </View>

          {staffPerformance.map((staff, index) => {
            const badge = getPerformanceBadge(staff.stats.total_calls);
            const isTopPerformer = index < 3;
            
            return (
              <TouchableOpacity
                key={staff.id}
                style={[
                  styles.performanceCard,
                  isTopPerformer && styles.topPerformerCard,
                ]}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('StaffManagement')}
              >
                <View style={styles.performanceLeft}>
                  {/* Rank Badge */}
                  <View style={styles.rankBadge}>
                    {isTopPerformer ? (
                      <Text style={styles.rankEmoji}>
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                      </Text>
                    ) : (
                      <Text style={styles.rankNumber}>#{index + 1}</Text>
                    )}
                  </View>

                  {/* Avatar */}
                  <LinearGradient
                    colors={
                      isTopPerformer
                        ? ['#f093fb', '#f5576c']
                        : ['#667eea', '#764ba2']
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
                      <Text style={styles.performanceBadgeEmoji}>{badge.icon}</Text>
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
                    <Ionicons name="call" size={16} color={colors.primary} />
                    <Text style={styles.metricValue}>
                      {staff.stats.total_calls || 0}
                    </Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Ionicons name="people" size={16} color={colors.success} />
                    <Text style={styles.metricValue}>
                      {staff.stats.leads_joined || 0}
                    </Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Ionicons name="flame" size={16} color={colors.warning} />
                    <Text style={styles.metricValue}>
                      {staff.stats.hot_leads_generated || 0}
                    </Text>
                  </View>
                  <View style={styles.conversionBadge}>
                    <Text style={styles.conversionText}>
                      {staff.stats.conversion_rate || 0}%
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
                size={64}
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
        <View style={styles.quickActions}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="flash" size={20} color={colors.primary} /> Quick Actions
          </Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('StaffManagement')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#667eea', '#764ba2']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.actionGradient}
              >
                <Ionicons name="people" size={32} color="#fff" />
                <Text style={styles.actionText}>Manage Staff</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => navigation.navigate('Analytics')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#11998e', '#38ef7d']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.actionGradient}
              >
                <Ionicons name="stats-chart" size={32} color="#fff" />
                <Text style={styles.actionText}>Analytics</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#8B5CF6',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },

  // Header Styles
  headerGradient: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: {
    fontSize: 26,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 6,
  },
  roleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    fontWeight: '500',
  },
  headerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  headerAvatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },

  // Stats Container
  statsContainer: {
    paddingHorizontal: spacing.lg,
    marginTop: -spacing.xl - spacing.md,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: spacing.sm,
  },
  statLabel: {
    fontSize: 13,
    color: '#fff',
    opacity: 0.9,
    marginTop: 4,
    fontWeight: '600',
  },

  // Performance Section
  performanceSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },

  // Performance Card
  performanceCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  topPerformerCard: {
    borderWidth: 2,
    borderColor: '#ffa726',
    shadowOpacity: 0.15,
  },
  performanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rankBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rankEmoji: {
    fontSize: 24,
  },
  rankNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  performanceAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  performanceAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  performanceInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  performanceName: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  performanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  performanceBadgeEmoji: {
    fontSize: 14,
  },
  performanceBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Performance Metrics
  performanceMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  conversionBadge: {
    backgroundColor: `${colors.success}15`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
  },
  conversionText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.success,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },

  // Quick Actions
  quickActions: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  actionCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  actionGradient: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
});


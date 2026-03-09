import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";
import { colors } from "../lib/colors";

// Screens
import StaffDashboardScreen from "../screens/staff/StaffDashboardScreen";
import MyLeadsScreen from "../screens/staff/MyLeadsScreen";
import DailyTaskScreen from "../screens/staff/DailyTaskScreen";
import PerformanceScreen from "../screens/staff/PerformanceScreen";
import ProfileScreen from "../screens/staff/ProfileScreen";

const Tab = createBottomTabNavigator();

interface StaffNavigatorProps {
  user: any;
}

export default function StaffNavigator({ user }: StaffNavigatorProps) {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopWidth: 0,
          elevation: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.1,
          shadowRadius: 12,
          paddingTop: 12,
          paddingBottom: Platform.OS === "ios" ? 28 : 16,
          height: Platform.OS === "ios" ? 88 : 75,
          position: "absolute",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
          marginTop: 4,
        },
        tabBarIconStyle: {
          marginTop: 4,
        },
        headerStyle: {
          backgroundColor: colors.primary,
        },
        headerTintColor: colors.surface,
        headerTitleStyle: {
          fontWeight: "700",
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
          headerTitle: "",
          headerShown: false,
        }}
      >
        {(props) => <StaffDashboardScreen {...props} user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="MyLeads"
        options={{
          tabBarLabel: "My Leads",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="call" size={size} color={color} />
          ),
          headerTitle: "",
          headerShown: false,
        }}
      >
        {(props) => <MyLeadsScreen {...props} user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="DailyTask"
        options={{
          tabBarLabel: "Daily Task",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkmark-circle" size={size} color={color} />
          ),
          headerTitle: "",
          headerShown: false,
        }}
      >
        {(props) => <DailyTaskScreen {...props} user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Performance"
        options={{
          tabBarLabel: "Performance",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart" size={size} color={color} />
          ),
          headerTitle: "",
          headerShown: false,
        }}
      >
        {(props) => <PerformanceScreen {...props} user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Profile"
        options={{
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
          headerTitle: "",
          headerShown: false,
        }}
      >
        {(props) => <ProfileScreen {...props} user={user} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

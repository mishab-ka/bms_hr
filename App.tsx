/**
 * HR Mobile App - Main Application
 * Based on MOBILE_APP_COMPLETE_GUIDE.md
 *
 * Features:
 * - Role-based authentication (HR Staff / HR Manager / Admin)
 * - Automatic routing based on user role
 * - Session management
 */
import React, { useState, useEffect } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { View, Text, ActivityIndicator, StyleSheet, Alert } from "react-native";
import { supabase } from "./lib/supabase";
import { colors, spacing } from "./lib/colors";

// Screens and Navigators
import SignInScreen from "./screens/SignInScreen";
import StaffNavigator from "./navigation/StaffNavigator";
import ManagerNavigator from "./navigation/ManagerNavigator";

const Stack = createNativeStackNavigator();

// Helper function to add timeout to promises
const withTimeout = <T,>(
  promise: Promise<T> | PromiseLike<T>,
  timeoutMs: number = 8000
): Promise<T> => {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Request timeout")), timeoutMs)
    ),
  ]);
};

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active sessions and set the user
    const initializeAuth = async () => {
      try {
        const {
          data: { session },
        } = await withTimeout(supabase.auth.getSession(), 8000);

        if (session) {
          await fetchUserData(session.user.id);
        }
      } catch (error) {
        console.error("Error initializing auth:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();

    // Listen for changes on auth state (logged in, signed out, etc.)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        await fetchUserData(session.user.id);
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    try {
      const { data: userData, error } = await withTimeout(
        supabase
          .from("users")
          .select("id, name, email_id, phone_number, role")
          .eq("id", userId)
          .single(),
        8000
      );

      if (error) {
        console.error("Error fetching user role:", error);
        await supabase.auth.signOut();
        setUser(null);
      } else if (userData) {
        // Check if user has hr_staff, hr_manager, or admin role
        const allowedRoles = ["hr_staff", "hr_manager", "admin"];
        if (allowedRoles.includes(userData.role)) {
          setUser(userData);
        } else {
          console.log("Access denied. User role:", userData.role);
          await supabase.auth.signOut();
          setUser(null);
          Alert.alert(
            "Access Denied",
            `This app is only for HR staff, managers, and administrators.\nYour role: ${userData.role}`
          );
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      setUser(null);
    }
  };

  // Show loading screen while checking auth
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  // Render appropriate navigator based on auth state and role
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}
      >
        {user ? (
          // User is authenticated - route based on role
          user.role === "hr_staff" ? (
            <Stack.Screen name="StaffPortal">
              {() => <StaffNavigator user={user} />}
            </Stack.Screen>
          ) : (
            // hr_manager or admin
            <Stack.Screen name="ManagerPortal">
              {() => <ManagerNavigator user={user} />}
            </Stack.Screen>
          )
        ) : (
          // User is not authenticated - show login
          <Stack.Screen name="SignIn" component={SignInScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
  },
});

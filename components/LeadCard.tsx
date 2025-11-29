import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, spacing } from "../lib/colors";
import { getStatusColor } from "../api/hrService";

interface LeadCardProps {
  lead: {
    id: string;
    name: string;
    phone: string;
    status: string;
    source?: string;
    callback_date?: string;
  };
  onPress?: () => void;
  onCall?: () => void;
  onWhatsApp?: () => void;
}

export default function LeadCard({
  lead,
  onPress,
  onCall,
  onWhatsApp,
}: LeadCardProps) {
  const statusColor = getStatusColor(lead.status);

  const getInitials = (name: string) => {
    if (!name || name === "Lead") {
      return "L";
    }
    const parts = name.trim().split(" ");
    return parts.length > 1
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : name.substring(0, 2).toUpperCase();
  };

  const displayName = lead.name && lead.name.trim() ? lead.name : "Lead";

  const handleCall = () => {
    if (onCall) {
      onCall();
    } else {
      Linking.openURL(`tel:${lead.phone}`);
    }
  };

  const handleWhatsApp = () => {
    if (onWhatsApp) {
      onWhatsApp();
    } else {
      const phoneNumber = lead.phone.replace(/[^0-9]/g, "");
      Linking.openURL(`whatsapp://send?phone=${phoneNumber}`);
    }
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.95}
    >
      <View style={styles.cardContent}>
        {/* Profile Photo & Info */}
        <View style={styles.leadInfo}>
          <LinearGradient
            colors={["#667eea", "#764ba2"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{getInitials(lead.id)}</Text>
          </LinearGradient>

          <View style={styles.infoContainer}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <View style={styles.phoneContainer}>
              <Ionicons
                name="call-outline"
                size={14}
                color={colors.textSecondary}
              />
              <Text style={styles.phone}>{lead.phone}</Text>
            </View>
            {lead.source && (
              <View style={styles.sourceContainer}>
                <MaterialCommunityIcons
                  name="source-branch"
                  size={14}
                  color={colors.textSecondary}
                />
                <Text style={styles.source}>{lead.source}</Text>
              </View>
            )}
          </View>

          {/* Status Badge */}
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: `${statusColor}20` },
            ]}
          >
            <View
              style={[styles.statusDot, { backgroundColor: statusColor }]}
            />
            <Text style={[styles.statusText, { color: statusColor }]}>
              {lead.status.replace("_", " ")}
            </Text>
          </View>
        </View>

        {/* Callback Date */}
        {lead.callback_date && (
          <View style={styles.callbackContainer}>
            <Ionicons
              name="calendar-outline"
              size={16}
              color={colors.warning}
            />
            <Text style={styles.callbackText}>
              Callback: {lead.callback_date}
            </Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.callButton}
            onPress={handleCall}
            activeOpacity={0.8}
          >
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.actionText}>Call</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.whatsappButton}
            onPress={handleWhatsApp}
            activeOpacity={0.8}
          >
            <Ionicons name="logo-whatsapp" size={18} color="#fff" />
            <Text style={styles.actionText}>WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginBottom: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    overflow: "hidden",
  },
  cardContent: {
    padding: spacing.md,
  },
  leadInfo: {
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
  infoContainer: {
    flex: 1,
    justifyContent: "center",
  },
  name: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 6,
  },
  phoneContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  phone: {
    fontSize: 14,
    color: colors.text,
    marginLeft: 6,
    fontWeight: "500",
  },
  sourceContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  source: {
    fontSize: 13,
    color: colors.textSecondary,
    marginLeft: 6,
    textTransform: "capitalize",
  },
  statusBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  callbackContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: `${colors.warning}15`,
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  callbackText: {
    fontSize: 13,
    color: colors.warning,
    fontWeight: "600",
    marginLeft: spacing.xs,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  callButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    padding: spacing.md,
    borderRadius: 12,
    gap: 6,
  },
  whatsappButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#25D366",
    padding: spacing.md,
    borderRadius: 12,
    gap: 6,
  },
  actionText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, spacing } from "../lib/colors";
import TimerDisplay from "./TimerDisplay";
import DatePickerModal from "./DatePickerModal";
import { staffAPI, managerAPI } from "../api/hrService";
import { formatDateForDB, formatDateTimeForDB } from "../lib/dateUtils";

interface CallTrackingModalProps {
  visible: boolean;
  lead: any;
  userId: string;
  onClose: () => void;
  onSave: () => void;
  isManager?: boolean; // If true, use manager API (no call tracking record)
}

export default function CallTrackingModal({
  visible,
  lead,
  userId,
  onClose,
  onSave,
  isManager = false,
}: CallTrackingModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [notes, setNotes] = useState("");
  const [callbackDate, setCallbackDate] = useState<Date | null>(null);
  const [joiningDate, setJoiningDate] = useState<Date | null>(null);
  const [showCallbackPicker, setShowCallbackPicker] = useState(false);
  const [showJoiningPicker, setShowJoiningPicker] = useState(false);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [startTime] = useState(new Date());
  const [isPaused, setIsPaused] = useState(true); // Start paused until actual call
  const [isCallActive, setIsCallActive] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && lead) {
      setName(lead.name || "");
      setPhone(lead.phone || "");
      setStatus(lead.status || "");
      setSource(lead.source || "");
      setNotes(lead.notes || ""); // Load existing notes from lead

      // Load callback_date if it exists
      if (lead.callback_date) {
        try {
          const callbackDateObj = new Date(lead.callback_date);
          if (!isNaN(callbackDateObj.getTime())) {
            setCallbackDate(callbackDateObj);
          } else {
            setCallbackDate(null);
          }
        } catch {
          setCallbackDate(null);
        }
      } else {
        setCallbackDate(null);
      }

      // Load joining_date if it exists
      if (lead.joining_date) {
        try {
          const joiningDateObj = new Date(lead.joining_date);
          if (!isNaN(joiningDateObj.getTime())) {
            setJoiningDate(joiningDateObj);
          } else {
            setJoiningDate(null);
          }
        } catch {
          setJoiningDate(null);
        }
      } else {
        setJoiningDate(null);
      }

      setIsPaused(true);
      setIsCallActive(false);
      loadStatuses();
    }
  }, [visible, lead]);

  const loadStatuses = async () => {
    try {
      const data = await staffAPI.getLeadStatuses();
      setStatuses(data);
    } catch (error) {
      console.error("Error loading statuses:", error);
    }
  };

  const calculateDuration = () => {
    if (isPaused) return 0;
    const now = new Date();
    return Math.floor((now.getTime() - startTime.getTime()) / 1000);
  };

  const handleMakeCall = () => {
    // Start the call and timer
    Linking.openURL(`tel:${phone}`);
    setIsCallActive(true);
    setIsPaused(false);
  };

  const handleSave = async () => {
    if (!name || !phone || !status) {
      Alert.alert("Error", "Please fill in all required fields");
      return;
    }

    // Check if callback date is required for this status
    const statusesRequiringCallback = ["callback", "cold_lead", "hot_lead", "conform"];
    if (statusesRequiringCallback.includes(status) && !callbackDate) {
      Alert.alert("Error", "Callback date is required for this status");
      return;
    }

    setLoading(true);
    try {
      if (isManager) {
        // Manager mode: Just update the lead directly (no call tracking record)
        await managerAPI.updateLead(lead.id, {
          name,
          phone,
          status,
          source,
          notes,
          callback_date: callbackDate ? formatDateForDB(callbackDate) : null,
          joining_date: joiningDate ? formatDateForDB(joiningDate) : null,
        });

        Alert.alert("Success", "Lead updated successfully");
      } else {
        // Staff mode: Create call tracking record and update lead
        const duration = calculateDuration();

        await staffAPI.saveCallTracking(userId, {
          leadId: lead.id,
          name,
          phone,
          status,
          source,
          notes,
          callbackDate: callbackDate ? formatDateForDB(callbackDate) : null,
          joiningDate: joiningDate ? formatDateForDB(joiningDate) : null,
          duration,
        });

        // Track activity for productivity monitoring
        await staffAPI
          .trackActivity(userId, "call_made")
          .catch((err) => console.error("Error tracking activity:", err));

        Alert.alert("Success", "Call saved successfully");
      }

      onSave();
    } catch (error: any) {
      console.error("Error saving:", error);
      Alert.alert("Error", error.message || "Failed to save changes");
    } finally {
      setLoading(false);
    }
  };

  const sources = ["whatsapp", "facebook", "instagram", "referral", "other"];

  const formatDate = (date: Date | null) => {
    if (!date) return "Select date";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <LinearGradient
          colors={["#667eea", "#764ba2"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.header}
        >
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>Call Tracking</Text>
          <View style={styles.placeholder} />
        </LinearGradient>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Call Action Section */}
          <View style={styles.callSection}>
            <View style={styles.callHeader}>
              <Ionicons name="call" size={24} color={colors.primary} />
              <Text style={styles.callTitle}>Active Call</Text>
            </View>

            {!isCallActive ? (
              <TouchableOpacity
                style={styles.makeCallButton}
                onPress={handleMakeCall}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={["#11998e", "#38ef7d"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.makeCallGradient}
                >
                  <Ionicons name="call" size={28} color="#fff" />
                  <Text style={styles.makeCallText}>Start Call Now</Text>
                </LinearGradient>
              </TouchableOpacity>
            ) : (
              <View style={styles.activeCallContainer}>
                <View style={styles.timerDisplay}>
                  <TimerDisplay startTime={startTime} isActive={!isPaused} />
                  <Text style={styles.timerLabel}>Call duration</Text>
                </View>
                <TouchableOpacity
                  style={styles.pauseButton}
                  onPress={() => setIsPaused(!isPaused)}
                >
                  <Ionicons
                    name={isPaused ? "play" : "pause"}
                    size={20}
                    color={colors.primary}
                  />
                  <Text style={styles.pauseText}>
                    {isPaused ? "Resume" : "Pause"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Form Fields */}
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Lead Information</Text>

            {/* Name */}
            <View style={styles.inputGroup}>
              <View style={styles.labelContainer}>
                <Text style={styles.label}>
                  <Ionicons name="person-outline" size={16} /> Name *
                </Text>
                {!lead.name && (
                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>Can be edited</Text>
                  </View>
                )}
              </View>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Enter lead name (will be saved)"
                placeholderTextColor={colors.textSecondary}
              />
            </View>

            {/* Phone */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                <Ionicons name="call-outline" size={16} /> Phone *
              </Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="+971XXXXXXXXX"
                keyboardType="phone-pad"
                placeholderTextColor={colors.textSecondary}
              />
            </View>

            {/* Status */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                <MaterialCommunityIcons name="flag-outline" size={16} /> Status
                *
              </Text>
              <View style={styles.optionsContainer}>
                {statuses.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.optionButton,
                      status === s.name && styles.optionButtonActive,
                    ]}
                    onPress={() => setStatus(s.name)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        status === s.name && styles.optionTextActive,
                      ]}
                    >
                      {s.name.replace("_", " ")}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Source */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                <MaterialCommunityIcons name="source-branch" size={16} /> Source
              </Text>
              <View style={styles.optionsContainer}>
                {sources.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.optionButton,
                      source === s && styles.optionButtonActive,
                    ]}
                    onPress={() => setSource(s)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        source === s && styles.optionTextActive,
                      ]}
                    >
                      {s}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Callback Date */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                <Ionicons name="calendar-outline" size={16} /> Callback Date
                {["callback", "cold_lead", "hot_lead", "conform"].includes(status) && (
                  <Text style={styles.required}> *</Text>
                )}
              </Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowCallbackPicker(true)}
              >
                <Text style={styles.dateButtonText}>
                  {formatDate(callbackDate)}
                </Text>
                <Ionicons name="calendar" size={20} color={colors.primary} />
              </TouchableOpacity>
              {callbackDate && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={() => setCallbackDate(null)}
                >
                  <Text style={styles.clearButtonText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Joining Date */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                <Ionicons name="checkmark-circle-outline" size={16} /> Joining
                Date
              </Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowJoiningPicker(true)}
              >
                <Text style={styles.dateButtonText}>
                  {formatDate(joiningDate)}
                </Text>
                <Ionicons name="calendar" size={20} color={colors.primary} />
              </TouchableOpacity>
              {joiningDate && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={() => setJoiningDate(null)}
                >
                  <Text style={styles.clearButtonText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Notes */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                <MaterialCommunityIcons name="note-text-outline" size={16} />{" "}
                Notes
              </Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Add notes about the call..."
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholderTextColor={colors.textSecondary}
              />
            </View>
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={loading}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={loading ? ["#ccc", "#999"] : ["#667eea", "#764ba2"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.saveButtonGradient}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color="#fff" />
                  <Text style={styles.saveButtonText}>Save Call</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Date Picker Modals */}
        <DatePickerModal
          visible={showCallbackPicker}
          selectedDate={callbackDate}
          onDateSelect={(date) => {
            setCallbackDate(date);
            setShowCallbackPicker(false);
          }}
          onClose={() => setShowCallbackPicker(false)}
          minimumDate={new Date()}
          title="Select Callback Date"
        />

        <DatePickerModal
          visible={showJoiningPicker}
          selectedDate={joiningDate}
          onDateSelect={(date) => {
            setJoiningDate(date);
            setShowJoiningPicker(false);
          }}
          onClose={() => setShowJoiningPicker(false)}
          title="Select Joining Date"
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl + 20,
    paddingBottom: spacing.lg,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#fff",
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  callSection: {
    backgroundColor: "#fff",
    margin: spacing.lg,
    padding: spacing.lg,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  callHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  callTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginLeft: spacing.sm,
  },
  makeCallButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  makeCallGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  makeCallText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  activeCallContainer: {
    alignItems: "center",
  },
  timerDisplay: {
    alignItems: "center",
    marginBottom: spacing.md,
  },
  timerLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  pauseButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: `${colors.primary}15`,
    borderRadius: 20,
    gap: spacing.xs,
  },
  pauseText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary,
  },
  formSection: {
    backgroundColor: "#fff",
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.lg,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  labelContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  newBadge: {
    backgroundColor: `${colors.info}15`,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 8,
  },
  newBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.info,
  },
  input: {
    backgroundColor: "#f8f9fa",
    padding: spacing.md,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    color: colors.text,
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  optionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  optionButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  optionButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionText: {
    fontSize: 14,
    color: colors.text,
    textTransform: "capitalize",
    fontWeight: "500",
  },
  optionTextActive: {
    color: "#fff",
    fontWeight: "600",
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
  clearButton: {
    marginTop: spacing.xs,
    alignSelf: "flex-start",
  },
  clearButtonText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: "600",
  },
  footer: {
    padding: spacing.lg,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  saveButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  saveButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md + 2,
    gap: spacing.sm,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  required: {
    color: colors.danger,
    fontWeight: "700",
  },
});

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../lib/colors';
import { staffAPI } from '../api/hrService';

interface ActiveTimerDisplayProps {
  startTime: Date | string;
  userId: string;
  attendanceId: string;
  onTimeUpdate?: (activeSeconds: number) => void;
}

export default function ActiveTimerDisplay({ 
  startTime, 
  userId, 
  attendanceId,
  onTimeUpdate 
}: ActiveTimerDisplayProps) {
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const appState = useRef(AppState.currentState);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = useRef(new Date());

  // Load initial active time from database
  useEffect(() => {
    loadActiveTime();
  }, [attendanceId]);

  // Monitor app state changes
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (appState.current.match(/active/) && nextAppState === 'background') {
        // App going to background - pause timer
        console.log('⏸️ Timer paused - app backgrounded');
        await pauseTimer();
        setIsActive(false);
      } else if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // App coming to foreground - resume timer
        console.log('▶️ Timer resumed - app active');
        await resumeTimer();
        setIsActive(true);
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
      stopTimer();
    };
  }, [userId, attendanceId]);

  // Active timer - increments every second when active
  useEffect(() => {
    if (isActive) {
      startTimer();
    } else {
      stopTimer();
    }

    return () => stopTimer();
  }, [isActive]);

  // Save to database every 30 seconds
  useEffect(() => {
    const saveInterval = setInterval(() => {
      if (isActive) {
        saveActiveTime();
      }
    }, 30000); // Save every 30 seconds

    return () => clearInterval(saveInterval);
  }, [activeSeconds, isActive]);

  const loadActiveTime = async () => {
    try {
      const stats = await staffAPI.getActiveTimeStats(userId, attendanceId);
      setActiveSeconds(stats.activeTime);
    } catch (error) {
      console.error('Error loading active time:', error);
    }
  };

  const startTimer = () => {
    if (intervalRef.current) return; // Already running

    intervalRef.current = setInterval(() => {
      setActiveSeconds((prev) => {
        const newSeconds = prev + 1;
        if (onTimeUpdate) {
          onTimeUpdate(newSeconds);
        }
        return newSeconds;
      });
    }, 1000);
  };

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const pauseTimer = async () => {
    stopTimer();
    await saveActiveTime();
    await staffAPI.updateAppState(userId, 'background');
  };

  const resumeTimer = async () => {
    await staffAPI.updateAppState(userId, 'active');
    lastUpdateRef.current = new Date();
  };

  const saveActiveTime = async () => {
    try {
      await staffAPI.updateActiveTime(userId, attendanceId, activeSeconds);
    } catch (error) {
      console.error('Error saving active time:', error);
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const pad = (num: number) => String(num).padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.timerContainer}>
        <Text style={styles.timer}>{formatTime(activeSeconds)}</Text>
        <View style={[styles.statusIndicator, isActive ? styles.active : styles.paused]}>
          <Ionicons 
            name={isActive ? "play" : "pause"} 
            size={16} 
            color="#fff" 
          />
        </View>
      </View>
      <Text style={styles.label}>
        {isActive ? '🟢 Active Work Time' : '⏸️ Paused'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timer: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  statusIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  active: {
    backgroundColor: colors.success,
  },
  paused: {
    backgroundColor: colors.warning,
  },
  label: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});

import { View, Text, StyleSheet, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../lib/colors';
import { staffAPI } from '../api/hrService';

interface ActiveTimerDisplayProps {
  startTime: Date | string;
  userId: string;
  attendanceId: string;
  onTimeUpdate?: (activeSeconds: number) => void;
}

export default function ActiveTimerDisplay({ 
  startTime, 
  userId, 
  attendanceId,
  onTimeUpdate 
}: ActiveTimerDisplayProps) {
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const appState = useRef(AppState.currentState);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastUpdateRef = useRef(new Date());

  // Load initial active time from database
  useEffect(() => {
    loadActiveTime();
  }, [attendanceId]);

  // Monitor app state changes
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (appState.current.match(/active/) && nextAppState === 'background') {
        // App going to background - pause timer
        console.log('⏸️ Timer paused - app backgrounded');
        await pauseTimer();
        setIsActive(false);
      } else if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // App coming to foreground - resume timer
        console.log('▶️ Timer resumed - app active');
        await resumeTimer();
        setIsActive(true);
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
      stopTimer();
    };
  }, [userId, attendanceId]);

  // Active timer - increments every second when active
  useEffect(() => {
    if (isActive) {
      startTimer();
    } else {
      stopTimer();
    }

    return () => stopTimer();
  }, [isActive]);

  // Save to database every 30 seconds
  useEffect(() => {
    const saveInterval = setInterval(() => {
      if (isActive) {
        saveActiveTime();
      }
    }, 30000); // Save every 30 seconds

    return () => clearInterval(saveInterval);
  }, [activeSeconds, isActive]);

  const loadActiveTime = async () => {
    try {
      const stats = await staffAPI.getActiveTimeStats(userId, attendanceId);
      setActiveSeconds(stats.activeTime);
    } catch (error) {
      console.error('Error loading active time:', error);
    }
  };

  const startTimer = () => {
    if (intervalRef.current) return; // Already running

    intervalRef.current = setInterval(() => {
      setActiveSeconds((prev) => {
        const newSeconds = prev + 1;
        if (onTimeUpdate) {
          onTimeUpdate(newSeconds);
        }
        return newSeconds;
      });
    }, 1000);
  };

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const pauseTimer = async () => {
    stopTimer();
    await saveActiveTime();
    await staffAPI.updateAppState(userId, 'background');
  };

  const resumeTimer = async () => {
    await staffAPI.updateAppState(userId, 'active');
    lastUpdateRef.current = new Date();
  };

  const saveActiveTime = async () => {
    try {
      await staffAPI.updateActiveTime(userId, attendanceId, activeSeconds);
    } catch (error) {
      console.error('Error saving active time:', error);
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const pad = (num: number) => String(num).padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.timerContainer}>
        <Text style={styles.timer}>{formatTime(activeSeconds)}</Text>
        <View style={[styles.statusIndicator, isActive ? styles.active : styles.paused]}>
          <Ionicons 
            name={isActive ? "play" : "pause"} 
            size={16} 
            color="#fff" 
          />
        </View>
      </View>
      <Text style={styles.label}>
        {isActive ? '🟢 Active Work Time' : '⏸️ Paused'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timer: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  statusIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  active: {
    backgroundColor: colors.success,
  },
  paused: {
    backgroundColor: colors.warning,
  },
  label: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});


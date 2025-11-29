/**
 * Date & Time Utilities with Timezone Support
 * Configured for Indian Standard Time (IST - UTC+5:30)
 */

// Indian Standard Time timezone
export const IST_TIMEZONE = 'Asia/Kolkata';
export const IST_OFFSET_MINUTES = 330; // +5:30 hours = 330 minutes

/**
 * Get current date/time in IST
 */
export const now = (): Date => {
  return new Date();
};

/**
 * Get today's date at 00:00:00 in IST
 */
export const getTodayIST = (): Date => {
  const now = new Date();
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  
  // Get current time in IST
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  
  // Set to midnight IST
  istNow.setUTCHours(0, 0, 0, 0);
  
  // Convert back to UTC for return
  return new Date(istNow.getTime() - IST_OFFSET_MS);
};

/**
 * Get date string in YYYY-MM-DD format for IST
 */
export const getTodayDateString = (): string => {
  const today = getTodayIST();
  return formatDateForDB(today);
};

/**
 * Format date for database (YYYY-MM-DD)
 */
export const formatDateForDB = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  
  // Get IST offset in milliseconds (5 hours 30 minutes)
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  
  // Adjust date to IST
  const istTime = d.getTime() + IST_OFFSET_MS;
  const istDate = new Date(istTime);
  
  // Extract date components using UTC methods (since we already adjusted for IST)
  const year = istDate.getUTCFullYear();
  const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(istDate.getUTCDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

/**
 * Format datetime for database (ISO string in UTC, but created from IST time)
 */
export const formatDateTimeForDB = (date?: Date | string): string => {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  return d.toISOString();
};

/**
 * Get start of day in IST (as ISO string for DB queries)
 */
export const getStartOfDayIST = (date?: Date | string): string => {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  
  // Get date in YYYY-MM-DD format for IST
  const dateStr = formatDateForDB(d);
  
  // Create date at midnight IST, then convert back to UTC for ISO string
  const [year, month, day] = dateStr.split('-').map(Number);
  const istMidnight = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  
  // Subtract IST offset to get UTC equivalent
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(istMidnight.getTime() - IST_OFFSET_MS).toISOString();
};

/**
 * Get end of day in IST (as ISO string for DB queries)
 */
export const getEndOfDayIST = (date?: Date | string): string => {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  
  // Get date in YYYY-MM-DD format for IST
  const dateStr = formatDateForDB(d);
  
  // Create date at 23:59:59.999 IST, then convert back to UTC for ISO string
  const [year, month, day] = dateStr.split('-').map(Number);
  const istEndOfDay = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  
  // Subtract IST offset to get UTC equivalent
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(istEndOfDay.getTime() - IST_OFFSET_MS).toISOString();
};

/**
 * Get start of today in IST
 */
export const getTodayStartIST = (): string => {
  return getStartOfDayIST();
};

/**
 * Get end of today in IST
 */
export const getTodayEndIST = (): string => {
  return getEndOfDayIST();
};

/**
 * Format date for display (DD MMM YYYY) in IST
 */
export const formatDateForDisplay = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

/**
 * Format datetime for display (DD MMM YYYY, HH:MM AM/PM) in IST
 */
export const formatDateTimeForDisplay = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Format time for display (HH:MM AM/PM) in IST
 */
export const formatTimeForDisplay = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Get date range for queries (start and end in IST)
 */
export const getDateRange = (period: 'today' | 'week' | 'month' | 'custom', customStart?: Date, customEnd?: Date) => {
  const now = new Date();
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  
  let startDate: Date;
  let endDate: Date = new Date(istNow);
  endDate.setUTCHours(23, 59, 59, 999);
  
  switch (period) {
    case 'today':
      startDate = new Date(istNow);
      startDate.setUTCHours(0, 0, 0, 0);
      break;
      
    case 'week':
      startDate = new Date(istNow);
      startDate.setUTCDate(istNow.getUTCDate() - 6);
      startDate.setUTCHours(0, 0, 0, 0);
      break;
      
    case 'month':
      startDate = new Date(istNow);
      startDate.setUTCDate(istNow.getUTCDate() - 29);
      startDate.setUTCHours(0, 0, 0, 0);
      break;
      
    case 'custom':
      if (!customStart || !customEnd) {
        throw new Error('Custom date range requires start and end dates');
      }
      startDate = new Date(customStart.getTime() + IST_OFFSET_MS);
      startDate.setUTCHours(0, 0, 0, 0);
      endDate = new Date(customEnd.getTime() + IST_OFFSET_MS);
      endDate.setUTCHours(23, 59, 59, 999);
      break;
      
    default:
      startDate = new Date(istNow);
      startDate.setUTCHours(0, 0, 0, 0);
  }
  
  // Convert back to UTC by subtracting offset
  return {
    startDate: new Date(startDate.getTime() - IST_OFFSET_MS).toISOString(),
    endDate: new Date(endDate.getTime() - IST_OFFSET_MS).toISOString(),
    startDateString: formatDateForDB(new Date(startDate.getTime() - IST_OFFSET_MS)),
    endDateString: formatDateForDB(new Date(endDate.getTime() - IST_OFFSET_MS))
  };
};

/**
 * Check if date is today in IST
 */
export const isToday = (date: Date | string): boolean => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const todayStr = getTodayDateString();
  const dateStr = formatDateForDB(d);
  return todayStr === dateStr;
};

/**
 * Get days ago in IST
 */
export const getDaysAgo = (days: number): string => {
  const now = new Date();
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  
  istNow.setUTCDate(istNow.getUTCDate() - days);
  istNow.setUTCHours(0, 0, 0, 0);
  
  // Convert back to UTC
  return new Date(istNow.getTime() - IST_OFFSET_MS).toISOString();
};

/**
 * Format duration in seconds to readable format
 */
export const formatDuration = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
};

/**
 * Format duration in seconds to HH:MM:SS
 */
export const formatDurationHHMMSS = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
};

/**
 * Get time ago string (e.g., "5 minutes ago")
 */
export const getTimeAgo = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  
  const seconds = Math.floor((now.getTime() - d.getTime()) / 1000);
  
  if (seconds < 60) {
    return `${seconds} second${seconds !== 1 ? 's' : ''} ago`;
  }
  
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  }
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  }
  
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} day${days !== 1 ? 's' : ''} ago`;
  }
  
  const weeks = Math.floor(days / 7);
  if (weeks < 4) {
    return `${weeks} week${weeks !== 1 ? 's' : ''} ago`;
  }
  
  const months = Math.floor(days / 30);
  return `${months} month${months !== 1 ? 's' : ''} ago`;
};

/**
 * Parse date from various formats to Date object
 */
export const parseDate = (dateString: string): Date => {
  // Handle various date formats
  const date = new Date(dateString);
  
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date string: ${dateString}`);
  }
  
  return date;
};

/**
 * Get current IST time as readable string
 */
export const getCurrentISTTime = (): string => {
  return new Date().toLocaleString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour12: true,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

/**
 * Add days to a date
 */
export const addDays = (date: Date | string, days: number): Date => {
  const d = typeof date === 'string' ? new Date(date) : new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

/**
 * Subtract days from a date
 */
export const subtractDays = (date: Date | string, days: number): Date => {
  return addDays(date, -days);
};

/**
 * Check if date1 is before date2
 */
export const isBefore = (date1: Date | string, date2: Date | string): boolean => {
  const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
  const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
  return d1.getTime() < d2.getTime();
};

/**
 * Check if date1 is after date2
 */
export const isAfter = (date1: Date | string, date2: Date | string): boolean => {
  const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
  const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
  return d1.getTime() > d2.getTime();
};

/**
 * Get month name from date
 */
export const getMonthName = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    month: 'long'
  });
};

/**
 * Get day of week from date
 */
export const getDayOfWeek = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'long'
  });
};


 * Configured for Indian Standard Time (IST - UTC+5:30)
 */

// Indian Standard Time timezone
export const IST_TIMEZONE = 'Asia/Kolkata';
export const IST_OFFSET_MINUTES = 330; // +5:30 hours = 330 minutes

/**
 * Get current date/time in IST
 */
export const now = (): Date => {
  return new Date();
};

/**
 * Get today's date at 00:00:00 in IST
 */
export const getTodayIST = (): Date => {
  const now = new Date();
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  
  // Get current time in IST
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  
  // Set to midnight IST
  istNow.setUTCHours(0, 0, 0, 0);
  
  // Convert back to UTC for return
  return new Date(istNow.getTime() - IST_OFFSET_MS);
};

/**
 * Get date string in YYYY-MM-DD format for IST
 */
export const getTodayDateString = (): string => {
  const today = getTodayIST();
  return formatDateForDB(today);
};

/**
 * Format date for database (YYYY-MM-DD)
 */
export const formatDateForDB = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  
  // Get IST offset in milliseconds (5 hours 30 minutes)
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  
  // Adjust date to IST
  const istTime = d.getTime() + IST_OFFSET_MS;
  const istDate = new Date(istTime);
  
  // Extract date components using UTC methods (since we already adjusted for IST)
  const year = istDate.getUTCFullYear();
  const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(istDate.getUTCDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

/**
 * Format datetime for database (ISO string in UTC, but created from IST time)
 */
export const formatDateTimeForDB = (date?: Date | string): string => {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  return d.toISOString();
};

/**
 * Get start of day in IST (as ISO string for DB queries)
 */
export const getStartOfDayIST = (date?: Date | string): string => {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  
  // Get date in YYYY-MM-DD format for IST
  const dateStr = formatDateForDB(d);
  
  // Create date at midnight IST, then convert back to UTC for ISO string
  const [year, month, day] = dateStr.split('-').map(Number);
  const istMidnight = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  
  // Subtract IST offset to get UTC equivalent
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(istMidnight.getTime() - IST_OFFSET_MS).toISOString();
};

/**
 * Get end of day in IST (as ISO string for DB queries)
 */
export const getEndOfDayIST = (date?: Date | string): string => {
  const d = date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
  
  // Get date in YYYY-MM-DD format for IST
  const dateStr = formatDateForDB(d);
  
  // Create date at 23:59:59.999 IST, then convert back to UTC for ISO string
  const [year, month, day] = dateStr.split('-').map(Number);
  const istEndOfDay = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  
  // Subtract IST offset to get UTC equivalent
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  return new Date(istEndOfDay.getTime() - IST_OFFSET_MS).toISOString();
};

/**
 * Get start of today in IST
 */
export const getTodayStartIST = (): string => {
  return getStartOfDayIST();
};

/**
 * Get end of today in IST
 */
export const getTodayEndIST = (): string => {
  return getEndOfDayIST();
};

/**
 * Format date for display (DD MMM YYYY) in IST
 */
export const formatDateForDisplay = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

/**
 * Format datetime for display (DD MMM YYYY, HH:MM AM/PM) in IST
 */
export const formatDateTimeForDisplay = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Format time for display (HH:MM AM/PM) in IST
 */
export const formatTimeForDisplay = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Get date range for queries (start and end in IST)
 */
export const getDateRange = (period: 'today' | 'week' | 'month' | 'custom', customStart?: Date, customEnd?: Date) => {
  const now = new Date();
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  
  let startDate: Date;
  let endDate: Date = new Date(istNow);
  endDate.setUTCHours(23, 59, 59, 999);
  
  switch (period) {
    case 'today':
      startDate = new Date(istNow);
      startDate.setUTCHours(0, 0, 0, 0);
      break;
      
    case 'week':
      startDate = new Date(istNow);
      startDate.setUTCDate(istNow.getUTCDate() - 6);
      startDate.setUTCHours(0, 0, 0, 0);
      break;
      
    case 'month':
      startDate = new Date(istNow);
      startDate.setUTCDate(istNow.getUTCDate() - 29);
      startDate.setUTCHours(0, 0, 0, 0);
      break;
      
    case 'custom':
      if (!customStart || !customEnd) {
        throw new Error('Custom date range requires start and end dates');
      }
      startDate = new Date(customStart.getTime() + IST_OFFSET_MS);
      startDate.setUTCHours(0, 0, 0, 0);
      endDate = new Date(customEnd.getTime() + IST_OFFSET_MS);
      endDate.setUTCHours(23, 59, 59, 999);
      break;
      
    default:
      startDate = new Date(istNow);
      startDate.setUTCHours(0, 0, 0, 0);
  }
  
  // Convert back to UTC by subtracting offset
  return {
    startDate: new Date(startDate.getTime() - IST_OFFSET_MS).toISOString(),
    endDate: new Date(endDate.getTime() - IST_OFFSET_MS).toISOString(),
    startDateString: formatDateForDB(new Date(startDate.getTime() - IST_OFFSET_MS)),
    endDateString: formatDateForDB(new Date(endDate.getTime() - IST_OFFSET_MS))
  };
};

/**
 * Check if date is today in IST
 */
export const isToday = (date: Date | string): boolean => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const todayStr = getTodayDateString();
  const dateStr = formatDateForDB(d);
  return todayStr === dateStr;
};

/**
 * Get days ago in IST
 */
export const getDaysAgo = (days: number): string => {
  const now = new Date();
  const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  
  istNow.setUTCDate(istNow.getUTCDate() - days);
  istNow.setUTCHours(0, 0, 0, 0);
  
  // Convert back to UTC
  return new Date(istNow.getTime() - IST_OFFSET_MS).toISOString();
};

/**
 * Format duration in seconds to readable format
 */
export const formatDuration = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
};

/**
 * Format duration in seconds to HH:MM:SS
 */
export const formatDurationHHMMSS = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
};

/**
 * Get time ago string (e.g., "5 minutes ago")
 */
export const getTimeAgo = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  
  const seconds = Math.floor((now.getTime() - d.getTime()) / 1000);
  
  if (seconds < 60) {
    return `${seconds} second${seconds !== 1 ? 's' : ''} ago`;
  }
  
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  }
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  }
  
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} day${days !== 1 ? 's' : ''} ago`;
  }
  
  const weeks = Math.floor(days / 7);
  if (weeks < 4) {
    return `${weeks} week${weeks !== 1 ? 's' : ''} ago`;
  }
  
  const months = Math.floor(days / 30);
  return `${months} month${months !== 1 ? 's' : ''} ago`;
};

/**
 * Parse date from various formats to Date object
 */
export const parseDate = (dateString: string): Date => {
  // Handle various date formats
  const date = new Date(dateString);
  
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date string: ${dateString}`);
  }
  
  return date;
};

/**
 * Get current IST time as readable string
 */
export const getCurrentISTTime = (): string => {
  return new Date().toLocaleString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour12: true,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

/**
 * Add days to a date
 */
export const addDays = (date: Date | string, days: number): Date => {
  const d = typeof date === 'string' ? new Date(date) : new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

/**
 * Subtract days from a date
 */
export const subtractDays = (date: Date | string, days: number): Date => {
  return addDays(date, -days);
};

/**
 * Check if date1 is before date2
 */
export const isBefore = (date1: Date | string, date2: Date | string): boolean => {
  const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
  const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
  return d1.getTime() < d2.getTime();
};

/**
 * Check if date1 is after date2
 */
export const isAfter = (date1: Date | string, date2: Date | string): boolean => {
  const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
  const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
  return d1.getTime() > d2.getTime();
};

/**
 * Get month name from date
 */
export const getMonthName = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    month: 'long'
  });
};

/**
 * Get day of week from date
 */
export const getDayOfWeek = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'long'
  });
};


export const formatDuration = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}m ${secs}s`;
};

export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const isToday = date.toDateString() === today.toDateString();
  const isTomorrow = date.toDateString() === tomorrow.toDateString();
  
  if (isToday) return 'Today';
  if (isTomorrow) return 'Tomorrow';
  
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
};

export const getStatusColor = (status: string): string => {
  switch (status) {
    case 'new':
      return '#3B82F6';
    case 'contacted':
      return '#F59E0B';
    case 'interested':
      return '#A855F7';
    case 'joined':
      return '#10B981';
    case 'hot_lead':
      return '#EF4444';
    case 'callback':
      return '#F97316';
    case 'not_interested':
      return '#6B7280';
    default:
      return '#9CA3AF';
  }
};

export const getStatusLabel = (status: string): string => {
  switch (status) {
    case 'new':
      return 'New';
    case 'contacted':
      return 'Contacted';
    case 'interested':
      return 'Interested';
    case 'joined':
      return 'Joined';
    case 'hot_lead':
      return 'Hot Lead';
    case 'callback':
      return 'Callback';
    case 'not_interested':
      return 'Not Interested';
    default:
      return status;
  }
};
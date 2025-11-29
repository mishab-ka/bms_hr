export type UserRole = "hr_manager" | "hr_staff" | "admin";

export interface User {
  id: string;
  driver_id: string;
  phone_number: string;
  email_id: string;
  name: string | null;
  role: string;
  designation?: string | null;
  salary?: number | null;
  profile_photo?: string | null;
  is_driver?: boolean;
  joining_date: string;
}

export type LeadStatus = 
  | "new" 
  | "contacted" 
  | "hot_lead" 
  | "callback" 
  | "joined" 
  | "not_interested"
  | "no_response";

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  status: LeadStatus;
  assigned_staff_user_id: string;
  joining_date?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface CallTracking {
  id: string;
  lead_id: string;
  staff_user_id: string;
  call_duration: number;
  status: LeadStatus;
  called_date: string;
  notes?: string;
  created_at: string;
}

export interface DayStats {
  totalLeads: number;
  todayCalls: number;
  weekCalls: number;
  avgDuration: number;
  successRate: number;
}

export type TabName = "overview" | "leads" | "analytics" | "calendar";
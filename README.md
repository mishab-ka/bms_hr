# HR Portal Mobile App

A mobile HR Portal built with React Native (Expo) and Supabase.

## ✅ **Status: FULLY FUNCTIONAL**

All screens have been converted to Supabase and are fully operational!

## 🎯 Status

All screens are now fully converted to Supabase! 🎉

1. ✅ **App.tsx** - Supabase auth with role checking
2. ✅ **SignInScreen.tsx** - Email/password authentication with role validation
3. ✅ **OverviewScreen.tsx** - Live stats from Supabase
4. ✅ **LeadsScreen.tsx** - Search & filter with Supabase queries
5. ✅ **AnalyticsScreen.tsx** - Performance metrics from Supabase
6. ✅ **CalendarScreen.tsx** - Date filtering with Supabase queries

## 🎯 Features

- **Role-Based Access Control** - Only allows `hr_staff`, `hr_manager`, and `admin` roles
- **Overview Dashboard** - Real-time stats, quick actions, and weekly analytics
- **Leads Management** - Search, filter, and view assigned leads
- **Performance Analytics** - Detailed performance metrics and insights
- **Calendar** - View upcoming joining dates with date filters
- **Supabase Integration** - All data synced with your existing database

## 🚀 All Features Working

✅ **Authentication** - Email/password sign-in with role checking  
✅ **Overview Screen** - Live stats from hr_leads and hr_call_tracking  
✅ **Leads Screen** - Search, filter by status, real-time data  
✅ **Analytics Screen** - Performance metrics, progress tracking  
✅ **Calendar Screen** - Filter by today, tomorrow, week, month  
✅ **Sign Out** - Secure session management  

## 📊 Database Tables Used

Your app queries these Supabase tables:

1. **`users`** - User authentication and roles
   - Required columns: `id`, `driver_id`, `email_id`, `phone_number`, `name`, `role`

2. **`hr_leads`** - Lead management
   - Required columns: `id`, `name`, `phone`, `email`, `status`, `assigned_staff_user_id`, `joining_date`, `notes`

3. **`hr_call_tracking`** - Call performance tracking
   - Required columns: `id`, `staff_user_id`, `call_duration`, `status`, `called_date`

## 🔐 Access Control

The app checks the user's role on sign-in:
- ✅ `hr_staff` - Full access
- ✅ `hr_manager` - Full access
- ✅ `admin` - Full access
- ❌ Any other role - Access denied

## 🎨 Screens

All screens are now fully functional with Supabase!

### 1. **Sign In Screen**
- Email/password authentication
- Role validation
- Beautiful gradient design

### 2. **Overview Screen**
- Today's call goals
- Stats grid (Total Leads, Weekly Calls, Avg Duration, Success Rate)
- Quick action buttons
- Weekly analytics with progress bar

### 3. **Leads Screen**
- Search by name or phone
- Filter by status (All, New, Hot Lead, Joined)
- Beautiful lead cards with status badges
- Real-time data from hr_leads table

### 4. **Analytics Screen**
- Weekly performance hero card
- Detailed stats grid
- Progress tracking with gradient bars
- Key insights section

### 5. **Calendar Screen**
- Date-based filtering (Today, Tomorrow, This Week, This Month)
- Event cards with lead details
- Chronological ordering of joining dates

## 📝 Lead Status Types

The app supports these lead statuses:

- `new` - New lead, not yet contacted
- `contacted` - Initial contact made
- `hot_lead` - Strong interest shown
- `callback` - Scheduled for callback
- `joined` - Successfully joined
- `not_interested` - Not interested
- `no_response` - No response received

## 🎨 Design System

The app uses a comprehensive theme with:

- **Primary Color**: Purple (`#7C3AED`)
- **Status Colors**: Green (success), Red (error), Orange (warning), Blue (info)
- **Gradients**: Purple-Blue, Green-Emerald, Orange-Red
- **Typography**: Clear hierarchy with descriptive font sizes
- **Spacing**: Consistent 4px-based spacing system

## 📊 Metrics Calculated

### Success Rate
Percentage of calls that resulted in:
- Joined
- Hot lead  
- Callback scheduled

### Average Duration
Average call duration (in seconds) across all calls in the past week

### Weekly Calls
Total number of calls made in the past 7 days

### Today's Calls
Number of calls made today

## 🔒 Security

- All database queries use Row Level Security (RLS)
- Users can only access their own assigned leads
- Authentication state managed with Supabase Auth
- Automatic sign-out for users without hr_staff role

## 🏗️ Project Structure

```
├── App.tsx                       # Main app entry with auth routing
├── screens/
│   ├── SignInScreen.tsx         # Login screen with role validation
│   ├── HomeScreen.tsx           # Wrapper for dashboard
│   ├── HRDashboardScreen.tsx   # Main dashboard with bottom tabs
│   ├── OverviewScreen.tsx      # Overview/stats screen
│   ├── LeadsScreen.tsx         # Leads management (to be updated)
│   ├── AnalyticsScreen.tsx     # Analytics (to be updated)
│   └── CalendarScreen.tsx      # Calendar view (to be updated)
├── lib/
│   ├── supabase.ts             # Supabase client configuration
│   ├── theme.ts                 # Design system theme
│   └── utils.ts                 # Utility functions
└── types/
    └── index.ts                 # TypeScript types
```

## 🎯 Next Steps

To complete the app, update these screens to use Supabase:
1. ✅ **App.tsx** - Supabase auth ✓
2. ✅ **SignInScreen.tsx** - Role validation ✓
3. ✅ **OverviewScreen.tsx** - Supabase queries ✓
4. ⏳ **LeadsScreen.tsx** - Update to use Supabase
5. ⏳ **AnalyticsScreen.tsx** - Update to use Supabase
6. ⏳ **CalendarScreen.tsx** - Update to use Supabase

## 📞 Support

For issues or questions about the app, please contact your HR administrator.

---

**Built with React Native, Expo, TypeScript, and Supabase** 🚀
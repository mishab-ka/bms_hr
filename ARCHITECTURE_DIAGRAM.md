# 🏗️ MyLeads Professional UI - Architecture Diagram

## 📐 Component Hierarchy

```
┌─────────────────────────────────────────────────────────────┐
│                     App.tsx                                 │
│                  (Main Container)                           │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ├─── StaffNavigator.tsx
                         │    (Bottom Tab Navigation)
                         │         │
                         │         ├─── StaffDashboardScreen
                         │         ├─── MyLeadsScreen ◄── WE REDESIGNED THIS
                         │         ├─── PerformanceScreen
                         │         └─── ProfileScreen
                         │
                         └─── ManagerNavigator.tsx
                              (Bottom Tab Navigation)
                                   │
                                   ├─── ManagerDashboardScreen
                                   ├─── StaffManagementScreen
                                   ├─── TeamAnalyticsScreen
                                   └─── ProfileScreen
```

---

## 🎯 MyLeadsScreen Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    MyLeadsScreen.tsx                         │
│                 (Main Container Component)                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  SafeAreaView (edges: ['top'])                      │    │
│  │  ├─ Gradient Header                                 │    │
│  │  │  ├─ Title: "My Leads"                           │    │
│  │  │  ├─ Subtitle: "X leads total"                   │    │
│  │  │  └─ Filter Button (with badge indicator)        │    │
│  │  │                                                  │    │
│  │  ├─ Search Container                                │    │
│  │  │  ├─ Search Input (with icon)                    │    │
│  │  │  └─ Active Filter Chip (if filter selected)     │    │
│  │  │                                                  │    │
│  │  ├─ FlatList                                        │    │
│  │  │  ├─ LeadCard (Item 1) ◄── Component             │    │
│  │  │  ├─ LeadCard (Item 2) ◄── Component             │    │
│  │  │  ├─ LeadCard (Item 3) ◄── Component             │    │
│  │  │  └─ ...                                          │    │
│  │  │                                                  │    │
│  │  └─ Modals                                          │    │
│  │     ├─ CallTrackingModal ◄── Component             │    │
│  │     └─ Filter Modal (inline)                        │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## 🎴 LeadCard Component

```
┌──────────────────────────────────────────────────────────────┐
│                      LeadCard.tsx                            │
│                  (Individual Lead Display)                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  TouchableOpacity (Card Container)                  │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  Lead Info Section                         │     │    │
│  │  │  ├─ LinearGradient Avatar                  │     │    │
│  │  │  │  └─ Initials Text (e.g., "JD")          │     │    │
│  │  │  │                                          │     │    │
│  │  │  ├─ Info Container                          │     │    │
│  │  │  │  ├─ Name (Bold)                         │     │    │
│  │  │  │  ├─ Phone (with icon)                   │     │    │
│  │  │  │  └─ Source (with icon)                  │     │    │
│  │  │  │                                          │     │    │
│  │  │  └─ Status Badge                            │     │    │
│  │  │     ├─ Colored Background                  │     │    │
│  │  │     ├─ Status Dot                          │     │    │
│  │  │     └─ Status Text                         │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  Callback Container (if callback_date)     │     │    │
│  │  │  ├─ Calendar Icon                          │     │    │
│  │  │  └─ Callback Date Text                     │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  Action Buttons                            │     │    │
│  │  │  ├─ Call Button                            │     │    │
│  │  │  │  ├─ Call Icon                           │     │    │
│  │  │  │  └─ "Call" Text                         │     │    │
│  │  │  │                                          │     │    │
│  │  │  └─ WhatsApp Button                        │     │    │
│  │  │     ├─ WhatsApp Logo Icon                  │     │    │
│  │  │     └─ "WhatsApp" Text                     │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## 📝 CallTrackingModal Component

```
┌──────────────────────────────────────────────────────────────┐
│                 CallTrackingModal.tsx                        │
│              (Full Screen Modal Component)                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Modal Container                                    │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  LinearGradient Header                     │     │    │
│  │  │  ├─ Close Button (X icon)                  │     │    │
│  │  │  ├─ Title: "Call Tracking"                 │     │    │
│  │  │  └─ Placeholder (spacing)                  │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  ScrollView Content                        │     │    │
│  │  │                                             │     │    │
│  │  │  ┌──────────────────────────────────────┐  │     │    │
│  │  │  │  Call Section Card                   │  │     │    │
│  │  │  │  ├─ Call Header                      │  │     │    │
│  │  │  │  │  ├─ Call Icon                     │  │     │    │
│  │  │  │  │  └─ "Active Call" Text            │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Before Call:                     │  │     │    │
│  │  │  │  │  └─ "Start Call Now" Button       │  │     │    │
│  │  │  │  │     (LinearGradient - Green)      │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  └─ During Call:                     │  │     │    │
│  │  │  │     ├─ TimerDisplay Component        │  │     │    │
│  │  │  │     └─ Pause/Resume Button           │  │     │    │
│  │  │  └──────────────────────────────────────┘  │     │    │
│  │  │                                             │     │    │
│  │  │  ┌──────────────────────────────────────┐  │     │    │
│  │  │  │  Form Section Card                   │  │     │    │
│  │  │  │  ├─ Section Title                    │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Name Input                       │  │     │    │
│  │  │  │  │  ├─ Person Icon + Label           │  │     │    │
│  │  │  │  │  └─ TextInput                     │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Phone Input                      │  │     │    │
│  │  │  │  │  ├─ Call Icon + Label             │  │     │    │
│  │  │  │  │  └─ TextInput                     │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Status Selection                 │  │     │    │
│  │  │  │  │  ├─ Flag Icon + Label             │  │     │    │
│  │  │  │  │  └─ Chip Buttons (hot_lead, etc)  │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Source Selection                 │  │     │    │
│  │  │  │  │  ├─ Source Icon + Label           │  │     │    │
│  │  │  │  │  └─ Chip Buttons (whatsapp, etc)  │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Callback Date                    │  │     │    │
│  │  │  │  │  ├─ Calendar Icon + Label         │  │     │    │
│  │  │  │  │  ├─ Date Button                   │  │     │    │
│  │  │  │  │  │  └─ Opens DateTimePicker       │  │     │    │
│  │  │  │  │  └─ Clear Button                  │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  ├─ Joining Date                     │  │     │    │
│  │  │  │  │  ├─ Checkmark Icon + Label        │  │     │    │
│  │  │  │  │  ├─ Date Button                   │  │     │    │
│  │  │  │  │  │  └─ Opens DateTimePicker       │  │     │    │
│  │  │  │  │  └─ Clear Button                  │  │     │    │
│  │  │  │  │                                    │  │     │    │
│  │  │  │  └─ Notes Input                      │  │     │    │
│  │  │  │     ├─ Note Icon + Label             │  │     │    │
│  │  │  │     └─ TextInput (multiline)         │  │     │    │
│  │  │  └──────────────────────────────────────┘  │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  Footer                                    │     │    │
│  │  │  └─ Save Button                            │     │    │
│  │  │     └─ LinearGradient (Purple)             │     │    │
│  │  │        ├─ Checkmark Icon                   │     │    │
│  │  │        └─ "Save Call" Text                 │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  │                                                      │    │
│  │  ┌────────────────────────────────────────────┐     │    │
│  │  │  DateTimePicker (when visible)             │     │    │
│  │  │  ├─ Callback Date Picker                   │     │    │
│  │  │  └─ Joining Date Picker                    │     │    │
│  │  └────────────────────────────────────────────┘     │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## 🔄 Data Flow Diagram

```
┌────────────────────────────────────────────────────────────────┐
│                        User Actions                            │
└────────────────────┬───────────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
        ▼            ▼            ▼
   
 [Search]      [Filter]      [Tap Lead]
    │             │              │
    │             │              │
    ▼             ▼              ▼
    
filterLeads() filterLeads() handleLeadPress()
    │             │              │
    │             │              │
    ▼             ▼              ▼
    
Update        Update      Open CallTrackingModal
filteredLeads filteredLeads      │
    │             │              │
    │             │              ▼
    │             │         
    │             │         User taps "Start Call Now"
    │             │              │
    │             │              ▼
    │             │         
    │             │         Linking.openURL(`tel:${phone}`)
    │             │              │
    │             │              ├─ Opens Phone Dialer
    │             │              └─ Starts Timer
    │             │
    ▼             ▼              ▼
    
        Re-render FlatList     User fills form
             │                      │
             │                      ▼
             │                 
             │                 User selects dates
             │                      │
             │                      ├─ DateTimePicker (Callback)
             │                      └─ DateTimePicker (Joining)
             │                           │
             │                           ▼
             │                      
             │                      User taps "Save"
             │                           │
             │                           ▼
             │                      
             │                  staffAPI.saveCallTracking()
             │                           │
             │                           ├─ Save to Supabase
             │                           └─ Auto-save call date
             │                                │
             └───────────────────────────────┼─ Success
                                             │
                                             ▼
                                        
                                        onSave()
                                             │
                                             ├─ Close modal
                                             └─ Refresh leads list
                                                  │
                                                  ▼
                                             loadLeads()
```

---

## 🎨 State Management

### MyLeadsScreen State:
```javascript
const [leads, setLeads] = useState<any[]>([]);               // All leads from API
const [filteredLeads, setFilteredLeads] = useState<any[]>([]); // Filtered/searched leads
const [search, setSearch] = useState('');                     // Search query
const [statusFilter, setStatusFilter] = useState('');         // Active filter
const [loading, setLoading] = useState(true);                 // Loading state
const [refreshing, setRefreshing] = useState(false);          // Pull-to-refresh
const [selectedLead, setSelectedLead] = useState<any>(null);  // Lead for modal
const [showCallModal, setShowCallModal] = useState(false);    // Modal visibility
const [showFilterModal, setShowFilterModal] = useState(false); // Filter modal
```

### CallTrackingModal State:
```javascript
const [name, setName] = useState("");                         // Lead name
const [phone, setPhone] = useState("");                       // Lead phone
const [status, setStatus] = useState("");                     // Lead status
const [source, setSource] = useState("");                     // Lead source
const [notes, setNotes] = useState("");                       // Call notes
const [callbackDate, setCallbackDate] = useState<Date | null>(null);  // Callback
const [joiningDate, setJoiningDate] = useState<Date | null>(null);    // Joining
const [showCallbackPicker, setShowCallbackPicker] = useState(false);  // Picker
const [showJoiningPicker, setShowJoiningPicker] = useState(false);    // Picker
const [statuses, setStatuses] = useState<any[]>([]);          // Available statuses
const [startTime] = useState(new Date());                     // Call start time
const [isPaused, setIsPaused] = useState(true);               // Timer paused
const [isCallActive, setIsCallActive] = useState(false);      // Call active
const [loading, setLoading] = useState(false);                // Save loading
```

---

## 📦 Dependencies Tree

```
MyLeadsScreen
  ├─ react
  ├─ react-native
  │  ├─ View
  │  ├─ Text
  │  ├─ StyleSheet
  │  ├─ FlatList
  │  ├─ TextInput
  │  ├─ TouchableOpacity
  │  ├─ RefreshControl
  │  ├─ Alert
  │  └─ Modal
  │
  ├─ react-native-safe-area-context
  │  └─ SafeAreaView
  │
  ├─ @expo/vector-icons
  │  ├─ Ionicons
  │  └─ MaterialCommunityIcons
  │
  ├─ expo-linear-gradient
  │  └─ LinearGradient
  │
  ├─ ./lib/colors
  │  ├─ colors
  │  └─ spacing
  │
  ├─ ./components/LeadCard
  │  └─ LeadCard
  │
  ├─ ./api/hrService
  │  └─ staffAPI
  │
  └─ ./components/CallTrackingModal
     └─ CallTrackingModal

LeadCard
  ├─ react-native (View, Text, StyleSheet, TouchableOpacity, Linking)
  ├─ @expo/vector-icons (Ionicons, MaterialCommunityIcons)
  ├─ expo-linear-gradient (LinearGradient)
  └─ ./lib/colors (colors, spacing)

CallTrackingModal
  ├─ react-native (Modal, ScrollView, TextInput, Platform, etc.)
  ├─ @react-native-community/datetimepicker (DateTimePicker)
  ├─ @expo/vector-icons (Ionicons, MaterialCommunityIcons)
  ├─ expo-linear-gradient (LinearGradient)
  ├─ ./components/TimerDisplay (TimerDisplay)
  └─ ./api/hrService (staffAPI)
```

---

## 🎯 Event Flow Chart

```
┌─────────────────────────────────────────────────────────────┐
│                      User Opens MyLeads                     │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │   useEffect runs     │
              │   loadLeads()        │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  staffAPI.getMyLeads │
              │  (Fetch from DB)     │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  setLeads(data)      │
              │  setFilteredLeads    │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  FlatList Renders    │
              │  LeadCards           │
              └──────────┬───────────┘
                         │
      ┌──────────────────┼──────────────────┐
      │                  │                  │
      ▼                  ▼                  ▼
      
[User Searches]  [User Filters]  [User Taps Lead]
      │                  │                  │
      ▼                  ▼                  ▼
      
filterLeads()    setStatusFilter() handleLeadPress()
      │                  │                  │
      ▼                  ▼                  ▼
      
Re-render         Re-render        Open CallTrackingModal
FlatList         FlatList                  │
                                          ▼
                                   User taps "Start Call"
                                          │
                                          ▼
                                   Phone Dialer Opens
                                   + Timer Starts
                                          │
                                          ▼
                                   User Makes Call
                                          │
                                          ▼
                                   User Fills Form
                                   + Selects Dates
                                          │
                                          ▼
                                   User Taps "Save"
                                          │
                                          ▼
                                   staffAPI.saveCallTracking()
                                          │
                                          ▼
                                   Save to Supabase DB
                                          │
                                          ▼
                                   Success → onSave()
                                          │
                                          ▼
                                   Close Modal
                                   + Refresh List
```

---

## 📁 File Structure

```
BMS-HR/
├── components/
│   ├── LeadCard.tsx ✨ (REDESIGNED)
│   ├── CallTrackingModal.tsx ✨ (REDESIGNED)
│   ├── TimerDisplay.tsx
│   └── StatCard.tsx
│
├── screens/
│   ├── staff/
│   │   ├── MyLeadsScreen.tsx ✨ (REDESIGNED)
│   │   ├── StaffDashboardScreen.tsx ✨ (Previously redesigned)
│   │   ├── PerformanceScreen.tsx
│   │   └── ProfileScreen.tsx
│   │
│   └── manager/
│       ├── ManagerDashboardScreen.tsx
│       ├── StaffManagementScreen.tsx
│       └── TeamAnalyticsScreen.tsx
│
├── navigation/
│   ├── StaffNavigator.tsx ✨ (Updated with icons)
│   └── ManagerNavigator.tsx ✨ (Updated with icons)
│
├── api/
│   └── hrService.ts (Supabase API calls)
│
├── lib/
│   ├── colors.ts
│   ├── theme.ts
│   ├── supabase.ts
│   └── utils.ts
│
└── Documentation/
    ├── PROFESSIONAL_UI_REDESIGN_SUMMARY.md
    ├── BEFORE_AFTER_COMPARISON.md
    ├── QUICK_REFERENCE_GUIDE.md
    ├── IMPLEMENTATION_COMPLETE.md
    └── ARCHITECTURE_DIAGRAM.md (this file)
```

---

## 🎨 Design System Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Design System                        │
├────────────────────────────────────────────────────────┤
│                                                        │
│  Color Palette                                         │
│  ├─ Primary: #667eea → #764ba2 (Purple Gradient)      │
│  ├─ Success: #11998e → #38ef7d (Green Gradient)       │
│  ├─ Warning: #ffa726                                   │
│  ├─ Danger: #ef5350                                    │
│  └─ WhatsApp: #25D366                                  │
│                                                        │
│  Typography                                            │
│  ├─ Headers: 28px, Bold                                │
│  ├─ Titles: 22px, Bold                                 │
│  ├─ Body: 16px, Medium                                 │
│  └─ Caption: 13-14px, Regular                          │
│                                                        │
│  Spacing (from lib/colors.ts)                          │
│  ├─ xs: 4px                                            │
│  ├─ sm: 8px                                            │
│  ├─ md: 16px                                           │
│  ├─ lg: 24px                                           │
│  └─ xl: 32px                                           │
│                                                        │
│  Components                                            │
│  ├─ Cards: 16px border-radius, shadows                 │
│  ├─ Buttons: 12px border-radius, gradients             │
│  ├─ Inputs: 12px border-radius, borders                │
│  └─ Badges: 20px border-radius, colored                │
│                                                        │
│  Icons (Vector)                                        │
│  ├─ Ionicons                                           │
│  └─ MaterialCommunityIcons                             │
│                                                        │
└────────────────────────────────────────────────────────┘
```

---

## 🚀 Performance Considerations

```
Optimization Strategies:
├─ FlatList
│  ├─ keyExtractor: Unique keys for each item
│  ├─ renderItem: Memoized rendering
│  └─ contentContainerStyle: Proper styling
│
├─ Search/Filter
│  ├─ useEffect: Automatic filtering
│  ├─ Debouncing: Could be added for large lists
│  └─ In-memory filtering: Fast operations
│
├─ Modals
│  ├─ Lazy rendering: Only when visible
│  └─ Proper cleanup: onClose handlers
│
└─ Images
   └─ LinearGradient: Optimized gradients
```

---

## 🔒 Security & Data Flow

```
User Input → Validation → API Call → Supabase
                                         │
                                         ├─ Row Level Security (RLS)
                                         ├─ Foreign Key Constraints
                                         └─ Data Validation
                                              │
                                              ▼
                                         Database
                                              │
                                              ▼
                                         Response
                                              │
                                              ▼
                                         Update UI
```

---

**This architecture supports:**
- ✅ Scalability
- ✅ Maintainability
- ✅ Performance
- ✅ User Experience
- ✅ Code Reusability

---

**Architecture Status:** ✅ **Production-Ready**


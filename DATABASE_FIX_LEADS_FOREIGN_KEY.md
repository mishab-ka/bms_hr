# 🔧 Database Fix - HR Leads Foreign Key Issue

## ❌ **Error Resolved**

```
Error: "Could not find a relationship between 'hr_leads' and 'users' 
       using the hint 'assigned_staff_user_id' in the schema cache"
Code: PGRST200
```

---

## 🎯 **Problem**

The mobile app was trying to perform JOIN operations between `hr_leads` and `users` tables using the `assigned_staff_user_id` column, but the foreign key relationship doesn't exist in the database.

### **Original Code (Mobile App):**
```typescript
// ❌ BROKEN - Attempted JOIN without foreign key
const { data, error } = await supabase
  .from("hr_leads")
  .select(`
    *,
    assigned_staff:users!assigned_staff_user_id(id, name)
  `)
  .order("created_at", { ascending: false });
```

### **Web App Pattern:**
```typescript
// ✅ WORKING - Separate queries, no JOIN
const { data, error } = await supabase
  .from("hr_leads")
  .select("*")
  .order("created_at", { ascending: false });

// Then fetch users separately
const { data: users } = await supabase
  .from("users")
  .select("id, name, email_id")
  .in("role", ["hr_staff", "hr_manager"]);
```

---

## ✅ **Solution Applied**

Updated the mobile app to match the web app pattern by:
1. Removing JOINs from queries
2. Fetching staff users separately
3. Looking up staff names by ID in the UI

---

## 📁 **Files Modified**

### **1. `/api/hrService.ts`**

#### **A. getAllLeads() Function**

**Before:**
```typescript
getAllLeads: async (filters: any = {}) => {
  let query = supabase
    .from("hr_leads")
    .select(`
      *,
      assigned_staff:users!assigned_staff_user_id(id, name)
    `)
    .order("created_at", { ascending: false });
  // ... rest of code
}
```

**After:**
```typescript
getAllLeads: async (filters: any = {}) => {
  let query = supabase
    .from("hr_leads")
    .select("*")  // ✅ No JOIN
    .order("created_at", { ascending: false });
  // ... rest of code
  return data || [];
}
```

**Changes:**
- ✅ Removed JOIN with users table
- ✅ Added fallback to empty array
- ✅ Simpler, more reliable query

#### **B. getJoiningCalendar() Function**

**Before:**
```typescript
getJoiningCalendar: async (startDate: string, endDate: string) => {
  const { data, error } = await supabase
    .from("hr_leads")
    .select(`
      *,
      assigned_staff:users!assigned_staff_user_id(name)
    `)
    .not("joining_date", "is", null)
    // ... rest
}
```

**After:**
```typescript
getJoiningCalendar: async (startDate: string, endDate: string) => {
  const { data, error } = await supabase
    .from("hr_leads")
    .select("*")  // ✅ No JOIN
    .not("joining_date", "is", null)
    // ... rest
  return data || [];
}
```

**Changes:**
- ✅ Removed JOIN with users table
- ✅ Added fallback to empty array

---

### **2. `/screens/manager/StaffManagementScreen.tsx`**

#### **A. Added State for Staff Users**

**Added:**
```typescript
const [staffUsers, setStaffUsers] = useState<any[]>([]);
```

**Purpose:** Store staff users separately for lookup

#### **B. Updated loadLeads() Function**

**Before:**
```typescript
const loadLeads = async () => {
  try {
    const data = await managerAPI.getAllLeads({});
    setLeads(data);
    setFilteredLeads(data);
  } catch (error: any) {
    console.error("Error loading leads:", error);
    Alert.alert("Error", "Failed to load leads");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};
```

**After:**
```typescript
const loadLeads = async () => {
  try {
    // Fetch leads and staff users separately
    const [leadsData, staffData] = await Promise.all([
      managerAPI.getAllLeads({}),
      managerAPI.getAllStaff(),  // ✅ Separate query
    ]);
    
    setLeads(leadsData);
    setFilteredLeads(leadsData);
    setStaffUsers(staffData);  // ✅ Store for lookup
  } catch (error: any) {
    console.error("Error loading leads:", error);
    Alert.alert("Error", "Failed to load leads");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};
```

**Changes:**
- ✅ Parallel queries using `Promise.all()`
- ✅ Fetches staff users separately
- ✅ Stores staff users in state

#### **C. Added getStaffName() Helper Function**

**New Function:**
```typescript
const getStaffName = (staffUserId?: string) => {
  if (!staffUserId) return null;
  const staffUser = staffUsers.find((s) => s.id === staffUserId);
  return staffUser?.name || staffUser?.email_id || null;
};
```

**Purpose:** Look up staff name by ID from the separate staff users array

#### **D. Updated renderLeadCard() Function**

**Before:**
```typescript
const renderLeadCard = ({ item }: { item: any }) => (
  <TouchableOpacity ...>
    <View style={styles.leadHeader}>
      <View style={styles.leadInfo}>
        <Text>{item.name || "Lead"}</Text>
        <Text>{item.phone}</Text>
        {item.assigned_staff && (  // ❌ From JOIN
          <Text>{item.assigned_staff.name}</Text>
        )}
      </View>
    </View>
  </TouchableOpacity>
);
```

**After:**
```typescript
const renderLeadCard = ({ item }: { item: any }) => {
  const staffName = getStaffName(item.assigned_staff_user_id);  // ✅ Lookup
  
  return (
    <TouchableOpacity ...>
      <View style={styles.leadHeader}>
        <View style={styles.leadInfo}>
          <Text>{item.name || "Lead"}</Text>
          <Text>{item.phone}</Text>
          {staffName && (  // ✅ From lookup
            <Text>{staffName}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};
```

**Changes:**
- ✅ Uses helper function to look up staff name
- ✅ No dependency on JOIN data
- ✅ Handles missing staff gracefully

---

## 🔄 **Data Flow**

### **Old Flow (BROKEN):**
```
Manager opens Leads tab
  ↓
getAllLeads() with JOIN
  ↓
Database error: No foreign key ❌
  ↓
App crashes
```

### **New Flow (FIXED):**
```
Manager opens Leads tab
  ↓
Promise.all([
  getAllLeads(),    // Get leads
  getAllStaff()     // Get staff
])
  ↓
Both queries succeed ✓
  ↓
Store leads and staff separately
  ↓
UI renders lead cards
  ↓
For each lead:
  - Get assigned_staff_user_id
  - Look up staff name from staffUsers array
  - Display staff name or hide if null
  ↓
Display complete ✓
```

---

## 🧪 **Testing**

### **Test Case 1: Load Leads**

**Steps:**
1. Manager logs in
2. Opens Staff Management
3. Clicks "All Leads" tab

**Expected:**
- ✅ Leads load without error
- ✅ Staff names display correctly
- ✅ No PGRST200 error

**Before Fix:** ❌ Error: "Could not find relationship"
**After Fix:** ✅ Loads successfully

### **Test Case 2: Lead with Assigned Staff**

**Steps:**
1. View a lead with assigned staff

**Expected:**
- ✅ Lead displays with staff name
- ✅ Staff name shows as "John Doe" or email

**Before Fix:** ❌ undefined or crash
**After Fix:** ✅ Displays correctly

### **Test Case 3: Lead without Assigned Staff**

**Steps:**
1. View a lead with no assigned staff

**Expected:**
- ✅ Lead displays without staff info
- ✅ No error or crash

**Before Fix:** ❌ Might show undefined
**After Fix:** ✅ Hides staff info gracefully

---

## 📊 **Performance**

### **Query Comparison:**

**Old Approach (BROKEN):**
```sql
-- Single query with JOIN (doesn't work without FK)
SELECT hr_leads.*, users.name as assigned_staff_name
FROM hr_leads
LEFT JOIN users ON hr_leads.assigned_staff_user_id = users.id;
-- ❌ Error: No foreign key relationship
```

**New Approach (WORKING):**
```sql
-- Query 1: Get leads
SELECT * FROM hr_leads ORDER BY created_at DESC;

-- Query 2: Get staff (parallel)
SELECT id, name, email_id FROM users WHERE role IN ('hr_staff', 'hr_manager');
```

**Performance:**
- ✅ Both queries run in parallel
- ✅ No JOIN overhead
- ✅ More flexible (no FK required)
- ✅ Client-side lookup is fast

---

## 🎯 **Benefits**

### **For Development:**
- ✅ **No Database Migration Required** - Works with existing schema
- ✅ **Matches Web App** - Consistent patterns across platforms
- ✅ **More Flexible** - Doesn't depend on foreign keys
- ✅ **Easier to Debug** - Simpler queries

### **For Users:**
- ✅ **App Works** - No more crashes on Leads tab
- ✅ **Fast Loading** - Parallel queries
- ✅ **Correct Display** - Staff names show properly

---

## 🚨 **Important Notes**

### **Why Not Add Foreign Key?**

**Option 1: Add Foreign Key (NOT DONE)**
```sql
-- Could do this, but not necessary
ALTER TABLE hr_leads
ADD CONSTRAINT fk_assigned_staff
FOREIGN KEY (assigned_staff_user_id) 
REFERENCES users(id);
```

**Reasons we didn't:**
- Web app works without it
- Separate queries are more flexible
- No database migration needed
- Pattern is consistent across platforms

### **Option 2: Use Separate Queries (IMPLEMENTED)**
```typescript
// ✅ This approach chosen
const [leads, staff] = await Promise.all([
  getLeads(),
  getStaff()
]);
```

**Advantages:**
- Works immediately
- No database changes
- Matches web app
- More maintainable

---

## 📝 **Migration Checklist**

- [x] Remove JOIN from `getAllLeads()`
- [x] Remove JOIN from `getJoiningCalendar()`
- [x] Add `staffUsers` state to StaffManagementScreen
- [x] Update `loadLeads()` to fetch staff separately
- [x] Add `getStaffName()` helper function
- [x] Update `renderLeadCard()` to use helper
- [x] Test leads loading
- [x] Test staff name display
- [x] Verify no PGRST200 errors

---

## ✅ **Summary**

### **Problem:**
Mobile app tried to JOIN `hr_leads` and `users` tables without a foreign key relationship, causing PGRST200 errors.

### **Solution:**
1. Removed all JOINs from lead queries
2. Fetch staff users separately
3. Look up staff names client-side
4. Matches web app pattern

### **Result:**
- ✅ Leads tab works perfectly
- ✅ Staff names display correctly
- ✅ No database changes needed
- ✅ Consistent with web app

**Your mobile app now loads leads without errors! 🎉**


## ❌ **Error Resolved**

```
Error: "Could not find a relationship between 'hr_leads' and 'users' 
       using the hint 'assigned_staff_user_id' in the schema cache"
Code: PGRST200
```

---

## 🎯 **Problem**

The mobile app was trying to perform JOIN operations between `hr_leads` and `users` tables using the `assigned_staff_user_id` column, but the foreign key relationship doesn't exist in the database.

### **Original Code (Mobile App):**
```typescript
// ❌ BROKEN - Attempted JOIN without foreign key
const { data, error } = await supabase
  .from("hr_leads")
  .select(`
    *,
    assigned_staff:users!assigned_staff_user_id(id, name)
  `)
  .order("created_at", { ascending: false });
```

### **Web App Pattern:**
```typescript
// ✅ WORKING - Separate queries, no JOIN
const { data, error } = await supabase
  .from("hr_leads")
  .select("*")
  .order("created_at", { ascending: false });

// Then fetch users separately
const { data: users } = await supabase
  .from("users")
  .select("id, name, email_id")
  .in("role", ["hr_staff", "hr_manager"]);
```

---

## ✅ **Solution Applied**

Updated the mobile app to match the web app pattern by:
1. Removing JOINs from queries
2. Fetching staff users separately
3. Looking up staff names by ID in the UI

---

## 📁 **Files Modified**

### **1. `/api/hrService.ts`**

#### **A. getAllLeads() Function**

**Before:**
```typescript
getAllLeads: async (filters: any = {}) => {
  let query = supabase
    .from("hr_leads")
    .select(`
      *,
      assigned_staff:users!assigned_staff_user_id(id, name)
    `)
    .order("created_at", { ascending: false });
  // ... rest of code
}
```

**After:**
```typescript
getAllLeads: async (filters: any = {}) => {
  let query = supabase
    .from("hr_leads")
    .select("*")  // ✅ No JOIN
    .order("created_at", { ascending: false });
  // ... rest of code
  return data || [];
}
```

**Changes:**
- ✅ Removed JOIN with users table
- ✅ Added fallback to empty array
- ✅ Simpler, more reliable query

#### **B. getJoiningCalendar() Function**

**Before:**
```typescript
getJoiningCalendar: async (startDate: string, endDate: string) => {
  const { data, error } = await supabase
    .from("hr_leads")
    .select(`
      *,
      assigned_staff:users!assigned_staff_user_id(name)
    `)
    .not("joining_date", "is", null)
    // ... rest
}
```

**After:**
```typescript
getJoiningCalendar: async (startDate: string, endDate: string) => {
  const { data, error } = await supabase
    .from("hr_leads")
    .select("*")  // ✅ No JOIN
    .not("joining_date", "is", null)
    // ... rest
  return data || [];
}
```

**Changes:**
- ✅ Removed JOIN with users table
- ✅ Added fallback to empty array

---

### **2. `/screens/manager/StaffManagementScreen.tsx`**

#### **A. Added State for Staff Users**

**Added:**
```typescript
const [staffUsers, setStaffUsers] = useState<any[]>([]);
```

**Purpose:** Store staff users separately for lookup

#### **B. Updated loadLeads() Function**

**Before:**
```typescript
const loadLeads = async () => {
  try {
    const data = await managerAPI.getAllLeads({});
    setLeads(data);
    setFilteredLeads(data);
  } catch (error: any) {
    console.error("Error loading leads:", error);
    Alert.alert("Error", "Failed to load leads");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};
```

**After:**
```typescript
const loadLeads = async () => {
  try {
    // Fetch leads and staff users separately
    const [leadsData, staffData] = await Promise.all([
      managerAPI.getAllLeads({}),
      managerAPI.getAllStaff(),  // ✅ Separate query
    ]);
    
    setLeads(leadsData);
    setFilteredLeads(leadsData);
    setStaffUsers(staffData);  // ✅ Store for lookup
  } catch (error: any) {
    console.error("Error loading leads:", error);
    Alert.alert("Error", "Failed to load leads");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};
```

**Changes:**
- ✅ Parallel queries using `Promise.all()`
- ✅ Fetches staff users separately
- ✅ Stores staff users in state

#### **C. Added getStaffName() Helper Function**

**New Function:**
```typescript
const getStaffName = (staffUserId?: string) => {
  if (!staffUserId) return null;
  const staffUser = staffUsers.find((s) => s.id === staffUserId);
  return staffUser?.name || staffUser?.email_id || null;
};
```

**Purpose:** Look up staff name by ID from the separate staff users array

#### **D. Updated renderLeadCard() Function**

**Before:**
```typescript
const renderLeadCard = ({ item }: { item: any }) => (
  <TouchableOpacity ...>
    <View style={styles.leadHeader}>
      <View style={styles.leadInfo}>
        <Text>{item.name || "Lead"}</Text>
        <Text>{item.phone}</Text>
        {item.assigned_staff && (  // ❌ From JOIN
          <Text>{item.assigned_staff.name}</Text>
        )}
      </View>
    </View>
  </TouchableOpacity>
);
```

**After:**
```typescript
const renderLeadCard = ({ item }: { item: any }) => {
  const staffName = getStaffName(item.assigned_staff_user_id);  // ✅ Lookup
  
  return (
    <TouchableOpacity ...>
      <View style={styles.leadHeader}>
        <View style={styles.leadInfo}>
          <Text>{item.name || "Lead"}</Text>
          <Text>{item.phone}</Text>
          {staffName && (  // ✅ From lookup
            <Text>{staffName}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};
```

**Changes:**
- ✅ Uses helper function to look up staff name
- ✅ No dependency on JOIN data
- ✅ Handles missing staff gracefully

---

## 🔄 **Data Flow**

### **Old Flow (BROKEN):**
```
Manager opens Leads tab
  ↓
getAllLeads() with JOIN
  ↓
Database error: No foreign key ❌
  ↓
App crashes
```

### **New Flow (FIXED):**
```
Manager opens Leads tab
  ↓
Promise.all([
  getAllLeads(),    // Get leads
  getAllStaff()     // Get staff
])
  ↓
Both queries succeed ✓
  ↓
Store leads and staff separately
  ↓
UI renders lead cards
  ↓
For each lead:
  - Get assigned_staff_user_id
  - Look up staff name from staffUsers array
  - Display staff name or hide if null
  ↓
Display complete ✓
```

---

## 🧪 **Testing**

### **Test Case 1: Load Leads**

**Steps:**
1. Manager logs in
2. Opens Staff Management
3. Clicks "All Leads" tab

**Expected:**
- ✅ Leads load without error
- ✅ Staff names display correctly
- ✅ No PGRST200 error

**Before Fix:** ❌ Error: "Could not find relationship"
**After Fix:** ✅ Loads successfully

### **Test Case 2: Lead with Assigned Staff**

**Steps:**
1. View a lead with assigned staff

**Expected:**
- ✅ Lead displays with staff name
- ✅ Staff name shows as "John Doe" or email

**Before Fix:** ❌ undefined or crash
**After Fix:** ✅ Displays correctly

### **Test Case 3: Lead without Assigned Staff**

**Steps:**
1. View a lead with no assigned staff

**Expected:**
- ✅ Lead displays without staff info
- ✅ No error or crash

**Before Fix:** ❌ Might show undefined
**After Fix:** ✅ Hides staff info gracefully

---

## 📊 **Performance**

### **Query Comparison:**

**Old Approach (BROKEN):**
```sql
-- Single query with JOIN (doesn't work without FK)
SELECT hr_leads.*, users.name as assigned_staff_name
FROM hr_leads
LEFT JOIN users ON hr_leads.assigned_staff_user_id = users.id;
-- ❌ Error: No foreign key relationship
```

**New Approach (WORKING):**
```sql
-- Query 1: Get leads
SELECT * FROM hr_leads ORDER BY created_at DESC;

-- Query 2: Get staff (parallel)
SELECT id, name, email_id FROM users WHERE role IN ('hr_staff', 'hr_manager');
```

**Performance:**
- ✅ Both queries run in parallel
- ✅ No JOIN overhead
- ✅ More flexible (no FK required)
- ✅ Client-side lookup is fast

---

## 🎯 **Benefits**

### **For Development:**
- ✅ **No Database Migration Required** - Works with existing schema
- ✅ **Matches Web App** - Consistent patterns across platforms
- ✅ **More Flexible** - Doesn't depend on foreign keys
- ✅ **Easier to Debug** - Simpler queries

### **For Users:**
- ✅ **App Works** - No more crashes on Leads tab
- ✅ **Fast Loading** - Parallel queries
- ✅ **Correct Display** - Staff names show properly

---

## 🚨 **Important Notes**

### **Why Not Add Foreign Key?**

**Option 1: Add Foreign Key (NOT DONE)**
```sql
-- Could do this, but not necessary
ALTER TABLE hr_leads
ADD CONSTRAINT fk_assigned_staff
FOREIGN KEY (assigned_staff_user_id) 
REFERENCES users(id);
```

**Reasons we didn't:**
- Web app works without it
- Separate queries are more flexible
- No database migration needed
- Pattern is consistent across platforms

### **Option 2: Use Separate Queries (IMPLEMENTED)**
```typescript
// ✅ This approach chosen
const [leads, staff] = await Promise.all([
  getLeads(),
  getStaff()
]);
```

**Advantages:**
- Works immediately
- No database changes
- Matches web app
- More maintainable

---

## 📝 **Migration Checklist**

- [x] Remove JOIN from `getAllLeads()`
- [x] Remove JOIN from `getJoiningCalendar()`
- [x] Add `staffUsers` state to StaffManagementScreen
- [x] Update `loadLeads()` to fetch staff separately
- [x] Add `getStaffName()` helper function
- [x] Update `renderLeadCard()` to use helper
- [x] Test leads loading
- [x] Test staff name display
- [x] Verify no PGRST200 errors

---

## ✅ **Summary**

### **Problem:**
Mobile app tried to JOIN `hr_leads` and `users` tables without a foreign key relationship, causing PGRST200 errors.

### **Solution:**
1. Removed all JOINs from lead queries
2. Fetch staff users separately
3. Look up staff names client-side
4. Matches web app pattern

### **Result:**
- ✅ Leads tab works perfectly
- ✅ Staff names display correctly
- ✅ No database changes needed
- ✅ Consistent with web app

**Your mobile app now loads leads without errors! 🎉**


# 🚀 Quick Start Guide

## ⚡ Get Started in 3 Steps

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Configure Supabase

Open `lib/supabase.ts` and verify your credentials:

```typescript
const supabaseUrl = "YOUR_SUPABASE_URL";
const supabaseAnonKey = "YOUR_SUPABASE_ANON_KEY";
```

### Step 3: Run the App

```bash
npm start
```

Then press:

- `i` for iOS simulator
- `a` for Android emulator
- `w` for web browser

---

## 📱 Test the App

### Login Credentials

You'll need test users in your Supabase `users` table:

**HR Staff User:**

```
Email: staff@test.com
Password: [your password]
Role: hr_staff
```

**HR Manager User:**

```
Email: manager@test.com
Password: [your password]
Role: hr_manager
```

### Create Test Users in Supabase

1. Go to Supabase Dashboard → Authentication → Users
2. Add new user with email/password
3. Go to Table Editor → `users` table
4. Add a row with the same user ID and set `role` to `hr_staff` or `hr_manager`

---

## 🎯 What You'll See

### As HR Staff:

1. **Dashboard** - Clock in/out, today's stats
2. **My Leads** - Your assigned leads
3. **Performance** - Your metrics
4. **Profile** - Settings and logout

### As HR Manager:

1. **Dashboard** - Team overview, top performers
2. **Staff** - All staff members and their stats
3. **Analytics** - Team performance metrics
4. **Profile** - Settings and logout

---

## 📚 Documentation

- **`README_MOBILE_APP.md`** - Complete implementation guide
- **`IMPLEMENTATION_SUMMARY.md`** - What was built
- **`CURSOR_AI_MOBILE_APP_PROMPT.md`** - Original specifications
- **`MOBILE_APP_API_REFERENCE.md`** - All API functions
- **`MOBILE_APP_COMPLETE_GUIDE.md`** - Full feature specs

---

## 🐛 Common Issues

**Issue: App won't start**

```bash
# Clear cache and restart
npm start -- --clear
```

**Issue: "Cannot connect to Supabase"**

- Check internet connection
- Verify Supabase credentials in `lib/supabase.ts`

**Issue: "Access Denied" after login**

- Verify user role in Supabase `users` table
- Must be `hr_staff`, `hr_manager`, or `admin`

---

## ✅ Features Working

### HR Staff ✓

- Clock in/out with timer
- View assigned leads
- Search and filter leads
- Track calls with automatic timer
- View performance metrics
- See daily history

### HR Manager ✓

- Team dashboard
- View all staff
- Staff performance stats
- Team analytics
- Top performers
- Live activity feed

---

## 🎉 You're Ready!

The app is **fully functional** and ready to use. All screens, APIs, and features are implemented according to your specifications.

**Need help?** Check the documentation files listed above.

---

**Happy coding! 🚀**

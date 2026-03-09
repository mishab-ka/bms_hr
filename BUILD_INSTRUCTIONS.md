# 📱 BMS-HR Mobile App - Build Instructions

Complete guide to build and deploy your HR Management mobile application.

## 📋 Prerequisites

Before building, ensure you have:

1. **Node.js** (v18 or higher)

   ```bash
   node --version
   ```

2. **npm** or **yarn**

   ```bash
   npm --version
   ```

3. **Expo CLI** (globally installed)

   ```bash
   npm install -g expo-cli eas-cli
   ```

4. **EAS Account** (for cloud builds)

   - Sign up at: https://expo.dev
   - Login: `eas login`

5. **For iOS builds**: macOS with Xcode installed
6. **For Android builds**: Android Studio installed (optional for EAS builds)

---

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd /Users/mishabka/Downloads/BMS-HR
npm install
```

### 2. Configure Environment

Make sure your Supabase configuration is set up in `lib/config.ts`:

- Supabase URL
- Supabase Anon Key

---

## 🛠️ Development Build

### Option 1: Expo Go (Quick Testing)

```bash
# Start development server
npm start

# Or use expo directly
npx expo start
```

**Then:**

- Scan QR code with Expo Go app (iOS/Android)
- Or press `i` for iOS simulator
- Or press `a` for Android emulator

### Option 2: Development Build (Native Features)

```bash
# Build development client for Android
eas build --profile development --platform android

# Build development client for iOS
eas build --profile development --platform ios

# Install on device and run
npx expo start --dev-client
```

---

## 📦 Production Build

### Method 1: EAS Build (Recommended - Cloud Build)

#### Step 1: Configure EAS

```bash
# Login to EAS
eas login

# Configure project (if not done)
eas build:configure
```

#### Step 2: Build for Android

```bash
# Build APK (for direct installation)
eas build --profile preview --platform android

# Build AAB (for Google Play Store)
eas build --profile production --platform android
```

#### Step 3: Build for iOS

```bash
# Build for TestFlight/App Store
eas build --profile production --platform ios
```

#### Step 4: Download Builds

After build completes:

- Download from: https://expo.dev
- Or use: `eas build:list` to see all builds
- Download: `eas build:download [BUILD_ID]`

---

### Method 2: Local Build

#### Android (Local)

```bash
# Generate Android native project
npx expo prebuild --platform android

# Build APK
cd android
./gradlew assembleRelease

# APK location: android/app/build/outputs/apk/release/app-release.apk

# Build AAB (for Play Store)
./gradlew bundleRelease



# AAB location: android/app/build/outputs/bundle/release/app-release.aab
```

#### iOS (Local - macOS only)

```bash
# Generate iOS native project
npx expo prebuild --platform ios

# Open in Xcode
open ios/BMSHR.xcworkspace

# In Xcode:
# 1. Select your development team
# 2. Product > Archive
# 3. Distribute App
```

---

## 🎯 Build Profiles

Your `eas.json` has three profiles:

### 1. Development

```bash
eas build --profile development --platform android
```

- Includes development client
- For internal testing
- Includes debugging tools

### 2. Preview

```bash
eas build --profile preview --platform android
```

- Production-like build
- For internal distribution
- APK format (Android)

### 3. Production

```bash
eas build --profile production --platform android
```

- Full production build
- For app stores
- Auto-increments version
- AAB format (Android), IPA format (iOS)

---

## 📱 Platform-Specific Instructions

### Android Build Details

#### APK (Direct Installation)

```bash
eas build --profile preview --platform android
```

- File: `.apk`
- Can be installed directly on devices
- Good for testing

#### AAB (Google Play Store)

```bash
eas build --profile production --platform android
```

- File: `.aab` (Android App Bundle)
- Required for Play Store
- Smaller download size
- Optimized per device

#### Android Requirements:

- Package name: `com.bms.hr`
- Minimum SDK: 21 (Android 5.0)
- Target SDK: 34 (Android 14)

### iOS Build Details

#### TestFlight Build

```bash
eas build --profile production --platform ios
```

- File: `.ipa`
- Upload to App Store Connect
- Test via TestFlight

#### iOS Requirements:

- Bundle ID: `com.bms.hr`
- Apple Developer Account required
- Certificates and provisioning profiles (EAS handles this)

---

## 🔐 App Signing

### Android Signing

EAS automatically handles signing, but you can configure:

```bash
# Generate keystore (if needed)
keytool -genkeypair -v -storetype PKCS12 -keystore my-release-key.p12 -alias my-key-alias -keyalg RSA -keysize 2048 -validity 10000

# Configure in eas.json (optional)
```

### iOS Signing

EAS automatically manages:

- Certificates
- Provisioning profiles
- App Store credentials

Just ensure you're logged in:

```bash
eas login
```

---

## 📊 Build Status & Management

### Check Build Status

```bash
eas build:list
```

### View Build Details

```bash
eas build:view [BUILD_ID]
```

### Cancel Build

```bash
eas build:cancel [BUILD_ID]
```

### Download Build

```bash
eas build:download [BUILD_ID]
```

---

## 👥 Sharing the App with Your Staff

Use these steps to get the app onto your staff’s phones (internal distribution, no store required).

### One-time setup

1. **Expo account**
   - Sign up at [expo.dev](https://expo.dev) and log in on your machine:
   ```bash
   eas login
   ```

2. **EAS Build**
   - Install EAS CLI if needed:
   ```bash
   npm install -g eas-cli
   ```

---

### Option A: Android (simplest for staff)

1. **Build an APK** (installable file):
   ```bash
   cd /path/to/BMS-HR
   npm install
   eas build --profile preview --platform android
   ```

2. **Wait for the build** (about 10–20 min). Check status:
   ```bash
   eas build:list
   ```
   Or open [expo.dev](https://expo.dev) → your project → Builds.

3. **Get the APK**
   - On expo.dev: open the completed build → **Download**.
   - Or from terminal (replace `BUILD_ID` with the build id from `eas build:list`):
   ```bash
   eas build:download BUILD_ID
   ```

4. **Share with staff**
   - Upload the `.apk` to Google Drive, OneDrive, or your internal file share.
   - Share the download link (or send the file) to staff.
   - **Staff:** open the link on their Android phone → download the APK → open it and tap **Install**.  
     If prompted, allow **Install from unknown sources** for the browser or Files app they use.

---

### Option B: iOS (TestFlight)

1. **Apple Developer account**
   - You need a paid [Apple Developer](https://developer.apple.com) account ($99/year).

2. **Build for TestFlight**
   ```bash
   eas build --profile production --platform ios
   ```

3. **Submit to TestFlight**
   - When the build finishes, submit it:
   ```bash
   eas submit --platform ios --latest
   ```
   - Or in [expo.dev](https://expo.dev): open the build → **Submit to App Store Connect**.

4. **Add staff as testers**
   - In [App Store Connect](https://appstoreconnect.apple.com): your app → **TestFlight** → **Internal Testing** (or External).
   - Add testers by **email**. They receive an invite.

5. **Staff**
   - Install **TestFlight** from the App Store.
   - Open the invite email on the iPhone and accept → install **HR Mobile App** from TestFlight.

---

### After sharing

- **Credentials:** Staff log in with the **email and password** you create for them in your system (same as your HR/users table).
- **Updates (no new build):** For JS-only changes you can push an update so everyone gets it on next open:
  ```bash
  eas update --branch production --message "Bug fixes"
  ```
- **New build:** For native or config changes, run the same build command again, download the new APK (or new TestFlight build), and share the new file/link or let TestFlight update.

---

## 🚢 Publishing to App Stores

### Google Play Store

1. **Build AAB:**

   ```bash
   eas build --profile production --platform android
   ```

2. **Submit to Play Store:**

   ```bash
   eas submit --platform android
   ```

3. **Or manually:**
   - Go to Google Play Console
   - Create new release
   - Upload AAB file

### Apple App Store

1. **Build IPA:**

   ```bash
   eas build --profile production --platform ios
   ```

2. **Submit to App Store:**

   ```bash
   eas submit --platform ios
   ```

3. **Or manually:**
   - Go to App Store Connect
   - Upload via Transporter or Xcode

---

## 🔄 Update App (OTA Updates)

For JavaScript/TypeScript changes without rebuilding:

```bash
# Publish update
eas update --branch production --message "Bug fixes and improvements"

# Users will get update automatically on next app open
```

---

## 🐛 Troubleshooting

### Build Fails

1. **Check logs:**

   ```bash
   eas build:view [BUILD_ID]
   ```

2. **Common issues:**
   - Missing dependencies: `npm install`
   - Version conflicts: `npm update`
   - EAS not logged in: `eas login`

### Android Build Issues

```bash
# Clean Android build
cd android
./gradlew clean
cd ..

# Rebuild
npx expo prebuild --clean
```

### iOS Build Issues

```bash
# Clean iOS build
cd ios
rm -rf Pods Podfile.lock
pod install
cd ..

# Rebuild
npx expo prebuild --clean
```

### Clear Cache

```bash
# Clear Expo cache
npx expo start --clear

# Clear npm cache
npm cache clean --force

# Reinstall dependencies
rm -rf node_modules
npm install
```

---

## 📝 Version Management

### Update Version

Edit `app.json`:

```json
{
  "expo": {
    "version": "1.0.1" // Update this
  }
}
```

Or use EAS auto-increment (production profile):

```bash
eas build --profile production --platform android --auto-submit
```

### Version Code (Android)

Automatically incremented by EAS in production builds.

### Build Number (iOS)

Automatically managed by EAS.

---

## 🎨 App Configuration

### App Name

Located in `app.json`:

```json
"name": "HR Mobile App"
```

### Package/Bundle ID

- Android: `com.bms.hr`
- iOS: `com.bms.hr`

### Icon & Splash

- Icon: `./assets/icon.png`
- Splash: `./assets/splash-icon.png`
- Adaptive Icon: `./assets/adaptive-icon.png`

---

## 📋 Build Checklist

Before building for production:

- [ ] Update version in `app.json`
- [ ] Test app thoroughly
- [ ] Check all API endpoints are working
- [ ] Verify Supabase configuration
- [ ] Update app description if needed
- [ ] Ensure all dependencies are installed
- [ ] Check for any console errors
- [ ] Test on physical devices
- [ ] Verify app icons and splash screens
- [ ] Check app permissions in AndroidManifest.xml / Info.plist

---

## 🚀 Quick Commands Reference

```bash
# Development
npm start                    # Start dev server
npx expo start               # Start dev server
npx expo start --dev-client  # Start with dev client

# Building
eas build --platform android --profile production
eas build --platform ios --profile production

# Submitting
eas submit --platform android
eas submit --platform ios

# Updates
eas update --branch production

# Management
eas build:list               # List all builds
eas build:view [ID]          # View build details
eas build:download [ID]      # Download build
```

---

## 📞 Support

If you encounter issues:

1. Check EAS build logs: https://expo.dev
2. Review Expo documentation: https://docs.expo.dev
3. Check build status: `eas build:list`

---

## ✅ Next Steps After Build

1. **Test the build** on physical devices
2. **Submit to stores** using `eas submit`
3. **Set up OTA updates** for future updates
4. **Monitor** app performance and crashes
5. **Gather feedback** from testers

---

**Happy Building! 🎉**

#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "============================================================"
echo "  Halat Dental (حالات طب الأسنان) — iOS Xcode Setup for Mac"
echo "============================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "❌ Node.js is not installed. Please install Node.js LTS from https://nodejs.org then re-run."
  read -p "Press Enter to exit..."
  exit 1
fi

echo "1) Pulling latest updates from GitHub..."
git pull origin main || true

echo "2) Installing Node & Capacitor iOS packages..."
npm install

if [ ! -d "ios" ]; then
  echo "3) Creating iOS native Xcode project..."
  npx cap add ios
fi

echo "4) Syncing web config & iOS project..."
npx cap sync ios

# Configure Apple App Store required Info.plist keys cleanly
PLIST="ios/App/App/Info.plist"
if [ -f "$PLIST" ]; then
  echo "5) Configuring Info.plist (App Name, NFC & Export Compliance)..."
  /usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName حالات طب الأسنان" "$PLIST" 2>/dev/null || \
    /usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string حالات طب الأسنان" "$PLIST"
  /usr/libexec/PlistBuddy -c "Set :ITSAppUsesNonExemptEncryption false" "$PLIST" 2>/dev/null || \
    /usr/libexec/PlistBuddy -c "Add :ITSAppUsesNonExemptEncryption bool false" "$PLIST"
  /usr/libexec/PlistBuddy -c "Set :NFCReaderUsageDescription يستخدم التطبيق قارئ NFC لتسجيل الدخول وفتح الامتحانات عبر بطاقة الطالب الذكية." "$PLIST" 2>/dev/null || \
    /usr/libexec/PlistBuddy -c "Add :NFCReaderUsageDescription string يستخدم التطبيق قارئ NFC لتسجيل الدخول وفتح الامتحانات عبر بطاقة الطالب الذكية." "$PLIST"
fi

# Install 1024x1024 opaque App Store icon (no alpha channel)
ICON_SRC="play-store-assets/ios-icon-1024.png"
ICON_DST="ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
if [ -f "$ICON_SRC" ] && [ -d "ios/App/App/Assets.xcassets/AppIcon.appiconset" ]; then
  echo "6) Installing 1024x1024 App Store Icon..."
  cp -f "$ICON_SRC" "$ICON_DST"
fi

echo ""
echo "✅ All iOS files are ready! Opening project in Xcode now..."
echo "Next inside Xcode:"
echo "  1. Click 'App' in left sidebar -> 'Signing & Capabilities'"
echo "  2. Select your Apple Developer Team"
echo "  3. Choose 'Any iOS Device (arm64)' at top bar"
echo "  4. Menu: Product -> Archive -> Distribute App -> App Store Connect"
echo ""
npx cap open ios

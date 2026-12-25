#!/bin/bash
# Builds the iPhone app and sends it to App Store Connect. Run it on a Mac.
#
#   bash apps/mobile/scripts/release-ios.sh TEAM_ID [BUILD_NUMBER]
#
# Before the first run: install Xcode 26 or newer, Node 22, pnpm 9 and CocoaPods, sign in to
# Xcode with the Apple developer account (Settings > Accounts), and add the app in App Store Connect
# with the bundle ID com.myhappyjar.app. The team ID is at developer.apple.com/account under
# Membership details. Each upload needs a higher build number than the last one.
#
# The upload only makes the build available in App Store Connect. It does not submit it for review.
set -euo pipefail

TEAM=${1:?Give the Apple team ID, for example: bash apps/mobile/scripts/release-ios.sh ABCDE12345}
BUILD=${2:-1}
APP=$(cd "$(dirname "$0")/.." && pwd)
OUT=$APP/build/ios

cd "$APP/../.."
pnpm install --frozen-lockfile
cd "$APP"
npx expo prebuild --platform ios --clean --no-install
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $BUILD" ios/*/Info.plist
(cd ios && pod install)

WORKSPACE=$(ls -d ios/*.xcworkspace)
SCHEME=$(basename "$WORKSPACE" .xcworkspace)
rm -rf "$OUT"
mkdir -p "$OUT"

xcodebuild archive -workspace "$WORKSPACE" -scheme "$SCHEME" -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$OUT/MyHappyJar.xcarchive" \
  -allowProvisioningUpdates CODE_SIGN_STYLE=Automatic DEVELOPMENT_TEAM="$TEAM"

cat > "$OUT/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>$TEAM</string>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$OUT/MyHappyJar.xcarchive" -exportOptionsPlist "$OUT/export.plist" \
  -exportPath "$OUT" -allowProvisioningUpdates

echo "Uploaded build $BUILD. It appears in App Store Connect under TestFlight, usually within an hour."

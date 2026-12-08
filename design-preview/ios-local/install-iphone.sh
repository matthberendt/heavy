#!/bin/zsh
# Builds this phone's own copy of openGym, named Heavy, installs and launches it, then puts every
# tracked file it touched back. See HEAVY.md at the top of the repository.
#
#  - signed with this team under its own bundle id, with an App Group of its own so the widgets
#    and the Live Activity can read what the app writes
#  - the widget extension added (the official build adds it the same way, ios/ci/add-widgets.rb)
#  - named Heavy on the home screen and in the app, with the dumbbell icon and launch image
#  - black and white widgets and Live Activity, like the app's Mono Glass look
set -euo pipefail
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

REPO=${0:A:h:h:h}
HERE=${0:A:h}
DEVICE=00008140-00160C111AD8801C
TEAM=ZU557FPJCF
BUNDLE=ai.berendt.opengym
GROUP=group.ai.berendt.opengym
NAME=Heavy
DD=~/Library/Developer/Xcode/DerivedData/opengym-local
IOS=$REPO/frontend/ios/App
ASSETS=$IOS/App/Assets.xcassets
RUBY=(env GEM_PATH=$(echo /opt/homebrew/Cellar/cocoapods/*/libexec | tail -1) /opt/homebrew/opt/ruby/bin/ruby)
TOUCHED=(
  frontend/ios/App/App.xcodeproj/project.pbxproj
  frontend/ios/App/App/App.entitlements
  frontend/ios/App/App/Info.plist
  frontend/ios/App/App/WorkoutActivity.swift
  frontend/ios/App/App/WidgetViews.swift
  frontend/ios/App/OpenGymWidgets
  frontend/ios/App/App/Assets.xcassets/AppIcon.appiconset
  frontend/ios/App/App/Assets.xcassets/Splash.imageset
  frontend/ios/ci/add-widgets.rb
)
restore() { cd $REPO && git checkout -- $TOUCHED }
trap restore EXIT

cd $REPO/frontend
VITE_APP_NAME=$NAME npm run build:mobile
python3 "$HERE/heavy-boot.py" "$IOS/App/public/index.html"

cd $IOS
# The widget extension, under this bundle id.
sed -i '' "s/BUNDLE_ID = 'ch.opengym.app.widgets'/BUNDLE_ID = '$BUNDLE.widgets'/" ../ci/add-widgets.rb
$RUBY ../ci/add-widgets.rb

# Signing: this team, this bundle id, this App Group; no associated domains (opengym.ch's own).
sed -i '' -e "s/PRODUCT_BUNDLE_IDENTIFIER = ch.opengym.app;/PRODUCT_BUNDLE_IDENTIFIER = $BUNDLE;/" \
  -e "s/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Automatic;\\
				DEVELOPMENT_TEAM = $TEAM;/" App.xcodeproj/project.pbxproj
/usr/libexec/PlistBuddy -c "Delete :com.apple.developer.associated-domains" App/App.entitlements
for f in App/App.entitlements OpenGymWidgets/OpenGymWidgets.entitlements App/Info.plist App/WorkoutActivity.swift; do
  sed -i '' "s/group\.ch\.opengym\.app/$GROUP/g" $f
done

# The name.
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName $NAME" App/Info.plist
sed -i '' "s/configurationDisplayName(\"openGym\")/configurationDisplayName(\"$NAME\")/" OpenGymWidgets/OpenGymWidgets.swift

# Black and white widgets and Live Activity: ink instead of the accent the app sends.
sed -i '' -e 's/Color(hex: snap?.accent) ?? .openGymGreen/Color.primary/' \
  -e 's/Color(hex: snap?.ink) ?? .openGymInk/Color(UIColor.systemBackground)/' \
  -e 's/Color(hex: attributes.accent) ?? .openGymGreen/Color.white/g' \
  -e 's/Color(hex: attributes.ink) ?? .openGymInk/Color.black/g' App/WidgetViews.swift
sed -i '' 's/Color(hex: context.attributes.accent) ?? .openGymGreen/Color.white/g' OpenGymWidgets/LiveActivityWidget.swift

# The dumbbell icon and launch image, and a black launch.
swift $HERE/heavy-icon.swift $ASSETS/AppIcon.appiconset/AppIcon-512@2x.png
swift $HERE/heavy-icon.swift $HERE/.splash.png splash 2732
for f in $ASSETS/Splash.imageset/*.png; do cp $HERE/.splash.png $f; done
sed -i '' 's/"backgroundColor": "#0c0e12"/"backgroundColor": "#000000"/g' App/capacitor.config.json

xcodebuild -workspace App.xcworkspace -scheme App -configuration Debug \
  -destination "id=$DEVICE" -derivedDataPath $DD -allowProvisioningUpdates build \
  | grep -E 'error:|BUILD (SUCCEEDED|FAILED)'
xcrun devicectl device install app --device $DEVICE $DD/Build/Products/Debug-iphoneos/App.app | grep -E 'installed|rror' || true
xcrun devicectl device process launch --device $DEVICE $BUNDLE | tail -1 || true

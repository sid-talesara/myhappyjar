#!/bin/bash
# Opens the app on an iPhone simulator with made-up notes and photographs its screens.
set -x
ID=com.myhappyjar.app; mkdir -p shots
curl -fsSL https://get.maestro.mobile.dev | bash > /dev/null; export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1
DEV=$(xcrun simctl list devices available | grep -E "iPhone 17 Pro Max" | head -1 | grep -oE "[0-9A-F-]{36}")
[ -z "$DEV" ] && DEV=$(xcrun simctl list devices available | grep -E "Pro Max" | tail -1 | grep -oE "[0-9A-F-]{36}")
xcrun simctl boot "$DEV"; xcrun simctl bootstatus "$DEV" -b
xcrun simctl status_bar "$DEV" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 --cellularMode active
xcrun simctl install "$DEV" out/MyHappyJar.app
shot() { xcrun simctl io "$DEV" screenshot "shots/$1.png"; }
xcrun simctl launch "$DEV" $ID; sleep 12; shot intro; sleep 3
xcrun simctl spawn "$DEV" log show --last 1m --style compact --predicate 'process CONTAINS "Happy"' | tail -300 > shots/log.txt
seed() { xcrun simctl terminate "$DEV" $ID; D=$(xcrun simctl get_app_container "$DEV" $ID data)/Documents; mkdir -p "$D/SQLite" "$D/media"; rm -f "$D"/SQLite/myhappyjar.db*; cp ios-check/$1.db "$D/SQLite/myhappyjar.db"; cp ios-check/chai.jpg "$D/media/"; }
rec() { xcrun simctl io "$DEV" recordVideo --codec h264 --force "shots/$1.mp4" & R=$!; sleep 2; }
stop() { kill -INT $R; wait $R; }
flow() { maestro --device "$DEV" test ios-check/$1.yaml 2>&1 | tail -40 | tee shots/$1.log; }
rec circle; flow circle; stop; shot circle-end
seed open; rec write; flow write; stop; shot write-end
seed open; rec look; flow look; stop
seed sealed; rec year; flow year; stop
cp *.png shots/ 2>/dev/null; ls -la shots
ls ~/Library/Logs/DiagnosticReports/ | grep -i happy && cp ~/Library/Logs/DiagnosticReports/*appy* shots/
xcrun simctl listapps "$DEV" | grep -c $ID

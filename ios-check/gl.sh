#!/bin/bash
# Photographs the home screen and the introduction, and collects what the drawing surfaces report.
set -x
ID=com.myhappyjar.app; mkdir -p shots
DEV=$(xcrun simctl list devices available | grep -E "iPhone 17 Pro Max" | head -1 | grep -oE "[0-9A-F-]{36}")
xcrun simctl boot "$DEV"; xcrun simctl bootstatus "$DEV" -b
xcrun simctl install "$DEV" out/MyHappyJar.app
xcrun simctl launch "$DEV" $ID; sleep 15; xcrun simctl io "$DEV" screenshot shots/intro.png
xcrun simctl terminate "$DEV" $ID; D=$(xcrun simctl get_app_container "$DEV" $ID data)/Documents; mkdir -p "$D/SQLite" "$D/media"; rm -f "$D"/SQLite/myhappyjar.db*
cp ios-check/open.db "$D/SQLite/myhappyjar.db"; cp ios-check/chai.jpg "$D/media/"
xcrun simctl launch "$DEV" $ID; for i in 1 2 3; do sleep 10; xcrun simctl io "$DEV" screenshot shots/home$i.png; done
xcrun simctl spawn "$DEV" log show --last 3m --style compact --predicate 'process == "MyHappyJar"' > shots/all.log
grep -E "JARGL|GL|Metal|rror" shots/all.log | head -400 > shots/gl.log; tail -c 3000000 shots/all.log > shots/log.txt; rm shots/all.log

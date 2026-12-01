#!/usr/bin/env bash
set -euo pipefail

serial="emulator-${EMULATOR_PORT:-5554}"
adb -s "$serial" shell svc power stayon true
adb -s "$serial" shell input keyevent KEYCODE_WAKEUP
adb -s "$serial" shell wm dismiss-keyguard
adb -s "$serial" shell input keyevent KEYCODE_HOME

# Android can resolve HOME to Settings' temporary FallbackHome while starting.
# Resolve it again on every poll instead of waiting for that stale package.
for attempt in {1..30}; do
  home_activity="$(
    adb -s "$serial" shell cmd package resolve-activity --brief \
      -a android.intent.action.MAIN -c android.intent.category.HOME |
      tr -d '\r' | tail -n 1 || true
  )"
  home_package="${home_activity%%/*}"
  current_focus="$(adb -s "$serial" shell dumpsys window | grep 'mCurrentFocus=' || true)"
  if [[ "$home_activity" == */* && "$home_activity" != *FallbackHome* &&
        "$current_focus" == *" $home_package/"* ]]; then
    printf 'Emulator home has window focus: %s\n' "$home_package"
    exit 0
  fi
  sleep 1
done

printf 'The emulator home did not get window focus. Resolved HOME: %s; focus: %s\n' \
  "$home_activity" "$current_focus" >&2
exit 1

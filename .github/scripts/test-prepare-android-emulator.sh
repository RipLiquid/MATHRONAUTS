#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
test_dir="$(mktemp -d)"
trap 'rm -f -- "$test_dir/adb" "$test_dir/sleep" "$test_dir/poll" "$test_dir/output"; rmdir -- "$test_dir"' EXIT

# Replay startup responses without requiring an emulator or real delays.
cat > "$test_dir/adb" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$*" == *'resolve-activity'* ]]; then
  poll="$(cat "$TEST_DIR/poll" 2>/dev/null || printf '0')"
  poll=$((poll + 1))
  printf '%s' "$poll" > "$TEST_DIR/poll"
  case "$SCENARIO" in
    transition)
      if (( poll == 1 )); then
        printf 'com.android.settings/.FallbackHome\r\n'
      else
        printf 'com.google.android.apps.nexuslauncher/.NexusLauncherActivity\r\n'
      fi ;;
    unresolved)
      if (( poll == 1 )); then
        printf 'No activity found\r\n'
        exit 1
      else
        printf 'com.google.android.apps.nexuslauncher/.NexusLauncherActivity\r\n'
      fi ;;
    fallback) printf 'com.android.settings/.FallbackHome\r\n' ;;
    *) printf 'com.google.android.apps.nexuslauncher/.NexusLauncherActivity\r\n' ;;
  esac
elif [[ "$*" == *'dumpsys window'* ]]; then
  case "$SCENARIO" in
    fallback) printf '  mCurrentFocus=Window{123 u0 com.android.settings/.FallbackHome}\n' ;;
    locked) printf '  mCurrentFocus=Window{123 u0 com.android.systemui/.Keyguard}\n' ;;
    *) printf '  mCurrentFocus=Window{6eade61 u0 com.google.android.apps.nexuslauncher/com.google.android.apps.nexuslauncher.NexusLauncherActivity}\n' ;;
  esac
fi
MOCK
printf '#!/usr/bin/env bash\nexit 0\n' > "$test_dir/sleep"
chmod +x "$test_dir/adb" "$test_dir/sleep"
export PATH="$test_dir:$PATH" TEST_DIR="$test_dir"

for scenario in ready transition unresolved; do
  rm -f -- "$test_dir/poll"
  SCENARIO="$scenario" bash "$script_dir/prepare-android-emulator.sh" > "$test_dir/output"
  grep -q 'Emulator home has window focus: com.google.android.apps.nexuslauncher' "$test_dir/output"
  if [[ "$scenario" != ready ]]; then
    [[ "$(cat "$test_dir/poll")" == 2 ]]
  fi
  printf 'PASS: %s\n' "$scenario"
done

for scenario in fallback locked; do
  rm -f -- "$test_dir/poll"
  if SCENARIO="$scenario" bash "$script_dir/prepare-android-emulator.sh" > "$test_dir/output" 2>&1; then
    printf 'FAIL: %s was incorrectly considered ready\n' "$scenario" >&2
    exit 1
  fi
  [[ "$(cat "$test_dir/poll")" == 30 ]]
  grep -q 'Resolved HOME:' "$test_dir/output"
  printf 'PASS: %s fails with diagnostics after the deadline\n' "$scenario"
done

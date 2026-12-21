#!/bin/sh
# Builds, installs, and opens AgentSync on macOS.
# Usage: ./scripts/install-app.sh or npm run install:app
set -eu

script_dir=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
cd "$script_dir/.."

case "$(uname -m)" in
  arm64) source_app="release/mac-arm64/AgentSync.app" ;;
  *) source_app="release/mac/AgentSync.app" ;;
esac
target_app="/Applications/AgentSync.app"

if [ "${1:-}" != "--replace" ]; then
  npm run dist
fi

if [ ! -d "$source_app" ]; then
  echo "ビルドしたアプリが見つかりません: $source_app" >&2
  exit 1
fi
if pgrep -x AgentSync >/dev/null 2>&1; then
  if [ "${1:-}" != "--replace" ]; then
    # The app may own the CLI that launched the updater. Run the restart independently.
    log=$(mktemp "${TMPDIR:-/tmp}/agentsync-update.XXXXXX")
    node -e '
      const fs = require("node:fs")
      const { spawn } = require("node:child_process")
      const log = fs.openSync(process.argv[2], "a")
      spawn("/bin/sh", [process.argv[1], "--replace"], {
        detached: true, stdio: ["ignore", log, log],
      }).unref()
    ' "$script_dir/install-app.sh" "$log"
    echo "AgentSync を再起動して更新します。ログ: $log"
    exit 0
  fi

  osascript -l JavaScript -e '
    ObjC.import("AppKit")
    const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier("local.agentsync.app")
    for (let i = 0; i < apps.count; i++) apps.objectAtIndex(i).terminate
  '
  attempts=0
  while pgrep -x AgentSync >/dev/null 2>&1; do
    if [ "$attempts" -ge 15 ]; then
      echo "AgentSync を終了できなかったため、更新を中止しました。" >&2
      exit 1
    fi
    sleep 1
    attempts=$((attempts + 1))
  done
fi

rm -rf "$target_app"
ditto "$source_app" "$target_app"
echo "インストールしました: $target_app"
open -a "$target_app"

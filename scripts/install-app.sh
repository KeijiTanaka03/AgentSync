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

running_agents() {
  osascript -l JavaScript \
    -e 'function run(args) {
      ObjC.import("AppKit")
      const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier("local.agentsync.app")
      const pids = []
      for (let i = 0; i < apps.count; i++) {
        const app = apps.objectAtIndex(i)
        if (app.terminated) continue
        pids.push(app.processIdentifier)
        if (args[0] === "quit") app.terminate
      }
      return pids.join("\n")
    }' "$1"
}

if [ "${1:-}" != "--replace" ]; then
  npm run dist
fi

if [ ! -d "$source_app" ]; then
  echo "ビルドしたアプリが見つかりません: $source_app" >&2
  exit 1
fi
running=$(running_agents list)
if [ -n "$running" ]; then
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

  running_agents quit >/dev/null
  attempts=0
  while [ -n "$running" ]; do
    if [ "$attempts" -ge 15 ]; then
      echo "AgentSync を終了できなかったため、更新を中止しました。" >&2
      exit 1
    fi
    sleep 1
    attempts=$((attempts + 1))
    running=$(running_agents list)
  done
fi

rm -rf "$target_app"
ditto "$source_app" "$target_app"
echo "インストールしました: $target_app"
open -a "$target_app"

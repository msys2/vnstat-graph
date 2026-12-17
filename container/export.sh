#!/bin/bash
set -eu

snapshot_dir=/srv/dashboard-data
work_dir=$(mktemp -d "$snapshot_dir/.export.XXXXXX")
trap 'rm -rf -- "$work_dir"' EXIT
trap 'exit 1' INT TERM

candidate=$work_dir/traffic.json
status=0
started_at_us=${EPOCHREALTIME/./}
timeout 5 vnstat -i "$VNSTAT_INTERFACE" --json > "$candidate" 2> "$work_dir/error" || status=$?
elapsed_ms=$(( (${EPOCHREALTIME/./} - started_at_us) / 1000 ))

if (( status != 0 )); then
    error=$(cat "$work_dir/error")
    error=${error:-$(cat "$candidate")}
    printf 'Could not export vnStat data for %s after %d ms: %s\n' \
        "$VNSTAT_INTERFACE" "$elapsed_ms" "${error:-vnstat command failed}" >&2
    exit 1
fi

# Both paths are on the same filesystem, so readers see only complete snapshots.
mv -f -- "$candidate" "$snapshot_dir/traffic.json"
printf 'Refreshed vnStat data for %s in %d ms.\n' "$VNSTAT_INTERFACE" "$elapsed_ms"

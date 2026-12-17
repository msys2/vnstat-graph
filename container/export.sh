#!/bin/sh
set -eu

snapshot_dir=/srv/dashboard-data
work_dir=$(mktemp -d "$snapshot_dir/.export.XXXXXX")
trap 'rm -rf -- "$work_dir"' EXIT
trap 'exit 1' INT TERM

candidate=$work_dir/traffic.json
if ! timeout 5 vnstat -i "$VNSTAT_INTERFACE" --json > "$candidate" 2> "$work_dir/error"; then
    error=$(cat "$work_dir/error")
    error=${error:-$(cat "$candidate")}
    printf 'Could not export vnStat data for %s: %s\n' \
        "$VNSTAT_INTERFACE" "${error:-vnstat command failed}" >&2
    exit 1
fi

# Both paths are on the same filesystem, so readers see only complete snapshots.
mv -f -- "$candidate" "$snapshot_dir/traffic.json"
echo "Refreshed vnStat data for $VNSTAT_INTERFACE."

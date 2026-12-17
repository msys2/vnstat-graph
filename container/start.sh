#!/bin/bash
set -eu

VNSTAT_INTERFACE=${VNSTAT_INTERFACE:-}
VNSTAT_INTERFACE=${VNSTAT_INTERFACE#"${VNSTAT_INTERFACE%%[![:space:]]*}"}
VNSTAT_INTERFACE=${VNSTAT_INTERFACE%"${VNSTAT_INTERFACE##*[![:space:]]}"}
case "$VNSTAT_INTERFACE" in
    ''|-*|*+*)
        echo 'Set VNSTAT_INTERFACE to a single vnStat interface name.' >&2
        exit 1
        ;;
esac
export VNSTAT_INTERFACE

echo "Exporting vnStat data for $VNSTAT_INTERFACE every five minutes"
export.sh || true

supercronic -no-reap /etc/dashboard/crontab &
cron_pid=$!
nginx -g 'daemon off;' &
nginx_pid=$!

trap '
    kill -TERM "$cron_pid" "$nginx_pid" 2>/dev/null || true
    wait "$cron_pid" "$nginx_pid" 2>/dev/null || true
' EXIT
trap 'exit 0' TERM INT

# Stop the container if either service exits so a restart policy can recover it.
wait -n || :
echo 'Nginx or the export scheduler exited unexpectedly.' >&2
exit 1

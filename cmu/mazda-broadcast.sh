#!/bin/sh
# websocketd runs one copy per client. This script does NOT read SMDB;
# it only forwards the one shared collector snapshot.

SNAPSHOT="/tmp/mnt/data/mazda-service/latest.json"
LAST=""

while true; do
  if [ -r "$SNAPSHOT" ]; then
    CURRENT=$(cat "$SNAPSHOT" 2>/dev/null)
    if [ -n "$CURRENT" ] && [ "$CURRENT" != "$LAST" ]; then
      printf '%s\n' "$CURRENT"
      LAST="$CURRENT"
    fi
  fi
  sleep 0.25
done

#!/bin/sh
# Start/stop the shared Mazda collector and WebSocket broadcaster.
# Runtime files and PID files live only under /tmp/mnt/data.

SERVICE_DIR="/tmp/mnt/data/mazda-service"
COLLECTOR="/tmp/mnt/data/mazda-collector-daemon.sh"
BROADCASTER="/tmp/mnt/data/mazda-broadcast.sh"
WEBSOCKETD="/jci/gui/addon-common/websocketd"
PORT="9970"

mkdir -p "$SERVICE_DIR"

is_running() {
  [ -n "$1" ] && kill -0 "$1" 2>/dev/null
}

stop_pidfile() {
  FILE="$1"
  if [ -f "$FILE" ]; then
    PID=$(cat "$FILE" 2>/dev/null)
    if is_running "$PID"; then
      kill "$PID" 2>/dev/null
    fi
    rm -f "$FILE"
  fi
}

case "$1" in
  stop)
    stop_pidfile "$SERVICE_DIR/websocketd.pid"
    stop_pidfile "$SERVICE_DIR/collector.pid"
    echo "Mazda shared data service stopped."
    ;;
  start|"")
    # Stop only instances previously started by this service.
    stop_pidfile "$SERVICE_DIR/websocketd.pid"
    stop_pidfile "$SERVICE_DIR/collector.pid"
    sleep 1

    if [ ! -x "$WEBSOCKETD" ]; then
      echo "ERROR: websocketd not found or not executable: $WEBSOCKETD"
      exit 1
    fi

    sh "$COLLECTOR" > "$SERVICE_DIR/collector.log" 2>&1 &
    COLLECTOR_PID=$!
    echo "$COLLECTOR_PID" > "$SERVICE_DIR/collector.pid"

    sleep 1
    if ! is_running "$COLLECTOR_PID"; then
      echo "ERROR: collector did not stay running. Check $SERVICE_DIR/collector.log"
      exit 1
    fi

    "$WEBSOCKETD" --port="$PORT" sh "$BROADCASTER" > "$SERVICE_DIR/websocketd.log" 2>&1 &
    WEBSOCKETD_PID=$!
    echo "$WEBSOCKETD_PID" > "$SERVICE_DIR/websocketd.pid"

    sleep 1
    if ! is_running "$WEBSOCKETD_PID"; then
      echo "ERROR: websocketd did not stay running. Check $SERVICE_DIR/websocketd.log"
      exit 1
    fi

    echo "Mazda shared data service started."
    echo "Collector PID: $COLLECTOR_PID"
    echo "WebSocket PID: $WEBSOCKETD_PID"
    echo "WebSocket port: $PORT"
    echo "Latest snapshot: $SERVICE_DIR/latest.json"
    ;;
  *)
    echo "Usage: sh /tmp/mnt/data/mazda-service.sh [start|stop]"
    exit 1
    ;;
esac

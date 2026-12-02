#!/bin/sh
# Persistent single-instance Mazda SMDB collector.
# Writes the latest JSON snapshot atomically for all WebSocket clients.
# Run from the CMU; keep all runtime files under /tmp/mnt/data.

SERVICE_DIR="/tmp/mnt/data/mazda-service"
CURRENT="/tmp/mazda-current-$$.txt"
VDM="/tmp/mazda-vdm-$$.txt"
SNAPSHOT="$SERVICE_DIR/latest.json"

mkdir -p "$SERVICE_DIR"

cleanup() {
  rm -f "$CURRENT" "$VDM"
}
trap cleanup EXIT
trap 'exit 0' INT TERM

uptime_ms() {
  awk '{ printf "%.0f", $1 * 1000 }' /proc/uptime
}

while true; do
  CYCLE_START=$(uptime_ms)
  if smdb-read -v -n vdm_vdt_current_data > "$CURRENT" 2>/dev/null &&
     smdb-read -v -n vdm > "$VDM" 2>/dev/null; then
    CYCLE_END=$(uptime_ms)
    CYCLE_MS=$((CYCLE_END - CYCLE_START))
    STAMP=$(date +%s)
    cat "$CURRENT" "$VDM" | awk -v stamp="$STAMP" -v stamp_ms="$CYCLE_END" -v cycle_ms="$CYCLE_MS" '
      {
        key = $1
        value = $NF
        if (value ~ /^-?[0-9]+([.][0-9]+)?$/) {
          data[key] = value
        }
      }
      END {
        rpm = (("EngineSpeed" in data) ? data["EngineSpeed"] * 2 : "null")
        coolant = (("EngClnt_Te_Actl" in data) ? data["EngClnt_Te_Actl"] - 40 : "null")

        printf "{"
        printf "\"timestamp\":%s,", stamp
        printf "\"timestamp_ms\":%s,", stamp_ms
        printf "\"cycle_ms\":%s,", cycle_ms
        printf "\"speed_raw\":%s,", ("VehicleSpeed" in data ? data["VehicleSpeed"] : "null")
        printf "\"rpm\":%s,", rpm
        printf "\"rpm_raw\":%s,", ("EngineSpeed" in data ? data["EngineSpeed"] : "null")
        printf "\"coolant_c\":%s,", coolant
        printf "\"coolant_raw\":%s,", ("EngClnt_Te_Actl" in data ? data["EngClnt_Te_Actl"] : "null")
        printf "\"engine_load_raw\":%s,", ("EngineLoad" in data ? data["EngineLoad"] : "null")
        printf "\"gear_raw\":%s,", ("TransmissionGearPosition" in data ? data["TransmissionGearPosition"] : "null")
        printf "\"lever_raw\":%s,", ("TransmChangeLeverPosition" in data ? data["TransmChangeLeverPosition"] : "null")
        printf "\"trip_raw\":%s,", ("PID_Drv1Dstnc_curr" in data ? data["PID_Drv1Dstnc_curr"] : "null")
        printf "\"steering_raw\":%s,", ("SteeringWheel" in data ? data["SteeringWheel"] : "null")
        printf "\"fuel_raw\":%s,", ("FuelGaugePosition" in data ? data["FuelGaugePosition"] : "null")
        printf "\"accelerator_raw\":%s,", ("AccelPedalPosition" in data ? data["AccelPedalPosition"] : "null")
        printf "\"vehicle_speed_kmh\":%s,", ("VehicleSpeed" in data ? data["VehicleSpeed"] : "null")
        printf "\"brake_pressure_raw\":%s,", ("BrakePressure" in data ? data["BrakePressure"] : "null")
        printf "\"neutral_switch\":%s,", ("DR_NeutralSW" in data ? data["DR_NeutralSW"] : "null")
        printf "\"clutch_switch\":%s", ("DR_ClutchSW" in data ? data["DR_ClutchSW"] : "null")
        print "}"
      }
    ' > "$SNAPSHOT.tmp"
    if [ -s "$SNAPSHOT.tmp" ]; then
      mv -f "$SNAPSHOT.tmp" "$SNAPSHOT"
    else
      rm -f "$SNAPSHOT.tmp"
    fi
  else
    echo "{\"error\":\"smdb_read_failed\",\"timestamp\":$(date +%s)}" > "$SNAPSHOT.tmp"
    mv -f "$SNAPSHOT.tmp" "$SNAPSHOT"
  fi

  # The two bulk reads determine the real update interval; this is only a
  # small pause to avoid immediately starting another pair of reads.
  sleep 0.10
done

#!/bin/sh
# Independent Mazda Connect live-data collector.
# Run by websocketd; stdout is a stream of one-line JSON messages.
# Uses bulk SMDB snapshots only. No CASDK files or existing apps are modified.

CURRENT="/tmp/mazda-current-$$.txt"
VDM="/tmp/mazda-vdm-$$.txt"

cleanup() {
  rm -f "$CURRENT" "$VDM"
}
trap cleanup EXIT INT TERM

while true; do
  if smdb-read -v -n vdm_vdt_current_data > "$CURRENT" 2>/dev/null &&
     smdb-read -v -n vdm > "$VDM" 2>/dev/null; then
    cat "$CURRENT" "$VDM" | awk '
      {
        key = $1
        value = $NF
        if (value ~ /^-?[0-9]+([.][0-9]+)?$/) {
          data[key] = value
        }
      }
      END {
        # Confirmed empirical conversion: EngineSpeed raw * 2 = RPM.
        rpm = (("EngineSpeed" in data) ? data["EngineSpeed"] * 2 : "null")

        # Mazda coolant value appears to use the common +40 offset.
        # Keep raw value too so this conversion can be checked against the car.
        coolant = (("EngClnt_Te_Actl" in data) ? data["EngClnt_Te_Actl"] - 40 : "null")

        printf "{"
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
    '
  else
    echo '{"error":"smdb_read_failed"}'
  fi

  # The two bulk reads take a significant part of a second; don't hammer SMDB.
  sleep 0.25
done

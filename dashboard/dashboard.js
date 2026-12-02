(function () {
  "use strict";

  var byId = function (id) { return document.getElementById(id); };
  var lastUpdate = 0;
  var previousUpdate = 0;
  var updateInterval = 0;
  var socket = null;
  var reconnectTimer = null;

  function setText(id, value, decimals) {
    var element = byId(id);
    if (!element) return;
    if (value === null || value === undefined || value === "") {
      element.textContent = "--";
      return;
    }
    var n = Number(value);
    element.textContent = isFinite(n) ? n.toFixed(decimals || 0) : String(value);
  }

  function render(data) {
    if (!data || data.error) {
      if (data && data.error) {
        byId("dataAge").textContent = "COLLECTOR ERROR";
      }
      return;
    }

    var receivedAt = Date.now();
    if (previousUpdate) {
      updateInterval = receivedAt - previousUpdate;
    }
    previousUpdate = receivedAt;
    lastUpdate = receivedAt;

    // VehicleSpeed remains unscaled until checked against the factory display.
    var speed = Number(data.vehicle_speed_kmh);
    if (data.vehicle_speed_kmh !== null && isFinite(speed)) {
      setText("speedValue", speed, 0);
      byId("speedFill").style.height = Math.max(0, Math.min(100, speed / 240 * 100)) + "%";
    }

    var rpm = Number(data.rpm);
    if (data.rpm !== null && isFinite(rpm)) {
      setText("rpmValue", rpm, 0);
      byId("rpmFill").style.height = Math.max(0, Math.min(100, rpm / 8000 * 100)) + "%";
    }

    setText("coolantValue", data.coolant_c, 0);
    setText("loadValue", data.engine_load_raw, 0);
    setText("gearValue", data.gear_raw, 0);
    setText("tripValue", data.trip_raw, 0);
    setText("steeringValue", data.steering_raw, 0);
    setText("fuelValue", data.fuel_raw, 0);
    setText("acceleratorValue", data.accelerator_raw, 0);

    var intervalText = updateInterval ? (updateInterval / 1000).toFixed(2) + "s" : "--";
    var cycleText = (data.cycle_ms !== null && data.cycle_ms !== undefined)
      ? Math.round(Number(data.cycle_ms)) + "ms read" : "-- read";
    byId("dataAge").textContent = "LIVE · " + intervalText + " update · " + cycleText;
    byId("statusDot").className = "status-dot live";
    byId("connectionText").textContent = "LIVE DATA";
  }

  function scheduleReconnect() {
    if (reconnectTimer === null) {
      reconnectTimer = window.setTimeout(function () {
        reconnectTimer = null;
        connect();
      }, 2000);
    }
  }

  function connect() {
    if (!("WebSocket" in window)) {
      byId("statusDot").className = "status-dot";
      byId("connectionText").textContent = "WEBSOCKET UNAVAILABLE";
      return;
    }

    try {
      // The dashboard runs on the CMU, so localhost is the CMU itself.
      socket = new WebSocket("ws://127.0.0.1:9970/");
      socket.onopen = function () {
        byId("statusDot").className = "status-dot live";
        byId("connectionText").textContent = "CONNECTED";
      };
      socket.onmessage = function (event) {
        try {
          render(JSON.parse(event.data));
        } catch (e) {
          byId("dataAge").textContent = "INVALID DATA MESSAGE";
        }
      };
      socket.onclose = function () {
        byId("statusDot").className = "status-dot";
        byId("connectionText").textContent = "RECONNECTING";
        scheduleReconnect();
      };
      socket.onerror = function () {
        try { socket.close(); } catch (e) {}
      };
    } catch (e) {
      byId("connectionText").textContent = "CONNECTING";
      scheduleReconnect();
    }
  }

  function updateClock() {
    var d = new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    byId("clock").textContent = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  updateClock();
  window.setInterval(updateClock, 1000);
  window.setInterval(function () {
    if (lastUpdate && Date.now() - lastUpdate > 2500) {
      byId("dataAge").textContent = "DATA STALE · " + Math.round((Date.now() - lastUpdate) / 1000) + "S";
      byId("statusDot").className = "status-dot";
      byId("connectionText").textContent = "STALE DATA";
    }
  }, 500);

  connect();
}());

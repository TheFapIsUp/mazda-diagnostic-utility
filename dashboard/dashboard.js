(function () {
  "use strict";

  var byId = function (id) { return document.getElementById(id); };
  var lastUpdate = 0;
  var socket = null;
  var demo = {
    speed_kmh: 87,
    rpm: 2450,
    coolant_c: 89,
    engine_load_pct: 42,
    gear: "3",
    trip_km: 12.4,
    steering_deg: 2.5,
    fuel_pct: 68,
    accelerator_pct: 24
  };

  function setText(id, value, decimals) {
    if (value === null || value === undefined || value === "") {
      byId(id).textContent = "--";
      return;
    }
    var n = Number(value);
    byId(id).textContent = isFinite(n) ? n.toFixed(decimals || 0) : String(value);
  }

  function render(data) {
    var speed = Number(data.speed_kmh);
    var rpm = Number(data.rpm);
    if (isFinite(speed)) {
      setText("speedValue", speed, 0);
      byId("speedFill").style.height = Math.max(0, Math.min(100, speed / 240 * 100)) + "%";
    }
    if (isFinite(rpm)) {
      setText("rpmValue", rpm, 0);
      byId("rpmFill").style.height = Math.max(0, Math.min(100, rpm / 8000 * 100)) + "%";
    }
    setText("coolantValue", data.coolant_c, 0);
    setText("loadValue", data.engine_load_pct, 0);
    setText("gearValue", data.gear, 0);
    setText("tripValue", data.trip_km, 1);
    setText("steeringValue", data.steering_deg, 1);
    setText("fuelValue", data.fuel_pct, 0);
    setText("acceleratorValue", data.accelerator_pct, 0);
    lastUpdate = Date.now();
    byId("dataAge").textContent = "DATA UPDATED JUST NOW";
  }

  function connect() {
    if (!("WebSocket" in window)) return;
    try {
      socket = new WebSocket("ws://127.0.0.1:9970/");
      socket.onopen = function () {
        byId("statusDot").className = "status-dot live";
        byId("connectionText").textContent = "LIVE DATA";
      };
      socket.onmessage = function (event) {
        try {
          var data = JSON.parse(event.data);
          render(data);
        } catch (e) { /* Ignore malformed or partial messages. */ }
      };
      socket.onclose = function () {
        byId("statusDot").className = "status-dot";
        byId("connectionText").textContent = "RECONNECTING";
        window.setTimeout(connect, 2000);
      };
      socket.onerror = function () {
        try { socket.close(); } catch (e) {}
      };
    } catch (e) {
      window.setTimeout(connect, 2000);
    }
  }

  function updateClock() {
    var d = new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    byId("clock").textContent = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  // Clearly labelled preview values make the layout testable before the CMU data service exists.
  render(demo);
  updateClock();
  window.setInterval(updateClock, 1000);
  window.setInterval(function () {
    if (lastUpdate && Date.now() - lastUpdate > 2500) {
      byId("dataAge").textContent = "DATA STALE · LAST UPDATE " + Math.round((Date.now() - lastUpdate) / 1000) + "S AGO";
    }
  }, 500);
  connect();
}());
/**
 * Mazda Diagnostics dashboard
 * Reads the independent collector's WebSocket feed; does not subscribe to CASDK VehicleData.
 */
CustomApplicationsHandler.register('app.mazdadiagnostics', new CustomApplication({
  require: {
    js: [],
    css: ['app.css'],
    images: {}
  },

  settings: {
    title: 'Mazda Diagnostics',
    statusbar: true,
    statusbarIcon: false,
    statusbarTitle: 'Diagnostics',
    hasLeftButton: false,
    hasMenuCaret: false,
    hasRightArc: false
  },

  created: function() {
    var root = this.canvas.get(0);
    root.innerHTML =
      '<main class="md-dashboard">' +
        '<header class="md-heading">' +
          '<div><span class="md-brand">MAZDA</span><span class="md-subtitle">LIVE DIAGNOSTICS</span></div>' +
          '<div class="md-connection"><i class="md-dot" data-role="dot"></i><span data-role="connection">WAITING</span></div>' +
        '</header>' +
        '<section class="md-gauges">' +
          '<article class="md-gauge md-speed">' +
            '<div class="md-gauge-head"><span>VEHICLE SPEED</span><b>KM/H*</b></div>' +
            '<div class="md-gauge-content"><div class="md-track"><div class="md-fill" data-role="speed-fill"></div></div>' +
              '<div class="md-reading"><strong data-role="speed">--</strong><small>KM/H</small><div class="md-scale">0 <span>60</span><span>120</span><span>180</span><span>240</span></div></div>' +
            '</div>' +
          '</article>' +
          '<article class="md-gauge md-rpm">' +
            '<div class="md-gauge-head"><span>ENGINE SPEED</span><b>RPM</b></div>' +
            '<div class="md-gauge-content"><div class="md-track"><div class="md-fill" data-role="rpm-fill"></div></div>' +
              '<div class="md-reading"><strong data-role="rpm">--</strong><small>RPM</small><div class="md-scale">0 <span>2K</span><span>4K</span><span>6K</span><span>8K</span></div></div>' +
            '</div>' +
          '</article>' +
        '</section>' +
        '<section class="md-telemetry">' +
          '<div class="md-metric"><label>COOLANT</label><strong data-role="coolant">--</strong><small>°C</small></div>' +
          '<div class="md-metric"><label>ENGINE LOAD</label><strong data-role="load">--</strong><small>RAW</small></div>' +
          '<div class="md-metric md-gear"><label>GEAR CODE</label><strong data-role="gear">--</strong><small>RAW</small></div>' +
          '<div class="md-metric"><label>TRIP DATA</label><strong data-role="trip">--</strong><small>RAW</small></div>' +
          '<div class="md-metric"><label>STEERING</label><strong data-role="steering">--</strong><small>RAW</small></div>' +
          '<div class="md-metric"><label>FUEL</label><strong data-role="fuel">--</strong><small>RAW</small></div>' +
          '<div class="md-metric"><label>ACCELERATOR</label><strong data-role="accelerator">--</strong><small>RAW</small></div>' +
        '</section>' +
        '<footer class="md-footer"><span data-role="feed">Connecting to vehicle data…</span><span>RAW VALUES WHERE UNVERIFIED</span></footer>' +
      '</main>';

    this._md = {
      root: root,
      socket: null,
      reconnect: null,
      staleTimer: null,
      lastUpdate: 0,
      previousUpdate: 0,
      updateInterval: 0
    };

    this._mdSetText = function(role, value, decimals) {
      var el = root.querySelector('[data-role="' + role + '"]');
      if (!el) return;
      if (value === null || value === undefined || value === '') {
        el.textContent = '--';
        return;
      }
      var n = Number(value);
      el.textContent = isFinite(n) ? n.toFixed(decimals || 0) : String(value);
    };

    this._mdRender = function(data) {
      if (!data || data.error) {
        root.querySelector('[data-role="feed"]').textContent = 'COLLECTOR ERROR';
        return;
      }

      var now = Date.now();
      if (this._md.previousUpdate) this._md.updateInterval = now - this._md.previousUpdate;
      this._md.previousUpdate = now;
      this._md.lastUpdate = now;

      var speed = Number(data.vehicle_speed_kmh);
      if (data.vehicle_speed_kmh !== null && isFinite(speed)) {
        this._mdSetText('speed', speed, 0);
        root.querySelector('[data-role="speed-fill"]').style.height =
          Math.max(0, Math.min(100, speed / 240 * 100)) + '%';
      }

      var rpm = Number(data.rpm);
      if (data.rpm !== null && isFinite(rpm)) {
        this._mdSetText('rpm', rpm, 0);
        root.querySelector('[data-role="rpm-fill"]').style.height =
          Math.max(0, Math.min(100, rpm / 8000 * 100)) + '%';
      }

      this._mdSetText('coolant', data.coolant_c, 0);
      this._mdSetText('load', data.engine_load_raw, 0);
      this._mdSetText('gear', data.gear_raw, 0);
      this._mdSetText('trip', data.trip_raw, 0);
      this._mdSetText('steering', data.steering_raw, 0);
      this._mdSetText('fuel', data.fuel_raw, 0);
      this._mdSetText('accelerator', data.accelerator_raw, 0);

      var interval = this._md.updateInterval
        ? (this._md.updateInterval / 1000).toFixed(2) + 's update'
        : '-- update';
      var cycle = data.cycle_ms !== null && data.cycle_ms !== undefined
        ? Math.round(Number(data.cycle_ms)) + 'ms read' : '-- read';
      root.querySelector('[data-role="feed"]').textContent = 'LIVE · ' + interval + ' · ' + cycle;
      root.querySelector('[data-role="dot"]').className = 'md-dot md-live';
      root.querySelector('[data-role="connection"]').textContent = 'LIVE DATA';
    }.bind(this);

    this._mdConnect = function() {
      if (!this._md || !('WebSocket' in window)) {
        root.querySelector('[data-role="connection"]').textContent = 'NO WEBSOCKET';
        return;
      }
      try {
        var ws = new WebSocket('ws://127.0.0.1:9970/');
        this._md.socket = ws;
        ws.onopen = function() {
          root.querySelector('[data-role="connection"]').textContent = 'CONNECTED';
        };
        ws.onmessage = function(event) {
          try { this._mdRender(JSON.parse(event.data)); }
          catch (e) { root.querySelector('[data-role="feed"]').textContent = 'INVALID DATA'; }
        }.bind(this);
        ws.onclose = function() {
          if (!this._md) return;
          root.querySelector('[data-role="dot"]').className = 'md-dot';
          root.querySelector('[data-role="connection"]').textContent = 'RECONNECTING';
          if (this._md.reconnect === null) {
            this._md.reconnect = setTimeout(function() {
              this._md.reconnect = null;
              this._mdConnect();
            }.bind(this), 2000);
          }
        }.bind(this);
        ws.onerror = function() { try { ws.close(); } catch (e) {} };
      } catch (e) {
        root.querySelector('[data-role="connection"]').textContent = 'CONNECTING';
        if (this._md.reconnect === null) {
          this._md.reconnect = setTimeout(function() {
            this._md.reconnect = null;
            this._mdConnect();
          }.bind(this), 2000);
        }
      }
    }.bind(this);

    this._mdStaleCheck = function() {
      if (!this._md || !this._md.lastUpdate) return;
      var age = Date.now() - this._md.lastUpdate;
      if (age > 2500) {
        root.querySelector('[data-role="feed"]').textContent = 'DATA STALE · ' + Math.round(age / 1000) + 'S';
        root.querySelector('[data-role="dot"]').className = 'md-dot';
        root.querySelector('[data-role="connection"]').textContent = 'STALE DATA';
      }
    }.bind(this);
  },

  focused: function() {
    if (!this._md) return;
    this._mdConnect();
    this._md.staleTimer = setInterval(this._mdStaleCheck, 500);
  },

  lost: function() {
    if (!this._md) return;
    if (this._md.reconnect !== null) {
      clearTimeout(this._md.reconnect);
      this._md.reconnect = null;
    }
    if (this._md.staleTimer !== null) {
      clearInterval(this._md.staleTimer);
      this._md.staleTimer = null;
    }
    if (this._md.socket) {
      this._md.socket.onclose = null;
      this._md.socket.close();
      this._md.socket = null;
    }
  }
}));

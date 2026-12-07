(() => {
  if (localStorage.getItem("belowground.level2Unlocked") !== "true") {
    window.location.replace("level1.html");
    return;
  }

  const canvas = document.querySelector("#mine");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#hint");
  const status = document.querySelector("#lab-status");
  const statusText = document.querySelector("#lab-status-text");
  const level3Unlock = document.querySelector("#level3-unlock");
  const level3UnlockText = document.querySelector("#level3-unlock-text");
  const calibrationSuccess = document.querySelector("#calibration-success");
  const level3Continue = document.querySelector("#level3-continue");
  const level3UnlockKey = "belowground.level3Unlocked";
  let level3Unlocked = localStorage.getItem(level3UnlockKey) === "true";
  const width = 960;
  const height = 540;
  const keys = new Set();
  const player = { x: 430, velocity: 0, facing: 1, step: 0 };
  const stations = [
    {
      x: 132,
      title: "TUBE STATION 01",
      code: "TUBE-01",
      gaugeIndex: 0,
      gaugeLabel: "BARO A",
      range: [.62, .8],
      calibrationRange: [.84, .92],
      phase: 0,
      active: false,
      pressure: .24,
      stage: "standby",
      activationStartedAt: 0,
      located: false
    },
    {
      x: 828,
      title: "TUBE STATION 02",
      code: "TUBE-02",
      gaugeIndex: 2,
      gaugeLabel: "BARO C",
      range: [.36, .54],
      calibrationRange: [.82, .9],
      phase: Math.PI,
      active: false,
      pressure: .24,
      stage: "standby",
      activationStartedAt: 0,
      located: false
    }
  ];
  const tubes = [
    { x: 290, title: "BARO A", offset: -.08, tint: "#5bdcf7" },
    { x: 500, title: "BARO B", offset: .06, tint: "#76e8d2" },
    { x: 710, title: "BARO C", offset: -.01, tint: "#9fc5ff" }
  ];
  const calibration = {
    x: 395,
    active: false,
    calibrated: false,
    startedAt: 0,
    readyAnnounced: false
  };
  let elapsed = 0;
  let previousTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function getStationGaugeValue(station) {
    if (station.active) return station.pressure;
    return .5 + .42 * Math.sin(elapsed * 1.15 + station.phase);
  }

  function isStationInOperatingRange(station) {
    const reading = getStationGaugeValue(station);
    return reading >= station.range[0] && reading <= station.range[1];
  }

  function isCalibrationPressureReady(station) {
    const reading = getStationGaugeValue(station);
    return station.stage === "stable"
      && reading >= station.calibrationRange[0]
      && reading <= station.calibrationRange[1];
  }

  function areCalibrationConditionsReady() {
    return stations.every(isCalibrationPressureReady);
  }

  function getActivationStage(station) {
    if (!station.active) return "standby";
    const time = elapsed - station.activationStartedAt;
    if (time < .55) return "valves";
    if (time < 1.25) return "tubes";
    if (time < 2.15) return "pressure";
    return "stable";
  }

  function syncStatus() {
    const stableCount = stations.filter((station) => station.stage === "stable").length;
    const activeCount = stations.filter((station) => station.active).length;
    const statusClass = calibration.calibrated
      ? "online"
      : activeCount > 0 || calibration.active ? "starting" : "offline";
    status.classList.remove("offline", "starting", "online");
    status.classList.add(statusClass);
    statusText.textContent = calibration.calibrated
      ? "SYSTEM CALIBRATED"
      : calibration.active
        ? "CALIBRATING SYSTEM"
        : activeCount > 0
          ? `STATIONS ${stableCount}/${stations.length} STABLE`
          : "0/2 STATIONS ONLINE";
  }

  function syncLevel3Unlock() {
    level3Unlock.classList.toggle("unlocked", level3Unlocked);
    level3Unlock.classList.toggle("locked", !level3Unlocked);
    level3Unlock.setAttribute("aria-disabled", String(!level3Unlocked));
    level3Unlock.tabIndex = level3Unlocked ? 0 : -1;
    level3UnlockText.textContent = level3Unlocked ? "LEVEL 03 UNLOCKED" : "LEVEL 03 LOCKED";
  }

  function announceCalibrationSuccess() {
    if (!level3Unlocked) {
      localStorage.setItem(level3UnlockKey, "true");
      level3Unlocked = true;
      syncLevel3Unlock();
    }
    calibrationSuccess.hidden = false;
    level3Continue.focus({ preventScroll: true });
  }

  syncLevel3Unlock();
  level3Unlock.addEventListener("click", (event) => {
    if (!level3Unlocked) event.preventDefault();
  });

  function path(points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  }

  function polygon(points, fill, stroke, lineWidth = 1) {
    path(points);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function roundedPanel(x, y, w, h, radius, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawRoom() {
    const wall = ctx.createLinearGradient(0, 0, 0, height);
    wall.addColorStop(0, "#1c2b49");
    wall.addColorStop(.42, "#31516b");
    wall.addColorStop(.78, "#465067");
    wall.addColorStop(1, "#30354e");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, height);

    for (const [x, y, radius, color] of [
      [185, 280, 220, "#35c6d51b"],
      [500, 205, 260, "#a181e01c"],
      [805, 280, 220, "#56e1c41a"]
    ]) {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "#10182b00");
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    polygon([[0, 0], [205, 0], [190, 50], [148, 88], [121, 142], [82, 176], [40, 183], [0, 166]], "#273b5b");
    polygon([[960, 0], [770, 0], [798, 52], [844, 92], [872, 146], [923, 178], [960, 166]], "#3c3b60");
    polygon([[0, 212], [50, 194], [93, 210], [128, 254], [85, 286], [36, 276], [0, 292]], "#36596c");
    polygon([[960, 218], [910, 196], [869, 215], [830, 255], [874, 285], [926, 276], [960, 294]], "#4d4a6c");

    ctx.strokeStyle = "#b4d7e72e";
    ctx.lineWidth = 2;
    for (const points of [
      [[0, 121], [48, 108], [91, 124], [132, 108], [174, 122]],
      [[0, 154], [41, 143], [86, 157], [124, 146], [153, 157]],
      [[786, 105], [827, 120], [870, 106], [914, 122], [960, 112]],
      [[827, 151], [869, 140], [914, 154], [960, 146]]
    ]) {
      path(points);
      ctx.stroke();
    }

    ctx.fillStyle = "#17253c";
    ctx.fillRect(0, 0, width, 54);
    ctx.fillStyle = "#7394a9";
    ctx.fillRect(0, 53, width, 3);
    ctx.fillStyle = "#29334c";
    ctx.fillRect(0, 57, width, 8);

    for (const x of [105, 855]) {
      ctx.fillStyle = "#26334b";
      ctx.fillRect(x - 9, 60, 18, 322);
      ctx.fillStyle = "#82a2b3";
      ctx.fillRect(x - 2, 60, 4, 321);
      ctx.fillStyle = "#d19a58";
      ctx.fillRect(x - 16, 59, 32, 8);
      ctx.fillRect(x - 15, 375, 30, 8);
    }

    for (const x of [210, 480, 750]) {
      ctx.fillStyle = "#263750";
      ctx.fillRect(x - 3, 54, 6, 48);
      const lamp = ctx.createRadialGradient(x, 109, 2, x, 109, 66);
      lamp.addColorStop(0, "#ffe6a566");
      lamp.addColorStop(1, "#ffc86700");
      ctx.fillStyle = lamp;
      ctx.fillRect(x - 66, 43, 132, 132);
      roundedPanel(x - 15, 100, 30, 12, 4, "#e7bb72", "#fff1bd");
      ctx.fillStyle = "#fff4d8";
      ctx.fillRect(x - 7, 103, 14, 3);
    }

    ctx.fillStyle = "#19263b";
    ctx.fillRect(0, 435, width, 105);
    const floor = ctx.createLinearGradient(0, 438, 0, height);
    floor.addColorStop(0, "#596076");
    floor.addColorStop(.22, "#39455e");
    floor.addColorStop(1, "#202c45");
    polygon([[0, 445], [110, 441], [226, 446], [351, 441], [486, 446], [615, 441], [742, 446], [861, 441], [960, 445], [960, 540], [0, 540]], floor);

    ctx.strokeStyle = "#a9bed63b";
    ctx.lineWidth = 1;
    for (let x = 20; x < width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 450);
      ctx.lineTo(x + 24, 540);
      ctx.stroke();
    }
    ctx.strokeStyle = "#f3bd6588";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 446);
    ctx.lineTo(960, 446);
    ctx.stroke();
    ctx.strokeStyle = "#f3bd653d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 451);
    ctx.lineTo(960, 451);
    ctx.stroke();
  }

  function drawPipe(points, active, widthPx = 15) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    path(points);
    ctx.strokeStyle = "#18253b";
    ctx.lineWidth = widthPx + 7;
    ctx.stroke();
    path(points);
    ctx.strokeStyle = "#71869b";
    ctx.lineWidth = widthPx;
    ctx.stroke();
    path(points);
    ctx.strokeStyle = "#a7bdc8";
    ctx.lineWidth = 3;
    ctx.stroke();
    path(points);
    ctx.strokeStyle = active ? "#57e7f2" : "#596f85";
    ctx.lineWidth = active ? 5 : 2;
    if (active) {
      ctx.shadowColor = "#45d9ff";
      ctx.shadowBlur = 12;
      ctx.setLineDash([9, 13]);
      ctx.lineDashOffset = -elapsed * 28;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.shadowBlur = 0;
  }

  function drawPipework() {
    const anyActive = stations.some((station) => station.active);
    drawPipe([[150, 221], [150, 209], [810, 209], [810, 221]], anyActive, 16);
    for (let i = 0; i < tubes.length; i++) {
      const station = stations.find((item) => item.gaugeIndex === i);
      const flowing = station ? station.active : anyActive;
      const tube = tubes[i];
      drawPipe([[tube.x, 209], [tube.x, 240]], flowing, 11);
      drawPipe([[tube.x, 412], [tube.x, 426]], flowing, 11);
    }
    drawPipe([[150, 426], [810, 426]], anyActive, 14);
    drawPipe([[150, 338], [150, 209]], stations[0].active, 11);
    drawPipe([[810, 338], [810, 209]], stations[1].active, 11);

    drawValve(150, 266, stations[0].active);
    drawValve(810, 266, stations[1].active);
    drawValve(395, 209, anyActive);
    drawValve(605, 426, anyActive);
  }

  function drawValve(x, y, active) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#24334b";
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = active ? "#ffcd76" : "#91a4b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(active ? elapsed * .7 : -.35);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -12);
      ctx.stroke();
    }
    ctx.fillStyle = active ? "#71eee0" : "#b5c3d0";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGauge(x, y, value, label, tint, operatingRange = null) {
    const radius = 37;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = tint;
    ctx.shadowBlur = 12;
    const rim = ctx.createLinearGradient(-radius, -radius, radius, radius);
    rim.addColorStop(0, "#d5e7ee");
    rim.addColorStop(.38, "#7189a2");
    rim.addColorStop(1, "#283852");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#17263e";
    ctx.beginPath();
    ctx.arc(0, 0, radius - 5, 0, Math.PI * 2);
    ctx.fill();

    const start = Math.PI * .75;
    const end = Math.PI * 2.25;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#f1c878";
    ctx.beginPath();
    ctx.arc(0, 0, 27, start, start + (end - start) * .64);
    ctx.stroke();
    ctx.strokeStyle = "#e4777e";
    ctx.beginPath();
    ctx.arc(0, 0, 27, start + (end - start) * .64, end);
    ctx.stroke();

    if (operatingRange) {
      ctx.save();
      ctx.shadowColor = "#62ffc2";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = "#6dffc7";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        27,
        start + (end - start) * operatingRange[0],
        start + (end - start) * operatingRange[1]
      );
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i <= 10; i++) {
      const angle = start + (end - start) * i / 10;
      const inner = i % 2 === 0 ? 20 : 23;
      ctx.strokeStyle = "#c5d6e5";
      ctx.lineWidth = i % 2 === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * 25, Math.sin(angle) * 25);
      ctx.stroke();
    }

    const needleAngle = start + (end - start) * clamp(value, 0, 1);
    ctx.strokeStyle = "#ff8586";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needleAngle) * 21, Math.sin(needleAngle) * 21);
    ctx.stroke();
    ctx.fillStyle = "#f2f6ff";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#eaf7ff";
    ctx.font = "700 9px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.round(value * 100)}`, 0, 16);
    ctx.fillStyle = tint;
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText(label, 0, 52);
    ctx.fillStyle = "#9fb7cd";
    ctx.font = "7px ui-sans-serif, system-ui";
    ctx.fillText("kPa", 0, 27);
    ctx.restore();
  }

  function drawTube(tube, index) {
    const left = tube.x - 34;
    const right = tube.x + 34;
    const top = 240;
    const bottom = 414;
    const station = stations.find((item) => item.gaugeIndex === index);
    const activeStations = stations.filter((item) => item.active);
    const tubeProgress = station
      ? station.active
        ? clamp((elapsed - station.activationStartedAt) / .82, 0, 1)
        : 1
      : activeStations.length
        ? Math.max(...activeStations.map((item) =>
          clamp((elapsed - item.activationStartedAt - .38) / .82, 0, 1)))
        : 1;
    const tubePressure = station
      ? station.active ? .24 + (station.pressure - .24) * tubeProgress : .24
      : activeStations.length
        ? .24 + (
          activeStations.reduce((total, item) => total + item.pressure, 0) / activeStations.length - .24
        ) * tubeProgress
        : .24;
    const fillFraction = clamp(
      .22 + tubePressure * .55 + tube.offset + Math.sin(elapsed * 2.2 + index) * .018,
      .14,
      .84
    );
    const fluidTop = bottom - (bottom - top - 8) * fillFraction;

    ctx.fillStyle = "#202c42";
    ctx.fillRect(left - 8, top + 8, 8, 18);
    ctx.fillRect(right, top + 8, 8, 18);
    ctx.fillRect(left - 8, bottom - 25, 8, 18);
    ctx.fillRect(right, bottom - 25, 8, 18);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left + 15, top);
    ctx.lineTo(right - 15, top);
    ctx.quadraticCurveTo(right, top, right, top + 15);
    ctx.lineTo(right, bottom - 15);
    ctx.quadraticCurveTo(right, bottom, right - 15, bottom);
    ctx.lineTo(left + 15, bottom);
    ctx.quadraticCurveTo(left, bottom, left, bottom - 15);
    ctx.lineTo(left, top + 15);
    ctx.quadraticCurveTo(left, top, left + 15, top);
    ctx.closePath();
    ctx.clip();

    const glass = ctx.createLinearGradient(left, top, right, top);
    glass.addColorStop(0, "#d8f6ff22");
    glass.addColorStop(.22, "#c2f4ff40");
    glass.addColorStop(.5, "#b8ecff0e");
    glass.addColorStop(.82, "#d6f5ff38");
    glass.addColorStop(1, "#b2e9ff18");
    ctx.fillStyle = glass;
    ctx.fillRect(left, top, right - left, bottom - top);

    const liquid = ctx.createLinearGradient(0, fluidTop, 0, bottom);
    liquid.addColorStop(0, tube.tint + "cc");
    liquid.addColorStop(.12, "#1bbcf0d9");
    liquid.addColorStop(1, "#173d91ed");
    ctx.fillStyle = liquid;
    ctx.beginPath();
    ctx.moveTo(left + 3, fluidTop);
    ctx.bezierCurveTo(left + 16, fluidTop - 3, right - 18, fluidTop + 3, right - 3, fluidTop);
    ctx.lineTo(right - 3, bottom);
    ctx.lineTo(left + 3, bottom);
    ctx.closePath();
    ctx.fill();

    for (let bubble = 0; bubble < 4; bubble++) {
      const liquidHeight = Math.max(12, bottom - fluidTop - 8);
      const bubbleY = bottom - 5 - ((elapsed * (18 + bubble * 4) + bubble * 39 + index * 23) % liquidHeight);
      const bubbleX = tube.x + Math.sin(elapsed * 2 + bubble * 4) * 14;
      ctx.strokeStyle = "#d5fbff99";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bubbleX, bubbleY, 2 + bubble % 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const indicatorPulse = .62 + Math.sin(elapsed * 8 + index) * .3;
    ctx.save();
    ctx.globalAlpha = station ? station.active ? indicatorPulse : .35 : activeStations.length ? indicatorPulse : .35;
    ctx.shadowColor = tube.tint;
    ctx.shadowBlur = 12;
    ctx.fillStyle = tube.tint;
    ctx.beginPath();
    ctx.arc(tube.x, fluidTop - 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#d9f6ffb0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 15, top);
    ctx.lineTo(right - 15, top);
    ctx.quadraticCurveTo(right, top, right, top + 15);
    ctx.lineTo(right, bottom - 15);
    ctx.quadraticCurveTo(right, bottom, right - 15, bottom);
    ctx.lineTo(left + 15, bottom);
    ctx.quadraticCurveTo(left, bottom, left, bottom - 15);
    ctx.lineTo(left, top + 15);
    ctx.quadraticCurveTo(left, top, left + 15, top);
    ctx.stroke();

    ctx.strokeStyle = "#ecfbff66";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left + 8, top + 21);
    ctx.lineTo(left + 8, bottom - 23);
    ctx.stroke();
    ctx.strokeStyle = "#f0d384";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left - 3, top + 7);
    ctx.lineTo(right + 3, top + 7);
    ctx.moveTo(left - 3, bottom - 7);
    ctx.lineTo(right + 3, bottom - 7);
    ctx.stroke();

    for (let tick = 0; tick <= 8; tick++) {
      const y = top + 25 + tick * 16;
      ctx.strokeStyle = "#d9f5ff8a";
      ctx.lineWidth = tick % 2 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(right - (tick % 2 === 0 ? 14 : 9), y);
      ctx.lineTo(right - 4, y);
      ctx.stroke();
    }

    ctx.fillStyle = "#dfebf7";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(tube.title, tube.x, 232);
  }

  function drawPanel(station) {
    const x = station.x;
    const top = 330;
    const widthPx = 108;
    const heightPx = 116;
    const nearby = Math.abs(player.x - x) <= 94;
    const active = station.active;
    const searching = !station.located;
    const rangeReady = !active && isStationInOperatingRange(station);
    const calibrationReady = isCalibrationPressureReady(station);
    const stageIndex = { standby: -1, valves: 0, tubes: 1, pressure: 2, stable: 3 }[station.stage];
    const readout = active
      ? station.stage === "stable"
        ? calibrationReady ? "CAL READY" : "SETTLING"
        : { standby: "FLOW HOLD", valves: "VALVES", tubes: "TUBES", pressure: "PRESSURE", stable: "STABLE" }[station.stage]
      : rangeReady ? "RANGE READY" : "WAIT RANGE";

    ctx.save();
    const pulse = .65 + Math.sin(elapsed * 3.2 + station.phase) * .2;
    ctx.globalAlpha = searching ? pulse : .32;
    const halo = ctx.createRadialGradient(x, top + 52, 4, x, top + 52, 112);
    halo.addColorStop(0, "#56e9ff77");
    halo.addColorStop(1, "#56e9ff00");
    ctx.fillStyle = halo;
    ctx.fillRect(x - 112, top - 60, 224, 180);
    ctx.restore();

    ctx.fillStyle = "#222a42";
    ctx.fillRect(x - 42, top + heightPx, 84, 8);
    roundedPanel(
      x - widthPx / 2,
      top,
      widthPx,
      heightPx,
      8,
      "#304866",
      "#82f0ff"
    );
    roundedPanel(x - 47, top + 7, 94, 20, 5, "#1b2942", "#79eaff");
    ctx.fillStyle = "#bad4e8";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "left";
    ctx.fillText(station.code, x - 40, top + 20);
    ctx.textAlign = "right";
    ctx.fillStyle = calibrationReady || rangeReady
      ? "#81ffd4"
      : active ? "#ffe39b" : "#ff9288";
    ctx.fillText(
      calibrationReady ? "CAL READY" : rangeReady ? "RANGE" : active ? "ACTIVE" : "STANDBY",
      x + 40,
      top + 20
    );

    roundedPanel(x - 39, top + 34, 48, 32, 4, "#0e1e35", "#477b9a");
    ctx.fillStyle = active ? "#65e8f4" : rangeReady ? "#78ffc8" : "#76a6bb";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(readout, x - 15, top + 48);
    const panelReading = getStationGaugeValue(station);
    ctx.fillStyle = active ? "#7affd0" : rangeReady ? "#78ffc8" : "#efa77f";
    ctx.fillRect(x - 31, top + 54, 31 * clamp((panelReading - .1) / .9, .12, 1), 4);
    ctx.fillStyle = "#42546c";
    ctx.fillRect(x + 17, top + 37, 22, 7);
    ctx.fillRect(x + 17, top + 49, 22, 7);
    ctx.fillStyle = active ? "#59e5c4" : rangeReady ? "#62e9ff" : "#70869f";
    ctx.beginPath();
    ctx.arc(x + 20 + (active ? 14 : 0), top + 40.5, 3, 0, Math.PI * 2);
    ctx.arc(x + 20 + (active ? 14 : 0), top + 52.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d2e0eb";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "left";
    ctx.fillText(station.title, x - 39, top + 81);
    ctx.fillStyle = "#849bb0";
    ctx.font = "7px ui-sans-serif, system-ui";
    ctx.fillText(active ? `CAL ${station.gaugeLabel}` : `WATCH ${station.gaugeLabel}`, x - 39, top + 94);

    ctx.fillStyle = "#1a2941";
    ctx.beginPath();
    ctx.arc(x + 25, top + 88, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffcb79";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 25, top + 88, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#eaf4fb";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 25, top + 88);
    ctx.lineTo(x + 29, top + (active ? 81 : 90));
    ctx.stroke();

    for (let light = 0; light < 3; light++) {
      const lit = active && stageIndex >= light;
      const pulsing = active && stageIndex === light && stageIndex < 3;
      ctx.fillStyle = lit ? "#76f4e3" : "#52627a";
      ctx.shadowColor = "#6fe9ff";
      ctx.shadowBlur = pulsing ? 10 + Math.sin(elapsed * 12) * 4 : lit ? 4 : 0;
      ctx.beginPath();
      ctx.arc(x - 19 + light * 19, top + 107, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    if (searching) {
      const beaconY = top - 49 + Math.sin(elapsed * 3.2) * 4;
      ctx.save();
      ctx.shadowColor = "#6deaff";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#9df6ff";
      ctx.beginPath();
      ctx.moveTo(x, beaconY + 9);
      ctx.lineTo(x - 7, beaconY - 2);
      ctx.lineTo(x + 7, beaconY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#d8fcff";
      ctx.font = "700 8px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(station.title, x, top - 61);
    } else if (nearby) {
      ctx.fillStyle = "#14243aeF";
      roundedPanel(
        x - 48,
        top - 27,
        96,
        19,
        5,
        "#172843f2",
        active ? "#ffe39b" : rangeReady ? "#74ffc6" : "#77e3ed"
      );
      ctx.fillStyle = "#d9fbff";
      ctx.font = "700 8px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      const prompt = active
        ? calibration.calibrated
          ? "SYSTEM COMPLETE"
          : station.stage === "stable" ? "USE CAL CONSOLE" : "ACTIVATING..."
        : rangeReady ? "E  ACTIVATE STATION" : `WAIT FOR ${station.gaugeLabel} RANGE`;
      ctx.fillText(prompt, x, top - 14);
    }
  }

  function drawCalibrationConsole() {
    const x = calibration.x;
    const top = 330;
    const widthPx = 104;
    const heightPx = 88;
    const nearby = Math.abs(player.x - x) <= 86;
    const stable = stations.every((station) => station.stage === "stable");
    const conditionsReady = areCalibrationConditionsReady();
    const label = calibration.calibrated
      ? "SYSTEM VERIFIED"
      : calibration.active
        ? "CALIBRATING"
        : !stable ? "STABILIZE TUBES" : conditionsReady ? "READY TO CALIBRATE" : "WAIT FOR BANDS";
    const border = calibration.calibrated || conditionsReady
      ? "#7cffd0"
      : calibration.active ? "#ffd46e" : "#8da8c3";

    roundedPanel(x - widthPx / 2, top, widthPx, heightPx, 7, "#34425c", border);
    roundedPanel(x - 43, top + 6, 86, 15, 4, "#17263e", border);
    ctx.fillStyle = "#e7f2ff";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("SYSTEM CAL", x, top + 16);
    ctx.fillStyle = calibration.calibrated ? "#7affd0" : conditionsReady ? "#8affd5" : "#ffca76";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.fillText(label, x, top + 32);

    for (let i = 0; i < stations.length; i++) {
      const station = stations[i];
      const y = top + 45 + i * 12;
      const ready = isCalibrationPressureReady(station);
      const value = getStationGaugeValue(station);
      const center = (station.calibrationRange[0] + station.calibrationRange[1]) / 2;
      const spread = (station.calibrationRange[1] - station.calibrationRange[0]) / 2;
      const fill = ready ? 1 : clamp(1 - Math.abs(value - center) / (spread * 2), 0, 1);
      ctx.textAlign = "left";
      ctx.fillStyle = "#c9d9e9";
      ctx.font = "700 6px ui-sans-serif, system-ui";
      ctx.fillText(station.gaugeLabel, x - 43, y + 5);
      ctx.fillStyle = "#18283f";
      ctx.fillRect(x - 13, y, 44, 5);
      ctx.fillStyle = ready ? "#72ffd0" : "#65c8e8";
      ctx.fillRect(x - 13, y, 44 * fill, 5);
      ctx.fillStyle = ready ? "#8affd5" : "#8399b1";
      ctx.beginPath();
      ctx.arc(x + 38, y + 2.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (calibration.active) {
      const progress = clamp((elapsed - calibration.startedAt) / 2.8, 0, 1);
      ctx.fillStyle = "#1a2941";
      ctx.fillRect(x - 43, top + 75, 86, 5);
      ctx.fillStyle = "#71ffd1";
      ctx.fillRect(x - 43, top + 75, 86 * progress, 5);
    }

    if (nearby) {
      const prompt = calibration.calibrated
        ? "SYSTEM CALIBRATED"
        : calibration.active
          ? "CALIBRATION IN PROGRESS"
          : conditionsReady ? "E  CALIBRATE SYSTEM" : !stable ? "ACTIVATE BOTH STATIONS" : "WAIT FOR CAL BANDS";
      roundedPanel(
        x - 52,
        top - 25,
        104,
        18,
        5,
        "#172843f2",
        calibration.calibrated || conditionsReady ? "#74ffc6" : "#77e3ed"
      );
      ctx.fillStyle = "#e0faff";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(prompt, x, top - 13);
    }
  }

  function drawPlayer() {
    const moving = Math.abs(player.velocity) > 8;
    const stride = moving ? Math.sin(player.step) * 4 : 0;
    const bob = moving ? Math.abs(Math.sin(player.step)) * 1.5 : 0;
    const feetY = 444 - bob;

    ctx.fillStyle = "#10182d99";
    ctx.beginPath();
    ctx.ellipse(player.x, 447, 17, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(player.x, feetY);
    ctx.scale(player.facing, 1);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#293755";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-5, -27);
    ctx.lineTo(-7 - stride, -5);
    ctx.moveTo(5, -27);
    ctx.lineTo(7 + stride, -5);
    ctx.stroke();
    ctx.fillStyle = "#f2b766";
    ctx.beginPath();
    ctx.ellipse(-9 - stride, -4, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(6 + stride, -4, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#573e76";
    ctx.fillRect(-14, -56, 8, 22);
    ctx.fillStyle = "#f0a86f";
    ctx.beginPath();
    ctx.ellipse(0, -67, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#56384c";
    ctx.beginPath();
    ctx.ellipse(-1, -75, 10, 6, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    const jacket = ctx.createLinearGradient(-13, -57, 14, -31);
    jacket.addColorStop(0, "#f18c68");
    jacket.addColorStop(.5, "#d65d79");
    jacket.addColorStop(1, "#784fb0");
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.moveTo(-10, -57);
    ctx.quadraticCurveTo(0, -62, 10, -57);
    ctx.lineTo(14, -31);
    ctx.lineTo(-13, -31);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f6d078";
    ctx.fillRect(-13, -36, 27, 4);

    ctx.strokeStyle = "#f18c68";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-9, -53);
    ctx.lineTo(-15, -39 + stride * .25);
    ctx.moveTo(9, -53);
    ctx.lineTo(15, -40 - stride * .25);
    ctx.stroke();
    ctx.fillStyle = "#ffd08b";
    ctx.beginPath();
    ctx.arc(-15, -38 + stride * .25, 3, 0, Math.PI * 2);
    ctx.arc(15, -39 - stride * .25, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#31466c";
    ctx.beginPath();
    ctx.moveTo(-12, -75);
    ctx.quadraticCurveTo(-11, -89, 1, -89);
    ctx.quadraticCurveTo(13, -88, 14, -75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd064";
    ctx.beginPath();
    ctx.ellipse(1, -78, 17, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffad55";
    ctx.beginPath();
    ctx.ellipse(1, -81, 12, 7, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5b4";
    ctx.beginPath();
    ctx.arc(14, -78, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOverlay() {
    const vignette = ctx.createRadialGradient(480, 250, 190, 480, 250, 650);
    vignette.addColorStop(0, "#10162b00");
    vignette.addColorStop(1, "#10162b70");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = "left";
    ctx.fillStyle = "#e9f2ff";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText("BAROMETRIC LAB", 26, 32);
    ctx.fillStyle = "#afc8dc";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText("PRESSURE NETWORK  ·  BAY 02", 26, 49);
    ctx.fillStyle = "#6fe6df";
    ctx.fillRect(26, 60, 44, 2);

    const stableCount = stations.filter((station) => station.stage === "stable").length;
    ctx.textAlign = "right";
    ctx.fillStyle = "#f1d68e";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText(
      calibration.calibrated
        ? "SYSTEM CALIBRATED"
        : calibration.active
          ? "SYSTEM CALIBRATION IN PROGRESS"
          : `TUBE STATIONS STABLE: ${stableCount}/2`,
      934,
      32
    );
    ctx.fillStyle = "#b4cbdb";
    ctx.font = "10px ui-sans-serif, system-ui";
    const gaugeStatus = stations.map((station) => {
      const state = station.active
        ? isCalibrationPressureReady(station) ? "CAL READY" : station.stage === "stable" ? "SETTLING" : station.stage.toUpperCase()
        : isStationInOperatingRange(station) ? "READY" : "WAIT";
      return `${station.gaugeLabel} ${state}`;
    }).join(" · ");
    ctx.fillText(gaugeStatus, 934, 49);
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawRoom();
    drawPipework();
    for (let i = 0; i < tubes.length; i++) {
      const station = stations.find((item) => item.gaugeIndex === i);
      const reading = station
        ? getStationGaugeValue(station)
        : .26 + Math.sin(elapsed * .8 + 1) * .035;
      drawGauge(
        tubes[i].x,
        150,
        clamp(reading, 0, 1),
        tubes[i].title,
        tubes[i].tint,
        station ? station.active ? station.calibrationRange : station.range : null
      );
    }
    for (let i = 0; i < tubes.length; i++) drawTube(tubes[i], i);
    stations.forEach(drawPanel);
    drawCalibrationConsole();
    drawPlayer();
    drawOverlay();
  }

  function setStationActive(station) {
    station.pressure = getStationGaugeValue(station);
    station.active = true;
    station.activationStartedAt = elapsed;
    station.stage = "valves";
    syncStatus();
  }

  function update(delta) {
    const direction = (
      keys.has("ArrowRight") || keys.has("d") || keys.has("D") ? 1 : 0
    ) - (
      keys.has("ArrowLeft") || keys.has("a") || keys.has("A") ? 1 : 0
    );
    const targetVelocity = direction * 165;
    player.velocity += (targetVelocity - player.velocity) * Math.min(1, 12 * delta);
    if (Math.abs(player.velocity) < .5) player.velocity = 0;
    player.x = clamp(player.x + player.velocity * delta, 24, width - 24);
    if (direction) {
      player.facing = direction;
      player.step += delta * 11;
    }

    for (const station of stations) {
      if (!station.located && Math.abs(player.x - station.x) <= 112) {
        station.located = true;
        hint.textContent = `${station.title} found. Monitor ${station.gaugeLabel} and activate in its green range.`;
      }
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      if (Math.abs(player.x - calibration.x) <= 86) {
        if (calibration.calibrated) {
          hint.textContent = "The complete tube system is already calibrated.";
        } else if (calibration.active) {
          hint.textContent = "System calibration is in progress.";
        } else if (!stations.every((station) => station.stage === "stable")) {
          hint.textContent = "Activate both tube stations and wait for stable pressure first.";
        } else if (!areCalibrationConditionsReady()) {
          hint.textContent = "Wait until both station gauges enter their calibration bands.";
        } else {
          calibration.active = true;
          calibration.startedAt = elapsed;
          syncStatus();
          hint.textContent = "Calibration started. Hold steady while both tube readings synchronize.";
        }
      } else {
        const station = stations.find((item) => Math.abs(player.x - item.x) <= 94);
        if (!station) {
          hint.textContent = "Move beside a tube station or the central calibrator before pressing E.";
        } else if (calibration.calibrated) {
          hint.textContent = "The complete tube system is calibrated.";
        } else if (station.active) {
          hint.textContent = station.stage === "stable"
            ? `${station.title} is stable. Calibrate the system at the central console.`
            : `${station.title} activation is already in progress.`;
        } else if (isStationInOperatingRange(station)) {
          setStationActive(station);
          hint.textContent = `${station.gaugeLabel} is in range. ${station.title} activation started.`;
        } else {
          hint.textContent = `Wait for ${station.gaugeLabel} to enter its green range, then press E at this station.`;
        }
      }
    }

    for (const station of stations) {
      const stage = getActivationStage(station);
      if (stage !== station.stage) {
        station.stage = stage;
        syncStatus();
        if (stage === "tubes") {
          hint.textContent = `${station.title}: valves open; its barometric tube is filling.`;
        } else if (stage === "pressure") {
          hint.textContent = `${station.title}: pressure is rising.`;
        } else if (stage === "stable") {
          hint.textContent = stations.every((item) => item.stage === "stable")
            ? "Both stations are stable. Check their calibration bands, then use the central console."
            : `${station.title} is stable. Monitor and activate the other station.`;
        }
      }
    }

    for (const station of stations) {
      const targetPressure = station.active ? .88 : .24;
      station.pressure += (targetPressure - station.pressure) * Math.min(1, delta * 1.8);
    }

    if (calibration.active && elapsed - calibration.startedAt >= 2.8) {
      calibration.active = false;
      calibration.calibrated = true;
      syncStatus();
      hint.textContent = "System calibration complete. All tube readings are synchronized.";
      announceCalibrationSuccess();
    } else if (
      !calibration.readyAnnounced
      && !calibration.calibrated
      && areCalibrationConditionsReady()
    ) {
      calibration.readyAnnounced = true;
      hint.textContent = "Both gauges are in their calibration bands. Use the central console to finish.";
    }

    elapsed += delta;
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (previousTime || timestamp)) / 1000, .04);
    previousTime = timestamp;
    update(delta);
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight"].includes(event.key)) event.preventDefault();
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
      keys.add(event.key);
      canvas.focus({ preventScroll: true });
    }
    if (event.key.toLowerCase() === "e" && !event.repeat) {
      keys.add("interact");
      canvas.focus({ preventScroll: true });
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key));
  window.addEventListener("blur", () => keys.clear());

  const resizeObserver = new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  });
  resizeObserver.observe(canvas);
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();

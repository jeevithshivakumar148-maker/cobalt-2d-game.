(() => {
  if (localStorage.getItem("belowground.level4Unlocked") !== "true") {
    window.location.replace("level3.html");
    return;
  }

  const canvas = document.querySelector("#facility");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#facility-hint");
  const status = document.querySelector("#facility-status");
  const statusText = document.querySelector("#facility-status-text");
  const comparison = document.querySelector("#facility-comparison");
  const comparisonLowerReading = document.querySelector("#comparison-lower-reading");
  const comparisonUpperReading = document.querySelector("#comparison-upper-reading");
  const comparisonFeedback = document.querySelector("#facility-comparison-feedback");
  const comparisonStabilityStatus = document.querySelector("#comparison-stability-status");
  const comparisonStabilityTrack = document.querySelector("#comparison-stability-track");
  const comparisonStabilityProgress = document.querySelector("#comparison-stability-progress");
  const completion = document.querySelector("#facility-complete");
  const results = document.querySelector("#facility-results");
  const level5Unlock = document.querySelector("#level5-unlock");
  const level5UnlockKey = "belowground.level5Unlocked";
  const width = 960;
  const height = 540;
  const keys = new Set();
  const stabilizationDuration = 4;
  const platforms = [
    { x: 0, y: 475, width: 960 },
    { x: 270, y: 355, width: 370 },
    { x: 620, y: 245, width: 340 }
  ];
  const ladders = [
    { x: 330, top: 355, bottom: 475 },
    { x: 610, top: 245, bottom: 355 }
  ];
  const stations = [
    { x: 155, y: 475, name: "LOWER ARRAY", elevation: 0, recorded: false },
    { x: 465, y: 355, name: "MID-SHAFT ARRAY", elevation: 120, recorded: false },
    { x: 790, y: 245, name: "UPPER ARRAY", elevation: 230, recorded: false }
  ];
  const mainControl = { x: 380, y: 355 };
  const player = {
    x: 55,
    y: 433,
    width: 27,
    height: 42,
    velocityY: 0,
    facing: 1,
    grounded: false,
    climbing: false,
    step: 0
  };
  let mainArrayActive = false;
  let readingsStable = false;
  let comparisonComplete = false;
  let comparisonStartedAt = 0;
  let activationStartedAt = 0;
  let elapsed = 0;
  let previousTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const recordedCount = () => stations.filter((station) => station.recorded).length;
  const nextStation = () => stations.find((station) => !station.recorded);
  const formatReading = (value) => `+${String(value).padStart(3, "0")}`;

  function syncLevel5Unlock() {
    const unlocked = localStorage.getItem(level5UnlockKey) === "true";
    level5Unlock.classList.toggle("unlocked", unlocked);
    level5Unlock.classList.toggle("locked", !unlocked);
    level5Unlock.textContent = unlocked ? "LEVEL 05 UNLOCKED" : "LEVEL 05 LOCKED";
    if (unlocked) {
      level5Unlock.removeAttribute("aria-disabled");
      level5Unlock.removeAttribute("tabindex");
    } else {
      level5Unlock.setAttribute("aria-disabled", "true");
      level5Unlock.setAttribute("tabindex", "-1");
    }
  }

  function syncStatus() {
    const allStationsRecorded = recordedCount() === stations.length;
    const activating = mainArrayActive && elapsed - activationStartedAt < 2.2;
    const comparing = !comparison.hidden;
    const unstable = comparing && !readingsStable;
    const statusClass = comparisonComplete || (mainArrayActive && !activating && !unstable)
      ? "online"
      : mainArrayActive || unstable ? "starting" : "offline";
    const message = comparisonComplete
      ? "LEVEL 5 UNLOCKED"
      : unstable
        ? "READINGS UNSTABLE"
        : comparing
          ? "READINGS STABLE · CONFIRM"
          : allStationsRecorded
            ? "COMPARE ELEVATION READINGS"
            : !mainArrayActive
              ? "MAIN ARRAY OFFLINE"
              : activating
                ? "ARRAY ACTIVATING"
                : `ARRAY ONLINE · ${recordedCount()}/${stations.length}`;
    if (!status.classList.contains(statusClass)) {
      status.classList.remove("offline", "starting", "online");
      status.classList.add(statusClass);
    }
    if (statusText.textContent !== message) statusText.textContent = message;
  }

  function roundedPanel(x, y, w, h, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawRoom() {
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#17253d");
    background.addColorStop(.52, "#2c4a60");
    background.addColorStop(1, "#101c30");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#202d46";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, 78);
    ctx.lineTo(834, 102);
    ctx.lineTo(706, 74);
    ctx.lineTo(572, 104);
    ctx.lineTo(433, 76);
    ctx.lineTo(296, 101);
    ctx.lineTo(154, 72);
    ctx.lineTo(69, 98);
    ctx.lineTo(0, 78);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#718ba2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(74, 0);
    ctx.lineTo(74, height);
    ctx.moveTo(886, 0);
    ctx.lineTo(886, height);
    ctx.stroke();

    for (let x = 25; x < width; x += 95) {
      ctx.fillStyle = "#8eb4c9";
      ctx.beginPath();
      ctx.arc(x, 82 + (x % 3) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffc96f";
      ctx.shadowColor = "#ffb14f";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, 103 + (x % 3) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.globalAlpha = .35;
    ctx.strokeStyle = "#8ba6bb";
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const x = 100 + i * 120;
      const y = 145 + (i % 3) * 62;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 32, y + 22);
      ctx.lineTo(x + 75, y - 4);
      ctx.lineTo(x + 116, y + 19);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.shadowColor = "#53dffc";
    ctx.shadowBlur = 11;
    ctx.strokeStyle = "#49657e";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(105, 137);
    ctx.lineTo(245, 137);
    ctx.lineTo(245, 113);
    ctx.lineTo(720, 113);
    ctx.lineTo(720, 142);
    ctx.lineTo(865, 142);
    ctx.stroke();
    ctx.strokeStyle = "#79e9ff";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    for (const platform of platforms) {
      const floor = platform.y === 475;
      const metal = ctx.createLinearGradient(0, platform.y, 0, platform.y + 42);
      metal.addColorStop(0, "#808aa2");
      metal.addColorStop(.12, "#424e67");
      metal.addColorStop(1, "#17263c");
      ctx.fillStyle = metal;
      ctx.fillRect(platform.x, platform.y + 4, platform.width, floor ? height - platform.y - 4 : 30);
      ctx.fillStyle = floor ? "#f4c778" : "#75e9ff";
      ctx.fillRect(platform.x, platform.y, platform.width, 4);
      ctx.fillStyle = "#a9b9c9";
      for (let x = platform.x + 14; x < platform.x + platform.width - 8; x += 38) {
        ctx.fillRect(x, platform.y + 17, 18, 3);
      }
      if (!floor) {
        ctx.fillStyle = "#62758a";
        for (let x = platform.x + 24; x < platform.x + platform.width; x += 96) {
          ctx.fillRect(x, platform.y + 34, 7, 37);
        }
      }
    }

    for (const [x, y] of [[100, 235], [235, 305], [645, 190], [915, 315]]) {
      ctx.fillStyle = "#6b829b";
      ctx.fillRect(x, y, 9, 83);
      ctx.fillStyle = "#8ea4b7";
      ctx.fillRect(x - 5, y, 19, 7);
    }
  }

  function drawLadders() {
    for (const ladder of ladders) {
      const nearby = Math.abs(player.x + player.width / 2 - ladder.x) < 25;
      ctx.save();
      ctx.shadowColor = nearby ? "#91f3ff" : "#61d8f4";
      ctx.shadowBlur = nearby ? 13 : 5;
      ctx.strokeStyle = nearby ? "#b6f7ff" : "#8bcfe4";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ladder.x - 12, ladder.top);
      ctx.lineTo(ladder.x - 12, ladder.bottom);
      ctx.moveTo(ladder.x + 12, ladder.top);
      ctx.lineTo(ladder.x + 12, ladder.bottom);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (let y = ladder.top + 10; y < ladder.bottom; y += 14) {
        ctx.beginPath();
        ctx.moveTo(ladder.x - 12, y);
        ctx.lineTo(ladder.x + 12, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawStation(station, index) {
    const x = station.x;
    const y = station.y;
    const nearby = Math.abs(player.x + player.width / 2 - x) <= 78
      && Math.abs(player.y + player.height - y) <= 52;
    const active = station.recorded;
    const target = station === nextStation();
    const tint = active ? "#7cffd0" : mainArrayActive && target ? "#ffd166" : "#5dddf6";
    const pulse = mainArrayActive
      ? .78 + Math.sin(elapsed * 4 + index) * .15
      : .58 + Math.sin(elapsed * 2.5 + index) * .12;
    const primary = index === 1;

    ctx.save();
    ctx.globalAlpha = active ? 1 : pulse;
    ctx.shadowColor = tint;
    ctx.shadowBlur = nearby ? 18 : primary ? 17 : 10;

    const rods = primary ? [-36, -18, 0, 18, 36] : [-18, 0, 18];
    for (const [rodIndex, offset] of rods.entries()) {
      const top = y - (primary ? (rodIndex === 2 ? 150 : 136) : (rodIndex === 1 ? 108 : 94));
      const alloy = ctx.createLinearGradient(x + offset - 5, 0, x + offset + 5, 0);
      alloy.addColorStop(0, "#294763");
      alloy.addColorStop(.45, active ? "#8affd5" : "#62dffc");
      alloy.addColorStop(1, "#314a68");
      ctx.fillStyle = alloy;
      ctx.fillRect(x + offset - 5, top, 10, y - top - 12);
      ctx.fillStyle = active ? "#caffef" : "#d5faff";
      ctx.fillRect(x + offset - 7, top - 3, 14, 4);
      for (let tick = top + 12; tick < y - 18; tick += 13) {
        ctx.fillStyle = "#e2f5ff";
        ctx.fillRect(x + offset + (rodIndex === 2 ? -8 : 5), tick, 3, 1);
      }
      if (mainArrayActive && !active) {
        const indicatorY = y - 18 - ((elapsed * 76 + rodIndex * 21) % (y - top - 24));
        ctx.fillStyle = "#c9fbff";
        ctx.shadowColor = "#79efff";
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(x + offset, indicatorY, primary ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    roundedPanel(
      x - 34,
      y - 48,
      68,
      38,
      6,
      "#293852",
      active ? "#7cffd0" : mainArrayActive && target ? "#ffd166" : "#7adff4"
    );
    ctx.fillStyle = "#101b30";
    ctx.fillRect(x - 25, y - 41, 50, 19);
    ctx.fillStyle = active ? "#caffef" : "#85efff";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(active ? formatReading(station.elevation) : "CALIBRATE", x, y - 28);
    ctx.fillStyle = active ? "#83ffd0" : "#ffc96f";
    ctx.beginPath();
    ctx.arc(x, y - 15, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#e9f4ff";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(station.name, x, y - (primary ? 162 : 119));
    if (nearby) {
      const promptX = x + (x > 700 ? -92 : 92);
      const prompt = !mainArrayActive
        ? "ACTIVATE MAIN ARRAY FIRST"
        : active
          ? `E  VIEW ${formatReading(station.elevation)}`
          : target ? "E  ACTIVATE NEXT STATION" : `NEXT: ${nextStation()?.name ?? "COMPLETE"}`;
      roundedPanel(
        promptX - 66,
        y - 87,
        132,
        18,
        5,
        "#15263bed",
        active ? "#7cffd0" : target ? "#ffd47a" : "#7adff4"
      );
      ctx.fillStyle = "#fff2d6";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.fillText(prompt, promptX, y - 75);
    }
  }

  function drawMainControl() {
    const { x, y } = mainControl;
    const nearby = Math.abs(player.x + player.width / 2 - x) <= 68
      && Math.abs(player.y + player.height - y) <= 48;
    const activating = mainArrayActive && elapsed - activationStartedAt < 2.2;
    const pulse = .72 + Math.sin(elapsed * 5) * .16;

    ctx.save();
    ctx.shadowColor = mainArrayActive ? "#7affd0" : "#ffd166";
    ctx.shadowBlur = nearby ? 18 : 9;
    roundedPanel(x - 25, y - 75, 50, 67, 7, "#26364f", mainArrayActive ? "#7affd0" : "#ffc96f");
    roundedPanel(x - 18, y - 66, 36, 27, 4, "#111d32", mainArrayActive ? "#7affd0" : "#8fa5bc");
    ctx.fillStyle = mainArrayActive ? "#b9ffe5" : "#f2d89f";
    ctx.font = "800 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(mainArrayActive ? activating ? "STARTING" : "ONLINE" : "MAIN ARRAY", x, y - 55);
    for (let i = 0; i < 3; i++) {
      const lit = mainArrayActive && (activating ? elapsed - activationStartedAt > i * .38 : true);
      ctx.globalAlpha = lit ? 1 : mainArrayActive ? pulse : .75;
      ctx.fillStyle = lit ? "#7bffd1" : "#ffc96f";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = lit ? 10 : 5;
      ctx.beginPath();
      ctx.arc(x - 10 + i * 10, y - 27, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.fillStyle = "#fff0c8";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("PRIMARY CONTROL", x, y - 84);
    if (nearby) {
      roundedPanel(x, y - 108, 132, 18, 5, "#15263bed", mainArrayActive ? "#7cffd0" : "#ffd47a");
      ctx.fillStyle = "#fff2d6";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.fillText(mainArrayActive ? "MAIN ARRAY ONLINE" : "E  ACTIVATE MAIN ARRAY", x, y - 96);
    }
  }

  function drawPlayer() {
    const moving = Math.abs(player.velocityX) > 5 && player.grounded;
    const stride = moving ? Math.sin(player.step) * 4 : 0;
    const feet = player.y + player.height;
    ctx.save();
    ctx.translate(player.x + player.width / 2, feet);
    ctx.scale(player.facing, 1);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#25354e";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-5, -24);
    ctx.lineTo(-7 - stride, -3);
    ctx.moveTo(5, -24);
    ctx.lineTo(7 + stride, -3);
    ctx.stroke();
    ctx.fillStyle = "#f4b56d";
    ctx.beginPath();
    ctx.ellipse(-9 - stride, -3, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(7 + stride, -3, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#59619a";
    ctx.fillRect(-13, -52, 26, 28);
    ctx.fillStyle = "#f0a86f";
    ctx.beginPath();
    ctx.ellipse(0, -63, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#56384d";
    ctx.beginPath();
    ctx.arc(0, -68, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.ellipse(0, -69, 17, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffad55";
    ctx.beginPath();
    ctx.ellipse(0, -72, 12, 7, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5b4";
    ctx.beginPath();
    ctx.arc(14, -69, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOverlay() {
    roundedPanel(18, 17, 190, 56, 8, "#111d34dd", "#8ba0bd88");
    ctx.textAlign = "left";
    ctx.fillStyle = "#a9c1d9";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText("STATIONS RECORDED", 31, 37);
    ctx.fillStyle = "#f3f5ff";
    ctx.font = "800 19px ui-sans-serif, system-ui";
    ctx.fillText(`${recordedCount()} / ${stations.length}`, 31, 61);
    for (let i = 0; i < stations.length; i++) {
      ctx.fillStyle = stations[i].recorded ? "#71f4c9" : "#42526e";
      ctx.beginPath();
      ctx.arc(122 + i * 18, 47, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    roundedPanel(218, 17, 338, 56, 8, "#111d34dd", "#8ba0bd88");
    ctx.textAlign = "left";
    ctx.fillStyle = "#a9c1d9";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText("ACTIVATION ORDER", 231, 34);
    for (let i = 0; i < stations.length; i++) {
      const station = stations[i];
      const target = station === nextStation();
      const cardX = 229 + i * 105;
      const fill = station.recorded ? "#1d5b55" : target ? "#56402d" : "#17263c";
      const stroke = station.recorded ? "#71f4c9" : target ? "#ffd166" : "#60728b";
      const label = ["LOWER", "MID-SHAFT", "UPPER"][i];
      roundedPanel(cardX, 42, 98, 21, 4, fill, stroke);
      ctx.textAlign = "center";
      ctx.fillStyle = station.recorded ? "#b7ffe0" : target ? "#ffe5a0" : "#a9c1d9";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.fillText(`${String(i + 1).padStart(2, "0")}  ${label}`, cardX + 49, 56);
    }

    const phaseLabel = comparisonComplete
      ? "LEVEL 5 UNLOCKED · ARRAY CALIBRATED"
      : !comparison.hidden
        ? readingsStable ? "READINGS STABLE · SELECT DIFFERENCE" : "READINGS UNSTABLE · WAIT"
        : recordedCount() === stations.length
          ? "COMPARE ELEVATION READINGS"
          : "COBALT-ALLOY ARRAY NETWORK";
    const phaseReadings = comparisonComplete
      ? `ELEVATION DIFFERENCE ${formatReading(stations[2].elevation - stations[0].elevation)}`
      : !comparison.hidden
        ? `LOWER ${comparisonLowerReading.textContent} · UPPER ${comparisonUpperReading.textContent}`
        : recordedCount() === stations.length
          ? `LOWER ${formatReading(stations[0].elevation)} · UPPER ${formatReading(stations[2].elevation)}`
          : mainArrayActive
            ? "MAIN ARRAY ONLINE · RECORD EACH STATION WITH E"
            : "FIND THE PRIMARY CONTROL · PRESS E TO ACTIVATE";

    ctx.textAlign = "right";
    ctx.fillStyle = "#f4d18c";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText(phaseLabel, 940, 31);
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText(phaseReadings, 940, 48);
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawRoom();
    drawLadders();
    for (let i = 0; i < stations.length; i++) drawStation(stations[i], i);
    drawMainControl();
    drawPlayer();
    drawOverlay();
  }

  function showComparison() {
    comparisonStartedAt = elapsed;
    readingsStable = false;
    comparisonLowerReading.textContent = "+000 m";
    comparisonUpperReading.textContent = "+230 m";
    comparisonStabilityStatus.textContent = "READINGS FLUCTUATING · WAIT";
    comparisonStabilityStatus.classList.remove("stable");
    comparisonStabilityStatus.classList.add("unstable");
    comparisonStabilityTrack.setAttribute("aria-valuenow", "0");
    comparisonStabilityTrack.setAttribute("aria-valuetext", "Waiting for readings to stabilize");
    comparisonStabilityProgress.style.width = "0%";
    comparisonFeedback.textContent = "Confirming is locked until the readings stabilize.";
    comparison.querySelectorAll(".difference-choice").forEach((choice) => {
      choice.disabled = true;
    });
    comparison.hidden = false;
    keys.clear();
    hint.textContent = "Wait for the readings to stabilize before selecting the correct elevation difference.";
    comparisonStabilityStatus.focus({ preventScroll: true });
  }

  function updateComparison() {
    if (comparison.hidden || readingsStable) return;

    const elapsedInComparison = elapsed - comparisonStartedAt;
    const progress = clamp(elapsedInComparison / stabilizationDuration, 0, 1);
    const progressPercent = Math.floor(progress * 100);
    comparisonStabilityProgress.style.width = `${progressPercent}%`;
    comparisonStabilityTrack.setAttribute("aria-valuenow", String(progressPercent));

    if (progress < 1) {
      const lowerFluctuation = 8 + Math.round(7 * Math.sin(elapsedInComparison * 3.2));
      const upperFluctuation = 230 + Math.round(14 * Math.sin(elapsedInComparison * 2.4 + .8));
      comparisonLowerReading.textContent = `${formatReading(lowerFluctuation)} m`;
      comparisonUpperReading.textContent = `${formatReading(upperFluctuation)} m`;
      return;
    }

    readingsStable = true;
    comparisonLowerReading.textContent = `${formatReading(stations[0].elevation)} m`;
    comparisonUpperReading.textContent = `${formatReading(stations[2].elevation)} m`;
    comparisonStabilityStatus.textContent = "READINGS STABLE · CONFIRM THE DIFFERENCE";
    comparisonStabilityStatus.classList.remove("unstable");
    comparisonStabilityStatus.classList.add("stable");
    comparisonStabilityTrack.setAttribute("aria-valuetext", "Readings stable");
    comparisonFeedback.textContent = "Readings stable. Select upper minus lower.";
    comparison.querySelectorAll(".difference-choice").forEach((choice) => {
      choice.disabled = false;
    });
    hint.textContent = "The readings are stable. Select the elevation difference.";
    comparison.querySelector(".difference-choice").focus({ preventScroll: true });
  }

  function completeFacility() {
    const difference = stations[2].elevation - stations[0].elevation;
    localStorage.setItem(level5UnlockKey, "true");
    comparisonComplete = true;
    comparison.hidden = true;
    syncLevel5Unlock();
    syncStatus();
    results.textContent = `${stations.map((station) =>
      `${station.name}: ${formatReading(station.elevation)} m`
    ).join(" · ")} · DIFFERENCE: ${formatReading(difference)} m`;
    completion.hidden = false;
    completion.querySelector("a").focus({ preventScroll: true });
    hint.textContent = `Advanced calibration complete. Verified elevation difference: ${formatReading(difference)} m.`;
  }

  comparison.querySelectorAll(".difference-choice").forEach((choice) => {
    choice.addEventListener("click", () => {
      if (!readingsStable) return;
      const selectedDifference = Number(choice.dataset.difference);
      const correctDifference = stations[2].elevation - stations[0].elevation;
      if (selectedDifference === correctDifference) {
        completeFacility();
      } else {
        comparisonFeedback.textContent = "Not quite. Subtract the lower reading from the upper reading and try again.";
      }
    });
  });

  function update(delta) {
    const direction = (
      keys.has("ArrowRight") || keys.has("d") || keys.has("D") ? 1 : 0
    ) - (
      keys.has("ArrowLeft") || keys.has("a") || keys.has("A") ? 1 : 0
    );
    const up = keys.has("ArrowUp") || keys.has("w") || keys.has("W");
    const down = keys.has("ArrowDown") || keys.has("s") || keys.has("S");
    player.x = clamp(player.x + direction * 190 * delta, 0, width - player.width);
    if (direction) {
      player.facing = direction;
      player.step += delta * 11;
    }

    if (keys.has("jump")) {
      keys.delete("jump");
      if (player.grounded || player.climbing) {
        player.velocityY = -520;
        player.grounded = false;
        player.climbing = false;
      }
    }

    const ladder = ladders.find((item) =>
      Math.abs(player.x + player.width / 2 - item.x) <= 24
      && player.y + player.height >= item.top - 10
      && player.y <= item.bottom
    );
    if (ladder && (up || down)) {
      player.climbing = true;
      player.velocityY = 0;
      const climbDirection = (down ? 1 : 0) - (up ? 1 : 0);
      player.y = clamp(
        player.y + climbDirection * 155 * delta,
        ladder.top - player.height,
        ladder.bottom - player.height
      );
      player.grounded = Math.abs(player.y + player.height - ladder.top) < 1
        || Math.abs(player.y + player.height - ladder.bottom) < 1;
    } else {
      player.climbing = false;
      const previousBottom = player.y + player.height;
      player.velocityY += 1080 * delta;
      player.y += player.velocityY * delta;
      player.grounded = false;
      if (player.velocityY >= 0) {
        for (const platform of platforms) {
          const overlaps = player.x + player.width > platform.x
            && player.x < platform.x + platform.width;
          if (overlaps && previousBottom <= platform.y && player.y + player.height >= platform.y) {
            player.y = platform.y - player.height;
            player.velocityY = 0;
            player.grounded = true;
            break;
          }
        }
      }
    }

    if (player.y > height + 40) {
      const lastRecordedStation = [...stations].reverse().find((station) => station.recorded);
      if (lastRecordedStation) {
        player.x = lastRecordedStation.x - player.width / 2;
        player.y = lastRecordedStation.y - player.height;
      } else {
        player.x = 55;
        player.y = 433;
      }
      player.velocityY = 0;
      player.climbing = false;
      hint.textContent = "Returned to the last measured station. Continue exploring the facility.";
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      const nearMainControl = Math.abs(player.x + player.width / 2 - mainControl.x) <= 68
        && Math.abs(player.y + player.height - mainControl.y) <= 48;
      if (!mainArrayActive && nearMainControl) {
        mainArrayActive = true;
        activationStartedAt = elapsed;
        hint.textContent = "Main array activated. Follow the HUD order—lower, mid-shaft, then upper—and press E at each station.";
      } else if (!mainArrayActive) {
        hint.textContent = "Locate the primary control panel on the mid-level catwalk and press E to activate the array.";
      } else if (nearMainControl) {
        hint.textContent = "The main hypsometer array is online. Move to a station and press E to record its reading.";
      } else {
        const station = stations.find((item) =>
          Math.abs(player.x + player.width / 2 - item.x) <= 78
          && Math.abs(player.y + player.height - item.y) <= 52
        );
        if (!station) {
          hint.textContent = "Move beside a hypsometer control panel and press E to read it.";
        } else if (station.recorded) {
          hint.textContent = `${station.name} reading: ${formatReading(station.elevation)}.`;
        } else if (station !== nextStation()) {
          hint.textContent = `Wrong order. Activate ${nextStation()?.name ?? "the next station"} next, as shown on the HUD.`;
        } else {
          station.recorded = true;
          syncStatus();
          const followingStation = nextStation();
          hint.textContent = followingStation
            ? `${station.name} recorded ${formatReading(station.elevation)}. Next: ${followingStation.name}.`
            : `${station.name} recorded ${formatReading(station.elevation)}.`;
          if (recordedCount() === stations.length) showComparison();
        }
      }
    }

    elapsed += delta;
    updateComparison();
    syncStatus();
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (previousTime || timestamp)) / 1000, .04);
    previousTime = timestamp;
    update(delta);
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (event) => {
    if (!comparison.hidden) {
      if (event.key === "Tab") {
        const focusableElements = comparison.querySelectorAll(
          "[tabindex='0'], .difference-choice:not(:disabled)"
        );
        const firstChoice = focusableElements[0];
        const lastChoice = focusableElements[focusableElements.length - 1];
        if (event.shiftKey && document.activeElement === firstChoice) {
          event.preventDefault();
          lastChoice.focus();
        } else if (!event.shiftKey && document.activeElement === lastChoice) {
          event.preventDefault();
          firstChoice.focus();
        }
      }
      return;
    }
    if (!completion.hidden) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "A", "d", "D", "w", "W", "s", "S"].includes(event.key)) {
      keys.add(event.key);
      canvas.focus({ preventScroll: true });
    }
    if (event.code === "Space" && !event.repeat) {
      keys.add("jump");
      canvas.focus({ preventScroll: true });
    }
    if (event.key.toLowerCase() === "e" && !event.repeat) {
      keys.add("interact");
      canvas.focus({ preventScroll: true });
    }
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key);
    if (event.code === "Space") keys.delete("jump");
  });
  window.addEventListener("blur", () => keys.clear());

  const resizeObserver = new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  });
  resizeObserver.observe(canvas);
  syncLevel5Unlock();
  syncStatus();
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();

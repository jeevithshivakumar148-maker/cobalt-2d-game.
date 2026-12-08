(() => {
  if (localStorage.getItem("belowground.level3Unlocked") !== "true") {
    window.location.replace("level2.html");
    return;
  }

  const canvas = document.querySelector("#mine");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#shaft-hint");
  const status = document.querySelector("#shaft-status");
  const statusText = document.querySelector("#shaft-status-text");
  const successScreen = document.querySelector("#shaft-complete");
  const resultsText = document.querySelector("#shaft-results");
  const level4Unlock = document.querySelector("#level4-unlock");
  const level4Key = "belowground.level4Unlocked";
  let level4Unlocked = localStorage.getItem(level4Key) === "true";
  const width = 960;
  const height = 540;
  const keys = new Set();
  const platforms = [
    { x: 0, y: 475, width: 960 },
    { x: 90, y: 385, width: 340 },
    { x: 350, y: 290, width: 350 },
    { x: 180, y: 200, width: 350 },
    { x: 390, y: 110, width: 390 }
  ];
  const routePlatforms = [1, 2, 3];
  const ladders = [
    { x: 360, top: 385, bottom: 475 },
    { x: 395, top: 290, bottom: 385 },
    { x: 455, top: 200, bottom: 290 },
    { x: 430, top: 110, bottom: 200 }
  ];
  const ores = [
    { x: 215, y: 356, collected: false },
    { x: 620, y: 261, collected: false },
    { x: 290, y: 171, collected: false },
    { x: 660, y: 81, collected: false }
  ];
  const checkpoints = [
    { x: 560, y: 290, label: "COBALT-ALLOY HYPSOMETER 01", elevation: 185, recorded: false },
    { x: 735, y: 110, label: "COBALT-ALLOY HYPSOMETER 02", elevation: 365, recorded: false }
  ];
  const comparator = { x: 160, y: 475 };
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
  const discoveredElevations = new Set([0]);
  const completedPlatforms = new Set();
  let blockedPlatformIndex = -1;
  let routeProgress = 0;
  let checkpointIndex = -1;
  let surveyComplete = false;
  let measurementCompared = false;
  let comparedDifference = 0;
  let elapsed = 0;
  let previousTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const collectedCount = () => ores.filter((ore) => ore.collected).length;
  const recordedCount = () => checkpoints.filter((checkpoint) => checkpoint.recorded).length;

  function syncStatus() {
    status.classList.remove("offline", "starting", "online");
    if (surveyComplete) {
      status.classList.add("online");
      statusText.textContent = "LEVEL 4 UNLOCKED";
    } else if (measurementCompared) {
      status.classList.add("online");
      statusText.textContent = "SHAFT MEASUREMENT COMPLETE";
    } else if (recordedCount() === checkpoints.length) {
      status.classList.add("starting");
      statusText.textContent = "READINGS READY TO COMPARE";
    } else {
      status.classList.add("offline");
      statusText.textContent = `ELEVATION READINGS ${recordedCount()}/${checkpoints.length}`;
    }
  }

  function path(points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  }

  function polygon(points, fill, stroke = null) {
    path(points);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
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

  function drawShaft() {
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#19223e");
    background.addColorStop(.48, "#344766");
    background.addColorStop(1, "#101a2d");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    polygon([[0, 0], [112, 0], [94, 86], [124, 156], [84, 232], [117, 317], [82, 402], [106, 475], [0, 475]], "#26334f");
    polygon([[960, 0], [844, 0], [869, 84], [840, 163], [879, 235], [843, 324], [878, 410], [850, 475], [960, 475]], "#283651");
    ctx.strokeStyle = "#8192ad88";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(98, 0);
    ctx.lineTo(82, 120);
    ctx.lineTo(106, 205);
    ctx.lineTo(78, 312);
    ctx.lineTo(102, 475);
    ctx.moveTo(862, 0);
    ctx.lineTo(882, 118);
    ctx.lineTo(850, 224);
    ctx.lineTo(884, 335);
    ctx.lineTo(856, 475);
    ctx.stroke();

    ctx.globalAlpha = .46;
    for (let i = 0; i < 6; i++) {
      const y = 55 + i * 70;
      ctx.strokeStyle = i % 2 ? "#87a2bd" : "#c09278";
      ctx.beginPath();
      ctx.moveTo(115, y);
      ctx.lineTo(188 + (i % 3) * 55, y + 29);
      ctx.lineTo(257 + (i % 2) * 34, y + 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(844, y + 22);
      ctx.lineTo(770 - (i % 3) * 42, y + 50);
      ctx.lineTo(704 - (i % 2) * 28, y + 21);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const platform of platforms) {
      const floor = platform.y === 475;
      const surface = ctx.createLinearGradient(0, platform.y, 0, platform.y + 36);
      surface.addColorStop(0, "#9d7182");
      surface.addColorStop(.13, "#52506e");
      surface.addColorStop(1, "#1a2941");
      ctx.fillStyle = surface;
      ctx.fillRect(platform.x, platform.y + 4, platform.width, floor ? height - platform.y - 4 : 24);
      ctx.fillStyle = floor ? "#f2c276" : "#80e8ff";
      ctx.fillRect(platform.x, platform.y, platform.width, 4);
      ctx.fillStyle = "#9cabbc";
      for (let x = platform.x + 14; x < platform.x + platform.width - 8; x += 38) {
        ctx.fillRect(x, platform.y + 15, 17, 3);
      }
    }

    ctx.strokeStyle = "#d1a96b";
    ctx.lineWidth = 5;
    for (const x of [140, 815]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 475);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffca76";
    for (const [x, y] of [[140, 70], [815, 185], [140, 335]]) {
      ctx.shadowColor = "#ffb35f";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  function drawLadders() {
    for (const ladder of ladders) {
      const active = player.climbing
        && Math.abs(player.x + player.width / 2 - ladder.x) < 25;
      ctx.save();
      ctx.shadowColor = active ? "#73f3ff" : "#67cde7";
      ctx.shadowBlur = active ? 12 : 5;
      ctx.strokeStyle = active ? "#a4faff" : "#8bcde0";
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

  function drawOre(ore, index) {
    if (ore.collected) return;
    const pulse = .72 + Math.sin(elapsed * 5 + index) * .2;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.shadowColor = "#42ddff";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#54ddff55";
    ctx.beginPath();
    ctx.arc(ore.x, ore.y, 19, 0, Math.PI * 2);
    ctx.fill();
    polygon(
      [[ore.x - 12, ore.y + 8], [ore.x - 8, ore.y - 7], [ore.x, ore.y - 15], [ore.x + 10, ore.y - 3], [ore.x + 12, ore.y + 8], [ore.x + 2, ore.y + 14]],
      "#4edcff",
      "#d0fbff"
    );
    polygon([[ore.x - 8, ore.y + 4], [ore.x - 4, ore.y - 5], [ore.x, ore.y - 9], [ore.x, ore.y + 9]], "#c1f7ff");
    ctx.restore();
  }

  function drawHypsometer(checkpoint) {
    const x = checkpoint.x;
    const y = checkpoint.y;
    const upperArray = y < 150;
    const labelX = upperArray ? x - 210 : x + 70;
    const nearby = Math.abs(player.x + player.width / 2 - x) <= 68
      && Math.abs(player.y + player.height - y) <= 50;
    const pulse = .65 + Math.sin(elapsed * 4 + x) * .2;
    const tint = checkpoint.recorded ? "#7cffd0" : "#ffd47a";
    ctx.save();
    ctx.globalAlpha = checkpoint.recorded ? 1 : pulse;
    ctx.shadowColor = tint;
    ctx.shadowBlur = nearby ? 18 : 10;

    for (const [rodIndex, offset] of [-18, 0, 18].entries()) {
      const top = y - (rodIndex === 1 ? 94 : 82);
      const alloy = ctx.createLinearGradient(x + offset - 4, 0, x + offset + 4, 0);
      alloy.addColorStop(0, "#385b78");
      alloy.addColorStop(.45, checkpoint.recorded ? "#7cffd0" : "#66d9f4");
      alloy.addColorStop(1, "#304a69");
      ctx.fillStyle = alloy;
      ctx.fillRect(x + offset - 4, top, 8, y - top - 8);
      ctx.fillStyle = checkpoint.recorded ? "#caffef" : "#c0efff";
      ctx.fillRect(x + offset - 6, top - 3, 12, 4);
      for (let tick = top + 10; tick < y - 14; tick += 12) {
        ctx.fillStyle = "#d5efff";
        ctx.fillRect(x + offset + (rodIndex === 2 ? -7 : 4), tick, 3, 1);
      }
    }

    roundedPanel(x - 29, y - 44, 58, 34, 5, "#273851", tint);
    ctx.fillStyle = "#101c32";
    ctx.fillRect(x - 21, y - 38, 42, 17);
    if (checkpoint.recorded) {
      ctx.fillStyle = "#caffef";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`+${checkpoint.elevation}`, x, y - 27);
    } else {
      ctx.fillStyle = tint;
      ctx.fillRect(x - 13, y - 31, 26, 4);
    }
    ctx.beginPath();
    ctx.arc(x, y - 16, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#e7f2ff";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(
      checkpoint.recorded ? `ELEVATION +${checkpoint.elevation}` : checkpoint.label,
      labelX,
      upperArray ? y - 56 : y - 105
    );
    if (nearby) {
      const promptX = upperArray ? x + 100 : labelX;
      const promptY = upperArray ? y - 41 : y - 82;
      roundedPanel(promptX - 52, promptY, 104, 17, 4, "#172843ed", "#ffd47a");
      ctx.fillStyle = "#fff4d8";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.fillText(
        checkpoint.recorded ? `E  VIEW +${checkpoint.elevation}` : "E  TAKE ELEVATION READING",
        promptX,
        promptY + 12
      );
    }
  }

  function drawShaftComparator() {
    const x = comparator.x;
    const y = comparator.y;
    const nearby = Math.abs(player.x + player.width / 2 - x) <= 72
      && Math.abs(player.y + player.height - y) <= 45;
    const ready = recordedCount() === checkpoints.length;
    const tint = measurementCompared ? "#7cffd0" : ready ? "#67e8ff" : "#ffd47a";

    ctx.save();
    ctx.shadowColor = tint;
    ctx.shadowBlur = nearby ? 16 : 8;
    roundedPanel(x - 40, y - 51, 80, 42, 6, "#273851", tint);
    ctx.fillStyle = "#101c32";
    ctx.fillRect(x - 32, y - 43, 64, 18);
    ctx.fillStyle = measurementCompared ? "#caffef" : ready ? "#b9f6ff" : "#ffd47a";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(
      measurementCompared ? `DELTA +${comparedDifference}` : ready ? "READINGS READY" : `WAITING ${recordedCount()}/2`,
      x,
      y - 31
    );
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(x, y - 17, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#e7f2ff";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("SHAFT COMPARATOR", x + 94, y - 59);

    if (nearby) {
      const prompt = measurementCompared
        ? "MEASUREMENT COMPLETE"
        : ready ? "E  COMPARE READINGS" : "RECORD BOTH READINGS FIRST";
      roundedPanel(x + 32, y - 82, 124, 17, 4, "#172843ed", tint);
      ctx.fillStyle = "#fff4d8";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.fillText(prompt, x + 94, y - 70);
    }
  }

  function drawElevationMarkers() {
    for (let i = 0; i < platforms.length; i++) {
      const y = platforms[i].y;
      const discovered = discoveredElevations.has(i);
      const routeIndex = routePlatforms.indexOf(i);
      const routeDone = completedPlatforms.has(i);
      const routeNext = routeIndex === routeProgress;
      const label = routeIndex >= 0
        ? `${routeDone ? "DONE" : routeNext ? "NEXT" : "PLATFORM"} ${routeIndex + 1}`
        : `LEVEL 0${i + 1}`;
      const markerX = i === 0 ? width - 93 : 17;
      const markerColor = routeDone || (routeIndex < 0 && discovered)
        ? "#72f4d0"
        : routeNext ? "#ffd47a" : "#71819a";
      ctx.save();
      ctx.globalAlpha = routeDone || (routeIndex < 0 && discovered) ? 1 : .76;
      ctx.shadowColor = markerColor;
      ctx.shadowBlur = routeNext || routeDone ? 12 : 0;
      roundedPanel(markerX, y - 28, 76, 19, 5, "#1a2941", markerColor);
      ctx.fillStyle = markerColor === "#72f4d0" ? "#baffec" : markerColor === "#ffd47a" ? "#fff0bc" : "#b2bfd2";
      ctx.font = "700 8px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(label, markerX + 38, y - 15);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const moving = Math.abs(player.velocityX) > 5 && player.grounded;
    const stride = moving ? Math.sin(player.step) * 4 : 0;
    const bob = moving ? Math.abs(Math.sin(player.step)) * 1.5 : 0;
    const feet = player.y + player.height - bob;

    ctx.fillStyle = "#0e172899";
    ctx.beginPath();
    ctx.ellipse(player.x + player.width / 2, player.y + player.height + 2, 17, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(player.x + player.width / 2, feet);
    ctx.scale(player.facing, 1);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#283653";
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
    ctx.fillText("ELEVATION READINGS", 31, 37);
    ctx.fillStyle = "#f3f5ff";
    ctx.font = "800 19px ui-sans-serif, system-ui";
    ctx.fillText(`${recordedCount()} / ${checkpoints.length}`, 31, 61);
    for (let i = 0; i < checkpoints.length; i++) {
      ctx.fillStyle = checkpoints[i].recorded ? "#70f3ff" : "#42526e";
      ctx.shadowColor = checkpoints[i].recorded ? "#6feeff" : "transparent";
      ctx.shadowBlur = checkpoints[i].recorded ? 10 : 0;
      ctx.beginPath();
      ctx.arc(121 + i * 19, 47, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    ctx.textAlign = "right";
    ctx.fillStyle = "#f4d18c";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText(
      measurementCompared ? "SHAFT MEASUREMENT COMPLETE" : "MEASUREMENT CHECKPOINTS",
      940,
      31
    );
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText(
      measurementCompared
        ? `+${checkpoints[1].elevation} - +${checkpoints[0].elevation} = +${comparedDifference}`
        : recordedCount() === checkpoints.length
          ? "BOTH READINGS READY · RETURN TO THE SHAFT COMPARATOR"
          : `MARKERS ${recordedCount()}/${checkpoints.length} · ACTIVATE BOTH ARRAYS`,
      940,
      48
    );
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawShaft();
    drawElevationMarkers();
    drawLadders();
    for (let i = 0; i < ores.length; i++) drawOre(ores[i], i);
    for (const checkpoint of checkpoints) drawHypsometer(checkpoint);
    drawShaftComparator();
    drawPlayer();
    drawOverlay();
  }

  function completeSurvey() {
    if (surveyComplete) return;
    surveyComplete = true;
    if (!level4Unlocked) {
      localStorage.setItem(level4Key, "true");
      level4Unlocked = true;
    }
    resultsText.textContent = `Recorded elevations: +${checkpoints[0].elevation} and +${checkpoints[1].elevation}. Difference: +${comparedDifference}.`;
    level4Unlock.classList.toggle("unlocked", level4Unlocked);
    level4Unlock.classList.toggle("locked", !level4Unlocked);
    level4Unlock.setAttribute("aria-disabled", String(!level4Unlocked));
    level4Unlock.tabIndex = level4Unlocked ? 0 : -1;
    level4Unlock.textContent = level4Unlocked ? "LEVEL 04 UNLOCKED" : "LEVEL 04 LOCKED";
    syncStatus();
    successScreen.hidden = false;
    successScreen.querySelector("a").focus({ preventScroll: true });
    hint.textContent = "Level 3 complete. Elevation results displayed and Level 4 unlocked.";
  }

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
        player.velocityY = -500;
        player.grounded = false;
        player.climbing = false;
      }
    }

    const ladder = ladders.find((item) =>
      Math.abs(player.x + player.width / 2 - item.x) <= 24
      && player.y + player.height >= item.top - 10
      && player.y <= item.bottom
    );
    const climbing = ladder && (up || down);
    if (climbing) {
      player.climbing = true;
      player.velocityY = 0;
      const climbDirection = (down ? 1 : 0) - (up ? 1 : 0);
      player.y = clamp(
        player.y + climbDirection * 150 * delta,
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

    if (player.grounded && !player.climbing) {
      const platformIndex = platforms.findIndex((platform) =>
        Math.abs(player.y + player.height - platform.y) < 1
      );
      if (platformIndex >= 0) {
        if (!discoveredElevations.has(platformIndex)) {
          discoveredElevations.add(platformIndex);
        }
        const nextPlatform = routePlatforms[routeProgress];
        if (platformIndex === nextPlatform) {
          completedPlatforms.add(platformIndex);
          routeProgress++;
          blockedPlatformIndex = -1;
          syncStatus();
          hint.textContent = routeProgress === routePlatforms.length
            ? "All three platforms reached in sequence! Keep exploring the shaft."
            : `Platform ${routeProgress} reached. Continue to Platform ${routeProgress + 1}.`;
        } else if (
          routeProgress < routePlatforms.length
          && routePlatforms.includes(platformIndex)
          && platformIndex !== routePlatforms[routeProgress - 1]
        ) {
          if (blockedPlatformIndex !== platformIndex) {
            hint.textContent = `Follow the route in order. Reach Platform ${routeProgress + 1} first.`;
            blockedPlatformIndex = platformIndex;
          }
        }
      } else {
        blockedPlatformIndex = -1;
      }
    }

    if (player.y > height + 40) {
      if (checkpointIndex >= 0) {
        const checkpoint = checkpoints[checkpointIndex];
        player.x = checkpoint.x - player.width / 2;
        player.y = checkpoint.y - player.height;
      } else {
        player.x = 55;
        player.y = 433;
      }
      player.velocityY = 0;
      player.climbing = false;
      hint.textContent = checkpointIndex >= 0
        ? "Respawned at your last measurement checkpoint."
        : "Careful on the shaft ledges. Climb to the next platform.";
    }

    for (const ore of ores) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      if (!ore.collected && Math.hypot(centerX - ore.x, centerY - ore.y) <= 29) {
        ore.collected = true;
        syncStatus();
        hint.textContent = `Shaft cobalt collected: ${collectedCount()}/${ores.length}.`;
      }
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      const nearbyCheckpoint = checkpoints.find((item) =>
        Math.abs(player.x + player.width / 2 - item.x) <= 68
        && Math.abs(player.y + player.height - item.y) <= 50
      );
      const nearbyComparator = Math.abs(player.x + player.width / 2 - comparator.x) <= 72
        && Math.abs(player.y + player.height - comparator.y) <= 45;
      if (nearbyCheckpoint && !nearbyCheckpoint.recorded) {
        const checkpoint = nearbyCheckpoint;
        checkpoint.recorded = true;
        checkpointIndex = checkpoints.indexOf(checkpoint);
        syncStatus();
        hint.textContent = recordedCount() === checkpoints.length
          ? `Elevation +${checkpoint.elevation} recorded. Both readings ready; return to the shaft comparator and press E.`
          : `Elevation +${checkpoint.elevation} recorded at ${checkpoint.label}.`;
      } else if (nearbyCheckpoint?.recorded) {
        hint.textContent = `${nearbyCheckpoint.label} reading: +${nearbyCheckpoint.elevation}.`;
      } else if (nearbyComparator && recordedCount() < checkpoints.length) {
        hint.textContent = "Record both hypsometer readings before comparing the elevations.";
      } else if (nearbyComparator && !measurementCompared) {
        comparedDifference = Math.abs(checkpoints[1].elevation - checkpoints[0].elevation);
        measurementCompared = true;
        syncStatus();
        hint.textContent = routeProgress === routePlatforms.length && collectedCount() === ores.length
          ? `Readings compared: +${checkpoints[1].elevation} - +${checkpoints[0].elevation} = +${comparedDifference}. Shaft measurement complete!`
          : `Difference: +${comparedDifference}. Finish the platform route and collect all cobalt to unlock Level 4.`;
      } else if (nearbyComparator) {
        hint.textContent = `Shaft measurement complete. Elevation difference: +${comparedDifference}.`;
      } else if (recordedCount() === checkpoints.length && collectedCount() === ores.length) {
        hint.textContent = "Shaft survey is complete.";
      } else {
        hint.textContent = "Move beside a hypsometer array to record a reading or return to the shaft comparator.";
      }
    }

    if (
      !surveyComplete
      && measurementCompared
      && recordedCount() === checkpoints.length
      && routeProgress === routePlatforms.length
      && collectedCount() === ores.length
    ) {
      completeSurvey();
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
  level4Unlock.addEventListener("click", (event) => {
    if (!level4Unlocked) event.preventDefault();
  });

  const resizeObserver = new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  });
  resizeObserver.observe(canvas);
  level4Unlock.classList.toggle("unlocked", level4Unlocked);
  level4Unlock.classList.toggle("locked", !level4Unlocked);
  level4Unlock.setAttribute("aria-disabled", String(!level4Unlocked));
  level4Unlock.tabIndex = level4Unlocked ? 0 : -1;
  level4Unlock.textContent = level4Unlocked ? "LEVEL 04 UNLOCKED" : "LEVEL 04 LOCKED";
  syncStatus();
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();

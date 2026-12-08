(() => {
  if (localStorage.getItem("belowground.level7Unlocked") !== "true") {
    window.location.replace("level6.html");
    return;
  }

  const canvas = document.querySelector("#advanced-shaft");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#shaft-ops-hint");
  const status = document.querySelector("#shaft-ops-status");
  const statusText = document.querySelector("#shaft-ops-status-text");
  const completion = document.querySelector("#shaft-ops-complete");
  const results = document.querySelector("#shaft-ops-results");
  const width = 960;
  const height = 540;
  const floorY = 475;
  const gravity = 1100;
  const jumpForce = 500;
  const keys = new Set();
  const platforms = [
    { x: 0, y: floorY, width },
    { x: 70, y: 390, width: 270 },
    { x: 350, y: 310, width: 260 },
    { x: 410, y: 210, width: 250 },
    { x: 690, y: 320, width: 220 },
    { x: 720, y: 230, width: 190 }
  ];
  const tubes = [
    { name: "BARO A", x: 165, y: 360, phase: 0, calibrated: false },
    { name: "BARO B", x: 790, y: 200, phase: 2.1, calibrated: false }
  ];
  const arrays = [
    { name: "LOWER ARRAY", x: 430, y: 280, elevation: 120, phase: 0.35, recorded: false },
    { name: "UPPER ARRAY", x: 550, y: 180, elevation: 350, phase: 2.2, recorded: false }
  ];
  const ores = [
    { x: 260, platform: 1, collected: false },
    { x: 535, platform: 3, collected: false },
    { x: 820, platform: 4, collected: false }
  ];
  const exit = { x: 910, y: floorY - 30 };
  const player = {
    x: 28,
    y: floorY - 42,
    width: 27,
    height: 42,
    velocityX: 0,
    velocityY: 0,
    facing: 1,
    grounded: false,
    step: 0
  };
  let elapsed = 0;
  let previousTime = 0;
  let completed = false;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const playerCenterX = () => player.x + player.width / 2;
  const playerCenterY = () => player.y + player.height / 2;
  const playerFeet = () => player.y + player.height;
  const tubeCount = () => tubes.filter((tube) => tube.calibrated).length;
  const arrayCount = () => arrays.filter((array) => array.recorded).length;
  const oreCount = () => ores.filter((ore) => ore.collected).length;
  const phase = () => tubeCount() < tubes.length
    ? 1
    : arrayCount() < arrays.length
      ? 2
      : oreCount() < ores.length
        ? 3
        : 4;
  const tubeReading = (tube) => .5 + .42 * Math.sin(elapsed * 1.15 + tube.phase);
  const tubeReady = (tube) => tubeReading(tube) >= .7 && tubeReading(tube) <= .91;
  const arrayReading = (array) =>
    array.elevation + Math.round(11 * Math.sin(elapsed * .9 + array.phase));
  const arrayStable = (array) =>
    .5 + .5 * Math.sin(elapsed * 1.2 + array.phase) >= .82;
  const near = (target, radius = 58) =>
    Math.hypot(playerCenterX() - target.x, playerCenterY() - target.y) <= radius;

  function setHint(message) {
    if (hint.textContent !== message) hint.textContent = message;
  }

  function syncStatus() {
    let message;
    let statusClass = "starting";
    if (completed) {
      message = "LEVEL 07 COMPLETE";
      statusClass = "online";
    } else if (phase() === 1) {
      message = `BAROMETRIC STATIONS ${tubeCount()}/${tubes.length}`;
    } else if (phase() === 2) {
      message = `HYPOSOMETER ARRAYS ${arrayCount()}/${arrays.length}`;
    } else if (phase() === 3) {
      message = `MAGNETIC COBALT ${oreCount()}/${ores.length}`;
    } else {
      message = "EXTRACTION READY";
      statusClass = "online";
    }

    if (!status.classList.contains(statusClass)) {
      status.classList.remove("offline", "starting", "online");
      status.classList.add(statusClass);
    }
    if (statusText.textContent !== message) statusText.textContent = message;
  }

  function roundedPanel(x, y, panelWidth, panelHeight, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, panelWidth, panelHeight, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#10233a");
    background.addColorStop(.58, "#24465c");
    background.addColorStop(1, "#101b2c");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#18283f";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(960, 78);
    ctx.lineTo(830, 102);
    ctx.lineTo(720, 74);
    ctx.lineTo(605, 106);
    ctx.lineTo(468, 73);
    ctx.lineTo(322, 106);
    ctx.lineTo(174, 76);
    ctx.lineTo(0, 105);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#8bc2df30";
    ctx.lineWidth = 3;
    for (let x = 96; x <= 864; x += 192) {
      ctx.beginPath();
      ctx.moveTo(x, 105);
      ctx.lineTo(x + Math.sin(elapsed + x) * 10, floorY);
      ctx.stroke();
    }

    for (let i = 0; i < 8; i++) {
      const y = 116 + i * 43;
      ctx.strokeStyle = i % 2 ? "#65d6e72b" : "#b287df26";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(80, y);
      ctx.lineTo(155, y + 22);
      ctx.lineTo(226, y + 3);
      ctx.moveTo(880, y + 8);
      ctx.lineTo(810, y + 29);
      ctx.lineTo(738, y + 7);
      ctx.stroke();
    }

    ctx.fillStyle = "#0e1a2c99";
    ctx.fillRect(0, 425, width, 50);
    ctx.fillStyle = "#6be3f1";
    ctx.fillRect(0, floorY, width, 3);
  }

  function drawPlatforms() {
    platforms.slice(1).forEach((platform, index) => {
      const glow = .72 + Math.sin(elapsed * 2.4 + index) * .1;
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.shadowColor = index % 2 ? "#9a84ff" : "#53e5f1";
      ctx.shadowBlur = 15;
      ctx.fillStyle = index % 2 ? "#263655" : "#1d4054";
      ctx.strokeStyle = index % 2 ? "#bc9aff" : "#79efff";
      ctx.lineWidth = 2;
      roundedPanel(platform.x, platform.y, platform.width, 16, 5, ctx.fillStyle, ctx.strokeStyle);
      ctx.restore();

      ctx.fillStyle = "#c4d5e0";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(
        `SHAFT LEDGE ${index + 1}`,
        platform.x + platform.width / 2,
        platform.y - 7
      );
    });

    ctx.strokeStyle = "#83b5c45c";
    ctx.lineWidth = 3;
    [[308, 390, 350, 310], [568, 310, 620, 210], [644, 210, 690, 320], [874, 320, 840, 230]]
      .forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });
  }

  function drawTubeStation(tube) {
    const reading = tubeReading(tube);
    const ready = tubeReady(tube);
    const gaugeTop = tube.y - 54;
    const gaugeHeight = 32;
    ctx.save();
    ctx.shadowColor = tube.calibrated ? "#7dffc7" : ready ? "#ffe081" : "#5dddf6";
    ctx.shadowBlur = 12;
    roundedPanel(
      tube.x - 24,
      tube.y - 29,
      48,
      37,
      5,
      tube.calibrated ? "#174637" : "#172b43",
      tube.calibrated ? "#7dffc7" : ready ? "#ffe081" : "#67cfe7"
    );
    ctx.restore();

    roundedPanel(tube.x - 4, gaugeTop, 8, gaugeHeight, 3, "#0b1728", "#7087a3");
    ctx.fillStyle = "#4ce1c3";
    ctx.fillRect(tube.x - 2, gaugeTop + (1 - reading) * gaugeHeight, 4, reading * gaugeHeight);
    ctx.fillStyle = "#a8ffd477";
    ctx.fillRect(
      tube.x - 5,
      gaugeTop + (1 - .91) * gaugeHeight,
      10,
      (.91 - .7) * gaugeHeight
    );
    const markerY = gaugeTop + (1 - reading) * gaugeHeight;
    ctx.fillStyle = ready ? "#fff0a0" : "#e5f7ff";
    ctx.fillRect(tube.x - 6, markerY - 1, 12, 2);
    ctx.fillStyle = "#d9e8f1";
    ctx.font = "800 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(tube.calibrated ? `${tube.name} ONLINE` : tube.name, tube.x, tube.y + 20);
    ctx.fillStyle = tube.calibrated ? "#8affd2" : ready ? "#ffe081" : "#a8bfd0";
    ctx.fillText(tube.calibrated ? "LOCKED" : `${Math.round(reading * 100)}%`, tube.x, gaugeTop - 5);
  }

  function drawArray(array) {
    const stable = arrayStable(array);
    ctx.save();
    ctx.shadowColor = array.recorded ? "#85ffd1" : stable ? "#7ce6ff" : "#bd9bff";
    ctx.shadowBlur = 13;
    roundedPanel(
      array.x - 29,
      array.y - 20,
      58,
      40,
      6,
      array.recorded ? "#174637" : "#172b43",
      array.recorded ? "#85ffd1" : stable ? "#7ce6ff" : "#9e87d8"
    );
    ctx.restore();
    ctx.fillStyle = "#d7e8f3";
    ctx.font = "800 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(array.name, array.x, array.y - 28);
    ctx.fillStyle = array.recorded ? "#85ffd1" : stable ? "#9affdf" : "#ffc68f";
    ctx.font = "800 8px ui-sans-serif, system-ui";
    ctx.fillText(`${arrayReading(array)} m`, array.x, array.y + 3);
    ctx.fillStyle = "#9fb7c8";
    ctx.font = "700 6px ui-sans-serif, system-ui";
    ctx.fillText(array.recorded ? "RECORDED" : stable ? "READING STABLE" : "READING FLUCTUATING", array.x, array.y + 14);
  }

  function drawOre(ore, index) {
    if (ore.collected) return;
    const platform = platforms[ore.platform];
    const y = platform.y - 24;
    const pulse = .76 + Math.sin(elapsed * 4 + index) * .16;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = index % 2 ? "#bd99ff" : "#51e8f5";
    ctx.lineWidth = 1.7;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.ellipse(ore.x, y, 23 + Math.sin(elapsed * 3 + index) * 3, 10, elapsed * .35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(ore.x, y, 15, 25, -elapsed * .3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#56e9fa";
    ctx.beginPath();
    ctx.moveTo(ore.x - 11, y + 7);
    ctx.lineTo(ore.x - 6, y - 10);
    ctx.lineTo(ore.x + 2, y - 13);
    ctx.lineTo(ore.x + 11, y - 3);
    ctx.lineTo(ore.x + 8, y + 9);
    ctx.lineTo(ore.x, y + 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#d8f8ff";
    ctx.font = "800 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(`MAGNETIC ORE ${index + 1}`, ore.x, y - 30);
  }

  function drawExit() {
    const ready = phase() === 4;
    ctx.save();
    ctx.shadowColor = ready ? "#8cffc8" : "#5dddf6";
    ctx.shadowBlur = ready ? 22 : 12;
    roundedPanel(exit.x - 30, floorY - 62, 60, 62, 7, "#11233a", ready ? "#8cffc8" : "#63d9eb");
    ctx.restore();
    ctx.fillStyle = "#d8edf2";
    ctx.font = "800 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("EXTRACTION", exit.x, floorY - 70);
    ctx.fillStyle = ready ? "#a5ffd7" : "#94a9bb";
    ctx.fillText(ready ? "READY" : "LOCKED", exit.x, floorY - 25);
  }

  function drawPlayer() {
    const center = player.x + player.width / 2;
    ctx.save();
    ctx.translate(center, player.y);
    if (player.facing < 0) ctx.scale(-1, 1);
    const walking = player.grounded && Math.abs(player.velocityX) > 0;
    const stride = walking ? Math.sin(player.step) * 3 : 0;
    ctx.shadowColor = "#48dff2";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#f4b65f";
    ctx.beginPath();
    ctx.arc(0, 8, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#d6e6ec";
    ctx.fillRect(-8, 15, 16, 18);
    ctx.fillStyle = "#243248";
    ctx.fillRect(-9, 33, 7, 8 + stride);
    ctx.fillRect(2, 33, 7, 8 - stride);
    ctx.fillStyle = "#ffc45e";
    ctx.fillRect(-11, 40 + stride, 10, 3);
    ctx.fillRect(2, 40 - stride, 10, 3);
    ctx.fillStyle = "#effbff";
    ctx.fillRect(3, 7, 3, 2);
    ctx.restore();
  }

  function drawHud() {
    const currentPhase = phase();
    const labels = [
      "",
      "CALIBRATE BAROMETRIC STATIONS",
      "RECORD STABLE HYPSOMETER READINGS",
      "RECOVER MAGNETIC COBALT",
      "REACH THE EXTRACTION LIFT"
    ];
    roundedPanel(17, 15, 285, 89, 8, "#101d32e8", "#8ba0bd99");
    ctx.textAlign = "left";
    ctx.fillStyle = "#a9c1d9";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText("ADVANCED SHAFT ASSIGNMENT", 30, 33);
    ctx.fillStyle = "#f2f6ff";
    ctx.font = "800 12px ui-sans-serif, system-ui";
    ctx.fillText(`PHASE ${currentPhase} / 4`, 30, 54);
    ctx.fillStyle = "#d0e0ec";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText(labels[currentPhase], 30, 72);
    const progress = currentPhase === 1
      ? `${tubeCount()}/${tubes.length} TUBES`
      : currentPhase === 2
        ? `${arrayCount()}/${arrays.length} ARRAYS`
        : currentPhase === 3
          ? `${oreCount()}/${ores.length} ORE`
          : "EXTRACTION UNLOCKED";
    ctx.fillStyle = "#83ffd2";
    ctx.fillText(progress, 30, 89);

    roundedPanel(744, 16, 198, 65, 8, "#101d32dd", "#788da866");
    ctx.textAlign = "right";
    ctx.fillStyle = "#a9c1d9";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.fillText("BAROMETRIC PRESSURE", 928, 32);
    ctx.fillStyle = "#b9f4f4";
    ctx.font = "800 9px ui-sans-serif, system-ui";
    ctx.fillText(`A ${Math.round(tubeReading(tubes[0]) * 100)}%  ·  B ${Math.round(tubeReading(tubes[1]) * 100)}%`, 928, 50);
    ctx.fillStyle = "#d0e0ec";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.fillText(`ARRAYS ${arrayCount()}/${arrays.length}  ·  ORE ${oreCount()}/${ores.length}`, 928, 68);
  }

  function drawPrompt() {
    let message = "";
    if (phase() === 1) {
      const tube = tubes.find((candidate) => !candidate.calibrated && near(candidate));
      if (tube) message = tubeReady(tube) ? `E · CALIBRATE ${tube.name}` : `WAIT · ${tube.name} ${Math.round(tubeReading(tube) * 100)}%`;
    } else if (phase() === 2) {
      const array = arrays.find((candidate) => !candidate.recorded && near(candidate));
      if (array) message = arrayStable(array) ? `E · RECORD ${array.name}` : `WAIT · ${array.name} STABILIZING`;
    } else if (phase() === 3) {
      const ore = ores.find((candidate) => !candidate.collected && near({
        x: candidate.x,
        y: platforms[candidate.platform].y - 24
      }));
      if (ore) message = `E · COLLECT MAGNETIC ORE ${oreCount() + 1}/${ores.length}`;
    } else if (near(exit)) {
      message = "E · EXTRACT FROM THE SHAFT";
    }

    if (!message) return;
    ctx.font = "800 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    const panelWidth = Math.min(350, ctx.measureText(message).width + 34);
    roundedPanel(
      (width - panelWidth) / 2,
      height - 31,
      panelWidth,
      23,
      6,
      "#101d32e8",
      "#73e7ec"
    );
    ctx.fillStyle = "#e8fbff";
    ctx.fillText(message, width / 2, height - 16);
  }

  function completeLevel() {
    if (completed) return;
    completed = true;
    localStorage.setItem("belowground.gameComplete", "true");
    results.textContent = `Barometric stations: ${tubeCount()}/${tubes.length} · Hypsometer arrays: ${arrayCount()}/${arrays.length} · Magnetic cobalt: ${oreCount()}/${ores.length} · Extraction lift reached. Campaign complete.`;
    setHint("Advanced shaft operations complete. All systems calibrated, all ore recovered, and the campaign finished.");
    completion.hidden = false;
    completion.querySelector("a").focus({ preventScroll: true });
    syncStatus();
  }

  function interact() {
    if (phase() === 1) {
      const tube = tubes.find((candidate) => !candidate.calibrated && near(candidate));
      if (!tube) {
        setHint("Phase 1: reach a barometric tube station and press E.");
      } else if (!tubeReady(tube)) {
        setHint(`${tube.name} is at ${Math.round(tubeReading(tube))}%. Wait for the green pressure band.`);
      } else {
        tube.calibrated = true;
        setHint(`${tube.name} stabilized. ${tubeCount() < tubes.length ? "Calibrate the second station." : "Both stations are stable. Phase 2 arrays are online."}`);
      }
    } else if (phase() === 2) {
      const array = arrays.find((candidate) => !candidate.recorded && near(candidate));
      if (!array) {
        setHint("Phase 2: reach the next hypsometer array and press E.");
      } else if (!arrayStable(array)) {
        setHint(`${array.name} reading is fluctuating. Wait for the stable indicator before recording.`);
      } else {
        array.recorded = true;
        setHint(`${array.name}: ${arrayReading(array)} m recorded. ${arrayCount() < arrays.length ? "Record the second array." : "Both arrays are stored. Recover the magnetic ore."}`);
      }
    } else if (phase() === 3) {
      const ore = ores.find((candidate) => !candidate.collected && near({
        x: candidate.x,
        y: platforms[candidate.platform].y - 24
      }));
      if (!ore) {
        setHint("Phase 3: reach each glowing magnetic ore zone and press E.");
      } else {
        ore.collected = true;
        setHint(oreCount() < ores.length
          ? `Magnetic cobalt recovered: ${oreCount()}/${ores.length}. Search the remaining zones.`
          : "All magnetic cobalt recovered. The extraction lift is online.");
      }
    } else if (near(exit)) {
      completeLevel();
    } else {
      setHint("Reach the extraction lift at the bottom-right of the shaft.");
    }
    syncStatus();
  }

  function update(delta) {
    if (completed) return;
    const direction = (
      keys.has("ArrowRight") || keys.has("d") || keys.has("D") ? 1 : 0
    ) - (
      keys.has("ArrowLeft") || keys.has("a") || keys.has("A") ? 1 : 0
    );
    player.velocityX = direction * 190;
    player.x = clamp(player.x + player.velocityX * delta, 0, width - player.width);
    if (direction) {
      player.facing = direction;
      player.step += delta * 11;
    }

    const previousBottom = playerFeet();
    const wasGrounded = player.grounded;
    player.velocityY += gravity * delta;
    player.y += player.velocityY * delta;
    player.grounded = false;
    if (player.velocityY >= 0) {
      for (const platform of platforms) {
        const overlaps = player.x + player.width > platform.x
          && player.x < platform.x + platform.width;
        const stayedOnSurface = wasGrounded && Math.abs(previousBottom - platform.y) <= 3;
        const landedOnSurface = previousBottom <= platform.y && playerFeet() >= platform.y;
        if (overlaps && (stayedOnSurface || landedOnSurface)) {
          player.y = platform.y - player.height;
          player.velocityY = 0;
          player.grounded = true;
          break;
        }
      }
    }

    if (player.y > height + 40) {
      player.x = 28;
      player.y = floorY - player.height;
      player.velocityX = 0;
      player.velocityY = 0;
      player.grounded = true;
      setHint("Returned to the shaft entrance. Continue the current assignment phase.");
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      interact();
    }

    elapsed += delta;
    syncStatus();
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawBackground();
    drawPlatforms();
    drawExit();
    tubes.forEach(drawTubeStation);
    arrays.forEach(drawArray);
    ores.forEach(drawOre);
    drawPlayer();
    drawHud();
    drawPrompt();
  }

  function frame(timestamp) {
    if (previousTime === 0) previousTime = timestamp;
    const delta = Math.min((timestamp - previousTime) / 1000, .05);
    previousTime = timestamp;
    update(delta);
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
      keys.add(event.key);
      canvas.focus({ preventScroll: true });
    }
    if (event.code === "Space" && !event.repeat) {
      if (player.grounded) {
        player.velocityY = -jumpForce;
        player.grounded = false;
      }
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
  syncStatus();
  requestAnimationFrame(frame);
})();

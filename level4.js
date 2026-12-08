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
  const completion = document.querySelector("#facility-complete");
  const results = document.querySelector("#facility-results");
  const width = 960;
  const height = 540;
  const keys = new Set();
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
  let elapsed = 0;
  let previousTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const recordedCount = () => stations.filter((station) => station.recorded).length;
  const formatReading = (value) => `+${String(value).padStart(3, "0")}`;

  function syncStatus() {
    const complete = recordedCount() === stations.length;
    status.classList.remove("offline", "starting", "online");
    status.classList.add(complete ? "online" : "offline");
    statusText.textContent = complete
      ? "ALL STATIONS MEASURED"
      : `ARRAYS ONLINE ${recordedCount()}/${stations.length}`;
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
    const tint = active ? "#7cffd0" : "#5dddf6";
    const pulse = .76 + Math.sin(elapsed * 4 + index) * .16;

    ctx.save();
    ctx.globalAlpha = active ? 1 : pulse;
    ctx.shadowColor = tint;
    ctx.shadowBlur = nearby ? 18 : 10;

    for (const [rodIndex, offset] of [-18, 0, 18].entries()) {
      const top = y - (rodIndex === 1 ? 108 : 94);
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
    }

    roundedPanel(x - 34, y - 48, 68, 38, 6, "#293852", active ? "#7cffd0" : "#7adff4");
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
    ctx.fillText(station.name, x, y - 119);
    if (nearby) {
      const promptX = x + (x > 700 ? -92 : 92);
      const prompt = active ? `E  VIEW ${formatReading(station.elevation)}` : "E  TAKE ELEVATION READING";
      roundedPanel(promptX - 66, y - 87, 132, 18, 5, "#15263bed", active ? "#7cffd0" : "#ffd47a");
      ctx.fillStyle = "#fff2d6";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.fillText(prompt, promptX, y - 75);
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

    ctx.textAlign = "right";
    ctx.fillStyle = "#f4d18c";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText(
      recordedCount() === stations.length ? "FACILITY MEASUREMENTS COMPLETE" : "COBALT-ALLOY ARRAY NETWORK",
      940,
      31
    );
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText(
      recordedCount() === stations.length
        ? stations.map((station) => formatReading(station.elevation)).join("  ·  ")
        : "EXPLORE THE CATWALKS · ACTIVATE EACH STATION WITH E",
      940,
      48
    );
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawRoom();
    drawLadders();
    for (let i = 0; i < stations.length; i++) drawStation(stations[i], i);
    drawPlayer();
    drawOverlay();
  }

  function completeFacility() {
    status.classList.remove("offline", "starting");
    status.classList.add("online");
    statusText.textContent = "ALL STATIONS MEASURED";
    results.textContent = stations.map((station) =>
      `${station.name}: ${formatReading(station.elevation)}`
    ).join(" · ");
    completion.hidden = false;
    completion.querySelector("a").focus({ preventScroll: true });
    hint.textContent = "All three cobalt-alloy measurement stations have recorded their elevations.";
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
      const station = stations.find((item) =>
        Math.abs(player.x + player.width / 2 - item.x) <= 78
        && Math.abs(player.y + player.height - item.y) <= 52
      );
      if (!station) {
        hint.textContent = "Move beside a hypsometer control panel and press E to read it.";
      } else if (station.recorded) {
        hint.textContent = `${station.name} reading: ${formatReading(station.elevation)}.`;
      } else {
        station.recorded = true;
        syncStatus();
        hint.textContent = `${station.name} recorded ${formatReading(station.elevation)}.`;
        if (recordedCount() === stations.length) completeFacility();
      }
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

  const resizeObserver = new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  });
  resizeObserver.observe(canvas);
  syncStatus();
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();

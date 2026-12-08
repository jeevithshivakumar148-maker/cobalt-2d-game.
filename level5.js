(() => {
  if (localStorage.getItem("belowground.level5Unlocked") !== "true") {
    window.location.replace("level4.html");
    return;
  }

  const canvas = document.querySelector("#processing");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#processing-hint");
  const status = document.querySelector("#supply-status");
  const statusText = document.querySelector("#supply-status-text");
  const completion = document.querySelector("#production-complete");
  const resultA = document.querySelector("#production-result-a");
  const resultB = document.querySelector("#production-result-b");
  const balanceResult = document.querySelector("#production-balance-result");
  const level6Unlock = document.querySelector("#level6-unlock");
  const level6UnlockKey = "belowground.level6Unlocked";
  const width = 960;
  const height = 540;
  const floorY = 475;
  const keys = new Set();
  const deposits = [
    { x: 90, collected: false },
    { x: 350, collected: false },
    { x: 445, collected: false },
    { x: 515, collected: false },
    { x: 610, collected: false },
    { x: 890, collected: false }
  ];
  const chutes = [
    {
      name: "OUTPUT A",
      centerX: 315,
      panelX: 210,
      beltX: 40,
      beltWidth: 410,
      accent: "#67e4ff",
      active: false,
      supply: 0,
      target: 3,
      capacity: 3
    },
    {
      name: "OUTPUT B",
      centerX: 645,
      panelX: 750,
      beltX: 510,
      beltWidth: 410,
      accent: "#c5a0ff",
      active: false,
      supply: 0,
      target: 3,
      capacity: 3
    }
  ];
  const player = {
    x: 466,
    y: floorY - 42,
    width: 27,
    height: 42,
    velocityY: 0,
    velocityX: 0,
    facing: 1,
    grounded: false,
    carrying: false,
    step: 0
  };
  let elapsed = 0;
  let previousTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const availableCount = () => deposits.filter((deposit) => !deposit.collected).length;
  const suppliedCount = () => chutes.reduce((total, chute) => total + chute.supply, 0);
  const activeChuteCount = () => chutes.filter((chute) => chute.active).length;
  const allChutesActive = () => activeChuteCount() === chutes.length;
  const isSupplyBalanced = () => chutes.every((chute) => chute.supply >= chute.target);
  const canRouteTo = (chute) => {
    const otherChute = chutes.find((candidate) => candidate !== chute);
    return chute.supply < chute.capacity
      && Math.abs(chute.supply + 1 - otherChute.supply) <= 1;
  };

  function syncLevel6Unlock() {
    const unlocked = localStorage.getItem(level6UnlockKey) === "true";
    level6Unlock.classList.toggle("unlocked", unlocked);
    level6Unlock.classList.toggle("locked", !unlocked);
    level6Unlock.textContent = unlocked ? "LEVEL 06 UNLOCKED" : "LEVEL 06 LOCKED";
    if (unlocked) {
      level6Unlock.removeAttribute("aria-disabled");
      level6Unlock.removeAttribute("tabindex");
    } else {
      level6Unlock.setAttribute("aria-disabled", "true");
      level6Unlock.setAttribute("tabindex", "-1");
    }
  }

  function completeProduction() {
    localStorage.setItem(level6UnlockKey, "true");
    syncLevel6Unlock();
    resultA.textContent = `${chutes[0].supply} / ${chutes[0].target} units`;
    resultB.textContent = `${chutes[1].supply} / ${chutes[1].target} units`;
    balanceResult.textContent = `Throughput difference: ${Math.abs(chutes[0].supply - chutes[1].supply)} units · Total routed: ${suppliedCount()}`;
    hint.textContent = "Balanced production complete. Both chutes met their supply targets; Level 6 is unlocked.";
    completion.hidden = false;
    completion.querySelector("a").focus({ preventScroll: true });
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

  function syncStatus() {
    const supplied = suppliedCount();
    const complete = isSupplyBalanced();
    const activeCount = activeChuteCount();
    const targets = `A${chutes[0].supply}/${chutes[0].target} B${chutes[1].supply}/${chutes[1].target}`;
    const imbalance = Math.abs(chutes[0].supply - chutes[1].supply);
    const statusClass = activeCount === chutes.length
      ? "online"
      : activeCount > 0 || player.carrying || supplied > 0 ? "starting" : "offline";
    const message = activeCount < chutes.length
      ? `CHUTE PANELS ${activeCount}/${chutes.length} ACTIVE`
      : complete
        ? `PRODUCTION BALANCED · ${targets}`
        : player.carrying
          ? `CARRY ORE · Δ${imbalance} · ${targets}`
          : `THROUGHPUT Δ${imbalance} · ${targets}`;

    if (!status.classList.contains(statusClass)) {
      status.classList.remove("offline", "starting", "online");
      status.classList.add(statusClass);
    }
    if (statusText.textContent !== message) statusText.textContent = message;
  }

  function drawRoom() {
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#15243a");
    background.addColorStop(.58, "#244458");
    background.addColorStop(1, "#101b2c");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#1b2940";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, 90);
    ctx.lineTo(785, 76);
    ctx.lineTo(668, 98);
    ctx.lineTo(488, 73);
    ctx.lineTo(320, 95);
    ctx.lineTo(155, 72);
    ctx.lineTo(0, 90);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#667d96";
    ctx.lineWidth = 8;
    for (const x of [72, 480, 888]) {
      ctx.beginPath();
      ctx.moveTo(x, 92);
      ctx.lineTo(x, floorY);
      ctx.stroke();
      ctx.fillStyle = "#94a9bb";
      ctx.fillRect(x - 15, 92, 30, 7);
    }

    ctx.save();
    ctx.shadowColor = "#4fdcf6";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "#4f687f";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(90, 137);
    ctx.lineTo(235, 137);
    ctx.lineTo(235, 117);
    ctx.lineTo(725, 117);
    ctx.lineTo(725, 145);
    ctx.lineTo(872, 145);
    ctx.stroke();
    ctx.strokeStyle = "#78eaff";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    for (let x = 25; x < width; x += 94) {
      ctx.fillStyle = "#829cb1";
      ctx.beginPath();
      ctx.arc(x, 111 + (x % 3) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd079";
      ctx.shadowColor = "#ffb14f";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, 128 + (x % 3) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    const floor = ctx.createLinearGradient(0, floorY, 0, height);
    floor.addColorStop(0, "#69778d");
    floor.addColorStop(.12, "#39465c");
    floor.addColorStop(1, "#18263a");
    ctx.fillStyle = floor;
    ctx.fillRect(0, floorY + 4, width, height - floorY - 4);
    ctx.fillStyle = "#f4c778";
    ctx.fillRect(0, floorY, width, 4);
    ctx.fillStyle = "#9cabbc";
    for (let x = 22; x < width; x += 56) {
      ctx.fillRect(x, 507, 24, 3);
    }
  }

  function drawChute(chute, index) {
    const x = chute.centerX;
    const active = chute.active;
    ctx.save();
    ctx.shadowColor = chute.accent;
    ctx.shadowBlur = active ? 17 : 8;

    const metal = ctx.createLinearGradient(x - 38, 0, x + 38, 0);
    metal.addColorStop(0, "#293c56");
    metal.addColorStop(.48, active ? "#7389a0" : "#53677f");
    metal.addColorStop(1, "#26384f");
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.moveTo(x - 25, 156);
    ctx.lineTo(x + 25, 156);
    ctx.lineTo(x + 25, 277);
    ctx.lineTo(x + 49, 336);
    ctx.lineTo(x + 49, 365);
    ctx.lineTo(x - 49, 365);
    ctx.lineTo(x - 49, 336);
    ctx.lineTo(x - 25, 277);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = chute.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#13233a";
    ctx.fillRect(x - 15, 165, 30, 111);
    ctx.beginPath();
    ctx.moveTo(x - 15, 277);
    ctx.lineTo(x + 15, 277);
    ctx.lineTo(x + 36, 332);
    ctx.lineTo(x - 36, 332);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = chute.accent;
    for (let i = 0; i < Math.min(chute.supply, 4); i++) {
      const particleY = 175 + ((elapsed * 76 + i * 36 + index * 23) % 135);
      ctx.globalAlpha = .8;
      ctx.beginPath();
      ctx.arc(x + Math.sin(elapsed * 2 + i) * 5, particleY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#dce9f3";
    ctx.font = "800 9px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(chute.name, x, 146);
    ctx.restore();
  }

  function drawConveyors() {
    for (const chute of chutes) {
      const x = chute.beltX;
      const y = 410;
      roundedPanel(x, y, chute.beltWidth, 48, 7, "#202e43", "#8398ae");
      ctx.fillStyle = "#66758a";
      ctx.fillRect(x + 8, y + 7, chute.beltWidth - 16, 5);
      ctx.fillStyle = "#151f32";
      ctx.fillRect(x + 8, y + 15, chute.beltWidth - 16, 21);

      const offset = (elapsed * 78) % 38;
      for (let i = 0; i < 10; i++) {
        const markerX = x + ((i * 43 + offset) % (chute.beltWidth - 28)) + 14;
        ctx.strokeStyle = chute.active ? chute.accent : "#58677a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(markerX - 5, y + 21);
        ctx.lineTo(markerX + 2, y + 26);
        ctx.lineTo(markerX - 5, y + 31);
        ctx.stroke();
      }

      ctx.fillStyle = "#a9b9c9";
      for (let rollerX = x + 16; rollerX < x + chute.beltWidth - 8; rollerX += 32) {
        ctx.beginPath();
        ctx.arc(rollerX, y + 41, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = chute.accent;
      ctx.globalAlpha = chute.active ? .9 : .25;
      ctx.fillRect(x + 4, y + 3, chute.beltWidth - 8, 2);
      ctx.globalAlpha = 1;
    }
  }

  function drawSupplyPanel(chute) {
    const x = chute.panelX;
    const nearby = Math.abs(player.x + player.width / 2 - x) <= 68
      && Math.abs(player.y + player.height - floorY) <= 48;

    ctx.fillStyle = "#667b91";
    ctx.fillRect(x - 25, 355, 7, 62);
    ctx.fillRect(x + 18, 355, 7, 62);
    roundedPanel(
      x - 48,
      281,
      96,
      77,
      7,
      "#293850",
      nearby ? "#ffe09a" : chute.active ? chute.accent : "#68788d"
    );
    roundedPanel(x - 39, 291, 78, 57, 4, "#111d32", "#647a91");

    ctx.textAlign = "center";
    ctx.fillStyle = "#a9bfd2";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.fillText("SUPPLY / CAPACITY", x, 303);
    ctx.fillStyle = chute.active ? chute.accent : "#8492a5";
    ctx.font = "800 11px ui-sans-serif, system-ui";
    ctx.fillText(
      `${String(chute.supply).padStart(2, "0")} / ${String(chute.target).padStart(2, "0")}`,
      x,
      328
    );
    ctx.fillStyle = "#40536a";
    ctx.fillRect(x - 32, 337, 64, 4);
    ctx.fillStyle = chute.active ? chute.accent : "#65758a";
    ctx.fillRect(x - 32, 337, 64 * Math.min(chute.supply / chute.target, 1), 4);

    ctx.fillStyle = "#aebfd0";
    ctx.fillRect(x - 37, 376, 74, 31);
    roundedPanel(x - 34, 378, 68, 23, 4, "#18273b", nearby ? "#ffe09a" : "#71849a");
    const canRoute = player.carrying && canRouteTo(chute);
    ctx.fillStyle = nearby && (!chute.active || canRoute) ? "#ffe5a0" : "#b9cad8";
    ctx.font = "800 7px ui-sans-serif, system-ui";
    ctx.fillText(
      !chute.active
        ? "E  ACTIVATE"
        : nearby && canRoute
          ? "E  ROUTE ORE"
          : nearby && player.carrying && chute.supply >= chute.capacity
            ? "CAPACITY FULL"
            : nearby && player.carrying && !canRouteTo(chute)
              ? "BALANCE · OTHER"
              : "PANEL ONLINE",
      x,
      392
    );
    const targetMet = chute.supply >= chute.target;
    ctx.fillStyle = chute.active ? targetMet ? "#83ffd0" : chute.accent : "#ff887d";
    ctx.beginPath();
    ctx.arc(x, 412, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#c0d0e0";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText(
      !chute.active ? "OFFLINE" : targetMet ? "TARGET MET" : "BALANCE",
      x,
      430
    );
  }

  function drawOreDeposit(deposit) {
    if (deposit.collected) return;
    const nearby = Math.abs(player.x + player.width / 2 - deposit.x) <= 42
      && Math.abs(player.y + player.height - floorY) <= 48;
    ctx.save();
    ctx.shadowColor = "#5cdfff";
    ctx.shadowBlur = nearby ? 18 : 10;
    const ore = ctx.createLinearGradient(deposit.x - 16, 0, deposit.x + 16, 0);
    ore.addColorStop(0, "#267b9d");
    ore.addColorStop(.45, "#9bf3ff");
    ore.addColorStop(1, "#315aa0");
    ctx.fillStyle = ore;
    ctx.beginPath();
    ctx.moveTo(deposit.x - 18, 465);
    ctx.lineTo(deposit.x - 12, 451);
    ctx.lineTo(deposit.x - 3, 455);
    ctx.lineTo(deposit.x + 5, 446);
    ctx.lineTo(deposit.x + 18, 455);
    ctx.lineTo(deposit.x + 20, 467);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d3fbff";
    ctx.fillRect(deposit.x - 4, 455, 5, 3);
    ctx.restore();

    ctx.fillStyle = "#dff9ff";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("COBALT ORE", deposit.x, 439);
  }

  function drawPrompt(x, y, message, enabled) {
    roundedPanel(
      x,
      y,
      134,
      19,
      5,
      "#15263bed",
      enabled ? "#ffd47a" : "#7f93a8"
    );
    ctx.fillStyle = enabled ? "#fff2d6" : "#c0d0e0";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(message, x + 67, y + 12);
  }

  function drawPlayer() {
    const stride = player.grounded && Math.abs(player.velocityX) > 5
      ? Math.sin(player.step) * 4
      : 0;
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
    if (player.carrying) {
      ctx.shadowColor = "#5cdfff";
      ctx.shadowBlur = 13;
      ctx.fillStyle = "#72eaff";
      ctx.beginPath();
      ctx.moveTo(8, -39);
      ctx.lineTo(16, -49);
      ctx.lineTo(24, -40);
      ctx.lineTo(18, -32);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOverlay() {
    const remaining = availableCount();
    roundedPanel(18, 17, 270, 77, 8, "#111d34dd", "#8ba0bd88");
    ctx.textAlign = "left";
    ctx.fillStyle = "#a9c1d9";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText("OUTPUT CONTROL PANELS", 31, 35);
    for (let i = 0; i < chutes.length; i++) {
      const chute = chutes[i];
      const panelX = 31 + i * 112;
      roundedPanel(
        panelX,
        44,
        102,
        20,
        4,
        chute.active ? "#1d5b55" : "#202d43",
        chute.active ? "#71f4c9" : "#68788d"
      );
      ctx.fillStyle = chute.active ? "#b7ffe0" : "#a9c1d9";
      ctx.font = "700 7px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(
        `${chute.name.slice(-1)} · ${chute.active ? "ONLINE" : "OFFLINE"} · ${String(chute.supply).padStart(2, "0")}/${String(chute.capacity).padStart(2, "0")}`,
        panelX + 51,
        57
      );
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.fillText(
      `ORE ${remaining} AVAILABLE · CARRIED ${player.carrying ? 1 : 0}/1 · ROUTED ${suppliedCount()}/${deposits.length}`,
      31,
      82
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#f4d18c";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText("DUAL OUTPUT CHUTE MANAGEMENT", 940, 31);
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText(
      isSupplyBalanced()
        ? "BALANCED PRODUCTION · BOTH TARGETS MET"
        : allChutesActive()
        ? "KEEP OUTPUTS WITHIN 1 · FINISH 3/3 EACH"
        : "EXPLORE · ACTIVATE BOTH CONTROL PANELS WITH E",
      940,
      48
    );
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawRoom();
    for (let i = 0; i < chutes.length; i++) drawChute(chutes[i], i);
    drawConveyors();
    for (const chute of chutes) drawSupplyPanel(chute);
    for (const deposit of deposits) drawOreDeposit(deposit);
    drawPlayer();
    drawOverlay();
  }

  function nearestDeposit() {
    return deposits.find((deposit) =>
      !deposit.collected
      && Math.abs(player.x + player.width / 2 - deposit.x) <= 42
      && Math.abs(player.y + player.height - floorY) <= 48
    );
  }

  function nearestChute() {
    return chutes.find((chute) =>
      Math.abs(player.x + player.width / 2 - chute.panelX) <= 68
      && Math.abs(player.y + player.height - floorY) <= 48
    );
  }

  function interact() {
    const chute = nearestChute();
    if (chute && !chute.active) {
      chute.active = true;
      hint.textContent = player.carrying
        ? `${chute.name} control panel activated. Your ore is still in hand; activate the other panel before routing supply.`
        : `${chute.name} control panel activated. Find and activate the other output panel.`;
      syncStatus();
      return;
    }

    if (!allChutesActive()) {
      hint.textContent = "Activate both output chute control panels before collecting or routing ore.";
      return;
    }

    if (player.carrying) {
      if (!chute) {
        hint.textContent = "Carry the cobalt ore to either supply panel and press E to route it.";
        return;
      }
      if (chute.supply >= chute.capacity) {
        hint.textContent = `${chute.name} is at capacity. Carry the ore to the other output.`;
        return;
      }
      if (!canRouteTo(chute)) {
        const otherChute = chutes.find((candidate) => candidate !== chute);
        hint.textContent = `${chute.name} is ahead. Route to ${otherChute.name} to keep throughput balanced.`;
        return;
      }
      chute.supply++;
      player.carrying = false;
      if (isSupplyBalanced()) {
        completeProduction();
      } else {
        hint.textContent = `${chute.name} received ore: ${chute.supply}/${chute.target}. Keep both outputs within one unit of each other.`;
      }
    } else {
      if (isSupplyBalanced()) {
        hint.textContent = "Both output chutes have reached their supply targets.";
        return;
      }
      const deposit = nearestDeposit();
      if (!deposit) {
        hint.textContent = "Move beside a cobalt ore deposit and press E to collect it.";
        return;
      }
      deposit.collected = true;
      player.carrying = true;
      hint.textContent = "Ore collected. Carry it to either output chute panel and press E to feed the conveyor.";
    }
    syncStatus();
  }

  function update(delta) {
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

    if (keys.has("jump")) {
      keys.delete("jump");
      if (player.grounded) {
        player.velocityY = -470;
        player.grounded = false;
      }
    }

    const previousBottom = player.y + player.height;
    player.velocityY += 1100 * delta;
    player.y += player.velocityY * delta;
    player.grounded = false;
    if (player.velocityY >= 0
      && previousBottom <= floorY
      && player.y + player.height >= floorY) {
      player.y = floorY - player.height;
      player.velocityY = 0;
      player.grounded = true;
    }

    if (player.y > height + 40) {
      player.x = 466;
      player.y = floorY - player.height;
      player.velocityY = 0;
      hint.textContent = "Returned to the processing floor. Continue routing the ore supply.";
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      interact();
    }
    elapsed += delta;
    syncStatus();
  }

  function drawInteractionPrompt() {
    const deposit = nearestDeposit();
    const chute = nearestChute();
    const panelPromptY = 258;
    if (chute && !chute.active) {
      drawPrompt(chute.panelX - 67, panelPromptY, `E  ACTIVATE ${chute.name}`, true);
    } else if (chute && !allChutesActive()) {
      drawPrompt(chute.panelX - 67, panelPromptY, "ACTIVATE OTHER PANEL", false);
    } else if (!allChutesActive() && deposit) {
      drawPrompt(deposit.x - 67, player.y - 62, "ACTIVATE BOTH PANELS FIRST", false);
    } else if (player.carrying && chute && chute.supply >= chute.capacity) {
      drawPrompt(chute.panelX - 67, panelPromptY, "CAPACITY FULL · OTHER OUTPUT", false);
    } else if (player.carrying && chute && !canRouteTo(chute)) {
      const otherChute = chutes.find((candidate) => candidate !== chute);
      drawPrompt(chute.panelX - 67, panelPromptY, `BALANCE · ROUTE ${otherChute.name.slice(-1)}`, false);
    } else if (player.carrying && chute) {
      drawPrompt(chute.panelX - 67, panelPromptY, `E  FEED ${chute.name}`, true);
    } else if (player.carrying) {
      const x = clamp(player.x + player.width / 2 - 67, 8, width - 142);
      drawPrompt(x, player.y - 62, "CARRY ORE TO A PANEL", false);
    } else if (deposit) {
      drawPrompt(deposit.x - 67, player.y - 62, "E  COLLECT COBALT", true);
    } else if (chute) {
      drawPrompt(chute.panelX - 67, panelPromptY, "PANEL · ORE REQUIRED", false);
    }
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (previousTime || timestamp)) / 1000, .04);
    previousTime = timestamp;
    update(delta);
    render();
    drawInteractionPrompt();
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (event) => {
    if (!completion.hidden) {
      if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
        event.preventDefault();
      }
      return;
    }
    if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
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
  canvas.focus({ preventScroll: true });
  syncLevel6Unlock();
  syncStatus();
  requestAnimationFrame(frame);
})();

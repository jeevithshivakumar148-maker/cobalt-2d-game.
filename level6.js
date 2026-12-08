(() => {
  if (localStorage.getItem("belowground.level6Unlocked") !== "true") {
    window.location.replace("level5.html");
    return;
  }

  const canvas = document.querySelector("#magnetic-mine");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#mine-hint");
  const status = document.querySelector("#tremor-status");
  const statusText = document.querySelector("#tremor-status-text");
  const completion = document.querySelector("#mine-complete");
  const results = document.querySelector("#mine-results");
  const level7Unlock = document.querySelector("#level7-unlock");
  const level7Key = "belowground.level7Unlocked";
  const width = 960;
  const height = 540;
  const floorY = 475;
  const gravity = 1100;
  const jumpForce = 500;
  const tremorPeriod = 8;
  const tremorDuration = 2.4;
  const warningLead = 4;
  const centralSafeZoneIndex = 1;
  const warningStartsAt = tremorPeriod - tremorDuration - warningLead;
  const keys = new Set();
  const platforms = [
    { x: 0, y: floorY, width: width, unstable: false, phase: 0 },
    { x: 120, y: 380, width: 220, unstable: true, phase: .4 },
    { x: 370, y: 380, width: 210, unstable: false, phase: 1.6 },
    { x: 590, y: 380, width: 210, unstable: false, phase: 2.7 },
    { x: 390, y: 280, width: 210, unstable: true, phase: 3.8 }
  ];
  const safeZones = [
    { x: 0, width: 132, spawnX: 48, name: "ENTRY SAFE ZONE" },
    { x: 405, width: 150, spawnX: 470, name: "CENTRAL SAFE ZONE" },
    { x: 828, width: 132, spawnX: 870, name: "EXTRACTION SAFE ZONE" }
  ];
  const safeZoneRoute = [0, centralSafeZoneIndex, safeZones.length - 1];
  const deposits = [
    { x: 232, platform: 1, collected: false },
    { x: 470, platform: 2, collected: false },
    { x: 735, platform: 3, collected: false },
    { x: 490, platform: 4, collected: false }
  ];
  const tremorOreTarget = 2;
  const player = {
    x: 48,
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
  let lastSafeZoneIndex = 0;
  let completed = false;
  let firstTremorSurvived = false;
  let stableRouteSurvived = false;
  let safeZoneRouteProgress = 0;
  let phase4StartCycle = -1;
  let phase4Started = false;
  let tremorMinedOre = 0;
  let phase5StartCycle = -1;
  let phase5Survived = false;
  let level7Unlocked = localStorage.getItem(level7Key) === "true";
  let navigationStarted = false;
  let handledTremorCycle = -1;
  let handledStableRouteCycle = -1;
  let handledNavigationCycle = -1;
  let handledMiningCycle = -1;
  let handledPhase5Cycle = -1;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const collectedCount = () => deposits.filter((deposit) => deposit.collected).length;
  const tremorPhase = () => elapsed % tremorPeriod;
  const tremorActive = () => tremorPhase() >= tremorPeriod - tremorDuration;
  const firstTremorWarning = () =>
    !firstTremorSurvived && tremorPhase() >= warningStartsAt && !tremorActive();
  const stableRouteActive = () =>
    firstTremorSurvived
    && !stableRouteSurvived
    && Math.floor(elapsed / tremorPeriod) > handledTremorCycle;
  const stableRouteWarning = () =>
    stableRouteActive()
    && tremorPhase() >= warningStartsAt
    && !tremorActive();
  const safeZoneNavigationActive = () =>
    stableRouteSurvived
    && safeZoneRouteProgress < safeZoneRoute.length
    && Math.floor(elapsed / tremorPeriod) > handledStableRouteCycle;
  const safeZoneNavigationWarning = () =>
    safeZoneNavigationActive()
    && tremorPhase() >= warningStartsAt
    && !tremorActive();
  const phase4Active = () =>
    stableRouteSurvived
    && safeZoneRouteProgress === safeZoneRoute.length
    && Math.floor(elapsed / tremorPeriod) > phase4StartCycle;
  const phase4Warning = () =>
    phase4Active()
    && tremorMinedOre < tremorOreTarget
    && tremorPhase() >= warningStartsAt
    && !tremorActive();
  const phase5Active = () =>
    phase4Active()
    && collectedCount() === deposits.length
    && tremorMinedOre >= tremorOreTarget;
  const phase5SurvivalDue = () =>
    phase5Active()
    && !phase5Survived
    && Math.floor(elapsed / tremorPeriod) > phase5StartCycle;
  const phase5SurvivalWarning = () =>
    phase5SurvivalDue()
    && tremorPhase() >= warningStartsAt
    && !tremorActive();
  function syncLevel7Unlock() {
    level7Unlock.classList.toggle("unlocked", level7Unlocked);
    level7Unlock.classList.toggle("locked", !level7Unlocked);
    level7Unlock.setAttribute("aria-disabled", String(!level7Unlocked));
    level7Unlock.tabIndex = level7Unlocked ? 0 : -1;
    level7Unlock.textContent = level7Unlocked ? "LEVEL 07 UNLOCKED" : "LEVEL 07 LOCKED";
  }
  const nextSafeZoneIndex = () => safeZoneRoute[safeZoneRouteProgress];
  const secondsUntilTremor = () =>
    Math.ceil(Math.max(0, tremorPeriod - tremorPhase() - tremorDuration));
  const playerCenterX = () => player.x + player.width / 2;
  const playerFeet = () => player.y + player.height;
  const platformY = (platform) => {
    if (!platform.unstable) return platform.y;
    const shake = tremorActive()
      ? Math.sin(elapsed * 46 + platform.phase) * 5
      : Math.sin(elapsed * 3 + platform.phase) * 1.2;
    return platform.y + shake;
  };
  const orePosition = (deposit) => ({
    x: deposit.x,
    y: platformY(platforms[deposit.platform]) - 30
  });
  const safeZoneAtPlayer = () => {
    if (!player.grounded || Math.abs(playerFeet() - floorY) > 2) return -1;
    return safeZones.findIndex((zone) =>
      player.x + player.width > zone.x
      && player.x < zone.x + zone.width
    );
  };
  const stableLedgeAtPlayer = () =>
    player.grounded
    && platforms.slice(1).some((platform) =>
      !platform.unstable
      && platform.y < floorY
      && player.x + player.width > platform.x
      && player.x < platform.x + platform.width
      && Math.abs(playerFeet() - platformY(platform)) <= 3
    );
  const nearestDeposit = () => deposits.find((deposit) => {
    if (deposit.collected) return false;
    const ore = orePosition(deposit);
    return Math.hypot(playerCenterX() - ore.x, player.y + player.height / 2 - ore.y) <= 48;
  });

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

  function syncStatus() {
    const inSafeZone = safeZoneAtPlayer() >= 0;
    let message;
    let statusClass;
    if (completed) {
      message = "LEVEL 06 COMPLETE";
      statusClass = "online";
    } else if (tremorActive() && !firstTremorSurvived) {
      const sheltered = safeZoneAtPlayer() === centralSafeZoneIndex;
      message = sheltered ? "FIRST TREMOR ACTIVE · SHELTERED" : "FIRST TREMOR MISSED · RETRY";
      statusClass = sheltered ? "online" : "starting";
    } else if (firstTremorWarning()) {
      const sheltered = safeZoneAtPlayer() === centralSafeZoneIndex;
      message = sheltered
        ? `WARNING · CENTRAL ZONE SECURED · ${secondsUntilTremor()}s`
        : `WARNING · REACH CENTRAL ZONE · ${secondsUntilTremor()}s`;
      statusClass = sheltered ? "online" : "starting";
    } else if (tremorActive() && stableRouteActive()) {
      const onStableLedge = stableLedgeAtPlayer();
      message = onStableLedge ? "STABLE LEDGE HOLDING · TREMOR ACTIVE" : "STABLE ROUTE MISSED · RETRY";
      statusClass = onStableLedge ? "online" : "starting";
    } else if (stableRouteWarning()) {
      const onStableLedge = stableLedgeAtPlayer();
      message = onStableLedge
        ? `WARNING · STABLE LEDGE SECURED · ${secondsUntilTremor()}s`
        : `WARNING · REACH A STABLE LEDGE · ${secondsUntilTremor()}s`;
      statusClass = onStableLedge ? "online" : "starting";
    } else if (stableRouteActive()) {
      message = `PHASE 2 · REACH STABLE LEDGE · ${secondsUntilTremor()}s`;
      statusClass = "starting";
    } else if (firstTremorSurvived && !stableRouteSurvived) {
      message = "FIRST TREMOR SURVIVED · PREPARE FOR PHASE 2";
      statusClass = "online";
    } else if (
      stableRouteSurvived
      && tremorActive()
      && !safeZoneNavigationActive()
      && !phase4Active()
    ) {
      message = "STABLE ROUTE SURVIVED · KEEP MOVING";
      statusClass = "online";
    } else if (tremorActive() && safeZoneNavigationActive()) {
      message = inSafeZone ? "PHASE 3 · SHELTERED · KEEP MOVING" : "TREMOR ACTIVE · REACH A SAFE ZONE";
      statusClass = inSafeZone ? "online" : "starting";
    } else if (safeZoneNavigationWarning()) {
      const targetReached = safeZoneAtPlayer() === nextSafeZoneIndex();
      message = targetReached
        ? `WARNING · NEXT ZONE SECURED · ${secondsUntilTremor()}s`
        : `WARNING · REACH ${safeZones[nextSafeZoneIndex()].name.split(" ")[0]} · ${secondsUntilTremor()}s`;
      statusClass = targetReached ? "online" : "starting";
    } else if (safeZoneNavigationActive()) {
      const zoneName = safeZones[nextSafeZoneIndex()].name.split(" ")[0];
      message = `PHASE 3 · ${safeZoneRouteProgress + 1}/3 ${zoneName} · ${secondsUntilTremor()}s`;
      statusClass = "starting";
    } else if (phase5Survived && tremorActive()) {
      message = inSafeZone ? "PHASE 5 · SHELTERED · EXIT UNLOCKED" : "PHASE 5 · REACH THE EXIT CHECKPOINT";
      statusClass = inSafeZone ? "online" : "starting";
    } else if (phase5SurvivalDue() && tremorActive()) {
      const missedThisCycle = handledPhase5Cycle === Math.floor(elapsed / tremorPeriod);
      message = missedThisCycle
        ? "PHASE 5 · SURVIVAL MISSED · RETRY"
        : inSafeZone ? "PHASE 5 · SAFE ZONE SECURED" : "PHASE 5 · SEEK A SAFE ZONE";
      statusClass = inSafeZone ? "online" : "starting";
    } else if (phase5SurvivalWarning()) {
      message = inSafeZone
        ? `WARNING · SAFE ZONE SECURED · ${secondsUntilTremor()}s`
        : `WARNING · REACH ANY SAFE ZONE · ${secondsUntilTremor()}s`;
      statusClass = inSafeZone ? "online" : "starting";
    } else if (phase5SurvivalDue()) {
      message = `PHASE 5 · SURVIVE NEXT TREMOR · ${secondsUntilTremor()}s`;
      statusClass = "starting";
    } else if (phase5Active() && !phase5Survived) {
      message = "PHASE 5 · COLLECTION COMPLETE · PREPARE FOR SURVIVAL TEST";
      statusClass = "online";
    } else if (phase5Active()) {
      message = inSafeZone ? "PHASE 5 · EXIT CHECKPOINT UNLOCKED" : "PHASE 5 · REACH EXIT CHECKPOINT";
      statusClass = inSafeZone ? "online" : "starting";
    } else if (tremorActive() && phase4Active() && tremorMinedOre < tremorOreTarget) {
      const onStableLedge = stableLedgeAtPlayer();
      message = onStableLedge
        ? `PHASE 4 · MINE TREMOR ORE ${tremorMinedOre}/${tremorOreTarget}`
        : "PHASE 4 · REACH A STABLE LEDGE";
      statusClass = onStableLedge ? "online" : "starting";
    } else if (phase4Warning()) {
      const onStableLedge = stableLedgeAtPlayer();
      message = onStableLedge
        ? `WARNING · STABLE LEDGE SECURED · ${secondsUntilTremor()}s`
        : `WARNING · REACH A STABLE LEDGE · ${secondsUntilTremor()}s`;
      statusClass = onStableLedge ? "online" : "starting";
    } else if (phase4Active() && tremorMinedOre < tremorOreTarget) {
      message = `PHASE 4 · TREMOR ORE ${tremorMinedOre}/${tremorOreTarget} · ${secondsUntilTremor()}s`;
      statusClass = "starting";
    } else if (phase4Active()) {
      message = `PHASE 4 · ORE ${collectedCount()}/${deposits.length} · EXTRACT`;
      statusClass = "online";
    } else if (stableRouteSurvived && safeZoneRouteProgress === safeZoneRoute.length) {
      message = "SAFE ZONE ROUTE COMPLETE · PHASE 4 NEXT";
      statusClass = inSafeZone || stableLedgeAtPlayer() ? "online" : "starting";
    } else if (stableRouteSurvived && firstTremorSurvived) {
      message = `STABLE ROUTE CLEARED · ORE ${collectedCount()}/${deposits.length}`;
      statusClass = inSafeZone || stableLedgeAtPlayer() ? "online" : "starting";
    } else if (tremorActive()) {
      message = inSafeZone ? "TREMOR ACTIVE · SHELTERED" : "TREMOR ACTIVE · SEEK SHELTER";
      statusClass = inSafeZone ? "online" : "starting";
    } else if (firstTremorSurvived) {
      message = `FIRST TREMOR SURVIVED · ORE ${collectedCount()}/${deposits.length}`;
      statusClass = inSafeZone ? "online" : "starting";
    } else {
      message = `FIRST TREMOR IN ${secondsUntilTremor()}s · ORE ${collectedCount()}/${deposits.length}`;
      statusClass = inSafeZone ? "online" : "starting";
    }
    if (!status.classList.contains(statusClass)) {
      status.classList.remove("offline", "starting", "online");
      status.classList.add(statusClass);
    }
    if (statusText.textContent !== message) statusText.textContent = message;
  }

  function drawCavern() {
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#111d36");
    background.addColorStop(.52, "#1c3852");
    background.addColorStop(1, "#0b1729");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#182841";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, 75);
    ctx.lineTo(852, 94);
    ctx.lineTo(720, 72);
    ctx.lineTo(570, 102);
    ctx.lineTo(430, 67);
    ctx.lineTo(260, 100);
    ctx.lineTo(116, 72);
    ctx.lineTo(0, 92);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#24334e";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(72, 0);
    ctx.lineTo(99, 91);
    ctx.lineTo(79, 181);
    ctx.lineTo(112, 279);
    ctx.lineTo(80, 386);
    ctx.lineTo(104, floorY);
    ctx.lineTo(0, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(width, 0);
    ctx.lineTo(888, 0);
    ctx.lineTo(860, 110);
    ctx.lineTo(886, 202);
    ctx.lineTo(850, 306);
    ctx.lineTo(880, 400);
    ctx.lineTo(858, floorY);
    ctx.lineTo(width, floorY);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = .55;
    for (let i = 0; i < 7; i++) {
      const y = 110 + i * 49;
      ctx.strokeStyle = i % 2 ? "#527e99" : "#795c80";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(104, y);
      ctx.lineTo(175 + (i % 3) * 23, y + 26);
      ctx.lineTo(232 + (i % 2) * 34, y + 6);
      ctx.moveTo(855, y + 15);
      ctx.lineTo(786 - (i % 3) * 18, y + 42);
      ctx.lineTo(724 - (i % 2) * 24, y + 12);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 25; i++) {
      const x = (i * 173 + 37) % width;
      const y = 58 + ((i * 79) % 310);
      ctx.fillStyle = i % 3 ? "#91c8e855" : "#b47cff66";
      ctx.beginPath();
      ctx.arc(x, y, i % 4 === 0 ? 2 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const floor = ctx.createLinearGradient(0, floorY, 0, height);
    floor.addColorStop(0, "#6a7890");
    floor.addColorStop(.12, "#39485f");
    floor.addColorStop(1, "#17263b");
    ctx.fillStyle = floor;
    ctx.fillRect(0, floorY + 4, width, height - floorY - 4);
    ctx.fillStyle = "#69dfff";
    ctx.shadowColor = "#5cdfff";
    ctx.shadowBlur = 12;
    ctx.fillRect(0, floorY, width, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#9cabbc";
    for (let x = 25; x < width; x += 58) ctx.fillRect(x, 512, 24, 3);

    for (let i = 0; i < 7; i++) {
      const x = 150 + i * 116;
      const y = 106 + (i % 3) * 18;
      ctx.fillStyle = i % 2 ? "#337a9a" : "#6f538e";
      ctx.shadowColor = i % 2 ? "#48dfff" : "#bc79ff";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(x, y + 22);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x + 18, y + 24);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function drawSafeZones() {
    for (let i = 0; i < safeZones.length; i++) {
      const zone = safeZones[i];
      const center = zone.x + zone.width / 2;
      const active = safeZoneAtPlayer() === i;
      const survivalTarget = phase5SurvivalWarning();
      const routeTarget = safeZoneNavigationActive() && i === nextSafeZoneIndex();
      const warningTarget = (firstTremorWarning() && i === centralSafeZoneIndex)
        || (safeZoneNavigationWarning() && routeTarget)
        || survivalTarget;
      const pulse = .72 + Math.sin(elapsed * 4 + i) * .16;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.shadowColor = warningTarget ? "#ffc56b" : routeTarget ? "#9affd9" : "#6bffde";
      ctx.shadowBlur = active || tremorActive() ? 22 : 12;
      ctx.fillStyle = warningTarget ? "#ffcc7044" : routeTarget ? "#75ffdd44" : active ? "#51f0c933" : "#43d7e322";
      ctx.strokeStyle = warningTarget ? "#ffd98e" : routeTarget || active ? "#aaffdf" : "#71e5e9";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(zone.x + 5, floorY - 13, zone.width - 10, 19, 7);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = .7;
      ctx.beginPath();
      ctx.ellipse(center, floorY - 7, zone.width * .39, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = warningTarget ? "#ffe0a2" : routeTarget || active ? "#c8ffe8" : "#a8e8ec";
      ctx.font = "800 7px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(
        survivalTarget ? "SURVIVAL ZONE" : warningTarget ? "TARGET SAFE ZONE" : routeTarget ? `NEXT: ${zone.name}` : zone.name,
        i === 0 ? zone.x + zone.width + 10 : center,
        floorY - 19
      );
    }
  }

  function drawPlatforms() {
    for (const platform of platforms.slice(1)) {
      const y = platformY(platform);
      const unstable = platform.unstable;
      const activeShake = unstable && tremorActive();
      const miningWarning = phase4Warning();
      const stableTargetWarning = stableRouteWarning() || miningWarning;
      const warningShake = unstable && (firstTremorWarning() || stableTargetWarning);
      const xOffset = activeShake
        ? Math.sin(elapsed * 42 + platform.phase) * 3
        : warningShake ? Math.sin(elapsed * 15 + platform.phase) * 1.5 : 0;
      const metal = ctx.createLinearGradient(0, y, 0, y + 32);
      metal.addColorStop(0, unstable ? "#596780" : "#66839a");
      metal.addColorStop(.16, unstable ? "#3b4c66" : "#3e5a71");
      metal.addColorStop(1, "#1a2c43");
      ctx.save();
      ctx.globalAlpha = activeShake ? .55 + Math.sin(elapsed * 35) * .2 : 1;
      ctx.shadowColor = activeShake ? "#ff8a75" : warningShake ? "#ffca70" : stableTargetWarning && !unstable ? "#9affd9" : unstable ? "#b777ff" : "#5ae3f5";
      ctx.shadowBlur = activeShake || warningShake || (stableTargetWarning && !unstable) ? 18 : 8;
      roundedPanel(
        platform.x + xOffset,
        y + 4,
        platform.width,
        26,
        5,
        metal,
        activeShake ? "#ff9a84" : warningShake ? "#ffdb87" : stableTargetWarning && !unstable ? "#aaffd9" : unstable ? "#bf8dff" : "#78eaff"
      );
      ctx.fillStyle = activeShake ? "#ff977e" : warningShake ? "#ffd17c" : stableTargetWarning && !unstable ? "#adffe1" : unstable ? "#d19dff" : "#8cefff";
      ctx.fillRect(platform.x + xOffset, y, platform.width, 4);
      ctx.shadowBlur = 0;
      for (let x = platform.x + 18; x < platform.x + platform.width - 12; x += 42) {
        ctx.fillStyle = "#15253a";
        ctx.fillRect(x + xOffset, y + 14, 21, 4);
      }
      if (unstable) {
        ctx.strokeStyle = activeShake ? "#ffd0a5" : "#b8a2df";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(platform.x + platform.width * .35 + xOffset, y + 4);
        ctx.lineTo(platform.x + platform.width * .4 + xOffset, y + 12);
        ctx.lineTo(platform.x + platform.width * .37 + xOffset, y + 17);
        ctx.moveTo(platform.x + platform.width * .7 + xOffset, y + 4);
        ctx.lineTo(platform.x + platform.width * .66 + xOffset, y + 10);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = activeShake ? "#ffb9a2" : stableTargetWarning && !unstable ? "#baffde" : unstable ? "#e1caff" : "#bcf7ff";
      ctx.font = "800 7px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(
        unstable ? "UNSTABLE" : stableTargetWarning ? "TARGET · STABLE LEDGE" : "STABLE LEDGE",
        platform.x + platform.width / 2,
        y - 7
      );
    }
  }

  function drawMagneticOre(deposit, index) {
    if (deposit.collected) return;
    const { x, y } = orePosition(deposit);
    const pulse = .7 + Math.sin(elapsed * 5 + index) * .2;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = index % 2 ? "#bc8dff" : "#50e4ff";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = index % 2 ? "#a871ff" : "#49e7ff";
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + Math.sin(elapsed * 3 + index) * 3, 10, elapsed * .4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 18, 29, -elapsed * .35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#4fdfff";
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 8);
    ctx.lineTo(x - 8, y - 9);
    ctx.lineTo(x + 1, y - 15);
    ctx.lineTo(x + 13, y - 4);
    ctx.lineTo(x + 11, y + 9);
    ctx.lineTo(x + 1, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d5fbff";
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 4);
    ctx.lineTo(x - 3, y - 7);
    ctx.lineTo(x + 2, y - 10);
    ctx.lineTo(x + 2, y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#d8f8ff";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("MAGNETIC COBALT", x, y - 24);
  }

  function drawPlayer() {
    const stride = player.grounded && Math.abs(player.velocityX) > 5
      ? Math.sin(player.step) * 4
      : 0;
    const feet = playerFeet();
    ctx.save();
    ctx.translate(playerCenterX(), feet);
    ctx.scale(player.facing, 1);
    ctx.shadowColor = tremorActive() ? "#ffb178" : "#72eaff";
    ctx.shadowBlur = 7;
    ctx.strokeStyle = "#263650";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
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
    ctx.fillStyle = "#58679a";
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
    roundedPanel(18, 17, 230, 72, 8, "#111d34e8", "#8ba0bd99");
    ctx.textAlign = "left";
    ctx.fillStyle = "#a9c1d9";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.fillText("MAGNETIC ORE INVENTORY", 31, 35);
    ctx.fillStyle = "#f3f5ff";
    ctx.font = "800 18px ui-sans-serif, system-ui";
    ctx.fillText(`${collectedCount()} / ${deposits.length}`, 31, 62);
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.fillText(
      phase4Active()
        ? `TREMOR ORE ${tremorMinedOre}/${tremorOreTarget}`
        : collectedCount() === deposits.length ? "ALL DEPOSITS RECOVERED" : "COLLECT ORE · REACH EXTRACTION",
      88,
      59
    );

    const phase = tremorPhase();
    const active = tremorActive();
    const warning = firstTremorWarning();
    const routeWarning = stableRouteWarning();
    const navigationWarning = safeZoneNavigationWarning();
    const miningWarning = phase4Warning();
    const navigationActive = safeZoneNavigationActive();
    const survivalWarning = phase5SurvivalWarning();
    const tremorTime = active
      ? Math.ceil(tremorDuration - (phase - (tremorPeriod - tremorDuration)))
      : secondsUntilTremor();
    ctx.textAlign = "right";
    ctx.fillStyle = active || warning || routeWarning || navigationWarning || miningWarning || survivalWarning
      ? "#ffbd77"
      : "#c5e8f1";
    ctx.font = "800 10px ui-sans-serif, system-ui";
    ctx.fillText(
      survivalWarning
        ? `FINAL SURVIVAL WARNING · ${tremorTime}s`
        : miningWarning
        ? `MINING TREMOR WARNING · ${tremorTime}s`
        : navigationWarning
        ? `SAFE ZONE WARNING · ${tremorTime}s`
        : routeWarning
        ? `STABLE LEDGE WARNING · ${tremorTime}s`
        : warning
        ? `FIRST TREMOR WARNING · ${tremorTime}s`
        : phase5Active()
          ? phase5Survived ? "EXIT CHECKPOINT UNLOCKED" : "PHASE 5 · SURVIVE A TREMOR"
        : phase4Active()
          ? tremorMinedOre < tremorOreTarget
            ? active ? `MINE TREMOR ORE · ${tremorTime}s` : `TREMOR ORE ${tremorMinedOre}/${tremorOreTarget}`
            : `TREMOR ORE SECURED · ${collectedCount()}/${deposits.length}`
        : navigationActive
          ? active
            ? `SAFE ZONE TREMOR · ${tremorTime}s`
            : `SAFE ZONE ROUTE · ${safeZoneRouteProgress + 1}/3`
        : active
          ? `MAGNETIC TREMOR · ${tremorTime}s`
          : stableRouteSurvived
            ? "STABLE ROUTE CLEARED"
            : firstTremorSurvived ? "FIRST TREMOR SURVIVED" : `FIRST TREMOR IN ${tremorTime}s`,
      940,
      31
    );
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillStyle = "#d2e0eb";
    ctx.fillText(
      survivalWarning
        ? safeZoneAtPlayer() >= 0
          ? "SAFE ZONE SECURED · SURVIVE THE TREMOR"
          : "REACH ANY SAFE ZONE BEFORE THE COUNTDOWN"
        : miningWarning
        ? stableLedgeAtPlayer()
          ? "STABLE LEDGE SECURED · MINE DURING THE TREMOR"
          : "REACH A HIGHLIGHTED STABLE LEDGE"
        : navigationWarning
        ? `NEXT CHECKPOINT: ${safeZones[nextSafeZoneIndex()].name} · SHELTER BEFORE TREMOR`
        : routeWarning
        ? "REACH A CYAN STABLE LEDGE BEFORE THE TREMOR"
        : warning
        ? "WARNING · REACH THE CENTRAL SAFE ZONE"
        : phase5Active()
          ? phase5Survived
            ? "COLLECTION COMPLETE · RETURN TO EXTRACTION AND PRESS E"
            : phase5SurvivalDue()
              ? "SURVIVE THE TREMOR IN ANY SAFE ZONE"
              : "COLLECTION COMPLETE · PREPARE FOR THE NEXT TREMOR"
        : phase4Active()
          ? tremorMinedOre < tremorOreTarget
            ? active
              ? "MINE COBALT FROM STABLE LEDGES"
              : `TREMOR ORE REQUIRED · ${tremorMinedOre}/${tremorOreTarget} · WATCH THE WARNING`
            : "COLLECT REMAINING ORE · EXTRACT"
        : navigationActive
          ? active
            ? "SHELTER IN ANY SAFE ZONE · FOLLOW THE NEXT CHECKPOINT"
            : `PHASE 3 · NEXT ${safeZones[nextSafeZoneIndex()].name} · TREMOR IN ${tremorTime}s`
        : active
            ? !firstTremorSurvived
              ? "FIRST TREMOR · SHELTER IN THE CENTRAL SAFE ZONE"
              : stableRouteSurvived || !stableRouteActive()
                ? "UNSTABLE LEDGES DROP · STABLE LEDGES HOLD"
                : "UNSTABLE LEDGES DROP · LAND ON A STABLE LEDGE"
          : stableRouteSurvived && safeZoneRouteProgress === safeZoneRoute.length
            ? `SAFE ZONE ROUTE COMPLETE · PHASE 4 IN ${tremorTime}s`
          : stableRouteSurvived
            ? `NEXT TREMOR IN ${tremorTime}s · UNSTABLE LEDGES WILL DROP`
            : firstTremorSurvived
              ? `PHASE 2 · USE STABLE LEDGES · NEXT TREMOR IN ${tremorTime}s`
              : `NEXT TREMOR IN ${tremorTime}s · SAFE ZONES ARE STABLE`,
      940,
      49
    );
  }

  function drawTremorWarning() {
    const firstWarning = firstTremorWarning();
    const routeWarning = stableRouteWarning();
    const navigationWarning = safeZoneNavigationWarning();
    const miningWarning = phase4Warning();
    const survivalWarning = phase5SurvivalWarning();
    if (!firstWarning && !routeWarning && !navigationWarning && !miningWarning && !survivalWarning) return;
    const pulse = .78 + Math.sin(elapsed * 12) * .16;
    const targetSecured = firstWarning
      ? safeZoneAtPlayer() === centralSafeZoneIndex
      : routeWarning
        ? stableLedgeAtPlayer()
        : navigationWarning
          ? safeZoneAtPlayer() === nextSafeZoneIndex()
          : miningWarning
            ? stableLedgeAtPlayer()
            : safeZoneAtPlayer() >= 0;
    ctx.save();
    ctx.globalAlpha = pulse;
    roundedPanel(
      300,
      15,
      360,
      58,
      8,
      routeWarning ? "#173a3bed" : "#4a2d32ed",
      routeWarning ? "#9affd9" : "#ffd17c"
    );
    ctx.fillStyle = routeWarning ? "#baffde" : "#ffe1a0";
    ctx.font = "900 10px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(
      navigationWarning
        ? "SAFE ZONE NAVIGATION · TREMOR WARNING"
        : routeWarning
          ? "UNSTABLE PLATFORMS · STABLE ROUTE WARNING"
          : miningWarning
            ? "MINING TREMOR WARNING · STABLE LEDGES HOLD"
            : survivalWarning
              ? "FINAL TREMOR SURVIVAL TEST"
              : "FIRST MAGNETIC TREMOR WARNING",
      480,
      36
    );
    ctx.fillStyle = targetSecured ? "#baffde" : "#fff3d4";
    ctx.font = "800 8px ui-sans-serif, system-ui";
    ctx.fillText(
      `${navigationWarning
        ? targetSecured ? "CHECKPOINT REACHED" : `NEXT: ${safeZones[nextSafeZoneIndex()].name}`
        : routeWarning
          ? targetSecured ? "STABLE LEDGE SECURED" : "JUMP TO A STABLE LEDGE"
          : miningWarning
            ? targetSecured
              ? `STABLE LEDGE SECURED · TREMOR ORE ${tremorMinedOre}/${tremorOreTarget}`
              : "REACH A STABLE LEDGE TO MINE"
            : survivalWarning
              ? targetSecured ? "SAFE ZONE SECURED" : "REACH ANY SAFE ZONE"
              : targetSecured ? "SAFE ZONE SECURED" : "REACH CENTRAL SAFE ZONE"} · ${secondsUntilTremor()}s`,
      480,
      56
    );
    ctx.restore();
  }

  function drawPrompt() {
    const deposit = nearestDeposit();
    const zoneIndex = safeZoneAtPlayer();
    let message = "";
    if (phase5SurvivalWarning() && zoneIndex < 0) {
      message = "PHASE 5 · SEEK ANY SAFE ZONE";
    } else if (safeZoneNavigationWarning() && zoneIndex !== nextSafeZoneIndex()) {
      message = "PHASE 3 · REACH NEXT SAFE ZONE";
    } else if (phase4Warning() && !stableLedgeAtPlayer()) {
      message = "PHASE 4 · REACH A STABLE LEDGE";
    } else if (stableRouteWarning() && !stableLedgeAtPlayer()) {
      message = "PHASE 2 · JUMP TO A STABLE LEDGE";
    } else if (firstTremorWarning() && zoneIndex !== centralSafeZoneIndex) {
      message = "WARNING · REACH CENTRAL SAFE ZONE";
    } else if (deposit && !phase4Active()) {
      message = safeZoneRouteProgress === safeZoneRoute.length
        ? "PHASE 4 · WAIT FOR NEXT CYCLE"
        : "PHASE 4 · COMPLETE SAFE-ZONE ROUTE";
    } else if (deposit && tremorActive() && platforms[deposit.platform].unstable) {
      message = "UNSTABLE VEIN · WAIT FOR TREMOR TO PASS";
    } else if (deposit && tremorActive() && !stableLedgeAtPlayer()) {
      message = "MINE TREMOR ORE FROM A STABLE LEDGE";
    } else if (deposit && !tremorActive() && !platforms[deposit.platform].unstable) {
      message = "STABLE VEIN · WAIT FOR A TREMOR";
    } else if (deposit) {
      message = "E  COLLECT MAGNETIC ORE";
    } else if (zoneIndex === safeZones.length - 1 && !phase4Active()) {
      message = safeZoneRouteProgress === safeZoneRoute.length
        ? "PHASE 4 · NEXT TREMOR CYCLE"
        : "PHASE 3 · COMPLETE SAFE-ZONE ROUTE";
    } else if (zoneIndex === safeZones.length - 1 && phase5Active() && !phase5Survived) {
      message = "PHASE 5 · SURVIVE A TREMOR FIRST";
    } else if (zoneIndex === safeZones.length - 1 && phase5Active() && phase5Survived) {
      message = "E  EXTRACT COBALT";
    } else if (
      zoneIndex === safeZones.length - 1
      && collectedCount() === deposits.length
      && tremorMinedOre < tremorOreTarget
    ) {
      message = `TREMOR ORE REQUIRED · ${tremorMinedOre}/${tremorOreTarget}`;
    } else if (
      zoneIndex === safeZones.length - 1
      && collectedCount() === deposits.length
      && tremorMinedOre >= tremorOreTarget
    ) {
      message = "E  EXTRACT COBALT";
    } else if (zoneIndex === safeZones.length - 1 && collectedCount() < deposits.length) {
      message = `ORE REQUIRED · ${collectedCount()}/${deposits.length}`;
    } else if (tremorActive() && zoneIndex < 0) {
      message = "TREMOR ACTIVE · FIND A SAFE ZONE";
    }
    if (!message) return;

    const promptWidth = 166;
    const x = clamp(playerCenterX() - promptWidth / 2, 8, width - promptWidth - 8);
    const promptOffset = message.startsWith("WARNING")
      || message.startsWith("PHASE 2")
      || message.startsWith("PHASE 3")
      || message.startsWith("PHASE 4")
      || message.startsWith("PHASE 5")
      || message.startsWith("MINING TREMOR")
      ? 68
      : 28;
    const y = clamp(player.y - promptOffset, 12, floorY - 28);
    roundedPanel(x, y, promptWidth, 20, 5, "#15263bed", "#78eaff");
    ctx.fillStyle = "#e9fbff";
    ctx.font = "700 7px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(message, x + promptWidth / 2, y + 13);
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawCavern();
    drawSafeZones();
    drawPlatforms();
    deposits.forEach(drawMagneticOre);
    drawPlayer();
    drawOverlay();
    drawTremorWarning();
    drawPrompt();
  }

  function completeMine() {
    if (completed) return;
    completed = true;
    if (!level7Unlocked) {
      localStorage.setItem(level7Key, "true");
      level7Unlocked = true;
      syncLevel7Unlock();
    }
    results.textContent = `Survival successful! Magnetic cobalt deposits: ${collectedCount()}/${deposits.length} · Tremor-mined: ${tremorMinedOre}/${tremorOreTarget} · Extraction zone: reached safely. Level 7 is unlocked.`;
    hint.textContent = "Survival test successful! Level 7: Advanced Shaft Operations is unlocked.";
    completion.hidden = false;
    completion.querySelector("a").focus({ preventScroll: true });
    syncStatus();
  }

  function interact() {
    const deposit = nearestDeposit();
    if (deposit) {
      if (!phase4Active()) {
        hint.textContent = safeZoneRouteProgress === safeZoneRoute.length
          ? "Phase 4 mining unlocks after the next tremor cycle."
          : "Complete the safe-zone route first. Mining unlocks in Phase 4.";
        return;
      }

      const depositPlatform = platforms[deposit.platform];
      if (tremorActive() && depositPlatform.unstable) {
        hint.textContent = "Unstable ledges are inaccessible during tremors. Mine this vein after the tremor.";
        return;
      }
      if (tremorActive() && !stableLedgeAtPlayer()) {
        hint.textContent = "Mine tremor ore while standing on a stable ledge.";
        return;
      }
      if (!tremorActive() && !depositPlatform.unstable) {
        hint.textContent = "This stable-ledge cobalt vein is exposed only during a tremor.";
        return;
      }

      deposit.collected = true;
      if (tremorActive()) tremorMinedOre += 1;
      if (phase5Active() && phase5StartCycle < 0) {
        phase5StartCycle = Math.floor(elapsed / tremorPeriod);
        hint.textContent = "Collection complete. Survive the next tremor in any safe zone, then reach the extraction checkpoint.";
      } else {
        hint.textContent = `Magnetic cobalt recovered: ${collectedCount()}/${deposits.length} · Tremor-mined: ${tremorMinedOre}/${tremorOreTarget}.`;
      }
      syncStatus();
      return;
    }

    const zoneIndex = safeZoneAtPlayer();
    if (zoneIndex === safeZones.length - 1) {
      if (!phase4Active()) {
        hint.textContent = safeZoneRouteProgress === safeZoneRoute.length
          ? "Phase 4 mining unlocks after the next tremor cycle."
          : "Complete the safe-zone route to unlock Phase 4 mining.";
      } else if (collectedCount() === deposits.length) {
        if (tremorMinedOre < tremorOreTarget) {
          hint.textContent = `Mine ${tremorOreTarget - tremorMinedOre} more cobalt during tremors from stable ledges before extraction.`;
        } else if (!phase5Survived) {
          hint.textContent = "Survive a tremor in any safe zone before using the exit checkpoint.";
        } else {
          completeMine();
        }
      } else {
        hint.textContent = `Extraction requires all deposits. Recover ${deposits.length - collectedCount()} more magnetic ore.`;
      }
      return;
    }
    hint.textContent = "Move close to a magnetic cobalt deposit and press E to recover it.";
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
        if (platform.unstable && tremorActive()) continue;
        const surfaceY = platformY(platform);
        const overlaps = player.x + player.width > platform.x
          && player.x < platform.x + platform.width;
        const stayedOnSurface = wasGrounded && Math.abs(previousBottom - surfaceY) <= 3;
        const landedOnSurface = previousBottom <= surfaceY && playerFeet() >= surfaceY;
        if (overlaps && (stayedOnSurface || landedOnSurface)) {
          player.y = surfaceY - player.height;
          player.velocityY = 0;
          player.grounded = true;
          break;
        }
      }
    }

    if (player.y > height + 40) {
      const zone = safeZones[lastSafeZoneIndex];
      player.x = zone.spawnX;
      player.y = floorY - player.height;
      player.velocityY = 0;
      player.grounded = true;
      hint.textContent = `Returned to the ${zone.name.toLowerCase()}. Continue exploring the mine.`;
    }

    const activeSafeZone = safeZoneAtPlayer();
    if (activeSafeZone >= 0 && activeSafeZone !== lastSafeZoneIndex) {
      lastSafeZoneIndex = activeSafeZone;
      hint.textContent = `${safeZones[activeSafeZone].name} reached. Tremors cannot destabilize this zone.`;
    }
    if (safeZoneNavigationActive() && activeSafeZone === nextSafeZoneIndex()) {
      safeZoneRouteProgress += 1;
      if (safeZoneRouteProgress === safeZoneRoute.length) {
        phase4StartCycle = Math.floor(elapsed / tremorPeriod);
        hint.textContent = "Safe-zone route complete! Phase 4 mining unlocks after the next tremor cycle.";
      } else {
        hint.textContent = `${safeZones[activeSafeZone].name} checkpoint reached. Next: ${safeZones[nextSafeZoneIndex()].name}. Watch the tremor warning.`;
      }
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      interact();
    }
    elapsed += delta;
    const tremorCycle = Math.floor(elapsed / tremorPeriod);
    if (phase4Active() && !phase4Started) {
      phase4Started = true;
      hint.textContent = `Phase 4 online. Mine ${tremorOreTarget} cobalt from stable ledges during tremors, then recover the remaining ore between tremors.`;
    }
    if (safeZoneNavigationActive() && !navigationStarted) {
      navigationStarted = true;
      hint.textContent = `Phase 3: reach ${safeZones[nextSafeZoneIndex()].name}, then follow the route. Get to any safe zone when the tremor warning appears.`;
    }
    if (
      tremorActive()
      && !firstTremorSurvived
      && tremorCycle !== handledTremorCycle
    ) {
      handledTremorCycle = tremorCycle;
      if (safeZoneAtPlayer() === centralSafeZoneIndex) {
        firstTremorSurvived = true;
        hint.textContent = "First tremor survived! The Central Safe Zone protected you.";
      } else {
        const entryZone = safeZones[0];
        player.x = entryZone.spawnX;
        player.y = floorY - player.height;
        player.velocityX = 0;
        player.velocityY = 0;
        player.grounded = true;
        lastSafeZoneIndex = 0;
        hint.textContent = "The tremor caught you outside the Central Safe Zone. Returned to the entry; reach the marked safe zone before the next warning.";
      }
    }
    if (
      tremorActive()
      && stableRouteActive()
      && tremorCycle !== handledStableRouteCycle
    ) {
      handledStableRouteCycle = tremorCycle;
      if (stableLedgeAtPlayer()) {
        stableRouteSurvived = true;
        hint.textContent = "Stable ledge secured! Unstable platforms dropped, but the stable route held through the tremor.";
      } else {
        const centralZone = safeZones[centralSafeZoneIndex];
        player.x = centralZone.spawnX;
        player.y = floorY - player.height;
        player.velocityX = 0;
        player.velocityY = 0;
        player.grounded = true;
        lastSafeZoneIndex = centralSafeZoneIndex;
        hint.textContent = "The tremor removed unstable ledges. Jump onto a highlighted stable ledge before the next warning.";
      }
    }
    if (
      tremorActive()
      && safeZoneNavigationActive()
      && tremorCycle !== handledNavigationCycle
    ) {
      handledNavigationCycle = tremorCycle;
      const zoneIndex = safeZoneAtPlayer();
      if (zoneIndex < 0) {
        const zone = safeZones[lastSafeZoneIndex];
        player.x = zone.spawnX;
        player.y = floorY - player.height;
        player.velocityX = 0;
        player.velocityY = 0;
        player.grounded = true;
        hint.textContent = `Tremor caught you outside a safe zone. Returned to ${zone.name}; continue toward ${safeZones[nextSafeZoneIndex()].name}.`;
      } else {
        hint.textContent = `${safeZones[zoneIndex].name} held through the tremor. Next checkpoint: ${safeZones[nextSafeZoneIndex()].name}.`;
      }
    }
    if (
      tremorActive()
      && phase4Active()
      && tremorMinedOre < tremorOreTarget
      && tremorCycle !== handledMiningCycle
    ) {
      handledMiningCycle = tremorCycle;
      if (stableLedgeAtPlayer()) {
        hint.textContent = `Stable ledge secured. Mine ${tremorOreTarget - tremorMinedOre} cobalt during this tremor.`;
      } else {
        const zone = safeZones[lastSafeZoneIndex];
        player.x = zone.spawnX;
        player.y = floorY - player.height;
        player.velocityX = 0;
        player.velocityY = 0;
        player.grounded = true;
        hint.textContent = `Tremor caught you off a stable ledge. Returned to ${zone.name}; reach a highlighted stable ledge before the next warning.`;
      }
    }
    if (
      tremorActive()
      && phase5SurvivalDue()
      && tremorCycle !== handledPhase5Cycle
    ) {
      handledPhase5Cycle = tremorCycle;
      const zoneIndex = safeZoneAtPlayer();
      if (zoneIndex >= 0) {
        phase5Survived = true;
        hint.textContent = `${safeZones[zoneIndex].name} held through the final tremor. Reach the extraction checkpoint.`;
      } else {
        const zone = safeZones[lastSafeZoneIndex];
        player.x = zone.spawnX;
        player.y = floorY - player.height;
        player.velocityX = 0;
        player.velocityY = 0;
        player.grounded = true;
        hint.textContent = `Final tremor caught you outside a safe zone. Returned to ${zone.name}; shelter through the next warning to unlock extraction.`;
      }
    }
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
    if (!completion.hidden) {
      if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
      return;
    }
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
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key);
  });
  window.addEventListener("blur", () => keys.clear());
  level7Unlock.addEventListener("click", (event) => {
    if (!level7Unlocked) event.preventDefault();
  });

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
  syncLevel7Unlock();
  requestAnimationFrame(frame);
})();

(() => {
  const canvas = document.querySelector("#mine");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#hint");
  const status = document.querySelector("#mission-status");
  const statusText = document.querySelector("#mission-status-text");
  const level2Unlock = document.querySelector("#level2-unlock");
  const successScreen = document.querySelector("#level1-success");
  const level2Key = "belowground.level2Unlocked";
  const width = 960;
  const height = 540;
  const keys = new Set();
  const surfaces = [
    { x: 0, y: 470, width: 230 },
    { x: 270, y: 470, width: 250 },
    { x: 560, y: 470, width: 190 },
    { x: 790, y: 470, width: 170 },
    { x: 165, y: 370, width: 140 },
    { x: 360, y: 300, width: 145 },
    { x: 560, y: 370, width: 140 }
  ];
  const ores = [
    { x: 235, y: 341, collected: false },
    { x: 430, y: 271, collected: false },
    { x: 620, y: 341, collected: false }
  ];
  const player = {
    x: 55, y: 428, width: 27, height: 42, velocityY: 0,
    facing: 1, grounded: true, step: 0
  };
  const rig = { x: 870, active: false, startedAt: 0 };
  const checkpoint = { x: 580, active: false };
  let level2Unlocked = localStorage.getItem(level2Key) === "true";
  let missionComplete = false;
  let elapsed = 0;
  let previousTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const collectedCount = () => ores.filter((ore) => ore.collected).length;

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

  function syncUnlock() {
    level2Unlock.classList.toggle("unlocked", level2Unlocked);
    level2Unlock.classList.toggle("locked", !level2Unlocked);
    level2Unlock.setAttribute("aria-disabled", String(!level2Unlocked));
    level2Unlock.tabIndex = level2Unlocked ? 0 : -1;
    level2Unlock.textContent = level2Unlocked ? "LEVEL 02 UNLOCKED" : "LEVEL 02 LOCKED";
  }

  function syncStatus() {
    status.classList.remove("offline", "starting", "online");
    if (missionComplete) {
      status.classList.add("online");
      statusText.textContent = "LEVEL 1 COMPLETE";
    } else if (rig.active) {
      status.classList.add("starting");
      statusText.textContent = "RIG ACTIVATING";
    } else {
      status.classList.add("offline");
      statusText.textContent = `COBALT ${collectedCount()}/3`;
    }
  }

  function drawRoom() {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#202b4d");
    bg.addColorStop(.58, "#3d5874");
    bg.addColorStop(1, "#101c31");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#263451";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, 98);
    ctx.lineTo(834, 120);
    ctx.lineTo(715, 91);
    ctx.lineTo(584, 121);
    ctx.lineTo(455, 88);
    ctx.lineTo(330, 116);
    ctx.lineTo(194, 89);
    ctx.lineTo(88, 119);
    ctx.lineTo(0, 94);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 10; i++) {
      const x = 35 + i * 100;
      const drop = [33, 48, 28, 54, 35][i % 5];
      ctx.fillStyle = i % 2 ? "#52617d" : "#6f7790";
      ctx.beginPath();
      ctx.moveTo(x, 95);
      ctx.lineTo(x + 13, 98);
      ctx.lineTo(x + 7, 98 + drop);
      ctx.closePath();
      ctx.fill();
    }

    ctx.globalAlpha = .42;
    for (let i = 0; i < 7; i++) {
      const x = 50 + i * 140;
      const y = 205 + i % 3 * 28;
      ctx.strokeStyle = i % 2 ? "#9baec3" : "#c08d78";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 34);
      ctx.lineTo(x + 29, y);
      ctx.lineTo(x + 61, y + 27);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const surface of surfaces) {
      const floor = surface.y === 470;
      const material = ctx.createLinearGradient(0, surface.y, 0, surface.y + 55);
      material.addColorStop(0, floor ? "#55526a" : "#70576b");
      material.addColorStop(.14, "#414762");
      material.addColorStop(1, "#1a2941");
      ctx.fillStyle = material;
      ctx.fillRect(surface.x, surface.y, surface.width, height - surface.y);
      ctx.fillStyle = floor ? "#f2c276" : "#8ceaff";
      ctx.fillRect(surface.x, surface.y, surface.width, 4);
      ctx.fillStyle = "#8898ad";
      for (let x = surface.x + 12; x < surface.x + surface.width - 6; x += 35) {
        ctx.fillRect(x, surface.y + 16, 15, 3);
      }
    }

    ctx.strokeStyle = "#d6ac70";
    ctx.lineWidth = 10;
    for (const x of [112, 338, 536, 758, 920]) {
      ctx.beginPath();
      ctx.moveTo(x, 124);
      ctx.lineTo(x, 427);
      ctx.stroke();
    }
    ctx.strokeStyle = "#f4d293";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 447);
    ctx.lineTo(width, 447);
    ctx.stroke();
  }

  function drawOre(ore, index) {
    if (ore.collected) return;
    const pulse = .7 + Math.sin(elapsed * 5 + index) * .22;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.shadowColor = "#48dfff";
    ctx.shadowBlur = 19;
    ctx.fillStyle = "#47dcff55";
    ctx.beginPath();
    ctx.arc(ore.x, ore.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#55dfff";
    ctx.beginPath();
    ctx.moveTo(ore.x - 12, ore.y + 8);
    ctx.lineTo(ore.x - 8, ore.y - 7);
    ctx.lineTo(ore.x, ore.y - 15);
    ctx.lineTo(ore.x + 10, ore.y - 3);
    ctx.lineTo(ore.x + 12, ore.y + 8);
    ctx.lineTo(ore.x + 2, ore.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d0fbff";
    ctx.beginPath();
    ctx.moveTo(ore.x - 7, ore.y + 5);
    ctx.lineTo(ore.x - 3, ore.y - 5);
    ctx.lineTo(ore.x, ore.y - 9);
    ctx.lineTo(ore.x, ore.y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCheckpoint() {
    const x = checkpoint.x;
    const pulse = .65 + Math.sin(elapsed * 4) * .2;
    ctx.save();
    ctx.globalAlpha = checkpoint.active ? 1 : pulse;
    ctx.shadowColor = "#70eaff";
    ctx.shadowBlur = 15;
    ctx.fillStyle = checkpoint.active ? "#80ffd2" : "#72eaff";
    ctx.fillRect(x, 410, 4, 60);
    ctx.beginPath();
    ctx.moveTo(x + 4, 412);
    ctx.lineTo(x + 34, 421);
    ctx.lineTo(x + 4, 431);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#e3efff";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(checkpoint.active ? "CHECKPOINT SAVED" : "CHECKPOINT", x + 17, 402);
  }

  function drawRig() {
    const x = rig.x;
    const y = 470;
    const progress = rig.active ? clamp((elapsed - rig.startedAt) / 1.2, 0, 1) : 0;
    ctx.save();
    ctx.shadowColor = rig.active ? "#79ffd0" : "#ffad6e";
    ctx.shadowBlur = rig.active ? 16 : 9;
    roundedPanel(x - 40, y - 64, 80, 55, 7, "#344563", rig.active ? "#87ffd3" : "#efb270");
    ctx.fillStyle = "#18263c";
    ctx.fillRect(x - 29, y - 54, 58, 24);
    ctx.fillStyle = "#f0a25e";
    ctx.fillRect(x - 23, y - 47, 17, 9);
    ctx.fillStyle = rig.active ? "#71ffd1" : "#65758a";
    ctx.fillRect(x + 3, y - 48, 21 * Math.max(.18, progress), 11);
    ctx.strokeStyle = rig.active ? "#96ffd8" : "#dfa86e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 28, y - 62);
    ctx.lineTo(x - 16, y - 86);
    ctx.lineTo(x + 15, y - 86);
    ctx.lineTo(x + 28, y - 62);
    ctx.stroke();
    ctx.fillStyle = rig.active ? "#7cffd0" : "#ffc675";
    ctx.beginPath();
    ctx.arc(x, y - 37, 5 + (rig.active ? Math.sin(elapsed * 14) * 2 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#edf2ff";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(rig.active ? "MINING RIG ONLINE" : "MINING RIG", x, y - 98);
    if (Math.abs(player.x + player.width / 2 - x) <= 78) {
      roundedPanel(x - 54, y - 124, 108, 18, 5, "#172843ed", rig.active ? "#7affd0" : "#ffce7e");
      ctx.fillStyle = "#fff4df";
      ctx.font = "700 8px ui-sans-serif, system-ui";
      ctx.fillText(
        rig.active ? "RIG ACTIVATING..." : collectedCount() === ores.length ? "E  ACTIVATE RIG" : `COLLECT ${ores.length - collectedCount()} MORE ORE`,
        x,
        y - 112
      );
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
    ctx.fillStyle = "#555d92";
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
    ctx.fillText("COBALT COLLECTED", 31, 37);
    ctx.fillStyle = "#f3f5ff";
    ctx.font = "800 19px ui-sans-serif, system-ui";
    ctx.fillText(`${collectedCount()} / ${ores.length}`, 31, 61);
    for (let i = 0; i < ores.length; i++) {
      ctx.fillStyle = ores[i].collected ? "#70f3ff" : "#42526e";
      ctx.beginPath();
      ctx.arc(121 + i * 19, 47, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = "right";
    ctx.fillStyle = "#f4d18c";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText(missionComplete ? "LEVEL 1 COMPLETE" : "ORE QUOTA + RIG REQUIRED", 940, 31);
    ctx.fillStyle = "#c0d0e0";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText(
      missionComplete
        ? "NEXT: BAROMETRIC TUBE OPERATIONS"
        : collectedCount() === ores.length ? "RETURN TO THE MINING RIG · PRESS E" : "EXPLORE THE CAVERN · FIND THE COBALT",
      940,
      48
    );
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawRoom();
    drawCheckpoint();
    for (let i = 0; i < ores.length; i++) drawOre(ores[i], i);
    drawRig();
    drawPlayer();
    drawOverlay();
  }

  function finishMission() {
    if (missionComplete) return;
    missionComplete = true;
    if (!level2Unlocked) {
      localStorage.setItem(level2Key, "true");
      level2Unlocked = true;
      syncUnlock();
    }
    syncStatus();
    successScreen.hidden = false;
    document.querySelector("#level2-continue").focus({ preventScroll: true });
    hint.textContent = "Cobalt quota complete and the mining rig is online. Level 2 unlocked!";
  }

  function update(delta) {
    const direction = (
      keys.has("ArrowRight") || keys.has("d") || keys.has("D") ? 1 : 0
    ) - (
      keys.has("ArrowLeft") || keys.has("a") || keys.has("A") ? 1 : 0
    );
    player.velocityX = direction * 225;
    player.x = clamp(player.x + player.velocityX * delta, 0, width - player.width);
    if (direction) {
      player.facing = direction;
      player.step += delta * 11;
    }

    if (keys.has("jump")) {
      keys.delete("jump");
      if (player.grounded) {
        player.velocityY = -510;
        player.grounded = false;
      }
    }

    const previousBottom = player.y + player.height;
    player.velocityY += 1120 * delta;
    player.y += player.velocityY * delta;
    player.grounded = false;
    if (player.velocityY >= 0) {
      for (const surface of surfaces) {
        const overlaps = player.x + player.width > surface.x
          && player.x < surface.x + surface.width;
        if (overlaps && previousBottom <= surface.y && player.y + player.height >= surface.y) {
          player.y = surface.y - player.height;
          player.velocityY = 0;
          player.grounded = true;
          break;
        }
      }
    }

    if (player.y > height + 40) {
      player.x = checkpoint.active ? checkpoint.x - player.width / 2 : 55;
      player.y = 428;
      player.velocityY = 0;
      hint.textContent = checkpoint.active
        ? "Back at the checkpoint. Keep moving through the mine."
        : "Careful over the gaps. Jump to cross them.";
    }

    if (
      !checkpoint.active
      && player.grounded
      && Math.abs(player.y + player.height - 470) < 1
      && player.x + player.width / 2 >= checkpoint.x
    ) {
      checkpoint.active = true;
      hint.textContent = "Checkpoint saved. Keep searching for the cobalt deposits.";
    }

    for (const ore of ores) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      if (!ore.collected && Math.hypot(centerX - ore.x, centerY - ore.y) <= 30) {
        ore.collected = true;
        syncStatus();
        hint.textContent = `Cobalt collected: ${collectedCount()}/${ores.length}.`;
      }
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      if (Math.abs(player.x + player.width / 2 - rig.x) > 78) {
        hint.textContent = "Move beside the mining rig to interact with it.";
      } else if (rig.active) {
        hint.textContent = "Mining rig activation is already in progress.";
      } else if (collectedCount() < ores.length) {
        const remaining = ores.length - collectedCount();
        hint.textContent = `The rig needs ${remaining} more cobalt deposit${remaining === 1 ? "" : "s"}.`;
      } else {
        rig.active = true;
        rig.startedAt = elapsed;
        syncStatus();
        hint.textContent = "Cobalt quota met. Mining rig starting...";
      }
    }

    if (rig.active && !missionComplete && elapsed - rig.startedAt >= 1.2) finishMission();
    elapsed += delta;
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - (previousTime || timestamp)) / 1000, .04);
    previousTime = timestamp;
    update(delta);
    render();
    requestAnimationFrame(frame);
  }

  level2Unlock.addEventListener("click", (event) => {
    if (!level2Unlocked) event.preventDefault();
  });
  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
      keys.add(event.key);
      canvas.focus({ preventScroll: true });
    }
    if (["Space", "ArrowUp", "w", "W"].includes(event.code === "Space" ? event.code : event.key)) {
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
    if (["Space", "ArrowUp", "w", "W"].includes(event.code === "Space" ? event.code : event.key)) {
      keys.delete("jump");
    }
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
  syncUnlock();
  syncStatus();
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();

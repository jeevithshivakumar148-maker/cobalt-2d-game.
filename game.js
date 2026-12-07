(() => {
  const canvas = document.querySelector("#mine");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#hint");
  const missionCompletePanel = document.querySelector("#mission-complete");
  const width = 960;
  const height = 540;
  const keys = new Set();
  const platforms = [
    { left: 0, right: 258, top: 388, accent: "#55ddc5" },
    { left: 294, right: 430, top: 338, accent: "#ffbd65" },
    { left: 464, right: 600, top: 294, accent: "#c09aff" },
    { left: 634, right: 758, top: 338, accent: "#ff829c" },
    { left: 792, right: 960, top: 338, accent: "#7ce6c2", checkpoint: true }
  ];
  const cobaltDeposits = [
    { x: 232, platform: platforms[0], collected: false },
    { x: 366, platform: platforms[1], collected: false },
    { x: 527, platform: platforms[2], collected: false },
    { x: 735, platform: platforms[3], collected: false }
  ];
  const cobaltCount = document.querySelector("#cobalt-count");
  const cobaltCounter = document.querySelector("#cobalt-counter");
  const requiredCobalt = cobaltDeposits.length;
  const machineStatus = document.querySelector("#machine-status");
  const machineStatusText = document.querySelector("#machine-status-text");
  const machine = {
    x: 66,
    platform: platforms[0],
    state: "offline",
    activationStartedAt: 0
  };
  const checkpoint = { active: false, x: 828, y: 338 };
  let collectedCobalt = 0;
  let missionCompleted = false;
  const player = {
    x: 190,
    y: 388,
    velocity: 0,
    velocityY: 0,
    facing: 1,
    step: 0,
    grounded: true,
    platform: platforms[0]
  };
  let elapsed = 0;
  let previousTime = 0;
  let hasMoved = false;

  function polygon(points, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function setMachineStatus(status) {
    machineStatus.classList.remove("offline", "starting", "online");
    machineStatus.classList.add(status);
    machineStatusText.textContent = status === "online"
      ? "RIG ONLINE"
      : status === "starting" ? "STARTING" : "RIG OFFLINE";
  }

  function drawWalls() {
    const wall = ctx.createLinearGradient(0, 0, 0, height);
    wall.addColorStop(0, "#253969");
    wall.addColorStop(.36, "#386b79");
    wall.addColorStop(.7, "#695071");
    wall.addColorStop(1, "#7b594d");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, height);

    const ambientLights = [
      [174, 241, 190, "#ff8c7440"],
      [505, 191, 225, "#54e2d035"],
      [805, 247, 185, "#b07aff42"]
    ];
    for (const [x, y, radius, color] of ambientLights) {
      const light = ctx.createRadialGradient(x, y, 4, x, y, radius);
      light.addColorStop(0, color);
      light.addColorStop(1, "#00000000");
      ctx.fillStyle = light;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    polygon([[0, 0], [175, 0], [158, 65], [121, 104], [96, 162], [36, 185], [0, 169]], "#35456a");
    polygon([[960, 0], [789, 0], [817, 53], [843, 108], [899, 132], [930, 190], [960, 173]], "#4a3c6b");
    polygon([[0, 204], [46, 187], [91, 205], [126, 247], [82, 272], [37, 261], [0, 277]], "#386268");
    polygon([[960, 218], [912, 193], [869, 211], [833, 251], [874, 275], [926, 262], [960, 281]], "#70506c");

    const strata = [
      [[0, 112], [45, 98], [91, 113], [132, 98], [165, 109]],
      [[0, 148], [37, 136], [79, 151], [115, 137], [146, 144]],
      [[814, 91], [849, 105], [889, 93], [929, 112], [960, 105]],
      [[834, 148], [873, 135], [916, 152], [960, 143]]
    ];
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#c5e7ee48";
    for (const line of strata) {
      ctx.beginPath();
      line.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }

    for (let i = 0; i < 13; i++) {
      const x = 33 + i * 75 + (i % 3) * 13;
      const y = 55 + (i * 47) % 178;
      ctx.fillStyle = i % 3 === 0 ? "#fff0a533" : "#a8d7f033";
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + i % 3, 1.5 + i % 2, .4, 0, Math.PI * 2);
      ctx.fill();
    }

    polygon([[0, 0], [960, 0], [960, 63], [913, 78], [873, 57], [825, 81], [778, 65], [725, 92], [673, 73], [623, 93], [578, 69], [525, 91], [480, 68], [423, 92], [374, 68], [328, 91], [274, 65], [224, 89], [177, 64], [127, 88], [81, 64], [39, 82], [0, 65]], "#202849");
    const shade = ctx.createLinearGradient(0, 0, 0, 120);
    shade.addColorStop(0, "#161b36");
    shade.addColorStop(1, "#161b3600");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, 120);
  }

  function drawTunnel() {
    ctx.save();
    ctx.shadowColor = "#080d0f";
    ctx.shadowBlur = 20;
    ctx.fillStyle = "#111719";
    ctx.beginPath();
    ctx.moveTo(778, 408);
    ctx.lineTo(778, 263);
    ctx.quadraticCurveTo(780, 192, 861, 189);
    ctx.quadraticCurveTo(943, 193, 948, 262);
    ctx.lineTo(948, 408);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const inside = ctx.createLinearGradient(790, 230, 950, 390);
    inside.addColorStop(0, "#29456a");
    inside.addColorStop(.5, "#342b56");
    inside.addColorStop(1, "#11182d");
    ctx.fillStyle = inside;
    ctx.beginPath();
    ctx.moveTo(794, 408);
    ctx.lineTo(794, 267);
    ctx.quadraticCurveTo(798, 209, 862, 205);
    ctx.quadraticCurveTo(927, 209, 932, 267);
    ctx.lineTo(932, 408);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 4; i++) {
      const x = 817 + i * 31;
      const top = 240 + Math.abs(1.5 - i) * 10;
      ctx.strokeStyle = i === 0 ? "#f5b86b" : "#b18bd2";
      ctx.lineWidth = 8 - i;
      ctx.beginPath();
      ctx.moveTo(x, 405);
      ctx.lineTo(x, top + 18);
      ctx.quadraticCurveTo(x + 2, top - 8, x + 23, top - 8);
      ctx.stroke();
      ctx.strokeStyle = "#e5c7ff77";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 2, 400);
      ctx.lineTo(x - 2, top + 20);
      ctx.stroke();
    }
    ctx.strokeStyle = "#ffd480";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(799, 274);
    ctx.quadraticCurveTo(802, 200, 862, 198);
    ctx.quadraticCurveTo(924, 200, 929, 274);
    ctx.stroke();
    ctx.fillStyle = "#e7bb78";
    ctx.font = "700 9px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("DEEPER", 862, 292);
    ctx.fillStyle = "#9caa9f";
    ctx.font = "10px ui-sans-serif, system-ui";
    ctx.fillText("→", 862, 310);
  }

  function drawSupport(x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#705b42";
    ctx.fillRect(-5, -110, 10, 112);
    ctx.fillStyle = "#99794f";
    ctx.fillRect(-3, -107, 3, 105);
    ctx.fillStyle = "#806748";
    ctx.fillRect(-30, -111, 60, 10);
    ctx.fillStyle = "#ad8a59";
    ctx.fillRect(-27, -109, 54, 3);
    ctx.fillStyle = "#493f32";
    for (const boltX of [-21, 21]) {
      ctx.beginPath();
      ctx.arc(boltX, -106, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGround() {
    const floor = ctx.createLinearGradient(0, 485, 0, height);
    floor.addColorStop(0, "#62566d");
    floor.addColorStop(.11, "#414968");
    floor.addColorStop(1, "#202b48");
    polygon([[0, 493], [79, 489], [157, 496], [234, 491], [312, 498], [394, 491], [482, 495], [560, 488], [644, 495], [726, 490], [790, 496], [960, 492], [960, 540], [0, 540]], floor);
    ctx.strokeStyle = "#d8b8e966";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 493);
    ctx.lineTo(79, 489);
    ctx.lineTo(157, 496);
    ctx.lineTo(234, 491);
    ctx.lineTo(312, 498);
    ctx.lineTo(394, 491);
    ctx.lineTo(482, 495);
    ctx.lineTo(560, 488);
    ctx.lineTo(644, 495);
    ctx.lineTo(726, 490);
    ctx.lineTo(790, 496);
    ctx.lineTo(960, 492);
    ctx.stroke();

    const stones = [
      [37, 515, 21, 7], [113, 527, 15, 5], [272, 510, 24, 6],
      [364, 521, 12, 4], [558, 514, 26, 7], [704, 523, 17, 5], [757, 510, 26, 6]
    ];
    for (const [x, y, rx, ry] of stones) {
      ctx.fillStyle = "#11152a88";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, -.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8b83a7";
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, rx * .72, ry * .62, -.12, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "#e8af70";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(462, 510);
    ctx.lineTo(753, 510);
    ctx.moveTo(462, 525);
    ctx.lineTo(753, 525);
    ctx.stroke();
    for (let x = 477; x < 753; x += 38) {
      ctx.strokeStyle = "#aa7b64";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, 506);
      ctx.lineTo(x - 4, 529);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffe08a";
    ctx.globalAlpha = .6;
    ctx.fillRect(462, 507, 10, 3);
    ctx.fillRect(744, 507, 10, 3);
    ctx.globalAlpha = 1;
  }

  function drawPlatform(platform) {
    const top = platform.top;
    const side = ctx.createLinearGradient(0, top, 0, top + 23);
    side.addColorStop(0, platform.accent);
    side.addColorStop(.2, "#76506d");
    side.addColorStop(1, "#34364f");
    ctx.save();
    ctx.shadowColor = platform.accent;
    ctx.shadowBlur = 10;
    ctx.fillStyle = side;
    ctx.fillRect(platform.left, top, platform.right - platform.left, 22);
    ctx.restore();
    ctx.fillStyle = platform.checkpoint && checkpoint.active ? "#a4ffe1" : platform.accent;
    ctx.fillRect(platform.left, top, platform.right - platform.left, 3);
    ctx.fillStyle = "#292b45";
    ctx.fillRect(platform.left, top + 21, platform.right - platform.left, 3);

    for (let x = platform.left + 18; x < platform.right - 8; x += 48) {
      ctx.fillStyle = "#fff4d888";
      ctx.fillRect(x, top + 6, 2, 9);
    }

    if (platform.checkpoint) {
      const poleX = platform.left + 75;
      ctx.strokeStyle = "#362f24";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(poleX, top);
      ctx.lineTo(poleX, top - 69);
      ctx.stroke();
      ctx.strokeStyle = "#d6b171";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(poleX - 1, top - 2);
      ctx.lineTo(poleX - 1, top - 67);
      ctx.stroke();
      ctx.fillStyle = checkpoint.active ? "#70e3bf" : "#f0b857";
      ctx.beginPath();
      ctx.moveTo(poleX + 2, top - 66);
      ctx.lineTo(poleX + 35, top - 57);
      ctx.lineTo(poleX + 2, top - 47);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f3db9c";
      ctx.font = "700 9px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText(checkpoint.active ? "SAVED" : "CHECKPOINT", poleX + 17, top - 76);
    }
  }

  function drawCart() {
    ctx.save();
    ctx.translate(615, 463);
    ctx.fillStyle = "#1a2122";
    ctx.beginPath();
    ctx.ellipse(0, 22, 44, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    polygon([[-37, -2], [36, -2], [29, 22], [-28, 22]], "#594c39", "#a08255", 2);
    ctx.fillStyle = "#8b704b";
    ctx.fillRect(-35, -7, 70, 7);
    polygon([[-30, -8], [-21, -28], [20, -28], [30, -8]], "#806c4c", "#a2875b", 2);
    for (const [x, y, radius] of [[-13, -17, 11], [7, -21, 14], [22, -15, 9]]) {
      ctx.fillStyle = "#81765a";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b4a078";
      ctx.beginPath();
      ctx.arc(x - 3, y - 4, radius * .38, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const x of [-23, 23]) {
      ctx.fillStyle = "#242b2b";
      ctx.beginPath();
      ctx.arc(x, 23, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#a58b5e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, 23, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLantern() {
    const flicker = Math.sin(elapsed * 8) * 2 + Math.sin(elapsed * 13) * 1.2;
    const glow = ctx.createRadialGradient(704, 297, 3, 704, 297, 98 + flicker);
    glow.addColorStop(0, "#f5b85826");
    glow.addColorStop(1, "#e39a3810");
    ctx.fillStyle = glow;
    ctx.fillRect(595, 190, 218, 210);

    ctx.strokeStyle = "#282c29";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(704, 264);
    ctx.lineTo(704, 281);
    ctx.stroke();
    ctx.fillStyle = "#bf945a";
    ctx.fillRect(696, 277, 16, 24);
    ctx.fillStyle = "#e8c27d";
    ctx.fillRect(699, 279, 10, 15);
    ctx.fillStyle = "#fff0bc";
    ctx.fillRect(701, 282, 6, 8);
    ctx.strokeStyle = "#5b4a35";
    ctx.lineWidth = 2;
    ctx.strokeRect(696, 277, 16, 24);
  }

  function drawMachine() {
    const progress = machine.state === "offline"
      ? 0
      : Math.min(1, (elapsed - machine.activationStartedAt) / 1.3);
    const starting = machine.state === "starting";
    const online = machine.state === "online";
    const nearby = player.grounded && player.platform === machine.platform
      && Math.abs(player.x - machine.x) <= 96;
    const shake = starting && progress < 1
      ? Math.sin(elapsed * 42) * (1 - progress) * 1.5
      : 0;

    ctx.save();
    ctx.translate(machine.x + shake, machine.platform.top);
    ctx.fillStyle = "#151a35aa";
    ctx.beginPath();
    ctx.ellipse(0, 0, 49, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#263451";
    ctx.beginPath();
    ctx.moveTo(-39, -7);
    ctx.lineTo(-36, -19);
    ctx.quadraticCurveTo(-34, -24, -27, -24);
    ctx.lineTo(32, -24);
    ctx.quadraticCurveTo(40, -23, 41, -16);
    ctx.lineTo(40, -7);
    ctx.closePath();
    ctx.fill();
    for (const wheelX of [-27, -10, 8, 26]) {
      ctx.fillStyle = "#19233e";
      ctx.beginPath();
      ctx.arc(wheelX, -14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#78cde5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wheelX, -14, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const housing = ctx.createLinearGradient(-30, -58, 24, -22);
    housing.addColorStop(0, "#47d4c3");
    housing.addColorStop(.52, "#3d82c1");
    housing.addColorStop(1, "#7355a6");
    ctx.fillStyle = housing;
    ctx.strokeStyle = "#b5f7ea";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-31, -23);
    ctx.lineTo(-28, -48);
    ctx.quadraticCurveTo(-27, -54, -20, -55);
    ctx.lineTo(13, -55);
    ctx.quadraticCurveTo(22, -53, 24, -45);
    ctx.lineTo(24, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd166";
    ctx.fillRect(-24, -51, 14, 4);
    ctx.fillStyle = "#2d3b68";
    ctx.fillRect(-24, -42, 16, 12);
    ctx.fillStyle = online ? "#83ffd0" : starting ? "#ffd166" : "#ff817f";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = online || starting && progress > .25 ? 13 : 4;
    ctx.beginPath();
    ctx.arc(-16, -36, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e9f8ff";
    ctx.fillRect(-7, -39, 13, 2);
    ctx.fillStyle = "#9dc7e7";
    ctx.fillRect(-7, -34, 9, 2);

    ctx.fillStyle = "#57416f";
    ctx.fillRect(-6, -63, 10, 9);
    ctx.fillStyle = "#ffb45c";
    ctx.fillRect(-9, -66, 16, 4);
    ctx.strokeStyle = "#f3ca79";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(15, -39);
    ctx.lineTo(42 + progress * 5, -39);
    ctx.stroke();
    ctx.fillStyle = online ? "#76e5ff" : "#b5c8dc";
    ctx.beginPath();
    ctx.moveTo(42 + progress * 5, -46);
    ctx.lineTo(53 + progress * 5, -39);
    ctx.lineTo(42 + progress * 5, -32);
    ctx.closePath();
    ctx.fill();

    if (online || starting && progress > .25) {
      ctx.save();
      ctx.translate(50 + progress * 5, -39);
      ctx.rotate(elapsed * 19);
      ctx.strokeStyle = "#81edff";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    const label = online ? "RIG ONLINE" : starting ? "POWERING UP" : "RIG OFFLINE";
    ctx.fillStyle = "#11182be8";
    ctx.fillRect(machine.x - 39, machine.platform.top - 79, 78, 16);
    ctx.strokeStyle = online ? "#71f0c1" : starting ? "#ffd166" : "#ff938c";
    ctx.lineWidth = 1;
    ctx.strokeRect(machine.x - 39, machine.platform.top - 79, 78, 16);
    ctx.fillStyle = online ? "#aaffd8" : starting ? "#ffe39b" : "#ffc0ac";
    ctx.font = "700 8px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.fillText(label, machine.x, machine.platform.top - 68);

    if (nearby && machine.state === "offline") {
      ctx.fillStyle = "#21395ff2";
      ctx.fillRect(machine.x - 47, machine.platform.top - 105, 94, 19);
      ctx.strokeStyle = "#79dfff";
      ctx.strokeRect(machine.x - 47, machine.platform.top - 105, 94, 19);
      ctx.fillStyle = "#d9f6ff";
      ctx.font = "700 9px ui-sans-serif, system-ui";
      ctx.fillText("E  POWER UP", machine.x, machine.platform.top - 92);
    }
  }

  function drawOre() {
    for (const deposit of cobaltDeposits) {
      if (deposit.collected) continue;
      const { x, platform } = deposit;
      const y = platform.top - 14;
      const pulse = .78 + Math.sin(elapsed * 3 + x) * .14;
      const glow = ctx.createRadialGradient(x, y - 3, 2, x, y - 3, 35);
      glow.addColorStop(0, "#57caff88");
      glow.addColorStop(1, "#218dff00");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 38, y - 40, 76, 80);

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.shadowColor = "#39bfff";
      ctx.shadowBlur = 15;
      polygon(
        [[x - 12, y + 13], [x - 10, y - 5], [x - 3, y - 18], [x + 5, y - 12], [x + 12, y + 13]],
        "#2688e8",
        "#a9eaff"
      );
      polygon(
        [[x - 17, y + 13], [x - 16, y + 3], [x - 11, y - 7], [x - 7, y + 13]],
        "#45c8ff",
        "#d4f7ff"
      );
      polygon(
        [[x + 6, y + 13], [x + 9, y - 4], [x + 15, y + 2], [x + 18, y + 13]],
        "#55b7f4",
        "#d4f7ff"
      );
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#efffff";
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 12);
      ctx.lineTo(x + 2, y - 5);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 4, y - 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function collectCobalt() {
    if (!player.grounded) return;
    for (const deposit of cobaltDeposits) {
      if (deposit.collected || player.platform !== deposit.platform
        || Math.abs(player.x - deposit.x) > 27) continue;

      deposit.collected = true;
      collectedCobalt += 1;
      cobaltCount.textContent = String(collectedCobalt);
      const complete = collectedCobalt === requiredCobalt;
      cobaltCounter.classList.toggle("complete", complete);
      hint.textContent = complete
        ? "Cobalt quota complete! All 4 deposits collected."
        : `Cobalt collected — ${collectedCobalt}/${requiredCobalt}. Keep exploring.`;
    }
    checkMissionCompletion();
  }

  function checkMissionCompletion() {
    if (missionCompleted || collectedCobalt < requiredCobalt || machine.state !== "online") return;
    missionCompleted = true;
    hint.textContent = "First mining assignment complete!";
    missionCompletePanel.hidden = false;
    requestAnimationFrame(() => missionCompletePanel.classList.add("show"));
  }

  function drawPlayer() {
    const moving = Math.abs(player.velocity) > 8;
    const stride = player.grounded && moving ? Math.sin(player.step) * 5 : 0;
    const bounce = player.grounded && moving ? Math.abs(Math.sin(player.step)) * 2 : 0;
    const footY = player.y - bounce;

    ctx.fillStyle = "#171b3c70";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 3, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(player.x, footY);
    ctx.scale(player.facing, 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const lampGlow = ctx.createRadialGradient(18, -83, 1, 18, -83, 46);
    lampGlow.addColorStop(0, "#fff09a55");
    lampGlow.addColorStop(1, "#ffbd6500");
    ctx.fillStyle = lampGlow;
    ctx.fillRect(-28, -130, 92, 92);

    ctx.strokeStyle = "#624376";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -67);
    ctx.lineTo(-22, -39);
    ctx.stroke();
    ctx.strokeStyle = "#f4c66b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-25, -68);
    ctx.lineTo(-19, -73);
    ctx.lineTo(-11, -68);
    ctx.stroke();
    ctx.fillStyle = "#764d91";
    ctx.fillRect(-18, -58, 9, 21);
    ctx.fillStyle = "#ffb56f";
    ctx.fillRect(-17, -55, 3, 9);

    const bent = player.grounded ? 0 : -3;
    ctx.strokeStyle = "#283454";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-6, -34);
    ctx.lineTo(-8 - stride, -13 + bent);
    ctx.moveTo(6, -34);
    ctx.lineTo(8 + stride, -13 - bent);
    ctx.stroke();
    ctx.fillStyle = "#f5b765";
    ctx.beginPath();
    ctx.ellipse(-10 - stride, -8 + bent, 8, 4, -.1, 0, Math.PI * 2);
    ctx.ellipse(6 + stride, -8 - bent, 8, 4, -.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff0bc";
    ctx.fillRect(-14 - stride, -10 + bent, 5, 1.5);
    ctx.fillRect(2 + stride, -10 - bent, 5, 1.5);

    ctx.strokeStyle = "#d97969";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-11, -58);
    ctx.lineTo(-16, -42 - stride * .35);
    ctx.stroke();
    ctx.strokeStyle = "#f4c78e";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-16, -42 - stride * .35);
    ctx.lineTo(-14, -38 - stride * .35);
    ctx.stroke();

    const coat = ctx.createLinearGradient(-13, -60, 14, -30);
    coat.addColorStop(0, "#39c4ba");
    coat.addColorStop(.55, "#4087d1");
    coat.addColorStop(1, "#7158bc");
    ctx.fillStyle = coat;
    ctx.strokeStyle = "#26395f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -60);
    ctx.quadraticCurveTo(0, -65, 11, -59);
    ctx.lineTo(15, -34);
    ctx.quadraticCurveTo(0, -29, -15, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffe08a";
    ctx.fillRect(-13, -37, 26, 4);
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.moveTo(-3, -58);
    ctx.lineTo(3, -58);
    ctx.lineTo(8, -35);
    ctx.lineTo(2, -34);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#32a9a9";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(10, -57);
    ctx.lineTo(15, -43 + stride * .35);
    ctx.stroke();
    ctx.strokeStyle = "#f4c78e";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(15, -43 + stride * .35);
    ctx.lineTo(13, -39 + stride * .35);
    ctx.stroke();

    ctx.fillStyle = "#633d50";
    ctx.beginPath();
    ctx.ellipse(1, -73, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e8a86f";
    ctx.beginPath();
    ctx.ellipse(3, -74, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3c58d";
    ctx.beginPath();
    ctx.ellipse(8, -70, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#352b3e";
    ctx.beginPath();
    ctx.arc(6, -76, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#9c5c53";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(7, -66);
    ctx.quadraticCurveTo(10, -64, 12, -66);
    ctx.stroke();

    ctx.fillStyle = "#34446d";
    ctx.beginPath();
    ctx.moveTo(-13, -81);
    ctx.quadraticCurveTo(-12, -94, 1, -95);
    ctx.quadraticCurveTo(14, -94, 15, -81);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.ellipse(1, -84, 18, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffad55";
    ctx.beginPath();
    ctx.ellipse(1, -86, 13, 7, -.05, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff9c1";
    ctx.beginPath();
    ctx.arc(15, -84, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOverlay() {
    const vignette = ctx.createRadialGradient(480, 280, 180, 480, 280, 620);
    vignette.addColorStop(0, "#07101200");
    vignette.addColorStop(1, "#11152c75");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#f1e8cc";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.textAlign = "left";
    ctx.fillText("ENTRY CHAMBER", 27, 35);
    ctx.fillStyle = "#a9c5b8";
    ctx.font = "11px ui-sans-serif, system-ui";
    ctx.fillText("A little light goes a long way.", 27, 53);
    ctx.fillStyle = "#7be0bd99";
    ctx.fillRect(27, 68, 34, 2);

    ctx.textAlign = "right";
    ctx.fillStyle = "#f2d89e";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText("LOOK AROUND", 933, 35);
    ctx.fillStyle = "#a8c9bc";
    ctx.font = "11px ui-sans-serif, system-ui";
    ctx.fillText("The tunnel continues east", 933, 53);
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawWalls();
    drawTunnel();
    drawSupport(183, 393, 1.04);
    drawSupport(394, 393, .94);
    drawSupport(766, 393, .83);
    drawLantern();
    drawGround();
    drawCart();
    for (const platform of platforms) drawPlatform(platform);
    drawMachine();
    drawOre();
    drawPlayer();
    drawOverlay();
  }

  function update(delta) {
    if (missionCompleted) {
      elapsed += delta;
      return;
    }

    const direction = (
      keys.has("ArrowRight") || keys.has("d") || keys.has("D") ? 1 : 0
    ) - (
      keys.has("ArrowLeft") || keys.has("a") || keys.has("A") ? 1 : 0
    );
    const targetVelocity = direction * 180;
    const response = direction ? 11 : 13;
    player.velocity += (targetVelocity - player.velocity) * Math.min(1, response * delta);
    if (Math.abs(player.velocity) < .5) player.velocity = 0;
    player.x = Math.max(12, Math.min(width - 12, player.x + player.velocity * delta));

    if (direction) {
      player.facing = direction;
      player.step += delta * 11;
      if (!hasMoved) {
        hasMoved = true;
        hint.textContent = "Jump between the ledges and follow the flag.";
      }
    }

    if (keys.has("interact")) {
      keys.delete("interact");
      const inRange = player.grounded && player.platform === machine.platform
        && Math.abs(player.x - machine.x) <= 96;
      if (machine.state === "offline" && inRange) {
        machine.state = "starting";
        machine.activationStartedAt = elapsed;
        setMachineStatus("starting");
        hint.textContent = "Mining rig starting up...";
      } else if (machine.state === "offline") {
        hint.textContent = "Move closer to the rig, then press E to power it.";
      } else if (machine.state === "online") {
        hint.textContent = "Mining rig is online and ready.";
      }
    }

    if (machine.state === "starting" && elapsed - machine.activationStartedAt >= 1.3) {
      machine.state = "online";
      setMachineStatus("online");
      hint.textContent = "Mining rig activated!";
      checkMissionCompletion();
    }

    if (keys.has("jump") && player.grounded) {
      player.velocityY = -500;
      player.grounded = false;
      player.platform = null;
      hint.textContent = "Land on a ledge before you reach the next gap.";
    }
    keys.delete("jump");

    const previousY = player.y;
    player.velocityY += 1300 * delta;
    player.y += player.velocityY * delta;
    player.grounded = false;
    player.platform = null;

    if (player.velocityY >= 0) {
      let landing = null;
      for (const platform of platforms) {
        const overlaps = player.x + 10 > platform.left && player.x - 10 < platform.right;
        if (overlaps && previousY <= platform.top && player.y >= platform.top
          && (!landing || platform.top < landing.top)) {
          landing = platform;
        }
      }
      if (landing) {
        player.y = landing.top;
        player.velocityY = 0;
        player.grounded = true;
        player.platform = landing;
      }
    }

    if (player.grounded && player.platform?.checkpoint && !checkpoint.active
      && player.x >= checkpoint.x) {
      checkpoint.active = true;
      hint.textContent = "Checkpoint reached. Falls will return you here.";
    }

    if (player.y > height + 45) {
      if (checkpoint.active) {
        player.x = checkpoint.x;
        player.y = checkpoint.y;
        player.platform = platforms[platforms.length - 1];
        hint.textContent = "You slipped — back to the checkpoint.";
      } else {
        player.x = 190;
        player.y = platforms[0].top;
        player.platform = platforms[0];
        hint.textContent = "You slipped — try the ledges again.";
      }
      player.velocity = 0;
      player.velocityY = 0;
      player.grounded = true;
    }

    collectCobalt();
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
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)) {
      event.preventDefault();
    }
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
      keys.add(event.key);
      canvas.focus({ preventScroll: true });
    }
    if ([" ", "ArrowUp", "w", "W"].includes(event.key) && !event.repeat) {
      keys.add("jump");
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


(() => {
  const canvas = document.querySelector("#mine");
  const ctx = canvas.getContext("2d");
  const hint = document.querySelector("#hint");
  const width = 960;
  const height = 540;
  const keys = new Set();
  const player = { x: 190, velocity: 0, facing: 1, step: 0 };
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

  function drawWalls() {
    const wall = ctx.createLinearGradient(0, 0, 0, height);
    wall.addColorStop(0, "#202b2e");
    wall.addColorStop(.58, "#344044");
    wall.addColorStop(1, "#222c2e");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, width, height);

    polygon([[0, 0], [175, 0], [158, 65], [121, 104], [96, 162], [36, 185], [0, 169]], "#293438");
    polygon([[960, 0], [789, 0], [817, 53], [843, 108], [899, 132], [930, 190], [960, 173]], "#293438");
    polygon([[0, 204], [46, 187], [91, 205], [126, 247], [82, 272], [37, 261], [0, 277]], "#303b3e");
    polygon([[960, 218], [912, 193], [869, 211], [833, 251], [874, 275], [926, 262], [960, 281]], "#303b3e");

    const strata = [
      [[0, 112], [45, 98], [91, 113], [132, 98], [165, 109]],
      [[0, 148], [37, 136], [79, 151], [115, 137], [146, 144]],
      [[814, 91], [849, 105], [889, 93], [929, 112], [960, 105]],
      [[834, 148], [873, 135], [916, 152], [960, 143]]
    ];
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#73808022";
    for (const line of strata) {
      ctx.beginPath();
      line.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }

    for (let i = 0; i < 13; i++) {
      const x = 33 + i * 75 + (i % 3) * 13;
      const y = 55 + (i * 47) % 178;
      ctx.fillStyle = i % 3 === 0 ? "#88908a22" : "#10171924";
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + i % 3, 1.5 + i % 2, .4, 0, Math.PI * 2);
      ctx.fill();
    }

    polygon([[0, 0], [960, 0], [960, 63], [913, 78], [873, 57], [825, 81], [778, 65], [725, 92], [673, 73], [623, 93], [578, 69], [525, 91], [480, 68], [423, 92], [374, 68], [328, 91], [274, 65], [224, 89], [177, 64], [127, 88], [81, 64], [39, 82], [0, 65]], "#192225");
    const shade = ctx.createLinearGradient(0, 0, 0, 120);
    shade.addColorStop(0, "#11191c");
    shade.addColorStop(1, "#11191c00");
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
    inside.addColorStop(0, "#1a2425");
    inside.addColorStop(.5, "#101719");
    inside.addColorStop(1, "#090f11");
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
      ctx.strokeStyle = i === 0 ? "#9a7951" : "#756044";
      ctx.lineWidth = 8 - i;
      ctx.beginPath();
      ctx.moveTo(x, 405);
      ctx.lineTo(x, top + 18);
      ctx.quadraticCurveTo(x + 2, top - 8, x + 23, top - 8);
      ctx.stroke();
      ctx.strokeStyle = "#c29a6944";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 2, 400);
      ctx.lineTo(x - 2, top + 20);
      ctx.stroke();
    }
    ctx.strokeStyle = "#d0a76e";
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
    const floor = ctx.createLinearGradient(0, 386, 0, height);
    floor.addColorStop(0, "#424442");
    floor.addColorStop(.11, "#353a39");
    floor.addColorStop(1, "#1c2527");
    polygon([[0, 391], [79, 387], [157, 394], [234, 389], [312, 396], [394, 389], [482, 393], [560, 386], [644, 393], [726, 388], [790, 394], [960, 390], [960, 540], [0, 540]], floor);
    ctx.strokeStyle = "#82807666";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 391);
    ctx.lineTo(79, 387);
    ctx.lineTo(157, 394);
    ctx.lineTo(234, 389);
    ctx.lineTo(312, 396);
    ctx.lineTo(394, 389);
    ctx.lineTo(482, 393);
    ctx.lineTo(560, 386);
    ctx.lineTo(644, 393);
    ctx.lineTo(726, 388);
    ctx.lineTo(790, 394);
    ctx.lineTo(960, 390);
    ctx.stroke();

    const stones = [
      [37, 425, 21, 7], [113, 475, 15, 5], [272, 449, 24, 6],
      [364, 412, 12, 4], [558, 473, 26, 7], [704, 430, 17, 5], [757, 500, 26, 6]
    ];
    for (const [x, y, rx, ry] of stones) {
      ctx.fillStyle = "#11191a55";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, -.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#68706a";
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, rx * .72, ry * .62, -.12, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "#937b57";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(462, 500);
    ctx.lineTo(753, 500);
    ctx.moveTo(462, 515);
    ctx.lineTo(753, 515);
    ctx.stroke();
    for (let x = 477; x < 753; x += 38) {
      ctx.strokeStyle = "#705e47";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, 496);
      ctx.lineTo(x - 4, 519);
      ctx.stroke();
    }
    ctx.fillStyle = "#d0a76e";
    ctx.globalAlpha = .6;
    ctx.fillRect(462, 497, 10, 3);
    ctx.fillRect(744, 497, 10, 3);
    ctx.globalAlpha = 1;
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

  function drawOre() {
    const pulse = .68 + Math.sin(elapsed * 2.2) * .1;
    for (const [x, y, color] of [[83, 311, "#79a9a0"], [111, 328, "#d5a35b"], [900, 347, "#688d87"]]) {
      ctx.globalAlpha = pulse;
      polygon([[x - 11, y + 8], [x - 8, y - 8], [x, y - 17], [x + 8, y - 9], [x + 12, y + 8], [x + 2, y + 14]], color, "#d4c49c55");
      ctx.fillStyle = "#f4d18c";
      ctx.globalAlpha = pulse * .75;
      ctx.beginPath();
      ctx.moveTo(x - 1, y - 11);
      ctx.lineTo(x + 3, y - 3);
      ctx.lineTo(x - 1, y + 4);
      ctx.lineTo(x - 4, y - 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    const moving = Math.abs(player.velocity) > 8;
    const stride = moving ? Math.sin(player.step) * 5 : 0;
    const bob = moving ? Math.abs(Math.sin(player.step)) * 2 : 0;
    const footY = 388 - bob;

    ctx.fillStyle = "#10161766";
    ctx.beginPath();
    ctx.ellipse(player.x, 391, 19, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(player.x, footY);
    ctx.scale(player.facing, 1);
    ctx.fillStyle = "#25292a";
    ctx.fillRect(-9, -27 + stride * .25, 7, 26 - stride * .25);
    ctx.fillRect(2, -27 - stride * .25, 7, 26 + stride * .25);
    ctx.fillStyle = "#a8895f";
    ctx.fillRect(-11, -3 + stride * .25, 10, 4);
    ctx.fillRect(1, -3 - stride * .25, 10, 4);
    ctx.fillStyle = "#7b674d";
    ctx.fillRect(-12, -57, 25, 33);
    ctx.fillStyle = "#a1845e";
    ctx.fillRect(-10, -55, 18, 18);
    ctx.fillStyle = "#d0b183";
    ctx.fillRect(-5, -58, 14, 5);
    ctx.fillStyle = "#b99869";
    ctx.fillRect(-8, -76, 19, 20);
    ctx.fillStyle = "#d1b281";
    ctx.fillRect(-11, -82, 23, 9);
    ctx.fillStyle = "#96774e";
    ctx.fillRect(-6, -89, 15, 8);
    ctx.fillStyle = "#e4bd76";
    ctx.fillRect(9, -80, 5, 4);
    ctx.fillStyle = "#4d4739";
    ctx.fillRect(-5, -70, 2, 2);
    ctx.fillStyle = "#aa895e";
    ctx.fillRect(10, -49, 7, 19);
    ctx.fillStyle = "#d5ad6e";
    ctx.fillRect(11, -42, 4, 6);
    ctx.restore();

    const lightX = player.x + player.facing * 12;
    const lampGlow = ctx.createRadialGradient(lightX, footY - 79, 2, lightX, footY - 79, 40);
    lampGlow.addColorStop(0, "#f5c77345");
    lampGlow.addColorStop(1, "#f5c77300");
    ctx.fillStyle = lampGlow;
    ctx.fillRect(lightX - 40, footY - 119, 80, 80);
  }

  function drawOverlay() {
    const vignette = ctx.createRadialGradient(480, 280, 180, 480, 280, 620);
    vignette.addColorStop(0, "#07101200");
    vignette.addColorStop(1, "#071012aa");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#d8d2c2";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.textAlign = "left";
    ctx.fillText("ENTRY CHAMBER", 27, 35);
    ctx.fillStyle = "#b9b8a9";
    ctx.font = "11px ui-sans-serif, system-ui";
    ctx.fillText("A little light goes a long way.", 27, 53);
    ctx.fillStyle = "#d8d2c266";
    ctx.fillRect(27, 68, 34, 2);

    ctx.textAlign = "right";
    ctx.fillStyle = "#d9d1c0";
    ctx.font = "700 10px ui-sans-serif, system-ui";
    ctx.fillText("LOOK AROUND", 933, 35);
    ctx.fillStyle = "#aeb7ad";
    ctx.font = "11px ui-sans-serif, system-ui";
    ctx.fillText("The tunnel continues east", 933, 53);
  }

  function render() {
    ctx.clearRect(0, 0, width, height);
    drawWalls();
    drawTunnel();
    drawOre();
    drawSupport(183, 393, 1.04);
    drawSupport(394, 393, .94);
    drawSupport(766, 393, .83);
    drawLantern();
    drawGround();
    drawCart();
    drawPlayer();
    drawOverlay();
  }

  function update(delta) {
    const direction = (
      keys.has("ArrowRight") || keys.has("d") || keys.has("D") ? 1 : 0
    ) - (
      keys.has("ArrowLeft") || keys.has("a") || keys.has("A") ? 1 : 0
    );
    const targetVelocity = direction * 180;
    const response = direction ? 11 : 13;
    player.velocity += (targetVelocity - player.velocity) * Math.min(1, response * delta);
    if (Math.abs(player.velocity) < .5) player.velocity = 0;
    player.x = Math.max(30, Math.min(width - 30, player.x + player.velocity * delta));

    if (direction) {
      player.facing = direction;
      player.step += delta * 11;
      if (!hasMoved) {
        hasMoved = true;
        hint.textContent = "The tracks lead toward the deeper tunnel.";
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
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
    }
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
      keys.add(event.key);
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

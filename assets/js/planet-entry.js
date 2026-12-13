(() => {
  const dialog = document.getElementById("planet-entry");
  const flash = dialog.querySelector(".entry-flash");
  const portal = document.querySelector(".entry-portal");
  const returnButton = dialog.querySelector(".entry-return");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let flight = null;

  const turn = Math.PI * 2;

  function smooth(a, b, t) {
    const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
  }

  function glow(ctx, x, y, stops) {
    ctx.save();
    ctx.scale(x, y);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // Bake the fine streams once. Their apparent thickness varies along the rim.
  function makeCorona() {
    const layer = document.createElement("canvas");
    layer.width = layer.height = 1024;
    const ctx = layer.getContext("2d");
    ctx.translate(512, 512);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 90; i++) {
      ctx.save();
      ctx.rotate(Math.random() * turn);
      ctx.translate(300 + Math.random() * 64, 0);
      ctx.globalAlpha = .14 + Math.random() * .4;
      glow(ctx, 6 + Math.random() ** 2 * 58, 30 + Math.random() * 92,
        [[0,"#cdfcff"], [.36,"#559aff8f"], [1,"#5e41ff00"]]);
      ctx.restore();
    }
    for (let i = 0; i < 1600; i++) {
      const start = Math.random() * turn;
      const length = .015 + Math.random() ** 3 * 1.5;
      const spread = Math.random() ** 2;
      const radius = 320 + spread * (Math.random() * 115 - 44);
      ctx.lineWidth = .6 + Math.random() ** 4 * 6;
      ctx.strokeStyle = i % 3 ? "#49bdff" : "#b271ff";
      ctx.globalAlpha = (.02 + Math.random() * .16) * (1 - spread);
      ctx.beginPath();
      for (let j = 0; j <= 32; j++) {
        const a = start + length * j / 32;
        const wave = 5 * Math.sin(5 * a + i) + 3 * Math.sin(13 * a - i) + 2 * Math.cos(23 * a);
        const r = radius + wave * (.6 + spread * 3) + spread * 55 * j / 32;
        ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      ctx.stroke();
    }
    return layer;
  }

  // A bright leading point and a tapered blue trail, shared by all stars.
  function makeStar() {
    const layer = document.createElement("canvas");
    layer.width = 128;
    layer.height = 16;
    const ctx = layer.getContext("2d");
    ctx.translate(112, 8);
    glow(ctx, 112, 8, [[0,"#78ccff"], [.4,"#408dff60"], [1,"#585bff00"]]);
    glow(ctx, 112, 1.8, [[0,"#fff"], [.44,"#c4f5ffbd"], [1,"#90cfff00"]]);
    ctx.globalCompositeOperation = "destination-in";
    const fade = ctx.createLinearGradient(0, 0, 16, 0);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(1, "transparent");
    ctx.fillStyle = fade;
    ctx.fillRect(-112, -8, 128, 16);
    return layer;
  }

  function animateJump(current, warp) {
    const ctx = portal.getContext("2d");
    if (!ctx) return;
    const width = portal.clientWidth, height = portal.clientHeight;
    const scale = Math.min(devicePixelRatio, 1920 / Math.max(width, height));
    portal.width = Math.round(width * scale);
    portal.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, portal.width / 2, portal.height * .44);
    const unit = Math.min(width, height);
    const extent = Math.hypot(width, height) * .55;
    const stars = Array.from({length: Math.min(520, Math.round(width * .4))}, () => ({
      angle: Math.random() * turn, distance: Math.random() * extent,
      depth: Math.random(), size: .4 + Math.random() ** 3 * 1.5
    }));
    const corona = makeCorona();
    const streak = makeStar();
    const duration = warp.effect.getTiming().duration;

    function draw() {
      if (current !== flight || current.departing) return;
      const t = warp.currentTime / duration;
      if (t >= .94) return;
      current.frame = requestAnimationFrame(draw);
      ctx.clearRect(-width / 2, -height * .44, width, height);
      if (t < .16) return;

      const charge = smooth(.16, .36, t);
      const open = smooth(.29, .54, t);
      const pull = smooth(.21, .61, t);
      const launch = smooth(.58, .93, t);
      const impact = smooth(.74, .91, t);
      const radius = unit * (.008 + .158 * open - .024 * smooth(.52, .61, t) + .72 * launch ** 2);
      ctx.globalCompositeOperation = "lighter";
      // During the short exposure, near stars sweep further across the glass.
      const speed = smooth(.57, .77, t);
      for (const star of stars) {
        const {angle, distance, depth, size} = star;
        const r = distance * (1 - .42 * pull * depth + launch ** 2 * (1 + depth * 2));
        const arc = pull * depth * 1.1 / (1 + distance / unit * 5);
        const tail = 4 * size + depth * (.09 * distance * pull * (1 - speed) - r * .62 * speed);
        const length = Math.abs(tail) + 4 * size;
        const thickness = size * (7 + speed * 8);
        ctx.save();
        ctx.globalAlpha = charge * (.24 + depth * .74);
        ctx.rotate(angle + arc);
        ctx.translate(r, 0);
        ctx.rotate((tail > 0 ? Math.PI : 0) - arc * (1 - speed));
        ctx.drawImage(streak, -length * .875, -thickness / 2, length, thickness);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = open;
      ctx.scale(radius, radius * (.1 + .78 * open + .12 * launch));
      ctx.globalCompositeOperation = "source-over";
      glow(ctx, 2, 2, [[0,"#050a20"], [.32,"#070d27"], [.46,"#2f3387"], [.49,"#6286ee"],
        [.5,"#bceaff"], [.515,"#4c9bfa"], [.55,"#446effac"], [.7,"#753fff38"], [1,"#664aff00"]]);
      ctx.globalCompositeOperation = "lighter";
      ctx.rotate(t * 2.4 + launch);
      ctx.drawImage(corona, -1.6, -1.6, 3.2, 3.2);
      ctx.rotate(-t * 4);
      ctx.globalAlpha = open * .56;
      ctx.drawImage(corona, -1.68, -1.68, 3.36, 3.36);
      ctx.restore();

      // The first glint opens sideways. The second blooms outward at contact.
      ctx.globalAlpha = charge * (1 - .78 * open + .78 * launch);
      glow(ctx, unit * (.13 + .55 * charge + launch), unit * (.007 + .025 * launch),
        [[0,"#fff"], [.15,"#85f6ff"], [.55,"#428cff77"], [1,"#2a60ff00"]]);
      const bloom = unit * (.12 * charge + .23 * launch + impact * 1.2);
      glow(ctx, bloom, bloom, [[0,"#fff"], [.09,"#bcffff"], [.32,"#459aff88"], [1,"#6954ff00"]]);
      if (impact) {
        ctx.globalAlpha = impact;
        glow(ctx, extent * impact, extent * impact, [[0,"#fff"], [.56,"#e5ffff"], [1,"#70bdff00"]]);
      }
    }
    current.frame = requestAnimationFrame(draw);
  }

  const legacySlug = new URLSearchParams(location.search).get("project");
  const legacyPlanet = choices.find(choice => choice.dataset.project === legacySlug && choice.hasAttribute("data-entry-page"));
  if (legacyPlanet && location.hash === "#service-screen") {
    location.replace(legacyPlanet.formAction + location.hash);
    return;
  }

  function depart(current, throughFlash = false) {
    if (current !== flight || current.departing) return;
    current.departing = true;
    const returnProject = selected.dataset.project;
    history.replaceState({ ...history.state, bridgeProject: returnProject }, "");
    if (returnProject !== current.link.dataset.planetEntry) current.url.searchParams.set("from", returnProject);
    if (throughFlash) current.url.hash = `warp-arrival/${current.url.hash.slice(1)}`;
    location.assign(current.url);
  }

  function reset() {
    const previous = flight;
    flight = null;
    if (dialog.open) dialog.close();
    document.body.classList.remove("warp-flight");
    if (previous) {
      cancelAnimationFrame(previous.frame);
      portal.width = 0;
      const link = previous.link;
      (link.isConnected && link.getClientRects().length ? link : selected).focus({ preventScroll: true });
    }
  }

  function returnToBridge() {
    if (flight?.departing) window.stop();
    reset();
  }

  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-planet-entry]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey) return;
    const choice = choices.find(planetChoice => planetChoice.dataset.project === link.dataset.planetEntry);
    if (!choice) return;
    event.preventDefault();
    if (flight) return;

    const current = { link, url: new URL(link.href), departing: false };
    flight = current;
    if (reduced.matches || document.body.classList.contains("motion-paused") ||
        typeof dialog.showModal !== "function" || typeof flash.getAnimations !== "function") {
      depart(current);
      return;
    }

    document.body.classList.add("warp-flight");
    dialog.showModal();
    portal.style.top = `${-portal.parentElement.getBoundingClientRect().top}px`;
    const warp = flash.getAnimations().find(animation => animation.animationName === "entry-handoff");
    if (!warp) {
      depart(current);
      return;
    }
    warp.finished.then(() => depart(current, true), () => depart(current));
    animateJump(current, warp);
  });

  returnButton.addEventListener("click", returnToBridge);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    returnToBridge();
  });
  reduced.addEventListener("change", () => {
    if (reduced.matches && flight) depart(flight);
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted && flight) reset();
  });
})();

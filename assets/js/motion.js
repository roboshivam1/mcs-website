// Motion: the intro's end, things rising into view, numbers counting up, Patang's company on Kids
// Zone, and the lite-mode switch. Everything is skipped in lite mode or with "reduce motion".
(() => {
  const root = document.documentElement;
  const lite = () => root.classList.contains("lite");

  // ---- The intro: tidy up when it finishes; a tap or key skips it
  const intro = document.querySelector(".intro");
  if (intro && root.classList.contains("intro-on")) {
    const end = () => { root.classList.remove("intro-on"); intro.remove(); };
    const skip = () => { intro.classList.add("skip"); setTimeout(end, 200); };
    setTimeout(end, 1320);
    intro.addEventListener("click", skip, { once: true });
    addEventListener("keydown", skip, { once: true });
  }

  // ---- Lite-mode switch in the footer
  document.querySelectorAll("[data-lite]").forEach((btn) => {
    const paint = () => { const on = lite(); btn.textContent = `Lite mode: ${on ? "on" : "off"}`; btn.setAttribute("aria-pressed", String(on)); };
    paint();
    btn.addEventListener("click", () => {
      const on = !lite();
      root.classList.toggle("lite", on);
      try { localStorage.setItem("mcs-lite", on ? "1" : "0"); } catch {}
      paint();
    });
  });

  if (lite() || !("IntersectionObserver" in window)) return;

  // ---- Rising into view: only what starts below the first screen, so nothing visible ever blinks
  const SEL = [".sec-head", ".notices > *", ".cal-box", ".door", ".lcard", ".stat", ".wall-card", ".leader", ".from",
    ".finder", ".ask", ".moment", ".celebrations > *", ".kz-card", ".game", ".album-card", ".tour", ".pcard", ".tl li",
    ".stepper", ".facts", ".faq details", ".side-card", ".rule", ".stage-text", ".stage-photo", ".club", ".gevent",
    ".member", ".res-card", ".doc", ".house"].join(",");
  const fold = innerHeight * 0.92;
  // Skipped: anything in a sideways scroller or a tab panel, which can be off-screen while "in view".
  const skip = ".intro, .wall-row, .lately, .tour-track, [role=tabpanel], .chip-row";
  const items = [...document.querySelectorAll(SEL)].filter((el) => !el.closest(skip) && el.getBoundingClientRect().top > fold);
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    seen.unobserve(e.target);
  }), { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.matches(SEL));
    el.style.setProperty("--d", `${Math.min(sibs.indexOf(el), 5) * 70}ms`);
    el.classList.add("rv");
    seen.observe(el);
  });

  // ---- Numbers count up the first time they're seen: 1,400 · 96.6% · ~170 · 50 kW
  const count = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    count.unobserve(e.target);
    const el = e.target;
    const m = el.textContent.match(/^(\D*?)([\d,]*\.?\d+)(.*)$/);
    if (!m) return;
    const [, pre, num, post] = m;
    const target = parseFloat(num.replace(/,/g, ""));
    const decimals = (num.split(".")[1] || "").length;
    const commas = num.includes(",");
    const t0 = performance.now();
    const fmt = (v) => { const s = v.toFixed(decimals); return commas ? Number(s).toLocaleString("en-IN", { minimumFractionDigits: decimals }) : s; };
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 1100);
      el.textContent = pre + fmt(target * (1 - Math.pow(1 - p, 3))) + post;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = pre + num + post;
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.6 });
  document.querySelectorAll(".stat b, .res-top b, .gym-stats b, .live-n").forEach((b) => count.observe(b));

  // ---- Kids Zone: once the hero is out of view, Patang waits in the corner and tilts as you scroll
  const kzHero = document.querySelector(".kz-hero");
  if (kzHero) {
    const buddy = document.createElement("button");
    buddy.className = "kz-buddy";
    buddy.type = "button";
    buddy.setAttribute("aria-label", "Back to the top with Patang");
    buddy.innerHTML = document.querySelector(".kz-kite").innerHTML;
    buddy.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
    document.body.append(buddy);
    new IntersectionObserver(([e]) => buddy.classList.toggle("on", !e.isIntersecting)).observe(kzHero);
    let last = scrollY, settle;
    addEventListener("scroll", () => {
      const v = Math.max(-24, Math.min(24, (scrollY - last) * 0.6));
      last = scrollY;
      buddy.style.setProperty("--tilt", `${-8 + v}deg`);
      clearTimeout(settle);
      settle = setTimeout(() => buddy.style.setProperty("--tilt", "-8deg"), 160);
    }, { passive: true });
  }
})();

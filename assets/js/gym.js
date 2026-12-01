// Gymkhana basics: the phone menu, live countdowns to events, and marker underlines that draw
// themselves as you scroll to them.
(() => {
  const two = (n) => String(n).padStart(2, "0");
  document.querySelectorAll("[data-countdown]").forEach((cd) => {
    const start = new Date(cd.dataset.countdown).getTime();
    const end = new Date(cd.dataset.ends + "T23:59:59+05:30").getTime();
    const out = (k) => cd.querySelector(`[data-cd="${k}"]`);
    const tick = () => {
      const now = Date.now();
      if (now >= start) {
        cd.classList.add("cd-now");
        cd.innerHTML = now <= end ? "<strong>Happening now</strong>" : "<strong>That's a wrap</strong>";
        return false;
      }
      const mins = Math.floor((start - now) / 60000);
      out("d").textContent = two(Math.floor(mins / 1440));
      out("h").textContent = two(Math.floor((mins % 1440) / 60));
      out("m").textContent = two(mins % 60);
      return true;
    };
    if (tick()) { const t = setInterval(() => { if (!tick()) clearInterval(t); }, 20000); }
  });


  const btn = document.querySelector("[data-gnav]");
  if (btn) {
    const set = (open) => { document.body.classList.toggle("gnav-open", open); btn.setAttribute("aria-expanded", String(open)); };
    btn.addEventListener("click", () => set(!document.body.classList.contains("gnav-open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
    document.querySelectorAll(".gh-nav a").forEach((a) => a.addEventListener("click", () => set(false)));
  }
  // The one more secret: the Konami code (↑ ↑ ↓ ↓ ← → ← → B A) shakes the noticeboard loose.
  const code = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let pos = 0;
  document.addEventListener("keydown", (e) => {
    pos = e.key.toLowerCase() === code[pos].toLowerCase() ? pos + 1 : (e.key === code[0] ? 1 : 0);
    if (pos < code.length) return;
    pos = 0;
    const calm = document.documentElement.classList.contains("lite") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!calm) document.body.classList.add("konami");
    const s = document.createElement("div");
    s.className = "konami-stk";
    s.setAttribute("role", "status");
    s.innerHTML = "<b>You found it!</b><small>Clearly LoopStack material.</small>";
    document.body.appendChild(s);
    setTimeout(() => { document.body.classList.remove("konami"); s.remove(); }, 6000);
  });

  const marks = document.querySelectorAll("[data-draw]");
  if (!("IntersectionObserver" in window) || document.documentElement.classList.contains("lite")) {
    marks.forEach((m) => m.classList.add("drawn"));
    return;
  }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("drawn"); io.unobserve(e.target); }
  }), { threshold: 0.6 });
  marks.forEach((m) => io.observe(m));
})();

// Gymkhana basics: the phone menu, and marker underlines that draw themselves as you scroll to them.
(() => {
  const btn = document.querySelector("[data-gnav]");
  if (btn) {
    const set = (open) => { document.body.classList.toggle("gnav-open", open); btn.setAttribute("aria-expanded", String(open)); };
    btn.addEventListener("click", () => set(!document.body.classList.contains("gnav-open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
    document.querySelectorAll(".gh-nav a").forEach((a) => a.addEventListener("click", () => set(false)));
  }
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

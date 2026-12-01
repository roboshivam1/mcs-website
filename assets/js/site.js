// Site-wide behaviour: the phone menu. Everything else is added per step.
(() => {
  const btn = document.getElementById("menu-btn");
  const nav = document.getElementById("nav");
  if (!btn || !nav) return;
  const set = (open) => {
    document.body.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  btn.addEventListener("click", () => set(!document.body.classList.contains("menu-open")));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
})();

// Dialogs opened by a button with data-open="<dialog id>"; the campus film on Home.
document.querySelectorAll("[data-open]").forEach((btn) => {
  const dlg = document.getElementById(btn.dataset.open);
  if (dlg && dlg.showModal) btn.addEventListener("click", () => dlg.showModal());
});

// Copy link and Print buttons on notices.
document.querySelectorAll("[data-copy]").forEach((btn) => btn.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(btn.dataset.copy); btn.textContent = "Link copied"; }
  catch { prompt("Copy this link", btn.dataset.copy); }
}));
document.querySelectorAll("[data-print]").forEach((btn) => btn.addEventListener("click", () => window.print()));

// Class finder: date of birth -> the class for the coming session, from the cut-offs on the form.
document.querySelectorAll("[data-finder]").forEach((form) => {
  const cfg = JSON.parse(form.dataset.finder);
  const on = new Date(cfg.on + "T00:00:00");
  const input = form.querySelector("input[type=date]");
  const box = form.querySelector(".result");
  const out = (k) => box.querySelector(`[data-out=${k}]`);
  input.addEventListener("input", () => {
    if (!input.value) { box.hidden = true; return; }
    const dob = new Date(input.value + "T00:00:00");
    let months = (on.getFullYear() - dob.getFullYear()) * 12 + on.getMonth() - dob.getMonth() - (on.getDate() < dob.getDate() ? 1 : 0);
    const years = Math.floor(months / 12);
    months %= 12;
    const fits = cfg.cutoffs.filter((c) => years >= c.min_years);
    const top = cfg.cutoffs[cfg.cutoffs.length - 1];
    let answer;
    if (!fits.length) answer = `A little young for ${cfg.session}: ${cfg.cutoffs[0].class} starts at ${cfg.cutoffs[0].min_years}`;
    else if (years > top.min_years) answer = `${top.class} or above: the admissions desk will advise`;
    else { const c = fits[fits.length - 1]; answer = `${c.class}, at ${c.where}`; }
    out("class").textContent = answer;
    out("age").textContent = `Age ${years} year${years === 1 ? "" : "s"} ${months} month${months === 1 ? "" : "s"} on ${on.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`;
    box.hidden = false;
  });
});

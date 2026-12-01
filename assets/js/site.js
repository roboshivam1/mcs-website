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
  if (dlg && dlg.showModal) btn.addEventListener("click", () => {
    dlg.showModal();
    const v = dlg.querySelector("video");
    if (v) v.play().catch(() => {});
  });
  // closing the film stops it, so the sound doesn't carry on behind the page
  if (dlg) dlg.addEventListener("close", () => { const v = dlg.querySelector("video"); if (v) v.pause(); });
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

// Then and now: drag the handle (or use the arrow keys on it) to wipe between the two photos.
document.querySelectorAll("[data-compare]").forEach((box) => {
  const handle = box.querySelector(".compare-handle");
  let pos = 50;
  const set = (p) => { pos = Math.max(0, Math.min(100, p)); box.style.setProperty("--pos", pos + "%"); handle.setAttribute("aria-valuenow", Math.round(pos)); };
  const fromEvent = (e) => { const r = box.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); };
  handle.setAttribute("role", "slider");
  handle.setAttribute("aria-valuemin", "0");
  handle.setAttribute("aria-valuemax", "100");
  set(50);
  handle.addEventListener("pointerdown", (e) => {
    handle.setPointerCapture(e.pointerId);
    const move = (ev) => fromEvent(ev);
    const up = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  });
  box.addEventListener("click", (e) => { if (e.target !== handle) fromEvent(e); });
  handle.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 10 : 4;
    if (e.key === "ArrowLeft") { set(pos - step); e.preventDefault(); }
    if (e.key === "ArrowRight") { set(pos + step); e.preventDefault(); }
  });
});

// Patang hides on a few pages of the main site. Finding him adds a sticker to the Kids Zone sticker book.
document.querySelectorAll("[data-sticker]").forEach((btn) => btn.addEventListener("click", () => {
  const KEY = "mcs-kz-stickers";
  let got = [];
  try { got = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
  if (!got.includes(btn.dataset.sticker)) got.push(btn.dataset.sticker);
  try { localStorage.setItem(KEY, JSON.stringify(got)); } catch {}
  btn.classList.add("found");
  const toast = document.createElement("a");
  toast.className = "patang-toast";
  toast.href = "/kids-zone/#play";
  toast.textContent = `You found Patang! Sticker ${got.length} of 6 →`;
  document.body.append(toast);
  setTimeout(() => toast.remove(), 5000);
}));

// Campus tour arrows.
document.querySelectorAll("[data-tour]").forEach((tour) => {
  const track = tour.querySelector(".tour-track");
  const step = () => track.querySelector(".tour-stop").getBoundingClientRect().width + 18;
  tour.querySelector("[data-prev]").addEventListener("click", () => track.scrollBy({ left: -step() }));
  tour.querySelector("[data-next]").addEventListener("click", () => track.scrollBy({ left: step() }));
});

// Album lightbox.
document.querySelectorAll("[data-gallery]").forEach((gal) => {
  const box = document.getElementById("lightbox");
  if (!box || !box.showModal) return;
  const items = [...gal.querySelectorAll("[data-full]")];
  let i = 0;
  const show = (n) => {
    i = (n + items.length) % items.length;
    box.querySelector("img").src = items[i].dataset.full;
    box.querySelector("img").alt = items[i].querySelector("img").alt;
    box.querySelector("p").textContent = items[i].dataset.caption || "";
  };
  items.forEach((it, n) => it.addEventListener("click", () => { show(n); box.showModal(); }));
  box.querySelector("[data-lb-prev]").addEventListener("click", () => show(i - 1));
  box.querySelector("[data-lb-next]").addEventListener("click", () => show(i + 1));
  box.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(i - 1); if (e.key === "ArrowRight") show(i + 1); });
});

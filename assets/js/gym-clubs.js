// All clubs: filter by council, recruiting now, and the class you're in. Choices sit in the address
// (?council=cultural&open=1&class=7), so a link can open the page already filtered.
(() => {
  const bar = document.querySelector("[data-filters]");
  if (!bar) return;
  bar.hidden = false;
  const cards = [...document.querySelectorAll("[data-club]")];
  const secs = [...document.querySelectorAll("[data-council].council-sec")];
  const chips = [...bar.querySelectorAll("[data-f-council]")];
  const openBtn = bar.querySelector("[data-f-open]");
  const sel = bar.querySelector("[data-f-class]");
  const count = bar.querySelector("[data-f-count]");
  const empty = document.querySelector("[data-f-empty]");
  const q = new URLSearchParams(location.search);
  const st = { council: q.get("council") || "", open: q.get("open") === "1", klass: q.get("class") || "" };
  if (st.council && !chips.some((c) => c.dataset.fCouncil === st.council)) st.council = "";
  if (![...sel.options].some((o) => o.value === st.klass)) st.klass = "";

  const apply = (push) => {
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.fCouncil === st.council)));
    openBtn.setAttribute("aria-pressed", String(st.open));
    sel.value = st.klass;
    let shown = 0;
    cards.forEach((k) => {
      const n = Number(st.klass);
      const ok = (!st.council || k.dataset.council === st.council) && (!st.open || k.dataset.open === "1") &&
        (!n || (n >= Number(k.dataset.lo) && n <= Number(k.dataset.hi)));
      k.hidden = !ok;
      if (ok) shown++;
    });
    secs.forEach((s) => { s.hidden = !s.querySelector("[data-club]:not([hidden])"); });
    empty.hidden = shown > 0;
    const all = !st.council && !st.open && !st.klass;
    count.textContent = all ? "" : `${shown} club${shown === 1 ? "" : "s"}`;
    if (push) {
      const p = new URLSearchParams();
      if (st.council) p.set("council", st.council);
      if (st.open) p.set("open", "1");
      if (st.klass) p.set("class", st.klass);
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
  };
  chips.forEach((c) => c.addEventListener("click", () => { st.council = c.dataset.fCouncil; apply(true); }));
  openBtn.addEventListener("click", () => { st.open = !st.open; apply(true); });
  sel.addEventListener("change", () => { st.klass = sel.value; apply(true); });
  document.querySelector("[data-f-reset]")?.addEventListener("click", () => {
    Object.assign(st, { council: "", open: false, klass: "" });
    apply(true);
    bar.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  apply(false);
})();

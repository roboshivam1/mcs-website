// Gymkhana: council tabs on phones, and the Join a club form (up to N clubs, sent on WhatsApp).
(() => {
  document.documentElement.classList.add("js");
  const tabs = [...document.querySelectorAll(".council-tabs [role=tab]")];
  const show = (tab) => tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on && matchMedia("(max-width: 700px)").matches;
  });
  tabs.forEach((t) => t.addEventListener("click", () => show(t)));
  if (tabs.length) {
    show(tabs[0]);
    matchMedia("(max-width: 700px)").addEventListener("change", () => show(tabs.find((t) => t.getAttribute("aria-selected") === "true")));
  }

  const form = document.querySelector("[data-join]");
  if (!form) return;
  const max = Number(form.dataset.max);
  const boxes = [...form.querySelectorAll("[name=club]")];
  const note = form.querySelector("[data-pick-note]");
  const sync = () => {
    const n = boxes.filter((b) => b.checked).length;
    boxes.forEach((b) => { b.disabled = !b.checked && n >= max; });
    note.textContent = n >= max ? `That's ${max}. Untick one to pick another.` : "";
  };
  boxes.forEach((b) => b.addEventListener("change", sync));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    let ok = true;
    ["name", "klass"].forEach((n) => {
      const bad = !f[n].value.trim();
      f[n].closest(".gfield").classList.toggle("bad", bad);
      if (bad && ok) { f[n].focus(); ok = false; }
    });
    const picked = boxes.filter((b) => b.checked).map((b) => b.value);
    if (!picked.length) { note.textContent = "Pick at least one club."; ok = false; }
    if (!ok) return;
    const ref = window.MCSWa.ref("GYM");
    const text = [`*Club application* · ${ref}`, "", `Name: ${f.name.value.trim()}, ${f.klass.value.trim()}`, `Clubs: ${picked.join(", ")}`,
      f.why.value.trim() && `Why: ${f.why.value.trim()}`].filter((l, i) => l || i === 1).join("\n");
    window.MCSWa.send(form, {
      text, number: form.dataset.wa,
      title: "Almost done: press Send in WhatsApp",
      note: `WhatsApp has your application written out, reference ${ref}. Press Send, and the captains of ${picked.join(" and ")} will get back to you.`,
    });
  });
})();

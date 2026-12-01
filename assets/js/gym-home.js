// Gymkhana home: the live countdown, the Join a club form and the idea drop. Both forms go out on WhatsApp.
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

  const form = document.querySelector("[data-join]");
  if (form) {
    const max = Number(form.dataset.max);
    const boxes = [...form.querySelectorAll("[name=club]")];
    const note = form.querySelector("[data-pick-note]");
    const sync = () => {
      const n = boxes.filter((b) => b.checked).length;
      boxes.forEach((b) => { if (!b.closest(".shut")) b.disabled = !b.checked && n >= max; });
      note.textContent = n >= max ? `That's ${max}. Untick one to pick another.` : "";
    };
    const want = new URLSearchParams(location.search).get("club");
    const pre = boxes.find((b) => b.dataset.slug === want && !b.disabled);
    if (pre) pre.checked = true;
    boxes.forEach((b) => b.addEventListener("change", sync));
    sync();
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = form.elements;
      let ok = true;
      ["name", "klass"].forEach((n) => {
        const bad = !f[n].value.trim();
        f[n].closest(".gline").classList.toggle("bad", bad);
        if (bad && ok) { f[n].focus(); ok = false; }
      });
      const picked = boxes.filter((b) => b.checked).map((b) => b.value);
      if (!picked.length) { note.textContent = "Pick at least one club."; ok = false; }
      if (!ok) return;
      const ref = window.MCSWa.ref("GYM");
      const text = [`*Club application* · ${ref}`, "", `Name: ${f.name.value.trim()}, ${f.klass.value.trim()}`,
        `Clubs: ${picked.join(", ")}`, f.why.value.trim() && `Why: ${f.why.value.trim()}`].filter((l, i) => l || i === 1).join("\n");
      window.MCSWa.send(form, {
        text, number: form.dataset.wa,
        title: "Almost done: press Send in WhatsApp",
        note: `WhatsApp has your application written out, reference ${ref}. Press Send, and the captains of ${picked.join(" and ")} will get back to you.`,
      });
    });
  }

  const idea = document.querySelector("[data-idea]");
  if (idea) {
    idea.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = idea.elements;
      const bad = !f.idea.value.trim();
      f.idea.closest(".gline").classList.toggle("bad", bad);
      if (bad) { f.idea.focus(); return; }
      const ref = window.MCSWa.ref("IDEA");
      const text = [`*Event idea* · ${ref}`, "", f.idea.value.trim(), f.who.value.trim() && `\nFrom: ${f.who.value.trim()}`].filter(Boolean).join("\n");
      window.MCSWa.send(idea, {
        text, number: idea.dataset.wa,
        title: "Press Send in WhatsApp",
        note: `Your idea is written out in WhatsApp, reference ${ref}. Press Send and it reaches the council.`,
      });
    });
  }
})();

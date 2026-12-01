// Events: the Coming up / Done switch and the council filter on the list page, and the sign-up form
// on an event's page (a team, one person or a volunteer), sent on WhatsApp.
(() => {
  // ---------- list page ----------
  const tabs = document.querySelector("[data-ev-tabs]");
  if (tabs) {
    const councils = document.querySelector("[data-ev-councils]");
    tabs.hidden = false;
    councils.hidden = false;
    const panels = [...document.querySelectorAll("[data-panel]")];
    const st = { tab: location.hash === "#done" ? "done" : "next", council: new URLSearchParams(location.search).get("council") || "" };
    const apply = () => {
      tabs.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === st.tab)));
      councils.querySelectorAll("[data-f-council]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fCouncil === st.council)));
      panels.forEach((p) => { p.hidden = p.dataset.panel !== st.tab; });
      document.querySelectorAll("[data-ev]").forEach((el) => {
        el.hidden = !!st.council && el.dataset.council !== st.council && el.dataset.council !== "all";
      });
      document.querySelectorAll("[data-session]").forEach((s) => { s.hidden = !s.querySelector("[data-ev]:not([hidden])"); });
    };
    tabs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      st.tab = b.dataset.tab;
      history.replaceState(null, "", location.pathname + location.search + (st.tab === "done" ? "#done" : ""));
      apply();
    });
    councils.addEventListener("click", (e) => {
      const b = e.target.closest("[data-f-council]");
      if (!b) return;
      st.council = b.dataset.fCouncil;
      history.replaceState(null, "", location.pathname + (st.council ? `?council=${st.council}` : "") + location.hash);
      apply();
    });
    document.querySelectorAll("[data-goto]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      tabs.querySelector(`[data-tab="${a.dataset.goto}"]`).click();
    }));
    apply();
  }

  // ---------- an event's sign-up ----------
  const form = document.querySelector("[data-ev-signup]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    const need = [...form.querySelectorAll("[required]")];
    let first = null;
    need.forEach((el) => {
      const bad = !el.value.trim();
      el.closest(".gline").classList.toggle("bad", bad);
      if (bad && !first) first = el;
    });
    const size = Number(form.dataset.size || 0);
    const members = f.members ? f.members.value.split("\n").map((l) => l.trim()).filter(Boolean) : [];
    const box = f.members && f.members.closest(".gline");
    box?.querySelector(".err")?.remove();
    if (f.members && size && members.length && members.length !== size) {
      box.classList.add("bad");
      const err = document.createElement("span");
      err.className = "err";
      err.textContent = `A team is ${size}: that's ${members.length}.`;
      box.appendChild(err);
      first = first || f.members;
    }
    if (first) { first.focus(); return; }
    const kind = form.dataset.kind;
    const ref = window.MCSWa.ref(kind === "volunteer" ? "VOL" : "EVT");
    const head = { team: "Team sign-up", solo: "Sign-up", volunteer: "Volunteer" }[kind];
    const lines = [`*${head}* · ${ref}`, "", `Event: ${form.dataset.event}, ${form.dataset.when}`];
    if (kind === "team") {
      lines.push(`Team: ${f.team.value.trim()}`);
      if (f.house) lines.push(`House: ${f.house.value}`);
      lines.push("Members:", ...members.map((m) => `• ${m}`));
    } else {
      lines.push(`Name: ${f.name.value.trim()}, ${f.klass.value.trim()}`);
      if (f.note && f.note.value.trim()) lines.push(`Can help with: ${f.note.value.trim()}`);
    }
    window.MCSWa.send(form, {
      text: lines.join("\n"), number: form.dataset.wa,
      title: "Almost done: press Send in WhatsApp",
      note: `WhatsApp has your ${head.toLowerCase()} written out, reference ${ref}. Press Send, and the organisers will confirm.`,
    });
  });
})();

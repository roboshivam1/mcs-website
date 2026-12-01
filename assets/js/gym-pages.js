// Projects (filter by kind and club) and Made by (the idea drop, and a terminal that opens when you
// start typing anywhere on the page).
(() => {
  // ---------- Projects ----------
  const bar = document.querySelector("[data-pr-filters]");
  if (bar) {
    bar.hidden = false;
    const items = [...document.querySelectorAll("[data-pr]")];
    const sel = bar.querySelector("[data-f-club]");
    const count = bar.querySelector("[data-f-count]");
    const empty = document.querySelector("[data-f-empty]");
    const q = new URLSearchParams(location.search);
    const st = { kind: q.get("kind") || "", club: q.get("club") || "" };
    if (![...sel.options].some((o) => o.value === st.club)) st.club = "";
    const apply = (push) => {
      bar.querySelectorAll("[data-f-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fKind === st.kind)));
      sel.value = st.club;
      let n = 0;
      items.forEach((it) => {
        const ok = (!st.kind || it.dataset.kind === st.kind) && (!st.club || it.dataset.club === st.club);
        it.hidden = !ok;
        if (ok) n++;
      });
      empty.hidden = n > 0;
      count.textContent = st.kind || st.club ? `${n} project${n === 1 ? "" : "s"}` : "";
      if (push) {
        const p = new URLSearchParams();
        if (st.kind) p.set("kind", st.kind);
        if (st.club) p.set("club", st.club);
        history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
      }
    };
    bar.addEventListener("click", (e) => { const b = e.target.closest("[data-f-kind]"); if (b) { st.kind = b.dataset.fKind; apply(true); } });
    sel.addEventListener("change", () => { st.club = sel.value; apply(true); });
    apply(false);
  }

  // ---------- Made by: idea drop ----------
  const idea = document.querySelector("[data-mb-idea]");
  if (idea) {
    idea.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = idea.elements;
      const bad = !f.idea.value.trim();
      f.idea.closest(".gline").classList.toggle("bad", bad);
      if (bad) { f.idea.focus(); return; }
      const ref = window.MCSWa.ref("IDEA");
      const text = [`*${f.kind.value}* · ${ref}`, "", f.idea.value.trim(), f.who.value.trim() && `\nFrom: ${f.who.value.trim()}`].filter(Boolean).join("\n");
      window.MCSWa.send(idea, { text, number: idea.dataset.wa, title: "Press Send in WhatsApp",
        note: `Your idea is written out in WhatsApp, reference ${ref}. Press Send and it reaches the council.` });
    });
  }

  // ---------- Made by: the terminal ----------
  const term = document.querySelector("[data-mterm]");
  const dataEl = document.getElementById("mterm-data");
  if (!term || !dataEl) return;
  const D = JSON.parse(dataEl.textContent);
  const out = term.querySelector("[data-mterm-out]");
  const form = term.querySelector("[data-mterm-form]");
  const input = form.querySelector("input");
  form.hidden = false;
  const line = (t, cls) => { const p = document.createElement("p"); if (cls) p.className = cls; p.textContent = t; out.appendChild(p); };
  const go = (url, msg) => { line(msg, "t-dim"); setTimeout(() => { location.href = url; }, 450); };
  const cmds = {
    help: () => line("clubs · events · join · projects · credits · whoami · clear"),
    clubs: () => line(D.clubs.join("  ")),
    events: () => D.events.length ? D.events.forEach((e) => line(e)) : line("nothing on the calendar yet", "t-dim"),
    join: () => go("/gymkhana/join/", "cd ../join"),
    projects: () => D.projects ? go("/gymkhana/projects/", "cd ../projects") : line("projects/: still being built", "t-dim"),
    credits: () => D.credits.forEach((c) => line(c)),
    whoami: () => line("a student at MCS, probably"),
    sudo: () => line("nice try. permission denied.", "t-err"),
    ls: () => line("clubs/  events/  join/  projects/  council/  about/"),
    cd: (a) => {
      const map = { clubs: "/gymkhana/clubs/", events: "/gymkhana/events/", join: "/gymkhana/join/", projects: "/gymkhana/projects/", council: "/gymkhana/council/", about: "/gymkhana/about/", "..": "/gymkhana/", "~": "/gymkhana/" };
      const k = (a || "~").replace(/\/$/, "");
      if (D.clubs.includes(k)) return go(`/gymkhana/clubs/${k}/`, `cd clubs/${k}`);
      if (map[k]) return go(map[k], `cd ${k}`);
      line(`cd: no such place: ${a}`, "t-err");
    },
    clear: () => { out.textContent = ""; },
    exit: () => line("there is no exit. only more clubs.", "t-dim"),
  };
  const run = (raw) => {
    const t = raw.trim();
    if (!t) return;
    line(`$ ${t}`, "t-cmd");
    const [name, ...rest] = t.split(/\s+/);
    const fn = cmds[name.toLowerCase()];
    if (fn) fn(rest.join(" ")); else line(`command not found: ${name}. type help`, "t-err");
    while (out.childElementCount > 40) out.firstElementChild.remove();
    out.scrollTop = out.scrollHeight;
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); input.value = ""; });
  // Typing anywhere on the page (outside a form field) lands in the terminal.
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
    if (e.target.closest("input, textarea, select, [contenteditable]")) return;
    input.focus({ preventScroll: false });
  });
})();

// A club's page: the join form (out on WhatsApp), LoopStack's terminal, and the two clocks that tick
// in their rooms (ImagiLens' REC timer, VoiceFloor's speaker's clock). Lite mode keeps the clocks still.
(() => {
  const still = document.documentElement.classList.contains("lite") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const two = (n) => String(n).padStart(2, "0");

  // ---------- join ----------
  const form = document.querySelector("[data-club-join]");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = form.elements;
      let ok = true;
      ["name", "klass"].forEach((n) => {
        const bad = !f[n].value.trim();
        f[n].closest(".gline").classList.toggle("bad", bad);
        if (bad && ok) { f[n].focus(); ok = false; }
      });
      if (!ok) return;
      const club = form.dataset.club;
      const apply = form.dataset.kind === "apply";
      const ref = window.MCSWa.ref("GYM");
      const ask = f.why && f.why.value.trim();
      const text = [apply ? `*Club application* · ${ref}` : `*Tell me when it opens* · ${ref}`, "", `Club: ${club}`,
        `Name: ${f.name.value.trim()}, ${f.klass.value.trim()}`,
        ask && `${f.why.dataset.ask} ${ask}`].filter((l, i) => l || i === 1).join("\n");
      window.MCSWa.send(form, {
        text, number: form.dataset.wa,
        title: "Almost done: press Send in WhatsApp",
        note: apply ? `WhatsApp has your application written out, reference ${ref}. Press Send, and the ${club} captains will get back to you.`
          : `WhatsApp has your note written out, reference ${ref}. Press Send, and the ${club} captains will tell you when it opens.`,
      });
    });
  }

  // ---------- ImagiLens: REC timer ----------
  const rec = document.querySelector("[data-rec]");
  if (rec && !still) {
    const t0 = Date.now();
    setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      rec.textContent = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    }, 1000);
  }

  // ---------- VoiceFloor: the speaker's clock, three minutes, then again ----------
  const clock = document.querySelector("[data-clock]");
  if (clock && !still) {
    let left = 180;
    setInterval(() => {
      left -= 1;
      if (left < -3) left = 180;
      clock.textContent = left > 0 ? `${Math.floor(left / 60)}:${two(left % 60)}` : "Time!";
      clock.classList.toggle("over", left <= 0);
    }, 1000);
  }

  // ---------- LoopStack: a terminal you can type in, or tap ----------
  const term = document.querySelector("[data-term]");
  const dataEl = document.getElementById("term-data");
  if (!term || !dataEl) return;
  const D = JSON.parse(dataEl.textContent);
  const out = term.querySelector("[data-term-out]");
  const tform = term.querySelector("[data-term-form]");
  const input = term.querySelector("#term-cmd");
  const keys = term.querySelector("[data-term-keys]");
  tform.hidden = false;
  keys.hidden = false;
  const history = [];
  let hi = 0;

  const line = (text, cls) => {
    const p = document.createElement("p");
    if (cls) p.className = cls;
    p.textContent = text;
    out.appendChild(p);
    return p;
  };
  const go = (url, msg) => { line(msg, "t-dim"); setTimeout(() => { location.href = url; }, 450); };
  const list = (label, items, empty) => items.length ? (line(label), items.forEach((i) => line("  " + i))) : line(empty, "t-dim");

  const cmds = {
    help: () => {
      line("commands:");
      [["about", "what we do"], ["meets", "when and where"], ["who", "who can join"], ["captains", "who runs it"],
        ["events", "what's coming up"], ["join", "apply"], ["projects", "things we built"], ["ls", "every club"],
        ["cd <club>", "go to another club"], ["clear", "clean the screen"]].forEach(([c, d]) => line(`  ${c.padEnd(11)}${d}`));
    },
    about: () => { line(D.tagline); if (D.motto) line(`motto: "${D.motto}"`, "t-dim"); },
    meets: () => line(D.meets || "ask the captains", D.meets ? "" : "t-dim"),
    who: () => line(D.who || "ask the captains", D.who ? "" : "t-dim"),
    captains: () => { line(D.captains.length ? D.captains.join(", ") : "captains: to come", D.captains.length ? "" : "t-dim"); line(`mentor: ${D.mentor || "to come"}`, "t-dim"); },
    mentor: () => cmds.captains(),
    events: () => list("coming up:", D.events, "nothing on the calendar yet"),
    join: () => {
      line(D.taking ? "opening the application..." : "not recruiting right now. leave your name and we'll tell you when.", "t-ok");
      const j = document.getElementById("join");
      j.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      setTimeout(() => j.querySelector("input")?.focus({ preventScroll: true }), still ? 0 : 500);
    },
    projects: () => D.projects ? go("/gymkhana/projects/", "cd ../../projects") : line("projects/: still being built. check back soon.", "t-dim"),
    ls: () => line(D.clubs.map((c) => c === D.slug ? `[${c}]` : c).join("  ")),
    whoami: () => line(`a future ${D.name} member, probably.`),
    sudo: () => line("nice try. permission denied.", "t-err"),
    exit: () => line("there is no exit. only more code.", "t-dim"),
    clear: () => { out.textContent = ""; },
    cd: (arg) => {
      if (!arg || arg === "~") return go("/gymkhana/", "cd ~/gymkhana");
      if (arg === ".." || arg === "../") return go("/gymkhana/clubs/", "cd ..");
      const c = arg.replace(/\/$/, "").toLowerCase();
      if (c === D.slug) return line("you're already here.", "t-dim");
      if (D.clubs.includes(c)) return go(`/gymkhana/clubs/${c}/`, `cd ../${c}`);
      line(`cd: no such club: ${arg}`, "t-err");
    },
    echo: (arg) => line(arg),
  };

  const run = (raw) => {
    const text = raw.trim();
    if (!text) return;
    line(`$ ${text}`, "t-cmd");
    history.push(text);
    hi = history.length;
    const [name, ...rest] = text.split(/\s+/);
    const fn = cmds[name.toLowerCase()];
    if (fn) fn(rest.join(" "));
    else line(`command not found: ${name}. type help`, "t-err");
    while (out.childElementCount > 60) out.firstElementChild.remove();
    out.scrollTop = out.scrollHeight;
  };

  tform.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); input.value = ""; });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && hi > 0) { hi -= 1; input.value = history[hi]; e.preventDefault(); }
    if (e.key === "ArrowDown") { hi = Math.min(history.length, hi + 1); input.value = history[hi] || ""; e.preventDefault(); }
  });
  keys.addEventListener("click", (e) => { const b = e.target.closest("[data-cmd]"); if (b) run(b.dataset.cmd); });
  if (matchMedia("(pointer: fine)").matches) term.addEventListener("click", (e) => { if (!e.target.closest("a, button, input") && !getSelection().toString()) input.focus({ preventScroll: true }); });
})();

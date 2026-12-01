// Join: the "Which club are you?" quiz, its three matches and a picture to share, the recruitment
// board's Apply buttons, and the application (up to N clubs, sent on WhatsApp).
(() => {
  const still = document.documentElement.classList.contains("lite") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const go = (el) => el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });

  // ---------- the application ----------
  const form = document.querySelector("[data-join]");
  const max = Number(form.dataset.max);
  const boxes = [...form.querySelectorAll("[name=club]")];
  const note = form.querySelector("[data-pick-note]");
  const sync = () => {
    const n = boxes.filter((b) => b.checked).length;
    boxes.forEach((b) => { if (!b.closest(".shut")) b.disabled = !b.checked && n >= max; });
    note.textContent = n >= max ? `That's ${max}. Untick one to pick another.` : "";
    document.querySelectorAll("[data-pick]").forEach((p) => {
      const on = boxes.find((b) => b.dataset.slug === p.dataset.pick)?.checked;
      p.setAttribute("aria-pressed", String(!!on));
      p.textContent = on ? "Picked ✓" : "Pick";
    });
  };
  const pick = (slug, on = true) => {
    const b = boxes.find((x) => x.dataset.slug === slug);
    if (!b || b.closest(".shut")) return false;
    if (on && !b.checked && boxes.filter((x) => x.checked).length >= max) {
      note.textContent = `You can apply to ${max}. Untick one first.`;
      return false;
    }
    b.checked = on;
    sync();
    return true;
  };
  boxes.forEach((b) => b.addEventListener("change", sync));
  const want = new URLSearchParams(location.search).get("club");
  if (want) pick(want);
  sync();
  document.querySelectorAll("[data-apply]").forEach((btn) => btn.addEventListener("click", () => {
    pick(btn.dataset.apply);
    go(document.getElementById("apply"));
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), still ? 0 : 500);
  }));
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
      `Clubs: ${picked.join(", ")}`, f.why.value.trim() && `Why: ${f.why.value.trim()}`,
      f.quiz.value && `Quiz matches: ${f.quiz.value}`].filter((l, i) => l || i === 1).join("\n");
    window.MCSWa.send(form, {
      text, number: form.dataset.wa,
      title: "Almost done: press Send in WhatsApp",
      note: `WhatsApp has your application written out, reference ${ref}. Press Send, and the captains of ${picked.join(" and ")} will get back to you.`,
    });
  });

  // ---------- the quiz ----------
  const dataEl = document.getElementById("quiz-data");
  if (!dataEl) return;
  const D = JSON.parse(dataEl.textContent);
  const Q = D.questions;
  const quiz = document.querySelector("[data-quiz]");
  quiz.hidden = false;
  const elN = quiz.querySelector("[data-quiz-n]");
  const elQ = quiz.querySelector("[data-quiz-q]");
  const elAs = quiz.querySelector("[data-quiz-as]");
  const back = quiz.querySelector("[data-quiz-back]");
  const skip = quiz.querySelector("[data-quiz-skip]");
  const dots = [...quiz.querySelectorAll(".quiz-dots i")];
  const picks = new Array(Q.length).fill(null);
  let at = 0;

  const show = (focus) => {
    const q = Q[at];
    elN.textContent = `Question ${at + 1} of ${Q.length}`;
    elQ.textContent = q.q;
    elAs.textContent = "";
    q.answers.forEach((a, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "quiz-a";
      b.textContent = a.a;
      b.setAttribute("aria-pressed", String(picks[at] === i));
      b.addEventListener("click", () => answer(i));
      elAs.appendChild(b);
    });
    dots.forEach((d, i) => { d.className = i < at ? "done" : i === at ? "now" : ""; });
    back.hidden = at === 0;
    skip.textContent = at === Q.length - 1 ? "Skip and see my matches" : "Skip this one";
    if (focus) elQ.focus({ preventScroll: true });
  };
  const next = () => {
    if (at < Q.length - 1) { at += 1; show(true); return; }
    if (picks.every((p) => p === null)) {
      elN.textContent = "Answer at least one question to get your matches.";
      return;
    }
    finish();
  };
  const answer = (i) => {
    picks[at] = i;
    elAs.querySelectorAll(".quiz-a").forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    setTimeout(next, still ? 0 : 220);
  };
  back.addEventListener("click", () => { if (at > 0) { at -= 1; show(true); } });
  skip.addEventListener("click", () => { picks[at] = null; next(); });

  // ---------- matches ----------
  const clubs = Object.fromEntries(D.clubs.map((c, i) => [c.slug, { ...c, order: i }]));
  const ROOMS = {
    "blueprint": ["#1F4FA0", "#FFFFFF", "#FFFFFF"], "terminal": ["#0E110E", "#7CF08A", "#7CF08A"], "night-sky": ["#0A1030", "#E8ECFA", "#FFE28C"],
    "ledger": ["#F2F5EC", "#173B24", "#2E7347"], "dance-floor": ["#120A1C", "#FFFFFF", "#FF38AA"], "vinyl": ["#F06A2B", "#1A1612", "#1A1612"],
    "curtains": ["#7A0F1B", "#FFE9C9", "#E6C27A"], "paint": ["#FBF5E6", "#1A1612", "#C2361F"], "film": ["#111111", "#FFFFFF", "#FF4D3D"],
    "book": ["#FBF5E6", "#2A2118", "#B4432A"], "kraft-leaves": ["#CDB48F", "#173B24", "#2E7347"], "lighthouse": ["#0D2A36", "#FFF3C9", "#FFE28C"],
    "podium": ["#172241", "#F4ECDD", "#E6C27A"], "plain": ["#F4ECDD", "#1A1612", "#C2361F"],
  };
  const matches = document.querySelector("[data-matches]");
  const list = matches.querySelector("[data-match-list]");
  const status = { open: "Recruiting", auditions: "Auditions", full: "Full this term", closed: "Not recruiting" };

  function finish() {
    const score = {};
    picks.forEach((p, qi) => {
      if (p === null) return;
      Object.entries(Q[qi].answers[p].clubs).forEach(([slug, w]) => { score[slug] = (score[slug] || 0) + w; });
    });
    const top = Object.keys(score).sort((a, b) => score[b] - score[a] || clubs[a].order - clubs[b].order).slice(0, 3);
    // Fewer than three? Fill up with recruiting clubs, nearest first (they sit next to each other in council order).
    const taking = (s) => ["open", "auditions"].includes(clubs[s].status);
    const rest = D.clubs.map((c) => c.slug).filter((s) => !top.includes(s) && taking(s))
      .sort((a, b) => Math.abs(clubs[a].order - clubs[top[0]].order) - Math.abs(clubs[b].order - clubs[top[0]].order));
    while (top.length < 3 && rest.length) top.push(rest.shift());
    list.textContent = "";
    top.forEach((slug, i) => {
      const c = clubs[slug];
      const li = document.createElement("li");
      li.className = "match";
      li.innerHTML = `<span class="cover cv-${c.room} match-cover" aria-hidden="true"></span><span class="match-rank">${i + 1}</span>
        <div class="match-body"><a class="match-name"></a><span class="match-short"></span><span class="mono match-meets"></span>
        <span class="status ${c.status}">${status[c.status]}</span></div><div class="match-act"></div>`;
      const a = li.querySelector(".match-name");
      a.href = c.url;
      a.textContent = c.name;
      li.querySelector(".match-short").textContent = c.short;
      li.querySelector(".match-meets").textContent = [c.meets, c.who].filter(Boolean).join(" · ");
      const act = li.querySelector(".match-act");
      if (c.status === "open" || c.status === "auditions") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mk";
        b.dataset.pick = slug;
        b.addEventListener("click", () => pick(slug, b.getAttribute("aria-pressed") !== "true"));
        act.appendChild(b);
      } else {
        const n = document.createElement("a");
        n.className = "mk paper-btn";
        n.href = `${c.url}#join`;
        n.textContent = "Notify me";
        act.appendChild(n);
      }
      list.appendChild(li);
    });
    form.elements.quiz.value = top.map((s) => clubs[s].name).join(", ");
    const firstTaking = top.find((s) => ["open", "auditions"].includes(clubs[s].status));
    if (firstTaking && !boxes.some((b) => b.checked)) pick(firstTaking);
    sync();
    matches.hidden = false;
    elN.textContent = "All done";
    elQ.textContent = `You got ${clubs[top[0]].name}. Your matches are below.`;
    elAs.textContent = "";
    dots.forEach((d) => { d.className = "done"; });
    skip.hidden = true;
    back.hidden = true;
    drawCard(clubs[top[0]]);
    go(matches);
  }

  // ---------- the picture to share ----------
  const canvas = matches.querySelector("[data-share-canvas]");
  const line = matches.querySelector("[data-share-line]");
  const save = matches.querySelector("[data-save]");
  let shareText = "";
  let blob = null;

  async function drawCard(c) {
    const [bg, fg, acc] = ROOMS[c.room] || ROOMS.plain;
    shareText = `I got ${c.name} on the MCS Gymkhana club quiz. Which club are you? ${D.url}`;
    line.textContent = `You're ${c.name}.`;
    try { await Promise.all(['800 150px "Anek Devanagari"', '600 34px "Gym Mono"', '700 70px "Gym Hand"'].map((f) => document.fonts.load(f))); } catch (_) { /* draw anyway */ }
    const x = canvas.getContext("2d");
    const W = 1080;
    x.fillStyle = bg;
    x.fillRect(0, 0, W, W);
    x.globalAlpha = 0.18;
    x.strokeStyle = fg;
    x.fillStyle = fg;
    if (c.room === "blueprint" || c.room === "ledger") {
      for (let i = 0; i <= W; i += c.room === "ledger" ? 54 : 60) {
        x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke();
        if (c.room === "blueprint") { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, W); x.stroke(); }
      }
    } else if (c.room === "night-sky" || c.room === "film" || c.room === "dance-floor") {
      let s = 7;
      for (let i = 0; i < 160; i++) { s = (s * 9301 + 49297) % 233280; const px = (s / 233280) * W; s = (s * 9301 + 49297) % 233280; x.fillRect(px, (s / 233280) * W, 3, 3); }
    } else if (c.room === "curtains") {
      for (let i = 0; i < W; i += 56) x.fillRect(i, 0, 28, W);
    }
    x.globalAlpha = 1;
    x.fillStyle = acc;
    x.beginPath(); x.arc(W - 150, 170, 90, 0, Math.PI * 2); x.fill();
    x.fillStyle = fg;
    x.font = '600 34px "Gym Mono", monospace';
    x.fillText("MCS GYMKHANA · CLUB QUIZ", 80, 120);
    x.font = '700 70px "Gym Hand", cursive';
    x.fillText("Which club are you?", 80, 430);
    let size = 190;
    x.font = `800 ${size}px "Anek Devanagari", sans-serif`;
    while (x.measureText(c.name).width > W - 160 && size > 80) { size -= 10; x.font = `800 ${size}px "Anek Devanagari", sans-serif`; }
    x.fillText(c.name, 76, 430 + size * 0.95);
    x.font = '500 38px "Anek Devanagari", sans-serif';
    x.fillText(c.short.length > 46 ? c.short.slice(0, 45) + "…" : c.short, 80, 430 + size * 0.95 + 80);
    x.fillStyle = acc;
    x.fillRect(80, W - 170, 120, 8);
    x.fillStyle = fg;
    x.font = '600 32px "Gym Mono", monospace';
    x.fillText(D.url.replace(/^https:\/\//, ""), 80, W - 100);
    canvas.toBlob((b) => {
      blob = b;
      if (save.href.startsWith("blob:")) URL.revokeObjectURL(save.href);
      save.href = URL.createObjectURL(b);
    }, "image/png");
  }

  matches.querySelector("[data-share]").addEventListener("click", async () => {
    const file = blob && new File([blob], "my-mcs-club.png", { type: "image/png" });
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: shareText }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener");
  });
  matches.querySelector("[data-retake]").addEventListener("click", () => {
    picks.fill(null);
    at = 0;
    skip.hidden = false;
    show(false);
    go(document.getElementById("quiz"));
  });

  const first = Number(new URLSearchParams(location.search).get("a"));
  show(false);
  if (Number.isInteger(first) && first > 0 && first <= Q[0].answers.length) answer(first - 1);
})();

// Kids Zone play corner: colour a buta, say the letters, and the sticker book.
(() => {
  const KEY = "mcs-kz-stickers";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const give = (id) => { const s = new Set(load()); s.add(id); try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch {} paint(); };
  const paint = () => {
    const got = new Set(load());
    document.querySelectorAll(".sticker").forEach((el) => el.classList.toggle("got", got.has(el.dataset.slot)));
    const note = document.querySelector("[data-sticker-note]");
    if (note) note.textContent = got.size >= 6 ? "You found them all! Show a grown-up." : "Find Patang hiding on other pages to collect a new sticker.";
  };
  give("kite");

  // Colour a buta
  const buta = document.querySelector("[data-buta]");
  if (buta) {
    let colour = buta.querySelector(".swatch").dataset.colour;
    buta.querySelectorAll(".swatch").forEach((sw) => sw.addEventListener("click", () => {
      colour = sw.dataset.colour;
      buta.querySelectorAll(".swatch").forEach((o) => o.setAttribute("aria-checked", String(o === sw)));
    }));
    buta.querySelectorAll("[data-petal]").forEach((p) => {
      const fill = () => { p.setAttribute("fill", colour); give("sun"); };
      p.addEventListener("click", fill);
      p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fill(); } });
    });
    buta.querySelector("[data-print-buta]").addEventListener("click", () => {
      const board = buta.querySelector(".game-board");
      board.classList.add("printing");
      window.print();
      board.classList.remove("printing");
    });
  }

  // Say it with me: a teacher's recording when there is one, the phone's own voice until then
  document.querySelectorAll(".letter").forEach((btn) => btn.addEventListener("click", () => {
    btn.classList.add("saying");
    setTimeout(() => btn.classList.remove("saying"), 300);
    give("cloud");
    if (btn.dataset.audio) { new Audio(btn.dataset.audio).play().catch(() => {}); return; }
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(btn.dataset.say);
    u.lang = btn.dataset.lang;
    u.rate = 0.8;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(btn.dataset.lang.slice(0, 2)));
    if (voice) u.voice = voice;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }));

  paint();
})();

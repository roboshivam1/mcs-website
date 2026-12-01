// Every form on the site ends in WhatsApp. The browser writes the message (with a short reference the
// office can quote back), opens a chat with the school's number, and the parent presses Send.
// Nothing is stored anywhere and there is no server to run.
window.MCSWa = (() => {
  const SCHOOL = document.querySelector("meta[name=wa-number]")?.content;

  // ADM-0112-K7Q: form, day and month, three letters that don't get misread (no 0/O, 1/I).
  function ref(prefix) {
    const d = new Date();
    const dm = String(d.getDate()).padStart(2, "0") + String(d.getMonth() + 1).padStart(2, "0");
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const tail = Array.from({ length: 3 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
    return `${prefix}-${dm}-${tail}`;
  }

  function link(text, number) {
    return `https://wa.me/${number || SCHOOL}?text=${encodeURIComponent(text)}`;
  }

  // Opens the chat, then swaps the form for a card that says what to do next, with a link in case
  // the phone blocked WhatsApp from opening.
  function send(form, { text, number, title, note }) {
    const url = link(text, number);
    window.open(url, "_blank", "noopener");
    const card = document.createElement("div");
    card.className = form.closest(".gym") ? "gform wa-done" : "success wa-done";
    card.setAttribute("role", "status");
    card.tabIndex = -1;
    card.innerHTML = '<div class="success-h"></div><p></p><p class="wa-again"><a class="cta cta-wa" target="_blank" rel="noopener"><span class="wa-icon" aria-hidden="true"></span>Open WhatsApp again</a></p>';
    card.querySelector(".success-h").textContent = title;
    card.querySelector("p").textContent = note;
    card.querySelector("a").href = url;
    form.replaceWith(card);
    card.focus();
  }

  return { ref, link, send };
})();

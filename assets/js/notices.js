// Notice board: filter by class, by type, and by words, without reloading. Without JavaScript every
// notice simply shows. ?for=primary in the address opens the board on that class (links from Home).
(() => {
  const board = document.querySelector("[data-board]");
  if (!board) return;
  const items = [...board.querySelectorAll("[data-item]")];
  const months = [...board.querySelectorAll("[data-month]")];
  const q = board.querySelector("[data-q]");
  const empty = board.querySelector("[data-empty]");
  const more = board.querySelector("[data-more]");
  const LIMIT = 12;
  const state = { for: new URLSearchParams(location.search).get("for") || "", type: "", q: "", all: false };

  const press = (buttons, on) => buttons.forEach((b) => {
    const yes = b === on;
    b.setAttribute("aria-pressed", String(yes));
    b.classList.toggle("chip-on", yes && b.classList.contains("chip"));
  });

  const render = () => {
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    const filtering = state.for || state.type || words.length;
    let shown = 0;
    items.forEach((el) => {
      const ok = (!state.for || el.dataset.groups.split(" ").includes(state.for))
        && (!state.type || el.dataset.type === state.type)
        && words.every((w) => el.dataset.text.includes(w));
      const visible = ok && (filtering || state.all || shown < LIMIT);
      if (ok) shown++;
      el.hidden = !visible;
    });
    months.forEach((m) => { m.hidden = ![...m.querySelectorAll("[data-item]")].some((el) => !el.hidden); });
    empty.hidden = shown > 0;
    more.hidden = filtering || state.all || shown <= LIMIT;
    const url = new URL(location.href);
    state.for ? url.searchParams.set("for", state.for) : url.searchParams.delete("for");
    history.replaceState(null, "", url);
  };

  const forBtns = [...board.querySelectorAll("[data-for]")];
  const typeBtns = [...board.querySelectorAll("[data-type]")].filter((b) => b.tagName === "BUTTON");
  forBtns.forEach((b) => b.addEventListener("click", () => { state.for = b.dataset.for; press(forBtns, b); render(); }));
  typeBtns.forEach((b) => b.addEventListener("click", () => { state.type = b.dataset.type; press(typeBtns, b); render(); }));
  q.addEventListener("input", () => { state.q = q.value; render(); });
  more.addEventListener("click", () => { state.all = true; render(); });
  board.querySelector("[data-reset]").addEventListener("click", () => {
    Object.assign(state, { for: "", type: "", q: "" });
    q.value = "";
    press(forBtns, forBtns[0]);
    press(typeBtns, typeBtns[0]);
    render();
  });
  press(forBtns, forBtns.find((b) => b.dataset.for === state.for) || forBtns[0]);
  render();
})();

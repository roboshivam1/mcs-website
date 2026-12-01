(function () {
  /* Runs before the page paints. Lite mode: chosen in the footer, or automatic on data-saver, 2G,
     very low-memory phones and "reduce motion". The intro: every time the home page loads. */
  var d = document.documentElement, lite = false, saved = null;
  try { saved = localStorage.getItem("mcs-lite"); } catch (e) {}
  var c = navigator.connection || {};
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  lite = saved ? saved === "1" : Boolean(c.saveData || /2g/.test(c.effectiveType || "") || (navigator.deviceMemory && navigator.deviceMemory < 2));
  d.classList.add("js");
  if (lite || still) d.classList.add("lite");
  if (!lite && !still && location.pathname === "/") d.classList.add("intro-on");
  /* The Gymkhana's own intro: the slot machine, on every load of its home page (not when a link
     points somewhere on the page, like /gymkhana/#join). */
  if (!lite && !still && location.pathname === "/gymkhana/" && !location.hash) d.classList.add("gintro-on");
  var skip = function (e) { if (d.classList.contains("lite") && e.viewTransition) e.viewTransition.skipTransition(); };
  window.addEventListener("pagereveal", skip);
  window.addEventListener("pageswap", skip);
})();
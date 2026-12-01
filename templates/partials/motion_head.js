(function () {
  /* Runs before the page paints. Lite mode: chosen in the footer, or automatic on data-saver, 2G,
     very low-memory phones and "reduce motion". The intro: once per visit, only when the visit
     starts on the home page. */
  var d = document.documentElement, lite = false, saved = null;
  try { saved = localStorage.getItem("mcs-lite"); } catch (e) {}
  var c = navigator.connection || {};
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  lite = saved ? saved === "1" : Boolean(c.saveData || /2g/.test(c.effectiveType || "") || (navigator.deviceMemory && navigator.deviceMemory < 2));
  d.classList.add("js");
  if (lite || still) d.classList.add("lite");
  if (!lite && !still && location.pathname === "/") {
    try { if (!sessionStorage.getItem("mcs-intro")) { d.classList.add("intro-on"); sessionStorage.setItem("mcs-intro", "1"); } } catch (e) {}
  }
  var skip = function (e) { if (d.classList.contains("lite") && e.viewTransition) e.viewTransition.skipTransition(); };
  window.addEventListener("pagereveal", skip);
  window.addEventListener("pageswap", skip);
})();
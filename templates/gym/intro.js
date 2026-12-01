function MCSSlot(D) {
  var d = document.documentElement, box = document.querySelector(".gintro");
  if (!box || !d.classList.contains("gintro-on") || !box.animate) { if (box) box.remove(); d.classList.remove("gintro-on"); return; }
  var rooms = D.rooms, pick = rooms[Math.floor(Math.random() * rooms.length)];
  var H = window.innerHeight, done = false, timers = [], anims = [];
  var lengths = [11, 14, 17], stops = [880, 1120, 1360], start = 160;
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var panel = function (r) {
    var size = "min(230px, " + (128 / Math.max(r.name.length, 4)).toFixed(2) + "vw)";
    return '<div class="sp sr-' + r.room + '" style="height:' + H + 'px;--ns:' + size + '"><div class="sp-in cv-' + r.room + '">' +
      '<span class="sp-k">ROOM ' + two(r.n) + ' / ' + D.total + ' · ' + esc(r.council) + '</span>' +
      '<b class="sp-n">' + esc(r.name) + '</b><span class="sp-t">' + esc(r.line) + '</span></div></div>';
  };
  // Each reel gets its own shuffle of rooms, ending on the same pick: they only line up at the end.
  var strips = box.querySelectorAll(".gi-strip");
  for (var i = 0; i < 3; i++) {
    var html = "", last = null;
    for (var j = 0; j < lengths[i]; j++) {
      var r;
      do { r = rooms[Math.floor(Math.random() * rooms.length)]; } while (r === last || (j === lengths[i] - 1 && r === pick));
      html += panel(r); last = r;
    }
    strips[i].innerHTML = html + panel(pick);
  }
  var finish = function () {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    d.classList.remove("gintro-on");
    box.remove();
    var note = document.querySelector("[data-spin]");
    if (note && !note.dataset.shown) show(note, false);
  };
  var show = function (note, bounce) {
    note.dataset.shown = "1";
    note.href = pick.url;
    note.querySelector("[data-spin-name]").textContent = pick.name;
    note.querySelector("[data-spin-swatch]").className = "room-swatch rs-" + pick.room;
    note.hidden = false;
    note.style.visibility = "";
    if (bounce) note.animate([{ transform: "rotate(-4deg) scale(1.25)" }, { transform: "rotate(-4deg) scale(.94)", offset: .6 }, { transform: "rotate(-4deg) scale(1)" }], { duration: 380, easing: "ease-out" });
  };
  ["pointerdown", "keydown", "wheel", "touchmove"].forEach(function (ev) { window.addEventListener(ev, finish, { once: true, passive: true }); });
  box.classList.add("go");
  // the lever, then the reels, each stopping a beat after the last, with a little bounce
  for (var k = 0; k < 3; k++) (function (k) {
    var dist = lengths[k] * H;
    anims.push(strips[k].animate([
      { transform: "translateY(0)" },
      { transform: "translateY(" + (-dist - H * 0.06) + "px)", offset: 0.9 },
      { transform: "translateY(" + (-dist) + "px)" }
    ], { duration: stops[k], delay: start, easing: "cubic-bezier(.3,.05,.25,1)", fill: "forwards" }));
    timers.push(setTimeout(function () {
      box.querySelectorAll(".gi-reel")[k].classList.add("stopped");
      box.animate([{ transform: "translateY(0)" }, { transform: "translateY(" + (3 + k * 2) + "px)" }, { transform: "translateY(0)" }], { duration: 120 });
    }, start + stops[k]));
  })(k);
  var won = start + stops[2];
  timers.push(setTimeout(function () {
    box.classList.add("won");
    // a burst of tiny room swatches from the jackpot sticker
    var jack = box.querySelector(".gi-jack").getBoundingClientRect(), cx = jack.left + jack.width / 2, cy = jack.top + jack.height / 2;
    var cols = ["#1F4FA0", "#7CF08A", "#F7D774", "#FF38AA", "#F06A2B", "#8C1220", "#2F55A4", "#FF4D3D", "#B4432A", "#2E7347", "#FFE28C", "#E6C27A", "#38D6FF"];
    for (var c = 0; c < 26; c++) {
      var bit = document.createElement("i"), a = Math.random() * Math.PI * 2, dist = 120 + Math.random() * Math.min(window.innerWidth, H) * 0.45;
      bit.className = "gi-bit";
      bit.style.cssText = "left:" + cx + "px;top:" + cy + "px;background:" + cols[c % cols.length] + (c % 3 ? "" : ";border-radius:50%");
      box.appendChild(bit);
      bit.animate([{ transform: "translate(-50%,-50%) rotate(0) scale(.4)", opacity: 1 },
        { transform: "translate(calc(-50% + " + Math.cos(a) * dist + "px), calc(-50% + " + (Math.sin(a) * dist + 60) + "px)) rotate(" + (Math.random() * 720 - 360) + "deg) scale(1)", opacity: 0 }],
        { duration: 700 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" });
    }
  }, won));
  // then it all shrinks into the note on the board
  timers.push(setTimeout(function () {
    var note = document.querySelector("[data-spin]"), reels = box.querySelector(".gi-reels");
    box.classList.add("leaving");
    if (note) {
      note.hidden = false; note.style.visibility = "hidden";
      var r = note.getBoundingClientRect(), W = window.innerWidth;
      if (r.bottom < H && r.width) {
        var s = r.width / W;
        anims.push(reels.animate([{ transform: "none", borderRadius: "0" },
          { transform: "translate(" + r.left + "px," + r.top + "px) scale(" + s + ") rotate(-4deg)", borderRadius: (12 / s) + "px" }],
          { duration: 520, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" }));
        timers.push(setTimeout(function () { show(note, true); finish(); }, 520));
        return;
      }
    }
    anims.push(box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }));
    timers.push(setTimeout(finish, 300));
  }, won + 520));
}

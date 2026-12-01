// Cosmos: the sky over Jaipur tonight, worked out in the browser. Nobody has to update it.
// Positions use Paul Schlyter's method (stjarnhimlen.se/comp/ppcomp.html): good to a fraction of a
// degree, plenty for "is Jupiter up after dark, and where".
(() => {
  const LAT = 26.9124, LON = 75.7873;          // Jaipur
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const rev = (x) => x - Math.floor(x / 360) * 360;
  const sind = (x) => Math.sin(x * rad), cosd = (x) => Math.cos(x * rad);
  const atan2d = (y, x) => Math.atan2(y, x) * deg;

  // Days since 2000 Jan 0.0 UT, from a JS Date.
  const dayNumber = (t) => t.getTime() / 86400000 + 2440587.5 - 2451543.5;

  const PLANETS = {
    Mercury: (d) => [48.3313 + 3.24587e-5 * d, 7.0047 + 5.0e-8 * d, 29.1241 + 1.01444e-5 * d, 0.387098, 0.205635 + 5.59e-10 * d, 168.6562 + 4.0923344368 * d],
    Venus: (d) => [76.6799 + 2.4659e-5 * d, 3.3946 + 2.75e-8 * d, 54.891 + 1.38374e-5 * d, 0.72333, 0.006773 - 1.302e-9 * d, 48.0052 + 1.6021302244 * d],
    Mars: (d) => [49.5574 + 2.11081e-5 * d, 1.8497 - 1.78e-8 * d, 286.5016 + 2.92961e-5 * d, 1.523688, 0.093405 + 2.516e-9 * d, 18.6021 + 0.5240207766 * d],
    Jupiter: (d) => [100.4542 + 2.76854e-5 * d, 1.303 - 1.557e-7 * d, 273.8777 + 1.64505e-5 * d, 5.20256, 0.048498 + 4.469e-9 * d, 19.895 + 0.0830853001 * d],
    Saturn: (d) => [113.6634 + 2.3898e-5 * d, 2.4886 - 1.081e-7 * d, 339.3939 + 2.97661e-5 * d, 9.55475, 0.055546 - 9.499e-9 * d, 316.967 + 0.0334442282 * d],
  };

  function kepler(M, e) {
    let E = M + e * deg * sind(M) * (1 + e * cosd(M));
    for (let i = 0; i < 8; i++) E = E - (E - e * deg * sind(E) - M) / (1 - e * cosd(E));
    return E;
  }
  function orbit([N, i, w, a, e, M]) {
    const E = kepler(rev(M), e);
    const xv = a * (cosd(E) - e), yv = a * Math.sqrt(1 - e * e) * sind(E);
    const v = atan2d(yv, xv), r = Math.hypot(xv, yv);
    return [r * (cosd(N) * cosd(v + w) - sind(N) * sind(v + w) * cosd(i)),
      r * (sind(N) * cosd(v + w) + cosd(N) * sind(v + w) * cosd(i)),
      r * sind(v + w) * sind(i)];
  }
  function sun(d) {
    const w = 282.9404 + 4.70935e-5 * d, e = 0.016709 - 1.151e-9 * d, M = rev(356.047 + 0.9856002585 * d);
    const E = kepler(M, e);
    const xv = cosd(E) - e, yv = Math.sqrt(1 - e * e) * sind(E);
    const lon = rev(atan2d(yv, xv) + w), r = Math.hypot(xv, yv);
    return { lon, r, x: r * cosd(lon), y: r * sind(lon), L: rev(M + w) };
  }
  function moonLon(d, s) {
    const N = 125.1228 - 0.0529538083 * d, w = 318.0634 + 0.1643573223 * d, M = rev(115.3654 + 13.0649929509 * d);
    const [x, y, z] = orbit([N, 5.1454, w, 60.2666, 0.0549, M]);
    let lon = atan2d(y, x), lat = atan2d(z, Math.hypot(x, y));
    const Ms = rev(356.047 + 0.9856002585 * d), Lm = rev(N + w + M), D = Lm - s.L, F = Lm - N;
    lon += -1.274 * sind(M - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms) - 0.059 * sind(2 * M - 2 * D)
      - 0.057 * sind(M - 2 * D + Ms) + 0.053 * sind(M + 2 * D) + 0.046 * sind(2 * D - Ms) + 0.041 * sind(M - Ms)
      - 0.035 * sind(D) - 0.031 * sind(M + Ms) - 0.015 * sind(2 * F - 2 * D) + 0.011 * sind(M - 4 * D);
    lat += -0.173 * sind(F - 2 * D) - 0.055 * sind(M - F - 2 * D) - 0.046 * sind(M + F - 2 * D) + 0.033 * sind(F + 2 * D) + 0.017 * sind(2 * M + F);
    return { lon: rev(lon), lat };
  }
  // Ecliptic longitude/latitude to altitude/azimuth over Jaipur at time t.
  function altAz(lon, lat, d, s, t) {
    const ecl = 23.4393 - 3.563e-7 * d;
    const xe = cosd(lon) * cosd(lat), y0 = sind(lon) * cosd(lat), z0 = sind(lat);
    const ye = y0 * cosd(ecl) - z0 * sind(ecl), ze = y0 * sind(ecl) + z0 * cosd(ecl);
    const ra = rev(atan2d(ye, xe)), dec = atan2d(ze, Math.hypot(xe, ye));
    const ut = t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600;
    const lst = rev(s.L + 180 + ut * 15 + LON);
    const ha = lst - ra;
    const x = cosd(ha) * cosd(dec), y = sind(ha) * cosd(dec), z = sind(dec);
    const xh = x * sind(LAT) - z * cosd(LAT), zh = x * cosd(LAT) + z * sind(LAT);
    return { alt: atan2d(zh, Math.hypot(xh, y)), az: rev(atan2d(y, xh) + 180) };
  }
  function bodies(t) {
    const d = dayNumber(t), s = sun(d);
    const out = { Sun: altAz(s.lon, 0, d, s, t) };
    const m = moonLon(d, s);
    out.Moon = altAz(m.lon, m.lat, d, s, t);
    out.Moon.alt -= 0.95 * cosd(out.Moon.alt);   // seen from Jaipur, not Earth's centre: the Moon sits a little lower
    const elong = rev(m.lon - s.lon);
    out.moonPhase = { elong, lit: (1 - cosd(elong)) / 2 };
    for (const [name, el] of Object.entries(PLANETS)) {
      const [xh, yh, zh] = orbit(el(d));
      const xg = xh + s.x, yg = yh + s.y, zg = zh;
      out[name] = altAz(atan2d(yg, xg), atan2d(zg, Math.hypot(xg, yg)), d, s, t);
    }
    return out;
  }
  // The minute the Sun crosses -0.833° (its edge on the horizon), searching between two times.
  function crossing(from, to, rising) {
    for (let t = from.getTime(); t <= to.getTime(); t += 60000) {
      const alt = bodies(new Date(t)).Sun.alt;
      if (rising ? alt > -0.833 : alt < -0.833) return new Date(t);
    }
    return null;
  }
  const istDay = (date) => {
    const p = new Date(date.getTime() + 5.5 * 3600000);
    return [p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate()];
  };
  const ist = (y, m, dd, h, min = 0) => new Date(Date.UTC(y, m, dd, h, min) - 5.5 * 3600000);
  const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
  const dir = (az) => COMPASS[Math.round(az / 45) % 8];
  const PHASES = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];

  function tonight(now = new Date()) {
    const [y, m, dd] = istDay(now);
    const sunset = crossing(ist(y, m, dd, 16), ist(y, m, dd, 20), false);
    const sunrise = crossing(ist(y, m, dd + 1, 5), ist(y, m, dd + 1, 8), true);
    const look = new Date(sunset.getTime() + 75 * 60000);     // an hour and a quarter after sunset
    const b = bodies(look);
    const phase = b.moonPhase;
    const up = ["Venus", "Jupiter", "Mars", "Saturn", "Mercury"].filter((p) => b[p].alt > 8).map((p) => ({ name: p, dir: dir(b[p].az), alt: Math.round(b[p].alt) }));
    return {
      sunset, sunrise, look,
      moon: { name: PHASES[Math.round(phase.elong / 45) % 8], lit: Math.round(phase.lit * 100), up: b.Moon.alt > 0, dir: dir(b.Moon.az), waxing: phase.elong < 180 },
      planets: up,
    };
  }
  window.MCSSky = { bodies, tonight, crossing, ist };

  // ---------- on the page ----------
  if (typeof document === "undefined") return;
  const t12 = (t) => t.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).replace(" ", " ");
  document.querySelectorAll("[data-sky]").forEach((el) => {
    const n = tonight();
    const list = (xs) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
    const planets = n.planets.length ? `After dark: ${list(n.planets.map((p) => `${p.name} in the ${p.dir}`))}.` : "No bright planets up after dark tonight.";
    const moon = n.moon.lit < 3 ? "New moon: a dark night, good for stars." : `${n.moon.name}, ${n.moon.lit}% lit${n.moon.up ? `, in the ${n.moon.dir}` : ", not up yet after dark"}.`;
    el.querySelector("[data-sky-moon]").textContent = moon;
    el.querySelector("[data-sky-planets]").textContent = planets;
    el.querySelector("[data-sky-sun]").textContent = `Sunset ${t12(n.sunset)} · sunrise ${t12(n.sunrise)}`;
    const disc = el.querySelector("[data-sky-disc]");
    if (disc) {
      // shade the moon picture: lit fraction and which side
      disc.style.setProperty("--lit", n.moon.lit / 100);
      disc.classList.toggle("waning", !n.moon.waxing);
    }
    el.hidden = false;
  });
})();

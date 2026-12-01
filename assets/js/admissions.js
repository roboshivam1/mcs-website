// Admissions: the enquiry and the visit booking. Both open WhatsApp with the details written out
// (wa.js); the parent presses Send and it reaches the admissions desk.
(() => {
  const KZ = ["Toddler", "Nursery", "KG", "Prep"];
  const rules = {
    "enq-parent": (v) => v.trim().length > 1 || "Enter your name",
    "enq-mobile": (v) => !v.trim() || /^[6-9]\d{9}$/.test(v.replace(/\D/g, "").slice(-10)) || "Enter all 10 digits of the phone number",
    "enq-child": (v) => v.trim().length > 0 || "Enter your child's name",
    "enq-email": (v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || "Check the email address",
    "visit-parent": (v) => v.trim().length > 1 || "Enter your name",
  };
  const showError = (input, msg) => {
    const field = input.closest(".field");
    field.classList.toggle("is-invalid", Boolean(msg));
    let err = field.querySelector(".field-error");
    if (msg) {
      if (!err) { err = document.createElement("span"); err.className = "field-error"; err.id = input.id + "-err"; field.append(err); }
      err.textContent = msg;
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", err.id);
    } else if (err) { err.remove(); input.removeAttribute("aria-invalid"); }
  };
  const check = (input) => { const r = rules[input.id]?.(input.value); showError(input, r === true ? "" : r); return r === true; };

  const form = document.querySelector("[data-enquiry]");
  if (form) {
    const ids = ["enq-parent", "enq-mobile", "enq-child", "enq-email"];
    ids.forEach((id) => form[id].addEventListener("blur", () => check(form[id])));
    const branch = form.querySelector("[name=enq-branch]").closest("fieldset");
    const toggleBranch = () => { branch.hidden = !KZ.includes(form["enq-class"].value); };
    form["enq-class"].addEventListener("change", toggleBranch);
    toggleBranch();

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const bad = ids.filter((id) => !check(form[id]));
      if (bad.length) { form[bad[0]].focus(); return; }
      const v = (id) => form[id].value.trim();
      const klass = v("enq-class");
      const ref = window.MCSWa.ref("ADM");
      const lines = [
        `*Admissions enquiry* · ${ref}`,
        "",
        `Parent: ${v("enq-parent")}`,
        `Child: ${v("enq-child")}, for ${klass}` + (KZ.includes(klass) ? ` (Kids Zone, ${form.querySelector("[name=enq-branch]:checked").value})` : ""),
        v("enq-mobile") && `Call back on: +91 ${v("enq-mobile").replace(/\D/g, "").slice(-10)}`,
        v("enq-email") && `Email: ${v("enq-email")}`,
        v("enq-note") && `Note: ${v("enq-note")}`,
      ].filter((l, i) => l || i === 1);
      window.MCSWa.send(form, {
        text: lines.join("\n"),
        title: "Almost done: press Send in WhatsApp",
        note: `WhatsApp has your enquiry written out, reference ${ref}. Press Send and the admissions desk replies within a working day.`,
      });
    });
  }

  const visit = document.querySelector("[data-visit]");
  if (visit) {
    const label = visit.querySelector("[data-visit-label]");
    const pick = () => {
      const day = visit.querySelector("[name=visit-day]:checked")?.value;
      const time = visit.querySelector("[name=visit-time]:checked")?.value;
      label.textContent = day && time ? `Book ${day}, ${time}` : "Book this visit";
      return day && time ? { day, time } : null;
    };
    visit.addEventListener("change", pick);
    pick();
    visit.addEventListener("submit", (e) => {
      e.preventDefault();
      const p = pick();
      const name = visit.querySelector("#visit-parent");
      if (!p || !check(name)) { if (p) name.focus(); return; }
      const ref = window.MCSWa.ref("VIS");
      window.MCSWa.send(visit, {
        text: [`*Campus visit* · ${ref}`, "", `${name.value.trim()} would like to visit on ${p.day} at ${p.time}.`].join("\n"),
        title: "Almost done: press Send in WhatsApp",
        note: `WhatsApp has your visit request for ${p.day} at ${p.time} written out, reference ${ref}. Press Send and the admissions desk will confirm the slot.`,
      });
    });
  }
})();

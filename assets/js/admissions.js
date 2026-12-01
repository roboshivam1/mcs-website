// Admissions: the enquiry and the visit booking. Until the forms API (build step 6) is live, both open
// WhatsApp to the school's number with the details already typed, so nothing a parent fills in is lost.
(() => {
  const NUMBER = document.querySelector("meta[name=wa-number]")?.content;
  const open = (text) => window.open(`https://wa.me/${NUMBER}?text=${encodeURIComponent(text)}`, "_blank");

  const form = document.querySelector("[data-enquiry]");
  if (form) {
    const rules = {
      "enq-parent": (v) => v.trim().length > 1 || "Enter your name",
      "enq-mobile": (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, "").slice(-10)) && v.replace(/\D/g, "").length >= 10 || "Enter all 10 digits of the mobile number",
      "enq-child": (v) => v.trim().length > 0 || "Enter your child's name",
      "enq-email": (v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || "Check the email address",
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
    Object.keys(rules).forEach((id) => form[id].addEventListener("blur", () => check(form[id])));
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const bad = Object.keys(rules).filter((id) => !check(form[id]));
      if (bad.length) { form[bad[0]].focus(); return; }
      const v = (id) => form[id].value.trim();
      const kz = ["Toddler", "Nursery", "KG", "Prep"].includes(v("enq-class"));
      const lines = [
        "Admissions enquiry",
        `Parent: ${v("enq-parent")}`,
        `Mobile: +91 ${v("enq-mobile")}`,
        `Child: ${v("enq-child")}, for ${v("enq-class")}` + (kz ? ` (${form.querySelector("[name=enq-branch]:checked").value})` : ""),
        v("enq-email") && `Email: ${v("enq-email")}`,
        v("enq-note") && `Note: ${v("enq-note")}`,
      ].filter(Boolean);
      open(lines.join("\n"));
    });
    const branch = form.querySelector("[name=enq-branch]").closest("fieldset");
    const toggleBranch = () => { branch.hidden = !["Toddler", "Nursery", "KG", "Prep"].includes(form["enq-class"].value); };
    form["enq-class"].addEventListener("change", toggleBranch);
    toggleBranch();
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
      if (p) open(`Hello, I'd like to book a campus visit on ${p.day} at ${p.time}.`);
    });
  }
})();

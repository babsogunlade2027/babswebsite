(function () {
  "use strict";

  function connectForm(formId, endpoint, statusId) {
    var form = document.getElementById(formId);
    var status = document.getElementById(statusId);
    if (!form || !status) return;

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;

      var button = form.querySelector('button[type="submit"]');
      var payload = Object.fromEntries(new FormData(form));
      payload.consentContact = form.elements.consentContact.checked;
      if (button) button.disabled = true;
      status.textContent = "Submitting your information…";
      status.className = "notice";

      try {
        var response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload)
        });
        var result = await response.json();
        if (!response.ok || !result.ok) {
          throw new Error(result.error || "Your information could not be submitted. Please try again.");
        }
        status.textContent = result.message || "Thank you. Your information has been received.";
        form.reset();
      } catch (error) {
        status.textContent = error.message || "Your information could not be submitted. Please try again.";
      } finally {
        if (button) button.disabled = false;
      }
    });
  }

  connectForm("contact-form", "/api/public/constituency-contact", "contact-result");
  connectForm("volunteer-form", "/api/public/volunteer", "volunteer-result");

  var eventList = document.getElementById("public-events");
  if (!eventList) return;

  fetch("/api/public/events", { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw new Error("Upcoming events unavailable");
      return response.json();
    })
    .then(function (data) {
      var items = Array.isArray(data.items) ? data.items : [];
      eventList.replaceChildren();
      if (!items.length) {
        eventList.textContent = "There are no upcoming public events listed at the moment.";
        return;
      }

      items.forEach(function (item) {
        var article = document.createElement("article");
        article.className = "event-item";
        var title = document.createElement("strong");
        title.textContent = item.title || "Public event";
        var detail = document.createElement("p");
        detail.className = "muted";
        detail.textContent = [
          item.starts_at && new Date(item.starts_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" }),
          item.venue,
          item.community
        ].filter(Boolean).join(" · ");
        article.append(title, detail);

        if (item.description) {
          var description = document.createElement("p");
          description.textContent = item.description;
          article.appendChild(description);
        }
        var registration = document.createElement("form");
        registration.className = "event-registration";
        registration.setAttribute("aria-label", "Register for " + (item.title || "this event"));
        registration.style.cssText = "margin-top:14px;padding:14px;border:1px solid #dbe3ec;border-radius:10px;background:#fff;display:grid;gap:10px";
        var registrationTitle = document.createElement("strong");
        registrationTitle.textContent = "Register to attend";
        registration.appendChild(registrationTitle);
        var fullName = document.createElement("input");
        fullName.name = "fullName"; fullName.required = true; fullName.maxLength = 120;
        fullName.autocomplete = "name"; fullName.placeholder = "Full name"; fullName.setAttribute("aria-label","Full name");
        var phone = document.createElement("input");
        phone.name = "phone"; phone.type = "tel"; phone.required = true; phone.maxLength = 40;
        phone.autocomplete = "tel"; phone.placeholder = "Phone number"; phone.setAttribute("aria-label","Phone number");
        var email = document.createElement("input");
        email.name = "email"; email.type = "email"; email.maxLength = 180;
        email.autocomplete = "email"; email.placeholder = "Email (optional)"; email.setAttribute("aria-label","Email (optional)");
        [fullName, phone, email].forEach(function (field) {
          field.style.cssText = "width:100%;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;min-height:44px";
          registration.appendChild(field);
        });
        var consentLabel = document.createElement("label");
        consentLabel.style.cssText = "display:flex;gap:9px;align-items:flex-start;font-size:13px";
        var consent = document.createElement("input");
        consent.type = "checkbox"; consent.required = true; consent.name = "consentContact";
        var consentText = document.createElement("span");
        consentText.textContent = "I agree to be contacted about this event registration.";
        consentLabel.append(consent, consentText);
        registration.appendChild(consentLabel);
        var submit = document.createElement("button");
        submit.type = "submit"; submit.textContent = "Register";
        submit.style.cssText = "justify-self:start;border:0;border-radius:8px;padding:11px 16px;background:#008751;color:#fff;font-weight:700;cursor:pointer";
        registration.appendChild(submit);
        var registrationStatus = document.createElement("p");
        registrationStatus.className = "muted";
        registrationStatus.setAttribute("role","status");
        registrationStatus.setAttribute("aria-live","polite");
        registration.appendChild(registrationStatus);
        registration.addEventListener("submit", async function (event) {
          event.preventDefault();
          if (!registration.reportValidity()) return;
          submit.disabled = true;
          registrationStatus.textContent = "Submitting registration…";
          try {
            var response = await fetch("/api/public/event-registration", {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                eventId: item.id,
                fullName: fullName.value,
                phone: phone.value,
                email: email.value,
                consentContact: consent.checked
              })
            });
            var result = await response.json();
            if (!response.ok || !result.ok) throw new Error(result.error || "Registration could not be completed.");
            registrationStatus.textContent = result.message || "Your registration has been received.";
            registration.reset();
            submit.textContent = "Registered";
            submit.disabled = true;
          } catch (error) {
            registrationStatus.textContent = error.message || "Registration could not be completed.";
            submit.disabled = false;
          }
        });
        article.appendChild(registration);
        eventList.appendChild(article);
      });
    })
    .catch(function () {
      eventList.textContent = "Upcoming events could not be loaded right now.";
    });
})();

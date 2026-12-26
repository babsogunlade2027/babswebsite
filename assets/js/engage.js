(function () {
  "use strict";

  function connectForm(formId, endpoint, statusId) {
    var form = document.getElementById(formId);
    var status = document.getElementById(statusId);
    if (!form || !status) return;

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;

      status.hidden = false;
      var button = form.querySelector('button[type="submit"]');
      var payload = Object.fromEntries(new FormData(form));
      if (payload.website) { status.textContent = "Thank you. Your information has been received."; form.reset(); return; }
      delete payload.website;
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
        eventList.textContent = "No upcoming events scheduled yet. Visit the News page for the latest public updates."; var newsLink=document.createElement("a"); newsLink.href="/press#news"; newsLink.textContent="Visit News"; eventList.appendChild(document.createTextNode(" ")); eventList.appendChild(newsLink);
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
        eventList.appendChild(article);
      });
    })
    .catch(function () {
      eventList.textContent = "No upcoming events scheduled yet. Visit the News page for the latest public updates."; var newsLink=document.createElement("a"); newsLink.href="/press#news"; newsLink.textContent="Visit News"; eventList.appendChild(document.createTextNode(" ")); eventList.appendChild(newsLink);
    });
})();

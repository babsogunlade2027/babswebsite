(function () {
  "use strict";

  var description = document.getElementById("home-broadcast-description");
  var state = document.getElementById("home-broadcast-state");
  var message = document.getElementById("home-broadcast-message");
  var player = document.getElementById("home-broadcast-player");

  if (state && message && player) {
    fetch("/api/public/broadcast", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Broadcast status unavailable");
        return response.json();
      })
      .then(function (data) {
        var item = data.item || {};
        if (description) {
          description.textContent = item.description || "Public programmes, community conversations and official updates.";
        }
        state.textContent = item.live ? "● LIVE NOW" : "OFFLINE";
        message.textContent = item.live
          ? "A live programme is now available. Watch the broadcast."
          : "No programme is streaming at present. Visit the schedule for the next broadcast or explore the archive.";

        if (!item.live) return;

        var frame = document.createElement("iframe");
        frame.title = "BABS Live broadcast";
        frame.allow = "accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;";
        frame.allowFullscreen = true;
        frame.loading = "lazy";
        frame.className = "w-full h-full border-0";
        frame.src = item.provider === "youtube"
          ? "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(item.youtubeVideoId) + "?rel=0"
          : "https://customer-" + String(item.customerSubdomain || "").replace(/[^a-z0-9-]/gi, "") +
            ".cloudflarestream.com/" + encodeURIComponent(item.playbackUid) + "/iframe";
        player.replaceChildren(frame);
        state.textContent = "BROADCAST AVAILABLE";
        message.textContent = "Watch the scheduled or live programme here.";
      })
      .catch(function () {
        state.textContent = "BABS LIVE";
        message.textContent = "Broadcast status is temporarily unavailable. Visit BABS Live for the next-broadcast schedule and archived programmes.";
      });
  }

  var eventTabs = document.getElementById("event-tabs");
  var eventPlayer = document.getElementById("event-player");
  var eventFallback = document.getElementById("event-fallback");
  if (eventTabs && eventPlayer && eventFallback) {
    eventTabs.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-event]");
      if (!button) return;

      eventTabs.querySelectorAll("button[data-event]").forEach(function (item) {
        item.setAttribute("aria-pressed", String(item === button));
      });

      eventPlayer.src = button.dataset.youtube
        ? "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(button.dataset.youtube)
        : "https://www.facebook.com/plugins/video.php?href=" +
          encodeURIComponent(button.dataset.event) + "&show_text=false";
      eventFallback.href = button.dataset.event;
      eventFallback.textContent = button.dataset.youtube ? "Watch on YouTube" : "Watch on Facebook";
    });
  }
})();

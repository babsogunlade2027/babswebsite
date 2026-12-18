(function () {
  "use strict";

  var state = document.getElementById("broadcast-state");
  var player = document.getElementById("broadcast-player");
  var title = document.getElementById("broadcast-title");
  var description = document.getElementById("broadcast-description");
  var year = document.querySelector("[data-year]");

  if (year) year.textContent = String(new Date().getFullYear());
  if (!state || !player || !title || !description) return;

  function showOffline(message) {
    state.textContent = "OFFLINE";
    player.replaceChildren();
    var status = document.createElement("p");
    status.className = "player-message";
    status.textContent = message;
    player.appendChild(status);
  }

  fetch("/api/public/broadcast", {
    headers: { Accept: "application/json" },
    cache: "no-store"
  })
    .then(function (response) {
      if (!response.ok) throw new Error("Broadcast status unavailable");
      return response.json();
    })
    .then(function (data) {
      var item = data.item || {};
      title.textContent = item.title || "BABS Live";
      description.textContent = item.description || "Broadcasts will appear here when the channel is live.";

      var source = item.provider === "youtube" && item.youtubeVideoId
        ? "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(item.youtubeVideoId) + "?rel=0"
        : item.provider === "cloudflare" && item.playbackUid
          ? "https://customer-" + String(item.customerSubdomain || "").replace(/[^a-z0-9-]/gi, "") +
            ".cloudflarestream.com/" + encodeURIComponent(item.playbackUid) + "/iframe"
          : "";

      if (!item.live || !source) {
        showOffline("We are currently offline. Please check back for the next live programme.");
        return;
      }

      state.textContent = item.provider === "youtube" ? "BROADCAST AVAILABLE" : "● LIVE";
      var frame = document.createElement("iframe");
      frame.src = source;
      frame.title = "BABS Live broadcast";
      frame.allow = "accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;";
      frame.allowFullscreen = true;
      frame.loading = "lazy";
      player.replaceChildren(frame);
    })
    .catch(function () {
      state.textContent = "STATUS UNAVAILABLE";
      showOffline("The broadcast status could not be loaded. Please try again later.");
      state.textContent = "STATUS UNAVAILABLE";
    });
})();

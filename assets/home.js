(function () {
  var stage = document.querySelector("[data-tilt]");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var wide = window.matchMedia("(min-width: 900px)");

  if (stage && fine && !reduce) {
    var restX = 5;
    var restY = -7;
    var curX = restX;
    var curY = restY;
    var targetX = restX;
    var targetY = restY;
    var running = false;

    function paint() {
      curX += (targetX - curX) * 0.12;
      curY += (targetY - curY) * 0.12;
      stage.style.setProperty("--rx", curX.toFixed(2) + "deg");
      stage.style.setProperty("--ry", curY.toFixed(2) + "deg");
      if (Math.abs(targetX - curX) > 0.03 || Math.abs(targetY - curY) > 0.03) {
        requestAnimationFrame(paint);
      } else {
        running = false;
      }
    }

    function kick() {
      if (!wide.matches) return;
      if (!running) {
        running = true;
        requestAnimationFrame(paint);
      }
    }

    stage.addEventListener("pointermove", function (e) {
      if (!wide.matches || e.pointerType === "touch") return;
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      targetY = restY + x * 14;
      targetX = restX - y * 9;
      kick();
    });

    stage.addEventListener("pointerleave", function () {
      targetX = restX;
      targetY = restY;
      kick();
    });
  }

  var player = document.getElementById("player");
  if (!player) return;
  var video = player.querySelector("video");
  var caption = player.querySelector(".player-caption");
  var closeBtn = player.querySelector(".player-close");
  var lastFocus = null;

  function closePlayer() {
    if (player.hidden) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
    player.hidden = true;
    document.body.classList.remove("player-open");
    if (lastFocus) lastFocus.focus();
  }

  function openPlayer(btn) {
    lastFocus = btn;
    caption.textContent = btn.getAttribute("data-caption") || "";
    video.poster = btn.getAttribute("data-poster") || "";
    video.preload = "none";
    video.src = btn.getAttribute("data-src");
    player.hidden = false;
    document.body.classList.add("player-open");
    closeBtn.focus();
    var playAttempt = video.play();
    if (playAttempt && playAttempt.catch) playAttempt.catch(function () {});
  }

  document.addEventListener("click", function (e) {
    var card = e.target.closest("[data-video]");
    if (card) {
      openPlayer(card);
      return;
    }
    if (e.target.closest("[data-close]")) closePlayer();
  });

  document.addEventListener("keydown", function (e) {
    if (player.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closePlayer();
    }
  });
})();

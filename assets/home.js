(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var wide = window.matchMedia("(min-width: 900px)");
  var stage = document.querySelector("[data-tilt]");

  if (stage && fine && !reduce && !document.body.classList.contains("gl")) {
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
      if (Math.abs(targetX - curX) > 0.03 || Math.abs(targetY - curY) > 0.03) requestAnimationFrame(paint);
      else running = false;
    }
    stage.addEventListener("pointermove", function (e) {
      if (!wide.matches || e.pointerType === "touch" || document.body.classList.contains("gl")) return;
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      targetY = restY + x * 14;
      targetX = restX - y * 9;
      if (!running) {
        running = true;
        requestAnimationFrame(paint);
      }
    });
    stage.addEventListener("pointerleave", function () {
      targetX = restX;
      targetY = restY;
      if (!running) {
        running = true;
        requestAnimationFrame(paint);
      }
    });
  }

  var player = document.getElementById("player");
  if (player) {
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
      var attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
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
  }

  var canvas = document.getElementById("gl");
  var boot = document.getElementById("boot");
  if (!canvas || reduce || document.documentElement.classList.contains("reduce")) return;

  function hasGL() {
    try {
      var test = document.createElement("canvas");
      return !!(window.WebGL2RenderingContext && (test.getContext("webgl2") || test.getContext("webgl")));
    } catch (err) {
      return false;
    }
  }
  if (!hasGL()) return;

  function showBoot() {
    if (!boot) return;
    var slogan = document.querySelector(".hero-slogan");
    var mark = boot.querySelector(".boot-mark");
    if (slogan && mark) mark.textContent = slogan.textContent;
    boot.hidden = false;
  }

  function hideBoot() {
    if (!boot) return;
    boot.classList.add("is-done");
    setTimeout(function () {
      boot.hidden = true;
    }, 700);
  }

  function bootWorld() {
    showBoot();
    var params = new URLSearchParams(location.search);
    var started = performance.now();
    import("/assets/immersive/world.js?v=3")
      .then(function (mod) {
        return mod.start(canvas, { capture: params.has("capture") });
      })
      .then(function () {
        document.body.classList.add("gl");
        var wait = Math.max(0, 900 - (performance.now() - started));
        setTimeout(hideBoot, Math.min(wait, 700));
      })
      .catch(function () {
        hideBoot();
      });
  }

  if ("requestIdleCallback" in window) requestIdleCallback(bootWorld, { timeout: 400 });
  else requestAnimationFrame(function () { requestAnimationFrame(bootWorld); });
})();

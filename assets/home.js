(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var wide = window.matchMedia("(min-width: 860px)");
  var capture = new URLSearchParams(location.search).has("capture");
  var cursor = document.querySelector(".cursor");
  if (cursor && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.body.classList.add("fine");
    window.addEventListener("pointermove", function (e) {
      cursor.style.left = e.clientX + "px";
      cursor.style.top = e.clientY + "px";
    }, { passive: true });
  }
  var intro = document.getElementById("intro");
  function hideIntro() {
    if (!intro || intro.hidden) return;
    if (capture) { intro.hidden = true; return; }
    intro.classList.add("is-done");
    setTimeout(function () { intro.hidden = true; }, 700);
  }

  var player = document.getElementById("player");
  if (player) {
    var video = player.querySelector("video");
    var caption = player.querySelector(".player-caption");
    var tagEl = player.querySelector(".player-tag");
    var closeBtn = player.querySelector(".player-close");
    var nextBtn = player.querySelector(".player-next");
    var lastFocus = null;
    var list = [];
    var index = 0;

    function show(i) {
      index = (i + list.length) % list.length;
      var item = list[index];
      video.poster = item.poster || "";
      video.src = item.src;
      if (tagEl) tagEl.textContent = item.tag || "";
      nextBtn.hidden = list.length < 2;
      var attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    }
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
      var srcs = (btn.getAttribute("data-videos") || "").split("|").filter(Boolean);
      var posters = (btn.getAttribute("data-posters") || "").split("|");
      var tags = (btn.getAttribute("data-tags") || "").split("|");
      var cap = btn.getAttribute("data-caption") || "";
      var text = caption.querySelector(".cap-text");
      if (text) text.textContent = cap;
      list = srcs.map(function (src, i) { return { src: src, poster: posters[i] || "", tag: tags[i] || "" }; });
      player.hidden = false;
      document.body.classList.add("player-open");
      closeBtn.focus();
      show(0);
    }
    document.addEventListener("click", function (e) {
      var card = e.target.closest("[data-videos]");
      if (card) { openPlayer(card); return; }
      if (e.target.closest("[data-next]")) { show(index + 1); return; }
      if (e.target.closest("[data-close]")) closePlayer();
    });
    document.addEventListener("keydown", function (e) {
      if (player.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); closePlayer(); }
      if (e.key === "ArrowRight") show(index + 1);
    });
  }

  if (fine && wide.matches && !reduce && !capture) {
    var target = window.scrollY;
    var current = window.scrollY;
    var locking = false;
    function maxScroll() { return Math.max(0, document.documentElement.scrollHeight - window.innerHeight); }
    window.addEventListener("wheel", function (e) {
      if (document.body.classList.contains("player-open")) return;
      e.preventDefault();
      target = Math.max(0, Math.min(maxScroll(), target + e.deltaY));
    }, { passive: false });
    window.addEventListener("scroll", function () {
      if (locking) return;
      current = window.scrollY;
      target = window.scrollY;
    });
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a[href^='#']");
      if (!a) return;
      var el = document.querySelector(a.getAttribute("href"));
      if (!el) return;
      e.preventDefault();
      target = Math.max(0, Math.min(maxScroll(), el.getBoundingClientRect().top + window.scrollY));
    });
    (function loop() {
      current += (target - current) * 0.09;
      if (Math.abs(target - current) < 0.4) current = target;
      locking = true;
      window.scrollTo(0, current);
      locking = false;
      requestAnimationFrame(loop);
    })();
  }

  var canvas = document.getElementById("gl");
  if (!canvas || reduce || document.documentElement.classList.contains("reduce")) {
    hideIntro();
    return;
  }
  function hasGL() {
    try {
      var test = document.createElement("canvas");
      return !!(test.getContext("webgl2") || test.getContext("webgl"));
    } catch (err) { return false; }
  }
  if (!hasGL()) { hideIntro(); return; }
  var started = performance.now();
  import("/assets/immersive/world.js?v=7")
    .then(function (mod) { return mod.start(canvas, { capture: capture }); })
    .then(function () {
      document.body.classList.add("gl");
      setTimeout(hideIntro, Math.max(0, 900 - (performance.now() - started)));
    })
    .catch(function () { hideIntro(); });
})();

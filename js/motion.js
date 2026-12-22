/*
 * One switch for the motion that plays by itself: the 3D head and the looping project art.
 * - Until someone chooses, it follows the system's reduce-motion setting. The choice is then remembered.
 * - Looping art is marked with data-loop: a <video>, or an <img> whose data-moving is the animated version
 *   (its src is the still).
 * - The button only appears on pages that have something to pause.
 */
(function () {
  "use strict";

  const KEY = "motion";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;

  function saved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function playing() {
    const choice = saved();
    if (choice === "playing" || choice === "paused") return choice === "playing";
    return !reduce.matches;
  }
  function save(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* private mode: still works for this page */ }
  }

  window.Motion = { playing };

  const loops = Array.from(document.querySelectorAll("[data-loop]"));
  const onScreen = new Set();
  let button = null;

  function updateLoop(node) {
    const on = playing();
    if (node.tagName === "VIDEO") {
      // videos only play while they can be seen
      if (on && onScreen.has(node)) node.play().catch(() => {});
      else node.pause();
    } else {
      if (!node.dataset.still) node.dataset.still = node.getAttribute("src");
      const src = on ? node.dataset.moving : node.dataset.still;
      if (node.getAttribute("src") !== src) node.setAttribute("src", src);
    }
  }

  const PAUSE_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg>';
  const PLAY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.6v10.8a1 1 0 0 0 1.5.86l8.6-5.4a1 1 0 0 0 0-1.72L5.5 1.74A1 1 0 0 0 4 2.6z"/></svg>';

  function apply() {
    const on = playing();
    root.dataset.motion = on ? "playing" : "paused";
    if (button) {
      button.innerHTML = (on ? PAUSE_ICON : PLAY_ICON) +
        '<span class="motion-toggle__label">' + (on ? "Pause motion" : "Play motion") + "</span>";
    }
    loops.forEach(updateLoop);
    document.dispatchEvent(new CustomEvent("motionchange"));
  }

  root.dataset.motion = playing() ? "playing" : "paused";

  if (loops.length || document.getElementById("head")) {
    button = document.createElement("button");
    button.type = "button";
    button.className = "pill motion-toggle";
    button.addEventListener("click", () => {
      save(playing() ? "paused" : "playing");
      apply();
    });
    const header = document.querySelector(".site-header");
    if (header) header.append(button);
  }

  if (loops.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target); else onScreen.delete(entry.target);
        updateLoop(entry.target);
      }
    });
    loops.forEach(node => io.observe(node));
  } else {
    loops.forEach(node => onScreen.add(node));
  }

  // follow the system setting until someone chooses, and keep other open tabs in step
  reduce.addEventListener?.("change", () => { if (!saved()) apply(); });
  window.addEventListener("storage", event => { if (event.key === KEY) apply(); });

  // no page transition while motion is paused
  window.addEventListener("pageswap", event => {
    if (event.viewTransition && !playing()) event.viewTransition.skipTransition();
  });

  apply();
})();

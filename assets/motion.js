/* Entry Check: motion & interactions.
   Scroll storytelling, floating nav, mobile menu, reveals, magnetic buttons, cursor glow.
   Everything degrades gracefully: with reduced motion, all content is simply shown. */
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const isDesktop = () => window.innerWidth > 720;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // ---------- Text splitting ----------
  function splitWords(el, wordClass, inner) {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const w = document.createElement("span"); w.className = wordClass; w.style.setProperty("--i", i++);
            if (inner) { const s = document.createElement("span"); s.textContent = p; w.appendChild(s); } else w.textContent = p;
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains(wordClass)) walk(n);
      });
    };
    walk(el);
    return i;
  }
  function splitHero() { const h = $("h1[data-split]"); if (h && !h.querySelector(".w")) splitWords(h, "w", true); }
  let wordEls = [];
  function splitStory() { const p = $("[data-words]"); if (p && !p.querySelector(".wd")) splitWords(p, "wd", false); wordEls = p ? $$(".wd", p) : []; if (REDUCED) wordEls.forEach((w) => w.classList.add("on")); }

  // ---------- Navigation ----------
  const nav = $("#nav");
  function moveIndicator() {
    const ind = $(".nav-ind"), act = $("#tabs .tab.active");
    if (!ind || !act || !act.offsetParent) return;
    ind.style.width = act.offsetWidth + "px";
    ind.style.transform = `translateX(${act.offsetLeft}px)`;
  }
  function setTop() {
    const top = window.scrollY < 30 && document.body.classList.contains("tab-check");
    document.body.classList.toggle("at-top", top);
  }
  const burger = $("#burger");
  function menu(open) {
    document.body.classList.toggle("menu-open", open);
    burger.setAttribute("aria-expanded", open); burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    $("#mmenu").setAttribute("aria-hidden", !open);
    document.documentElement.style.overflow = open ? "hidden" : "";
  }
  burger.addEventListener("click", () => menu(!document.body.classList.contains("menu-open")));
  $$("#mmenu .tab").forEach((b) => b.addEventListener("click", () => menu(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("menu-open")) menu(false); });

  // ---------- Smooth in-page scroll links ----------
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-scroll]");
    if (!a) return;
    const id = a.getAttribute("href").slice(1), target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  });

  // ---------- Route passes: try the route ----------
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-demo]");
    if (!b || !window.__entryCheck) return;
    const EC = window.__entryCheck;
    const dest = b.dataset.demo;
    if (!$("#passport").value) $("#passport").value = "IN";
    const docs = EC.readDocs("docs-check");
    if (!docs.length) { $("#docs-check").innerHTML = ""; EC.addDoc("docs-check", { country: "GB", kind: "residence" }); }
    if (!$("#origin").value) $("#origin").value = "GB";
    $("#destination").value = dest;
    window.runForm($("#check-form"));
  });

  // ---------- Scroll-driven chapters ----------
  const sections = $$("[data-progress]");
  const track = $(".track"), hbar = $(".hprogress");
  const steps = $$(".how-step"), screens = $$(".screen");
  const parallax = $(".hero-art .parallax");
  let mouseX = 0, mouseY = 0;
  function progressOf(sec) {
    const r = sec.getBoundingClientRect(), vh = window.innerHeight;
    return clamp(-r.top / Math.max(1, r.height - vh));
  }
  function frame() {
    ticking = false;
    setTop();
    if (!document.body.classList.contains("tab-check")) return;
    const vh = window.innerHeight;
    sections.forEach((sec) => {
      const p = progressOf(sec);
      if (sec.classList.contains("ch-words") && !REDUCED) {
        const n = Math.round(clamp(p * 1.15) * wordEls.length);
        wordEls.forEach((w, i) => w.classList.toggle("on", i < n));
      }
      if (sec.hasAttribute("data-hscroll") && track) {
        if (isDesktop() && !REDUCED) {
          const max = track.scrollWidth - window.innerWidth;
          track.style.transform = `translate3d(${-max * p}px,0,0)`;
          if (hbar) hbar.style.setProperty("--p", p);
        } else track.style.transform = "";
      }
    });
    if (steps.length) {
      let best = 0, bestD = Infinity;
      steps.forEach((s, i) => { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - vh * 0.55); if (d < bestD) { bestD = d; best = i; } });
      steps.forEach((s, i) => s.classList.toggle("on", i === best));
      screens.forEach((s) => s.classList.toggle("on", +s.dataset.screen === best));
    }
    if (parallax && !REDUCED) {
      const sy = Math.min(window.scrollY, vh) * 0.12;
      const d = +parallax.dataset.depth || 0;
      parallax.style.transform = `translate3d(${mouseX * d}px,${mouseY * d + sy}px,0)`;
    }
  }
  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => { moveIndicator(); onScroll(); });

  // ---------- Reveal on scroll + counters ----------
  function countUp(el) {
    const target = +el.dataset.count; if (REDUCED || !target) return;
    const t0 = performance.now(), dur = 1400;
    const step = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(target * e); if (k < 1) requestAnimationFrame(step); };
    el.textContent = "0"; requestAnimationFrame(step);
  }
  const io = "IntersectionObserver" in window && !REDUCED ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      $$("[data-count]", en.target).forEach(countUp);
      io.unobserve(en.target);
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.15 }) : null;
  function watchReveals(root = document) { $$(".reveal:not(.in)", root).forEach((el) => (io ? io.observe(el) : el.classList.add("in"))); }

  // ---------- Pointer effects (desktop only) ----------
  if (FINE && !REDUCED) {
    const glow = $(".cursor-glow");
    let gx = -999, gy = -999, tx = -999, ty = -999, raf = 0;
    const loop = () => { gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12; glow.style.transform = `translate3d(${gx}px,${gy}px,0)`; raf = Math.abs(tx - gx) + Math.abs(ty - gy) > 0.5 ? requestAnimationFrame(loop) : 0; };
    window.addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY; glow.classList.add("on");
      if (!raf) raf = requestAnimationFrame(loop);
      mouseX = e.clientX / window.innerWidth - 0.5; mouseY = e.clientY / window.innerHeight - 0.5;
      if (window.scrollY < window.innerHeight) onScroll();
      const spot = e.target.closest && e.target.closest(".spot");
      if (spot) { const r = spot.getBoundingClientRect(); spot.style.setProperty("--mx", e.clientX - r.left + "px"); spot.style.setProperty("--my", e.clientY - r.top + "px"); }
    }, { passive: true });
    document.addEventListener("pointerleave", () => glow.classList.remove("on"));
    // Magnetic buttons
    document.addEventListener("pointermove", (e) => {
      const m = e.target.closest && e.target.closest(".magnetic");
      $$(".magnetic.pull").forEach((x) => { if (x !== m) { x.classList.remove("pull"); x.style.transform = ""; } });
      if (!m) return;
      const r = m.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      m.classList.add("pull"); m.style.transform = `translate(${dx * 10}px,${dy * 8}px)`;
    }, { passive: true });
  }

  // ---------- Boot ----------
  function boot() {
    splitHero(); splitStory(); watchReveals();
    moveIndicator(); frame();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
  }
  document.addEventListener("entrycheck:tab", () => { requestAnimationFrame(() => { moveIndicator(); frame(); watchReveals(); }); });
  document.addEventListener("entrycheck:lang", () => { splitHero(); requestAnimationFrame(moveIndicator); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  // Cards added later (results, tools) can also use spotlight and reveal.
  new MutationObserver(() => watchReveals()).observe(document.querySelector(".panels") || document.body, { childList: true, subtree: true });
})();

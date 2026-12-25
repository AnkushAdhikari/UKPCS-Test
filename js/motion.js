/**
 * motion.js — Drop-in GSAP 3.15+ animation helper for static HTML/CSS/JS mock test sites
 * (UKPCS-Test, CUET PG Geography, etc.)
 *
 * CDN scripts to include BEFORE this file:
 *   <script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/gsap.min.js"></script>
 *   <!-- Optional per-page plugins -->
 *   <script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/Flip.min.js"></script>
 *   <script src="https://cdn.jsdelivr.net/npm/gsap@3.15/dist/MotionPathPlugin.min.js"></script>
 *
 * Exposes `window.MockMotion` with:
 *   - MockMotion.animatePodium(options)
 *   - MockMotion.animateResults(options)
 *   - MockMotion.animateCardFilter(options)
 *   - MockMotion.animateTrekProgress(options)
 *   - MockMotion.animatePeakToast(element, durationMs)
 *   - MockMotion.countUp(elements, options)
 *
 * Note: Keep the active CBT exam screen (question switching & 5-state palette)
 * instant with plain CSS; use this module for dashboards, filtering, results, and leaderboards.
 */

(function (global) {
  "use strict";

  const hasGSAP = () => typeof global.gsap !== "undefined";
  const prefersReducedMotion = () =>
    typeof global.matchMedia === "function" &&
    global.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function registerAvailablePlugins() {
    if (!hasGSAP()) return;
    const plugins = [];
    if (typeof global.Flip !== "undefined") plugins.push(global.Flip);
    if (typeof global.MotionPathPlugin !== "undefined") {
      plugins.push(global.MotionPathPlugin);
    }
    if (typeof global.ScrollTrigger !== "undefined") {
      plugins.push(global.ScrollTrigger);
    }
    if (plugins.length) global.gsap.registerPlugin(...plugins);
  }

  registerAvailablePlugins();

  /**
   * Animate numeric counters on elements carrying `data-target` (or `data-score`).
   * Optional attributes: `data-decimals="1"`, `data-prefix="+"`, `data-suffix="%"`.
   */
  function countUp(selectorOrEls, opts = {}) {
    const els =
      typeof selectorOrEls === "string"
        ? Array.from(document.querySelectorAll(selectorOrEls))
        : Array.from(selectorOrEls || []);

    if (!els.length) return null;

    const { duration = 0.9, ease = "power2.out", delay = 0 } = opts;

    const formatValue = (el, val) => {
      const decimals = Number(el.dataset.decimals ?? 0);
      const prefix = el.dataset.prefix ?? "";
      const suffix = el.dataset.suffix ?? "";
      return `${prefix}${val.toFixed(decimals)}${suffix}`;
    };

    if (!hasGSAP() || prefersReducedMotion()) {
      els.forEach((el) => {
        const target = parseFloat(el.dataset.target ?? el.dataset.score ?? el.textContent) || 0;
        el.textContent = formatValue(el, target);
      });
      return null;
    }

    const tl = global.gsap.timeline({ delay });
    els.forEach((el) => {
      const target = parseFloat(el.dataset.target ?? el.dataset.score ?? el.textContent) || 0;
      const counter = { val: 0 };
      tl.to(
        counter,
        {
          val: target,
          duration,
          ease,
          onUpdate: () => {
            el.textContent = formatValue(el, counter.val);
          },
        },
        0
      );
    });
    return tl;
  }

  /**
   * 1. STEPPED 2–1–3 PODIUM & LEADERBOARD REVEAL (`leaderboard.html`)
   *
   * Example HTML hooks:
   *   <div class="podium-step" data-rank="2">...<span class="podium-score" data-target="142.5" data-decimals="1">0</span></div>
   *   <div class="podium-step" data-rank="1">...</div>
   *   <div class="podium-step" data-rank="3">...</div>
   *   <tr class="lb-row">...</tr>
   *   <tr class="lb-row is-you">...</tr>
   */
  function animatePodium(options = {}) {
    const {
      rank3 = '[data-rank="3"]',
      rank2 = '[data-rank="2"]',
      rank1 = '[data-rank="1"]',
      scores = ".podium-score",
      rows = ".lb-row",
      youRow = ".lb-row.is-you",
    } = options;

    if (!hasGSAP() || prefersReducedMotion()) {
      countUp(scores);
      return null;
    }

    const gsap = global.gsap;
    const steps = [rank3, rank2, rank1]
      .map((sel) => (typeof sel === "string" ? document.querySelector(sel) : sel))
      .filter(Boolean);

    const tl = gsap.timeline({ defaults: { ease: "back.out(1.4)" } });

    if (steps.length) {
      gsap.set(steps, { transformOrigin: "bottom center" });
      tl.from(steps, {
        y: 44,
        scaleY: 0.72,
        opacity: 0,
        duration: 0.55,
        stagger: 0.14,
        clearProps: "transform,opacity",
      });
    }

    const scoreTl = countUp(scores, { duration: 0.85 });
    if (scoreTl) tl.add(scoreTl, "-=0.35");

    const rowEls = document.querySelectorAll(rows);
    if (rowEls.length) {
      tl.from(
        rowEls,
        {
          y: 16,
          opacity: 0,
          duration: 0.35,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "transform,opacity",
        },
        "-=0.45"
      );
    }

    const youEl = document.querySelector(youRow);
    if (youEl) {
      tl.fromTo(
        youEl,
        { boxShadow: "0 0 0 0 rgba(129, 140, 248, 0.55)" },
        {
          boxShadow: "0 0 0 10px rgba(129, 140, 248, 0)",
          duration: 0.8,
          ease: "power2.out",
        },
        "-=0.2"
      );
    }

    return tl;
  }

  /**
   * 2. POST-SUBMIT CONCENTRIC-RING ANALYSIS & SCORE REVEAL (`topics.html`)
   *
   * Example SVG ring hook:
   *   <circle class="result-ring" r="54" data-percent="84" />
   * Example counter hook:
   *   <span class="result-stat" data-target="78.5" data-decimals="1">0</span>
   */
  function animateResults(options = {}) {
    const {
      rings = ".result-ring",
      stats = ".result-stat",
      actions = ".result-action-btn",
      topFive = ".live-rank-item",
    } = options;

    const ringEls = Array.from(document.querySelectorAll(rings));

    // Set final ring geometry immediately for reduced-motion or missing GSAP
    const applyRingFinal = (circle) => {
      const r = parseFloat(circle.getAttribute("r")) || 50;
      const circumference = 2 * Math.PI * r;
      const pct = Math.max(0, Math.min(100, parseFloat(circle.dataset.percent) || 0));
      circle.style.strokeDasharray = `${circumference}`;
      circle.style.strokeDashoffset = `${circumference * (1 - pct / 100)}`;
    };

    if (!hasGSAP() || prefersReducedMotion()) {
      ringEls.forEach(applyRingFinal);
      countUp(stats);
      return null;
    }

    const gsap = global.gsap;
    const tl = gsap.timeline();

    // Sweep concentric SVG rings smoothly from 0% to target %
    ringEls.forEach((circle, idx) => {
      const r = parseFloat(circle.getAttribute("r")) || 50;
      const circumference = 2 * Math.PI * r;
      const pct = Math.max(0, Math.min(100, parseFloat(circle.dataset.percent) || 0));
      const targetOffset = circumference * (1 - pct / 100);

      gsap.set(circle, {
        strokeDasharray: circumference,
        strokeDashoffset: circumference,
      });

      tl.to(
        circle,
        {
          strokeDashoffset: targetOffset,
          duration: 1.0,
          ease: "power3.out",
        },
        idx * 0.1
      );
    });

    // Count up net score, accuracy %, and time metrics
    const statsTl = countUp(stats, { duration: 0.95 });
    if (statsTl) tl.add(statsTl, 0.05);

    // Stagger the 6 post-submit action cards
    const actionEls = document.querySelectorAll(actions);
    if (actionEls.length) {
      tl.from(
        actionEls,
        {
          y: 18,
          opacity: 0,
          duration: 0.35,
          stagger: 0.05,
          ease: "power2.out",
          clearProps: "transform,opacity",
        },
        "-=0.55"
      );
    }

    // Stagger the Live Set Rank & Top-5 rows
    const topFiveEls = document.querySelectorAll(topFive);
    if (topFiveEls.length) {
      tl.from(
        topFiveEls,
        {
          x: -14,
          opacity: 0,
          duration: 0.3,
          stagger: 0.06,
          ease: "power2.out",
          clearProps: "transform,opacity",
        },
        "-=0.35"
      );
    }

    return tl;
  }

  /**
   * 3. TOPIC CARD FILTERING & TAB REFLOW WITH FLIP (`topics.html`, CUET PG, `leaderboard.html`)
   *
   * Usage:
   *   MockMotion.animateCardFilter({
   *     cards: ".topic-card",
   *     applyFilter: () => {
   *       document.querySelectorAll(".topic-card").forEach((card) => {
   *         card.hidden = !matchesQuery(card);
   *       });
   *     },
   *   });
   */
  function animateCardFilter(options = {}) {
    const {
      cards = ".topic-card",
      applyFilter,
      duration = 0.42,
      stagger = 0.025,
    } = options;

    if (typeof applyFilter !== "function") return null;

    const cardEls =
      typeof cards === "string"
        ? Array.from(document.querySelectorAll(cards))
        : Array.from(cards || []);

    // Fallback: apply DOM filter instantly if Flip isn't loaded or reduced motion is on
    if (!hasGSAP() || typeof global.Flip === "undefined" || prefersReducedMotion()) {
      applyFilter();
      return null;
    }

    const Flip = global.Flip;
    const gsap = global.gsap;

    const state = Flip.getState(cardEls, { props: "opacity" });
    applyFilter();

    return Flip.from(state, {
      duration,
      stagger,
      ease: "power2.inOut",
      absolute: true,
      nested: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0, scale: 0.92 },
          { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out" }
        ),
      onLeave: (elements) =>
        gsap.to(elements, {
          opacity: 0,
          scale: 0.92,
          duration: 0.2,
          ease: "power2.in",
        }),
    });
  }

  /**
   * 4. HIMALAYAN TREK PATH & PEAK BADGE ANIMATION (`index.html`)
   *
   * Draws an SVG `<path>` up to `progress` (0..1) and glides a pin/trekker marker
   * along it (uses `MotionPathPlugin` if loaded).
   */
  function animateTrekProgress(options = {}) {
    const {
      pathSelector = "#trek-progress-path",
      markerSelector = "#trek-marker",
      badgesSelector = ".peak-badge.is-unlocked",
      progress = 0.6, // 0 to 1
      duration = 1.2,
    } = options;

    const path = document.querySelector(pathSelector);
    const marker = document.querySelector(markerSelector);
    const clamped = Math.max(0, Math.min(1, progress));

    if (!path) return null;

    const length = typeof path.getTotalLength === "function" ? path.getTotalLength() : 0;

    if (!hasGSAP() || prefersReducedMotion()) {
      if (length) {
        path.style.strokeDasharray = `${length}`;
        path.style.strokeDashoffset = `${length * (1 - clamped)}`;
      }
      if (marker && length) {
        const pt = path.getPointAtLength(length * clamped);
        marker.setAttribute("transform", `translate(${pt.x}, ${pt.y})`);
      }
      return null;
    }

    const gsap = global.gsap;
    const tl = gsap.timeline();

    if (length) {
      gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      tl.to(path, {
        strokeDashoffset: length * (1 - clamped),
        duration,
        ease: "power2.inOut",
      });
    }

    if (marker && typeof global.MotionPathPlugin !== "undefined") {
      tl.to(
        marker,
        {
          duration,
          ease: "power2.inOut",
          motionPath: {
            path,
            align: path,
            alignOrigin: [0.5, 0.5],
            start: 0,
            end: clamped,
          },
        },
        0
      );
    }

    const badges = document.querySelectorAll(badgesSelector);
    if (badges.length) {
      tl.from(
        badges,
        {
          scale: 0.6,
          opacity: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: "back.out(1.8)",
          clearProps: "transform,opacity",
        },
        "-=0.4"
      );
    }

    return tl;
  }

  /**
   * 5. "PEAK REACHED" TOAST POP-IN & AUTO-DISMISS (`index.html`)
   */
  function animatePeakToast(elementOrSelector, visibleMs = 3200) {
    const el =
      typeof elementOrSelector === "string"
        ? document.querySelector(elementOrSelector)
        : elementOrSelector;

    if (!el) return null;

    if (!hasGSAP() || prefersReducedMotion()) {
      el.hidden = false;
      setTimeout(() => {
        el.hidden = true;
      }, visibleMs);
      return null;
    }

    const gsap = global.gsap;
    el.hidden = false;
    return gsap
      .timeline({
        onComplete: () => {
          el.hidden = true;
        },
      })
      .fromTo(
        el,
        { y: 28, opacity: 0, scale: 0.94 },
        { y: 0, opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.6)" }
      )
      .to(el, {
        y: -12,
        opacity: 0,
        duration: 0.3,
        delay: visibleMs / 1000,
        ease: "power2.in",
      });
  }

  global.MockMotion = {
    countUp,
    animatePodium,
    animateResults,
    animateCardFilter,
    animateTrekProgress,
    animatePeakToast,
  };
})(window);
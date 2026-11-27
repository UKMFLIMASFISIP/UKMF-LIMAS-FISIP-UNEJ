(function () {
  // Cegah inisialisasi ganda jika script dipanggil lebih dari sekali
  if (window.__kalisCursorEffectsLoaded || document.getElementById("rgbCursorTrail")) {
    return;
  }
  window.__kalisCursorEffectsLoaded = true;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  function initCursorEffects() {
    if (!document.body || document.getElementById("rgbCursorTrail")) return;

    // 1. Suntikkan CSS otomatis agar tidak perlu mengubah styles.css
    const styleEl = document.createElement("style");
    styleEl.textContent = `
      .rgb-cursor-canvas {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
        z-index: 9998;
      }
      .click-ripple-ring {
        position: fixed;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        pointer-events: none;
        z-index: 9999;
        transform: translate(-50%, -50%);
      }
      .click-spark-particle {
        position: fixed;
        border-radius: 50%;
        pointer-events: none;
        z-index: 9999;
        transform: translate(-50%, -50%);
      }
    `;
    document.head.appendChild(styleEl);

    // 2. Buat Kanvas Garis Jejak Kursor RGB
    const rgbCanvas = document.createElement("canvas");
    rgbCanvas.id = "rgbCursorTrail";
    rgbCanvas.className = "rgb-cursor-canvas";
    rgbCanvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(rgbCanvas);

    const ctx = rgbCanvas.getContext("2d");
    let trailPoints = [];
    let hue = 0;
    let animFrameId = null;
    const TRAIL_LIFETIME = 450; // Garis memudar dan hilang dalam 0,45 detik

    function resizeRgbCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      rgbCanvas.width = window.innerWidth * dpr;
      rgbCanvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeRgbCanvas();
    window.addEventListener("resize", resizeRgbCanvas, { passive: true });

    function renderRgbTrail() {
      const now = performance.now();
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      trailPoints = trailPoints.filter((pt) => now - pt.time < TRAIL_LIFETIME);

      if (trailPoints.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let i = 1; i < trailPoints.length; i++) {
          const prev = trailPoints[i - 1];
          const curr = trailPoints[i];
          const age = now - curr.time;
          const lifeRatio = Math.max(0, 1 - age / TRAIL_LIFETIME);

          if (curr.time - prev.time > 90) continue;

          const midX = (prev.x + curr.x) * 0.5;
          const midY = (prev.y + curr.y) * 0.5;

          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
          ctx.lineTo(curr.x, curr.y);

          ctx.strokeStyle = `hsla(${curr.hue}, 95%, 56%, ${lifeRatio * 0.78})`;
          ctx.lineWidth = Math.max(0.6, lifeRatio * 2.8);
          ctx.shadowColor = `hsla(${curr.hue}, 95%, 58%, ${lifeRatio * 0.55})`;
          ctx.shadowBlur = 8;
          ctx.stroke();
        }
      }

      if (trailPoints.length > 0) {
        animFrameId = requestAnimationFrame(renderRgbTrail);
      } else {
        animFrameId = null;
      }
    }

    window.addEventListener(
      "mousemove",
      (e) => {
        const now = performance.now();
        const last = trailPoints[trailPoints.length - 1];

        if (last && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 2) {
          return;
        }

        hue = (hue + 5) % 360;
        trailPoints.push({
          x: e.clientX,
          y: e.clientY,
          time: now,
          hue
        });

        if (trailPoints.length > 36) {
          trailPoints.shift();
        }

        if (!animFrameId) {
          animFrameId = requestAnimationFrame(renderRgbTrail);
        }
      },
      { passive: true }
    );

    // 3. Deteksi Otomatis Latar Gelap vs Terang untuk Warna Partikel Klik
    function isDarkSurface(target) {
      if (!target || !target.closest) return false;
      if (target.closest(".limas-hero, .limas-cta-banner, .hero-card")) return true;

      let el = target;
      while (el && el !== document.documentElement) {
        const bg = window.getComputedStyle(el).backgroundColor;
        const match = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (match) {
          const alpha = match[4] !== undefined ? parseFloat(match[4]) : 1;
          if (alpha > 0.25) {
            const r = parseInt(match[1], 10);
            const g = parseInt(match[2], 10);
            const b = parseInt(match[3], 10);
            const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            return luminance < 0.45;
          }
        }
        el = el.parentElement;
      }
      return false;
    }

    // 4. Efek Partikel & Ripple Halus Saat Klik
    function triggerClickParticles(x, y, darkBg) {
      if (x === 0 && y === 0) return;

      const ripple = document.createElement("span");
      ripple.className = "click-ripple-ring";
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      ripple.style.border = darkBg
        ? "1.5px solid rgba(125, 211, 252, 0.65)"
        : "1.5px solid rgba(30, 58, 138, 0.35)";
      document.body.appendChild(ripple);

      ripple.animate(
        [
          { width: "8px", height: "8px", opacity: 0.75 },
          { width: "48px", height: "48px", opacity: 0 }
        ],
        { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" }
      ).onfinish = () => ripple.remove();

      const colors = darkBg
        ? ["#7dd3fc", "#5eead4", "#ffffff", "#93c5fd"]
        : ["#1e3a8a", "#0f766e", "#3b82f6", "#14b8a6"];

      const count = 7;
      for (let i = 0; i < count; i++) {
        const particle = document.createElement("span");
        particle.className = "click-spark-particle";

        const size = 3 + Math.random() * 2.2;
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const distance = 22 + Math.random() * 20;
        const dx = Math.cos(angle) * distance;
        const dy = Math.sin(angle) * distance;

        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;
        particle.style.left = `${x}px`;
        particle.style.top = `${y}px`;
        particle.style.backgroundColor = colors[i % colors.length];
        if (darkBg) {
          particle.style.boxShadow = `0 0 6px ${colors[i % colors.length]}`;
        }

        document.body.appendChild(particle);

        particle.animate(
          [
            { transform: "translate(-50%, -50%) scale(1)", opacity: 0.88 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.15)`, opacity: 0 }
          ],
          {
            duration: 460 + Math.random() * 140,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            fill: "forwards"
          }
        ).onfinish = () => particle.remove();
      }
    }

    document.addEventListener("click", (e) => {
      triggerClickParticles(e.clientX, e.clientY, isDarkSurface(e.target));
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCursorEffects);
  } else {
    initCursorEffects();
  }
})();
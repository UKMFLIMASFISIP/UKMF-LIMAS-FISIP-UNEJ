/**
 * Sistem Peringkat & Poin Kontributor Kalis UKMF LIMAS
 * Poin hanya diberikan setelah karya lolos kurasi dan berstatus terbit (approved/published).
 */
(function () {
  if (window.__KALIS_TIER_LOADED__) return;
  window.__KALIS_TIER_LOADED__ = true;

  const TIER_LEVELS = [
    {
      level: 1,
      name: "Penulis Pemula",
      minPoints: 0,
      badgeIcon: "🌱",
      color: "#475569",
      bg: "#f1f5f9",
      border: "#cbd5e1",
      desc: "Langkah awal bergabung dan mulai berkontribusi gagasan di portal Kalis."
    },
    {
      level: 2,
      name: "Kontributor Aktif",
      minPoints: 50,
      badgeIcon: "📘",
      color: "#1d4ed8",
      bg: "#eff6ff",
      border: "#bfdbfe",
      desc: "Konsisten memublikasikan tulisan ilmiah, esai, maupun opini akademis."
    },
    {
      level: 3,
      name: "Peneliti Muda",
      minPoints: 150,
      badgeIcon: "🏅",
      color: "#9a6b1f",
      bg: "#fef3c7",
      border: "#fde68a",
      desc: "Produktif menghasilkan karya tulis ilmiah terkurasi di repositori Limas."
    },
    {
      level: 4,
      name: "Cendekiawan Utama",
      minPoints: 300,
      badgeIcon: "👑",
      color: "#6d28d9",
      bg: "#f3e8ff",
      border: "#d8b4fe",
      desc: "Peringkat tertinggi bagi penulis paling berdedikasi di UKMF LIMAS."
    }
  ];

  const POINT_RULES = [
    { type: "Karya Tulis Ilmiah (KTI) / Artikel Jurnal", points: "+40 Poin", icon: "📑" },
    { type: "Esai Ilmiah / Gagasan Tertulis", points: "+25 Poin", icon: "✍️" },
    { type: "Artikel Opini / Resensi Buku", points: "+15 Poin", icon: "📰" }
  ];

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem("kalis_current_user_v1") || sessionStorage.getItem("kalis_current_user_v1");
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function getAllArticles() {
    const keys = [
      "kalis_articles_v1",
      "kalis_publications_v1",
      "kalis_works_v1",
      "kalis_manuscripts_v1",
      "kalis_submissions_v1",
      "kalis_papers_v1"
    ];
    const all = [];
    const seenTitles = new Set();

    keys.forEach((key) => {
      try {
        const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return;

        parsed.forEach((item) => {
          if (!item || typeof item !== "object") return;
          const title = String(item.title || item.judul || "").trim().toLowerCase();
          if (title && !seenTitles.has(title)) {
            seenTitles.add(title);
            all.push(item);
          }
        });
      } catch (e) {}
    });

    return all;
  }

  function getPointsForCategory(categoryStr) {
    const t = String(categoryStr || "").toLowerCase();
    if (t.includes("kti") || t.includes("artikel") || t.includes("jurnal")) return 40;
    if (t.includes("essai") || t.includes("esai") || t.includes("essay")) return 25;
    if (t.includes("opini") || t.includes("resensi")) return 15;
    return 0;
  }

  function calculateUserStats(email, name) {
    const articles = getAllArticles();
    const lowerEmail = String(email || "").trim().toLowerCase();
    const lowerName = String(name || "").trim().toLowerCase();

    let totalPoints = 0;
    let totalWorks = 0;
    let approvedWorks = 0;

    articles.forEach((art) => {
      const uploaderEmail = String(
        art.uploadedBy || art.authorEmail || art.email || art.uploaderEmail || ""
      ).toLowerCase();
      const authorsStr = String(art.authors || art.author || art.penulis || "").toLowerCase();

      const isOwner =
        (lowerEmail && uploaderEmail === lowerEmail) ||
        (lowerName && lowerName.length >= 3 && authorsStr.includes(lowerName));

      if (isOwner) {
        totalWorks += 1;
        const status = String(art.status || "").toLowerCase();
        const isPublished = status === "approved" || status === "published" || status === "terbit";

        // Hanya hitung poin jika karya sudah dipublikasikan / disetujui redaksi
        if (isPublished) {
          approvedWorks += 1;
          const cat = art.type || art.category || art.kategori || "";
          totalPoints += getPointsForCategory(cat);
        }
      }
    });

    let currentTier = TIER_LEVELS[0];
    let nextTier = TIER_LEVELS[1] || null;

    for (let i = 0; i < TIER_LEVELS.length; i++) {
      if (totalPoints >= TIER_LEVELS[i].minPoints) {
        currentTier = TIER_LEVELS[i];
        nextTier = TIER_LEVELS[i + 1] || null;
      }
    }

    let progressPercent = 100;
    let pointsToNext = 0;

    if (nextTier) {
      const span = nextTier.minPoints - currentTier.minPoints;
      const earned = totalPoints - currentTier.minPoints;
      progressPercent = Math.min(100, Math.max(6, Math.round((earned / span) * 100)));
      pointsToNext = nextTier.minPoints - totalPoints;
    }

    return {
      points: totalPoints,
      totalWorks: totalWorks,
      approvedWorks: approvedWorks,
      tier: currentTier,
      nextTier: nextTier,
      progressPercent: progressPercent,
      pointsToNext: pointsToNext
    };
  }

  function syncCurrentUserTier() {
    const user = getCurrentUser();
    if (!user || user.role === "admin") {
      renderSidebarTierWidget();
      return null;
    }

    const stats = calculateUserStats(user.email, user.name);
    const updatedUser = Object.assign({}, user, {
      tierLevel: stats.tier.level,
      tierName: stats.tier.name,
      tierIcon: stats.tier.badgeIcon,
      points: stats.points
    });

    try {
      if (localStorage.getItem("kalis_current_user_v1")) {
        localStorage.setItem("kalis_current_user_v1", JSON.stringify(updatedUser));
      }
      if (sessionStorage.getItem("kalis_current_user_v1")) {
        sessionStorage.setItem("kalis_current_user_v1", JSON.stringify(updatedUser));
      }
    } catch (e) {}

    renderSidebarTierWidget();
    return stats;
  }

  function injectStyles() {
    if (document.getElementById("kalisTierSystemStyles")) return;
    const style = document.createElement("style");
    style.id = "kalisTierSystemStyles";
    style.textContent = `
      .sidebar-tier-btn {
        display: block;
        width: 100%;
        text-align: left;
        margin-top: 10px;
        margin-bottom: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        cursor: pointer;
        font-family: inherit;
        transition: transform 0.16s ease, box-shadow 0.16s ease;
      }
      .sidebar-tier-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 14px rgba(17, 25, 39, 0.12);
      }
      .sidebar-tier-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 6px;
      }
      .sidebar-tier-name {
        font-size: 0.8rem;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .sidebar-tier-pts {
        font-size: 0.72rem;
        font-weight: 700;
        background: #ffffff;
        padding: 2px 8px;
        border-radius: 999px;
        color: #18181b;
      }
      .sidebar-tier-bar {
        width: 100%;
        height: 6px;
        background: rgba(255, 255, 255, 0.85);
        border-radius: 999px;
        overflow: hidden;
        margin-bottom: 5px;
      }
      .sidebar-tier-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.3s ease;
      }
      .sidebar-tier-hint {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.69rem;
        font-weight: 600;
        opacity: 0.9;
      }

      .tier-guide-overlay {
        position: fixed;
        inset: 0;
        background: rgba(17, 25, 39, 0.66);
        backdrop-filter: blur(3px);
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .tier-guide-overlay.hidden {
        display: none;
      }
      .tier-guide-card {
        width: 100%;
        max-width: 540px;
        max-height: calc(100vh - 32px);
        display: flex;
        flex-direction: column;
        background: #ffffff;
        border: 1px solid #e2dcd0;
        border-top: 4px solid #c8963e;
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 24px 56px rgba(17, 25, 39, 0.36);
        animation: tierModalPop 0.2s ease;
      }
      @keyframes tierModalPop {
        from { opacity: 0; transform: translateY(10px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .tier-guide-header {
        background: linear-gradient(155deg, #111927 0%, #192740 70%, #223352 100%);
        color: #ffffff;
        padding: 18px 22px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .tier-guide-title {
        font-family: 'Merriweather', Georgia, serif;
        font-size: 1.08rem;
        font-weight: 700;
        margin: 0 0 3px;
        color: #ffffff;
      }
      .tier-guide-sub {
        font-size: 0.77rem;
        color: rgba(244, 241, 234, 0.82);
        margin: 0;
      }
      .tier-guide-close {
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.24);
        color: #ffffff;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        font-size: 1.15rem;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .tier-guide-close:hover {
        background: rgba(255, 255, 255, 0.25);
      }
      .tier-guide-body {
        padding: 18px 22px 22px;
        background: #fcfbf8;
        overflow-y: auto;
      }
      .tier-section-label {
        font-size: 0.74rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #52525b;
        margin: 0 0 8px;
      }
      .tier-rank-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 18px;
      }
      .tier-rank-item {
        border-radius: 11px;
        padding: 10px 13px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        position: relative;
      }
      .tier-rank-item.is-current {
        box-shadow: 0 0 0 2px #162238;
      }
      .tier-current-tag {
        display: inline-block;
        font-size: 0.65rem;
        font-weight: 700;
        background: #162238;
        color: #f3d299;
        padding: 2px 7px;
        border-radius: 999px;
        margin-left: 6px;
      }
      .tier-points-table {
        background: #ffffff;
        border: 1px solid #e2dcd0;
        border-radius: 12px;
        overflow: hidden;
        margin-bottom: 10px;
      }
      .tier-point-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 13px;
        border-bottom: 1px solid #f1ede4;
        font-size: 0.82rem;
      }
      .tier-point-row:last-child {
        border-bottom: none;
      }
      .tier-point-badge {
        font-weight: 700;
        font-size: 0.76rem;
        color: #15803d;
        background: #dcfce7;
        border: 1px solid #bbf7d0;
        padding: 2px 9px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .tier-rule-note {
        background: #fffbeb;
        border: 1px solid #fde68a;
        color: #92400e;
        font-size: 0.76rem;
        line-height: 1.45;
        padding: 9px 12px;
        border-radius: 10px;
        margin-bottom: 16px;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureModalExists() {
    if (document.getElementById("kalisTierGuideModal")) return;

    const modalHtml = `
      <div id="kalisTierGuideModal" class="tier-guide-overlay hidden" role="dialog" aria-modal="true" aria-labelledby="tierGuideModalTitle">
        <div class="tier-guide-card">
          <div class="tier-guide-header">
            <div>
              <h2 id="tierGuideModalTitle" class="tier-guide-title">Sistem Peringkat & Poin Kontributor</h2>
              <p class="tier-guide-sub">Kumpulkan poin dengan memublikasikan karya tulis ilmiah di Kalis</p>
            </div>
            <button type="button" id="closeTierGuideBtn" class="tier-guide-close" aria-label="Tutup">&times;</button>
          </div>
          <div id="tierGuideModalBody" class="tier-guide-body"></div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", modalHtml);

    const overlay = document.getElementById("kalisTierGuideModal");
    document.getElementById("closeTierGuideBtn").addEventListener("click", () => {
      overlay.classList.add("hidden");
    });
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.classList.add("hidden");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !overlay.classList.contains("hidden")) {
        overlay.classList.add("hidden");
      }
    });
  }

  function openTierModal(targetUser) {
    injectStyles();
    ensureModalExists();

    const user = targetUser || getCurrentUser();
    const isAdmin = user && user.role === "admin";
    const stats = user && !isAdmin ? calculateUserStats(user.email, user.name) : null;

    let userSummaryHtml = "";
    if (stats) {
      const nextInfo = stats.nextTier
        ? `Butuh <strong>${stats.pointsToNext} poin</strong> lagi untuk mencapai <strong>${stats.nextTier.badgeIcon} ${stats.nextTier.name}</strong>`
        : `🎉 Selamat! Anda telah mencapai peringkat tertinggi.`;

      userSummaryHtml = `
        <div style="background:${stats.tier.bg}; border:1px solid ${stats.tier.border}; border-radius:12px; padding:12px 14px; margin-bottom:16px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
            <strong style="font-size:0.88rem; color:${stats.tier.color};">
              ${stats.tier.badgeIcon} Peringkat Anda: ${stats.tier.name}
            </strong>
            <span style="font-size:0.78rem; font-weight:700; background:#ffffff; padding:3px 10px; border-radius:999px; border:1px solid ${stats.tier.border}; color:#18181b;">
              ${stats.points} Poin (${stats.approvedWorks} Karya Terbit)
            </span>
          </div>
          <div style="width:100%; height:7px; background:rgba(255,255,255,0.9); border-radius:999px; overflow:hidden; margin-bottom:6px;">
            <div style="width:${stats.progressPercent}%; height:100%; background:${stats.tier.color}; border-radius:999px;"></div>
          </div>
          <div style="font-size:0.75rem; color:#3f3f46;">${nextInfo}</div>
        </div>
      `;
    } else if (isAdmin) {
      userSummaryHtml = `
        <div style="background:#fef3c7; border:1px solid #fde68a; border-radius:11px; padding:10px 13px; margin-bottom:16px; font-size:0.81rem; color:#92400e;">
          <strong>🛡️ Akun Pengelola Redaksi:</strong> Anda masuk sebagai <strong>Admin Limas</strong>. Peringkat poin berlaku untuk akun penulis/anggota.
        </div>
      `;
    } else {
      userSummaryHtml = `
        <div style="background:#f1ede4; border:1px solid #dcd4c6; border-radius:11px; padding:10px 13px; margin-bottom:16px; font-size:0.81rem; color:#52525b;">
          Masuk menggunakan akun Anda untuk mulai mengumpulkan poin dan menaikkan peringkat penulis.
        </div>
      `;
    }

    const ranksHtml = TIER_LEVELS.map((t) => {
      const isCurrent = stats && stats.tier.level === t.level;
      return `
        <div class="tier-rank-item ${isCurrent ? "is-current" : ""}" style="background:${t.bg}; border:1px solid ${t.border};">
          <div>
            <div style="font-size:0.85rem; font-weight:700; color:${t.color};">
              ${t.badgeIcon} Tier ${t.level}: ${t.name}
              ${isCurrent ? '<span class="tier-current-tag">Peringkat Anda</span>' : ""}
            </div>
            <div style="font-size:0.74rem; color:#52525b; margin-top:2px;">${t.desc}</div>
          </div>
          <div style="font-size:0.75rem; font-weight:700; color:${t.color}; background:#ffffff; padding:4px 9px; border-radius:8px; border:1px solid ${t.border}; white-space:nowrap;">
            ${t.minPoints === 0 ? "0 Poin" : "≥ " + t.minPoints + " Poin"}
          </div>
        </div>
      `;
    }).join("");

    const pointsHtml = POINT_RULES.map((rule) => `
      <div class="tier-point-row">
        <span style="color:#18181b; font-weight:500;">${rule.icon} ${rule.type}</span>
        <span class="tier-point-badge">${rule.points}</span>
      </div>
    `).join("");

    const bodyEl = document.getElementById("tierGuideModalBody");
    bodyEl.innerHTML = `
      ${userSummaryHtml}
      <h3 class="tier-section-label">Urutan Peringkat Kontributor (Tier 1 – 4)</h3>
      <div class="tier-rank-list">${ranksHtml}</div>

      <h3 class="tier-section-label">Perolehan Poin Karya Terpublikasi</h3>
      <div class="tier-points-table">${pointsHtml}</div>
      <div class="tier-rule-note">
        <strong>Ketentuan Poin:</strong> Poin di atas hanya diberikan setelah naskah lolos kurasi dan resmi <strong>dipublikasikan</strong> oleh Redaksi Limas. Naskah yang masih berstatus menunggu kurasi belum memperoleh poin.
      </div>

      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <a href="unggah.html" class="btn btn-outline btn-sm" style="text-decoration:none;">+ Unggah Karya</a>
        <button type="button" id="tierModalOkBtn" class="btn btn-primary btn-sm">Mengerti</button>
      </div>
    `;

    document.getElementById("tierModalOkBtn").addEventListener("click", () => {
      document.getElementById("kalisTierGuideModal").classList.add("hidden");
    });

    document.getElementById("kalisTierGuideModal").classList.remove("hidden");
  }

  function renderSidebarTierWidget() {
    injectStyles();

    document.querySelectorAll(".sidebar-tier-btn").forEach((el) => el.remove());

    const profileCards = document.querySelectorAll(".side-profile-card");
    if (!profileCards.length) return;

    const user = getCurrentUser();

    profileCards.forEach((profileCard) => {
      const authBtn = profileCard.querySelector("#drawerAuthBtn, .btn-outline");

      const widgetBtn = document.createElement("button");
      widgetBtn.type = "button";
      widgetBtn.className = "sidebar-tier-btn";
      widgetBtn.title = "Klik untuk melihat urutan peringkat dan rincian poin karya";

      if (user && user.role !== "admin") {
        const stats = calculateUserStats(user.email, user.name);
        widgetBtn.style.background = stats.tier.bg;
        widgetBtn.style.border = `1px solid ${stats.tier.border}`;
        widgetBtn.style.color = stats.tier.color;

        const subHint = stats.nextTier
          ? `Menuju ${stats.nextTier.name}`
          : `Peringkat Tertinggi`;

        widgetBtn.innerHTML = `
          <div class="sidebar-tier-top">
            <span class="sidebar-tier-name">${stats.tier.badgeIcon} ${stats.tier.name}</span>
            <span class="sidebar-tier-pts" style="border:1px solid ${stats.tier.border};">${stats.points} Poin</span>
          </div>
          <div class="sidebar-tier-bar">
            <div class="sidebar-tier-fill" style="width:${stats.progressPercent}%; background:${stats.tier.color};"></div>
          </div>
          <div class="sidebar-tier-hint">
            <span>${subHint}</span>
            <span style="text-decoration:underline;">Detail Peringkat &rarr;</span>
          </div>
        `;
      } else {
        widgetBtn.style.background = "#f8fafc";
        widgetBtn.style.border = "1px solid #cbd5e1";
        widgetBtn.style.color = "#1e293b";

        widgetBtn.innerHTML = `
          <div class="sidebar-tier-top" style="margin-bottom:2px;">
            <span class="sidebar-tier-name">🏆 Peringkat & Poin Karya</span>
            <span class="sidebar-tier-pts" style="border:1px solid #cbd5e1;">Info</span>
          </div>
          <div class="sidebar-tier-hint">
            <span>Lihat urutan tier & skema poin</span>
            <span style="text-decoration:underline;">Buka &rarr;</span>
          </div>
        `;
      }

      widgetBtn.addEventListener("click", () => {
        openTierModal(user);
      });

      if (authBtn && authBtn.parentNode === profileCard) {
        profileCard.insertBefore(widgetBtn, authBtn);
      } else {
        profileCard.appendChild(widgetBtn);
      }
    });
  }

  window.KalisTierSystem = {
    TIER_LEVELS: TIER_LEVELS,
    POINT_RULES: POINT_RULES,
    calculateUserStats: calculateUserStats,
    syncCurrentUserTier: syncCurrentUserTier,
    openTierModal: openTierModal,
    refreshSidebar: renderSidebarTierWidget
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderSidebarTierWidget);
  } else {
    renderSidebarTierWidget();
  }

  window.addEventListener("storage", (e) => {
    if (
      e.key === "kalis_current_user_v1" ||
      e.key === "kalis_articles_v1" ||
      e.key === "kalis_publications_v1"
    ) {
      renderSidebarTierWidget();
    }
  });
})();
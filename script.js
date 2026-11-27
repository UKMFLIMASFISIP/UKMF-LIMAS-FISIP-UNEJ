const STORAGE_KEYS = {
  USERS: "kalis_users_v1",
  CURRENT_USER: "kalis_current_user_v1",
  ARTICLES: "kalis_articles_v1"
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeStorage(key, value) {
  const serialized = JSON.stringify(value);
  try { localStorage.setItem(key, serialized); } catch (e) {}
  try { sessionStorage.setItem(key, serialized); } catch (e) {}
}

const defaultArticles = [];

const DEMO_DOIS = [
  "10.31227/jipkp.2026.14.01",
  "10.31227/jklt.2025.09.11",
  "10.31227/jiki.2026.08.04",
  "10.31227/limas.2026.04.19",
  "10.31227/limas.2026.06.12"
];

let currentUser = readStorage(STORAGE_KEYS.CURRENT_USER, null);
let storedArticles = readStorage(STORAGE_KEYS.ARTICLES, null);
let articles = Array.isArray(storedArticles)
  ? storedArticles.filter((a) => a && !DEMO_DOIS.includes(a.doi))
  : defaultArticles;
writeStorage(STORAGE_KEYS.ARTICLES, articles);

const urlParams = new URLSearchParams(window.location.search);
let activeView = urlParams.get("view") === "mine" && currentUser ? "mine" : "all";
if (urlParams.get("view")) {
  window.history.replaceState({}, "", "publikasi.html");
}

let activeThemes = [];
let activeType = "";
let renderTimer = null;

// Elemen DOM Profil Drawer
const sideProfileAvatar = document.getElementById("sideProfileAvatar");
const sideProfileName = document.getElementById("sideProfileName");
const sideProfileRole = document.getElementById("sideProfileRole");
const sideProfileInst = document.getElementById("sideProfileInst");
const sideEditProfileBtn = document.getElementById("sideEditProfileBtn");
const sideAuthBtn = document.getElementById("sideAuthBtn");
const sideAdminBtn = document.getElementById("sideAdminBtn");
const sidePendingCount = document.getElementById("sidePendingCount");

// Elemen DOM Navigasi Drawer & Tab Cepat
const mobileSideToggle = document.getElementById("mobileSideToggle");
const appSidebar = document.getElementById("appSidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const closeSidebarBtn = document.getElementById("closeSidebarBtn");

const navHomeBtn = document.getElementById("navHomeBtn");
const navMyArticlesBtn = document.getElementById("navMyArticlesBtn");
const myArticlesCountBadge = document.getElementById("myArticlesCountBadge");

const tabAllPublikasiBtn = document.getElementById("tabAllPublikasiBtn");
const tabMinePublikasiBtn = document.getElementById("tabMinePublikasiBtn");

const sideTypeItems = document.querySelectorAll(".side-type-item");
const sideThemeItems = document.querySelectorAll(".side-theme-item");

// Elemen DOM Utama & Filter
const searchInput = document.getElementById("searchInput");
const resetFilterBtn = document.getElementById("resetFilterBtn");
const categoryFilter = document.getElementById("categoryFilter");
const sortFilter = document.getElementById("sortFilter");
const heroThemeButtons = document.querySelectorAll(".theme-chip");
const articlesGrid = document.getElementById("articlesGrid");
const resultCount = document.getElementById("resultCount");

// Elemen Modal Persetujuan Admin
const adminModal = document.getElementById("adminModal");
const closeAdminModal = document.getElementById("closeAdminModal");
const pendingListContainer = document.getElementById("pendingListContainer");

const toastNotification = document.getElementById("toastNotification");

function showToast(message) {
  if (!toastNotification) return;
  toastNotification.textContent = message;
  toastNotification.classList.remove("hidden");
  setTimeout(() => {
    toastNotification.classList.add("hidden");
  }, 3200);
}

function getInitials(name) {
  if (!name) return "TM";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function isUserArticle(article, user) {
  if (!user) return false;
  if (article.uploadedBy && user.email) {
    return article.uploadedBy.toLowerCase() === user.email.toLowerCase();
  }
  return (
    article.authors &&
    user.name &&
    article.authors.toLowerCase().includes(user.name.toLowerCase())
  );
}

function updateQuickViewTabs() {
  if (!tabAllPublikasiBtn || !tabMinePublikasiBtn) return;

  const isMine = activeView === "mine";
  tabAllPublikasiBtn.className = `btn ${isMine ? "btn-outline" : "btn-primary"} btn-xs`;
  tabMinePublikasiBtn.className = `btn ${isMine ? "btn-primary" : "btn-outline"} btn-xs${currentUser ? "" : " hidden"}`;
}

function updateAuthUI() {
  const pendingArticles = articles.filter((a) => a.status === "pending");
  if (sidePendingCount) sidePendingCount.textContent = pendingArticles.length;

  if (currentUser) {
    const initials = getInitials(currentUser.name);
    const roleLabel = currentUser.role === "admin" ? "Admin Limas" : "Penulis Terdaftar";
    const myArticles = articles.filter((a) => isUserArticle(a, currentUser));

    if (currentUser.avatar) {
      sideProfileAvatar.innerHTML = `<img src="${currentUser.avatar}" alt="Foto Profil" class="side-avatar-img" />`;
    } else {
      sideProfileAvatar.textContent = initials;
    }

    sideProfileName.textContent = currentUser.name;
    sideProfileRole.textContent = roleLabel;
    sideProfileInst.textContent = currentUser.bio
      ? `${currentUser.institution} • ${currentUser.bio}`
      : `${currentUser.institution} • ${currentUser.email}`;

    if (sideEditProfileBtn) sideEditProfileBtn.classList.remove("hidden");
    sideAuthBtn.textContent = "Keluar dari Akun";

    navMyArticlesBtn.classList.remove("hidden");
    myArticlesCountBadge.textContent = myArticles.length;

    if (currentUser.role === "admin") {
      sideAdminBtn.classList.remove("hidden");
    } else {
      sideAdminBtn.classList.add("hidden");
    }
  } else {
    sideProfileAvatar.textContent = "TM";
    sideProfileName.textContent = "Pengunjung Tamu";
    sideProfileRole.textContent = "Belum Masuk";
    sideProfileInst.textContent = "Masuk untuk mengunggah karya tulis ilmiah Limas.";

    if (sideEditProfileBtn) sideEditProfileBtn.classList.add("hidden");
    sideAuthBtn.textContent = "Masuk / Daftar Akun";

    navMyArticlesBtn.classList.add("hidden");
    sideAdminBtn.classList.add("hidden");

    if (activeView === "mine") {
      activeView = "all";
    }
  }

  updateQuickViewTabs();
}

sideAuthBtn.addEventListener("click", () => {
  if (currentUser) {
    currentUser = null;
    activeView = "all";
    writeStorage(STORAGE_KEYS.CURRENT_USER, null);
    updateAuthUI();
    renderArticles(true);
    showToast("Anda telah keluar dari akun.");
  } else {
    window.location.href = "login.html";
  }
});

// Panel Persetujuan Admin
function openAdminApprovalModal() {
  if (!currentUser || currentUser.role !== "admin") return;
  closeMobileSidebar();
  renderPendingQueue();
  adminModal.classList.remove("hidden");
}

sideAdminBtn.addEventListener("click", openAdminApprovalModal);

function renderPendingQueue() {
  const pendingItems = articles.filter((a) => a.status === "pending");

  if (pendingItems.length === 0) {
    pendingListContainer.innerHTML = `
      <div style="text-align:center; padding:28px; color:var(--text-muted); border:1px dashed var(--border); border-radius:10px;">
        Tidak ada naskah baru yang menunggu persetujuan saat ini.
      </div>
    `;
    return;
  }

  pendingListContainer.innerHTML = pendingItems
    .map(
      (item) => `
      <div class="pending-item">
        <div class="card-meta-top">
          <div class="badge-group">
            <span class="type-badge">${item.type}</span>
            <span class="badge">${item.category}</span>
          </div>
          <span class="theme-tag">Tema: ${item.theme} • ${item.year}</span>
        </div>
        <h4 style="font-family:var(--font-serif); margin:6px 0;">${item.title}</h4>
        <p style="font-size:0.84rem; color:var(--text-muted); margin-bottom:6px;">
          <strong>Pengunggah:</strong> ${item.authors} (${item.institution})
        </p>
        ${
          item.fileName
            ? `<p style="font-size:0.82rem; color:var(--primary); margin-bottom:8px;"><strong>Lampiran File:</strong> ${item.fileName} (${item.fileSize || ""})</p>`
            : ""
        }
        <p style="font-size:0.88rem; color:#334155;">${item.abstract}</p>
        <div class="pending-actions">
          <button type="button" class="btn btn-success approve-btn" data-id="${item.id}">
            ✓ Setujui & Terbitkan
          </button>
          <button type="button" class="btn btn-danger reject-btn" data-id="${item.id}">
            ✕ Tolak Naskah
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

closeAdminModal.addEventListener("click", () => adminModal.classList.add("hidden"));
adminModal.addEventListener("click", (e) => {
  if (e.target === adminModal) adminModal.classList.add("hidden");
});

pendingListContainer.addEventListener("click", (e) => {
  const approveBtn = e.target.closest(".approve-btn");
  const rejectBtn = e.target.closest(".reject-btn");

  if (approveBtn) {
    const id = Number(approveBtn.dataset.id);
    const target = articles.find((a) => a.id === id);
    if (target) {
      target.status = "approved";
      writeStorage(STORAGE_KEYS.ARTICLES, articles);
      updateAuthUI();
      updateStats();
      renderArticles(false);
      renderPendingQueue();
      showToast(`Naskah "${target.title.slice(0, 30)}..." telah disetujui dan diterbitkan!`);
    }
  }

  if (rejectBtn) {
    const id = Number(rejectBtn.dataset.id);
    articles = articles.filter((a) => a.id !== id);
    writeStorage(STORAGE_KEYS.ARTICLES, articles);
    updateAuthUI();
    renderArticles(false);
    renderPendingQueue();
    showToast("Naskah ditolak dan dihapus dari antrean.");
  }
});

// Ringkasan Statistik
function updateStats() {
  const approved = articles.filter((a) => a.status === "approved");
  document.getElementById("statArticles").textContent = approved.length;
  document.getElementById("statCitations").textContent = approved.reduce((sum, item) => sum + item.citations, 0);
  document.getElementById("statDownloads").textContent = approved.reduce((sum, item) => sum + item.downloads, 0);
}

// Kontrol Drawer Hamburger
function openMobileSidebar() {
  appSidebar.classList.add("open");
  sidebarBackdrop.classList.remove("hidden");
}

function closeMobileSidebar() {
  appSidebar.classList.remove("open");
  sidebarBackdrop.classList.add("hidden");
}

if (mobileSideToggle) mobileSideToggle.addEventListener("click", openMobileSidebar);
closeSidebarBtn.addEventListener("click", closeMobileSidebar);
sidebarBackdrop.addEventListener("click", closeMobileSidebar);

navHomeBtn.addEventListener("click", () => {
  closeMobileSidebar();
  activeView = "all";
  resetAllFilters();
});

navMyArticlesBtn.addEventListener("click", () => {
  if (!currentUser) return;
  closeMobileSidebar();
  activeView = "mine";
  renderArticles(true);
});

if (tabAllPublikasiBtn) {
  tabAllPublikasiBtn.addEventListener("click", () => {
    activeView = "all";
    renderArticles(true, 500);
  });
}

if (tabMinePublikasiBtn) {
  tabMinePublikasiBtn.addEventListener("click", () => {
    if (!currentUser) return;
    activeView = "mine";
    renderArticles(true, 500);
  });
}

function syncFilterHighlights() {
  updateQuickViewTabs();

  const selectedDropdownTheme = sortFilter ? sortFilter.value : "All";

  if (activeView === "mine") {
    navMyArticlesBtn.classList.add("active");
    navHomeBtn.classList.remove("active");
  } else {
    navMyArticlesBtn.classList.remove("active");
    const isHomeActive =
      !activeType &&
      activeThemes.length === 0 &&
      (!selectedDropdownTheme || selectedDropdownTheme === "All") &&
      categoryFilter.value === "all" &&
      !searchInput.value.trim();
    navHomeBtn.classList.toggle("active", isHomeActive);
  }

  sideTypeItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.type === activeType);
  });

  sideThemeItems.forEach((btn) => {
    const isActive =
      activeThemes.includes(btn.dataset.theme) ||
      btn.dataset.theme === selectedDropdownTheme;
    btn.classList.toggle("active", isActive);
  });

  heroThemeButtons.forEach((btn) => {
    const isActive =
      activeThemes.includes(btn.dataset.theme) ||
      btn.dataset.theme === selectedDropdownTheme;
    btn.classList.toggle("active", isActive);
  });
}

sideTypeItems.forEach((item) => {
  item.addEventListener("click", () => {
    const selectedType = item.dataset.type;
    activeType = activeType === selectedType ? "" : selectedType;
    if (categoryFilter) categoryFilter.value = activeType || "all";
    closeMobileSidebar();
    renderArticles(true);
  });
});

function selectTheme(themeName) {
  if (activeThemes.includes(themeName)) {
    activeThemes = activeThemes.filter((t) => t !== themeName);
  } else {
    activeThemes = [themeName];
  }
  if (sortFilter) {
    sortFilter.value = activeThemes.length > 0 ? activeThemes[0] : "All";
  }
  renderArticles(true);
}

sideThemeItems.forEach((item) => {
  item.addEventListener("click", () => {
    closeMobileSidebar();
    selectTheme(item.dataset.theme);
  });
});

heroThemeButtons.forEach((btn) => {
  btn.addEventListener("click", () => selectTheme(btn.dataset.theme));
});

function resetAllFilters() {
  searchInput.value = "";
  if (categoryFilter) categoryFilter.value = "all";
  if (sortFilter) sortFilter.value = "All";
  activeThemes = [];
  activeType = "";
  renderArticles(true);
}

resetFilterBtn.addEventListener("click", () => {
  activeView = "all";
  resetAllFilters();
  showToast("Menampilkan semua karya ilmiah");
});

function renderSkeletonCards(count = 3) {
  const skeletonTemplate = `
    <div class="article-card skeleton-card" aria-hidden="true">
      <div class="card-meta-top">
        <div class="badge-group">
          <span class="skeleton-box skeleton-badge-sm"></span>
          <span class="skeleton-box skeleton-badge-lg"></span>
        </div>
        <span class="skeleton-box skeleton-tag"></span>
      </div>
      <div class="skeleton-box skeleton-title"></div>
      <div class="skeleton-box skeleton-title-short"></div>
      <div class="skeleton-box skeleton-author"></div>
      <div class="skeleton-box skeleton-text"></div>
      <div class="skeleton-box skeleton-text" style="width: 84%; margin-bottom: 14px;"></div>
      <div class="card-footer">
        <div class="metrics">
          <span class="skeleton-box skeleton-metric"></span>
          <span class="skeleton-box skeleton-metric"></span>
          <span class="skeleton-box skeleton-metric"></span>
        </div>
        <span class="skeleton-box skeleton-btn"></span>
      </div>
    </div>
  `;

  articlesGrid.innerHTML = Array.from({ length: count })
    .map(() => skeletonTemplate)
    .join("");
}

function renderArticles(useSkeleton = false, delayMs = 1100) {
  syncFilterHighlights();
  clearTimeout(renderTimer);

  if (useSkeleton) {
    resultCount.textContent = "Memuat daftar karya ilmiah...";
    renderSkeletonCards(3);
    renderTimer = setTimeout(() => {
      executeRenderArticles();
    }, delayMs);
    return;
  }

  executeRenderArticles();
}

// Helper mencocokkan jenis karya tulis (KTI, Essai, Opini)
function matchesWorkType(article, selectedVal) {
  if (!selectedVal || selectedVal.toLowerCase() === "all") return true;

  const target = selectedVal.trim().toLowerCase();
  const artType = String(article.type || "").trim().toLowerCase();

  const TYPE_ALIASES = {
    kti: ["kti", "karya tulis ilmiah", "artikel", "artikel ilmiah", "jurnal"],
    essai: ["essai", "esai", "essay"],
    opini: ["opini", "artikel opini", "kolom"]
  };

  const allowedTypes = TYPE_ALIASES[target] || [target];
  return allowedTypes.some((alias) => artType === alias || artType.includes(alias));
}

// Helper mencocokkan tema kajian (termasuk kata kunci terkait)
function matchesThemeTopic(article, themeName) {
  if (!themeName || themeName === "All") return true;

  const THEME_ALIASES = {
    "Tata Kelola Digital": ["tata kelola digital", "spbe", "digital", "politik", "pemerintahan", "anggaran"],
    "Hukum": ["hukum", "tata negara", "regulasi", "konstitusi", "yuridis"],
    "Ekonomi": ["ekonomi", "umkm", "kreatif", "bisnis", "keuangan"],
    "Ketahanan Pangan": ["ketahanan pangan", "agrikultur", "pangan", "pertanian"],
    "Lingkungan": ["lingkungan", "ekonomi hijau", "pesisir", "mangrove", "konservasi", "energi"],
    "Demokrasi": ["demokrasi", "ruang sipil", "media sosial", "politik"],
    "Kebijakan Sosial": ["kebijakan sosial", "inklusi", "rentan", "disabilitas", "sosial"],
    "Kesehatan": ["kesehatan", "masyarakat", "medis", "hipertensi", "klinis"],
    "Diplomasi": ["diplomasi", "isu global", "paradiplomacy", "hubungan internasional"],
    "AI & Pendidikan": ["ai", "kecerdasan buatan", "pendidikan", "akademik", "pembelajaran mesin"]
  };

  const keywords = THEME_ALIASES[themeName] || [themeName.toLowerCase()];
  const searchableText = [
    article.theme || "",
    article.category || "",
    article.title || "",
    Array.isArray(article.keywords) ? article.keywords.join(" ") : ""
  ]
    .join(" ")
    .toLowerCase();

  return keywords.some((kw) => searchableText.includes(kw));
}

function executeRenderArticles() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedCategory = categoryFilter ? categoryFilter.value : "all";
  const selectedThemeDropdown = sortFilter ? sortFilter.value : "All";

  let filtered = articles.filter((article) => {
    if (activeView === "mine") {
      if (!isUserArticle(article, currentUser)) return false;
    } else {
      if (article.status !== "approved") return false;
    }

    // 1. Filter Jenis Karya Tulis (KTI / Essai / Opini)
    const effectiveType = selectedCategory !== "all" ? selectedCategory : activeType;
    const matchesType = matchesWorkType(article, effectiveType);

    // 2. Filter Tema Kajian (dari chip tema maupun dropdown sortFilter)
    const themesToCheck = [...activeThemes];
    if (selectedThemeDropdown && selectedThemeDropdown !== "All" && !themesToCheck.includes(selectedThemeDropdown)) {
      themesToCheck.push(selectedThemeDropdown);
    }

    const matchesTheme =
      themesToCheck.length === 0 ||
      themesToCheck.some((theme) => matchesThemeTopic(article, theme));

    // 3. Filter Kata Kunci Pencarian
    const matchesSearch =
      !query ||
      article.title.toLowerCase().includes(query) ||
      article.authors.toLowerCase().includes(query) ||
      article.institution.toLowerCase().includes(query) ||
      article.abstract.toLowerCase().includes(query) ||
      article.type.toLowerCase().includes(query) ||
      article.theme.toLowerCase().includes(query) ||
      article.category.toLowerCase().includes(query) ||
      (Array.isArray(article.keywords) && article.keywords.some((kw) => kw.toLowerCase().includes(query)));

    return matchesType && matchesTheme && matchesSearch;
  });

  filtered.sort((a, b) => b.year - a.year || b.id - a.id);

  const notes = [];
  const activeTypeLabel = selectedCategory !== "all" ? selectedCategory : activeType;
  if (activeTypeLabel) notes.push(`Jenis: ${activeTypeLabel}`);

  const activeThemeLabel =
    selectedThemeDropdown && selectedThemeDropdown !== "All"
      ? selectedThemeDropdown
      : activeThemes.join(", ");
  if (activeThemeLabel) notes.push(`Tema: ${activeThemeLabel}`);

  const filterNote = notes.length > 0 ? ` (${notes.join(" • ")})` : "";

  if (activeView === "mine") {
    resultCount.textContent = `Karya Tulis Saya: ${filtered.length} naskah${filterNote}`;
  } else {
    resultCount.textContent = `Menampilkan ${filtered.length} karya ilmiah${filterNote}`;
  }

  if (filtered.length === 0) {
    if (activeView === "mine") {
      articlesGrid.innerHTML = `
        <div class="article-card" style="text-align:center; padding: 40px;">
          <p style="margin-bottom: 14px; color: var(--text-muted);">
            Anda belum memiliki karya tulis ilmiah yang diunggah pada kategori ini.
          </p>
          <a href="unggah.html" class="btn btn-primary" style="text-decoration:none;">
            + Unggah Karya Ilmiah Pertama Anda
          </a>
        </div>
      `;
      return;
    }

    articlesGrid.innerHTML = `
      <div class="article-card" style="text-align:center; padding: 40px;">
        <p>Belum ada karya ilmiah yang diterbitkan pada kriteria ini.</p>
      </div>
    `;
    return;
  }

  articlesGrid.innerHTML = filtered
    .map((article) => {
      const statusBadgeHtml =
        activeView === "mine"
          ? article.status === "approved"
            ? `<span class="status-pill-approved">✓ Terbit</span>`
            : `<span class="status-pill-pending">⏳ Menunggu Persetujuan</span>`
          : "";

      const fileBadgeHtml = article.fileName
        ? `<span class="file-chip-tag">Dokumen: ${article.fileName}</span>`
        : "";

      const deleteBtnHtml =
        activeView === "mine"
          ? `<button type="button" class="btn btn-danger btn-sm delete-my-article-btn" data-id="${article.id}">Hapus</button>`
          : "";

      const readUrl = `baca.html?id=${article.id}`;

      return `
        <article class="article-card">
          <div class="card-meta-top">
            <div class="badge-group">
              <span class="type-badge">${article.type}</span>
              <span class="badge">${article.category}</span>
              ${statusBadgeHtml}
              ${fileBadgeHtml}
            </div>
            <span class="theme-tag">Tema: ${article.theme} • ${article.year}</span>
          </div>
          <h3 style="margin: 0;">
            <a href="${readUrl}" target="_blank" rel="noopener noreferrer" class="article-title" style="display:inline-block; text-decoration:none;">
              ${article.title}
            </a>
          </h3>
          <p class="article-authors">${article.authors} — <em>${article.institution}</em></p>
          <p class="article-abstract">${article.abstract}</p>
          <div class="card-footer">
            <div class="metrics">
              <span>Sitasi: <strong>${article.citations}</strong></span>
              <span>Unduhan: <strong>${article.downloads}</strong></span>
              <span>DOI: ${article.doi}</span>
            </div>
            <div class="card-action-group">
              ${deleteBtnHtml}
              <a href="${readUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline read-btn" style="text-decoration:none;">
                Baca Naskah
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

searchInput.addEventListener("input", () => renderArticles(true, 500));

if (categoryFilter) {
  categoryFilter.addEventListener("change", () => {
    activeType = categoryFilter.value === "all" ? "" : categoryFilter.value;
    renderArticles(true, 450);
  });
}

if (sortFilter) {
  sortFilter.addEventListener("change", () => {
    activeThemes = sortFilter.value === "All" ? [] : [sortFilter.value];
    renderArticles(true, 450);
  });
}

articlesGrid.addEventListener("click", (e) => {
  const deleteBtn = e.target.closest(".delete-my-article-btn");
  if (deleteBtn) {
    const id = Number(deleteBtn.dataset.id);
    if (confirm("Apakah Anda yakin ingin menghapus karya tulis ini?")) {
      articles = articles.filter((a) => a.id !== id);
      writeStorage(STORAGE_KEYS.ARTICLES, articles);
      updateAuthUI();
      updateStats();
      renderArticles(false);
      showToast("Karya tulis Anda telah dihapus.");
    }
  }
});

// Sinkronisasi jumlah unduhan secara otomatis jika pengguna mengunduh dari tab baca.html
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEYS.ARTICLES && e.newValue) {
    try {
      articles = JSON.parse(e.newValue).filter((a) => a && !DEMO_DOIS.includes(a.doi));
      updateStats();
      renderArticles(false);
    } catch (err) {}
  }
});

function applyHeaderSkeleton(durationMs = 1200) {
  const heroHeader = document.querySelector(".hero-card");
  const sideBar = document.querySelector(".side-tab");

  if (heroHeader) heroHeader.classList.add("skeleton-loading");
  if (sideBar) sideBar.classList.add("skeleton-loading");

  setTimeout(() => {
    if (heroHeader) heroHeader.classList.remove("skeleton-loading");
    if (sideBar) sideBar.classList.remove("skeleton-loading");
  }, durationMs);
}

updateAuthUI();
updateStats();
applyHeaderSkeleton(1200);
renderArticles(true, 1200);
// Pastikan renderTierWidgetHtml tersedia untuk semua halaman HTML
window.KalisTierSystem = window.KalisTierSystem || {};
if (typeof window.KalisTierSystem.renderTierWidgetHtml !== "function") {
  window.KalisTierSystem.renderTierWidgetHtml = function (stats) {
    const tierLabel = (stats && (stats.tierName || stats.tier)) ? (stats.tierName || stats.tier) : "Penulis Pemula";
    const points = (stats && typeof stats.points === "number") ? stats.points : 0;
    return `<div class="kalis-tier-box" style="margin-top:8px;padding:6px 10px;border-radius:8px;background:rgba(99,102,241,0.1);border:1px solid rgba(99,102,241,0.25);font-size:12px;">
              <strong>${tierLabel}</strong> • ${points} Poin
            </div>`;
  };
}
/* ==========================================================================
   KALIS — AUTO-MENU SIDEBAR + CS BOT (12 TOPIK PENGETAHUAN) & ESKALASI ADMIN
   ========================================================================== */
(function () {
  const TICKETS_KEY = "kalis_support_tickets_v1";
  const GUEST_IDS_KEY = "kalis_guest_ticket_ids_v1";
  const USER_KEY = "kalis_current_user_v1";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function formatMultiline(str) {
    return escapeHtml(str).replace(/\n/g, "<br>");
  }

  function formatNow() {
    return new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function getGuestTicketIds() {
    try {
      const raw = localStorage.getItem(GUEST_IDS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveGuestTicketId(id) {
    const ids = getGuestTicketIds();
    if (!ids.includes(id)) {
      ids.push(id);
      try {
        localStorage.setItem(GUEST_IDS_KEY, JSON.stringify(ids));
      } catch (e) {}
    }
  }

  // === BASIS PENGETAHUAN BOT ASISTEN KALIS (12 TOPIK + PENCOCOKAN BERBOBOT) ===
  function getBotResponse(subject, message, category) {
    const text = `${subject} ${message}`.toLowerCase();

    if (
      category === "Keluhan & Kendala Teknis" ||
      /\b(komplain|keluhan|error|bug|rusak|gagal terus|tidak bisa dibuka|bicara admin|hubungkan admin|operator|cs asli)\b/.test(text)
    ) {
      return null;
    }

    const knowledgeBase = [
      {
        keywords: ["lama", "berapa hari", "kapan tayang", "kurasi", "review", "tinjau", "verifikasi", "menunggu", "proses seleksi"],
        answer:
          "Proses kurasi kelengkapan metadata dan dokumen naskah oleh tim redaksi UKMF LIMAS membutuhkan waktu 1–2 hari kerja. Status peninjauan dapat Anda pantau langsung pada halaman Repositori Publikasi."
      },
      {
        keywords: ["revisi", "salah unggah", "salah upload", "ganti file", "edit naskah", "perbarui naskah", "hapus naskah", "perbaikan"],
        answer:
          "Jika Anda salah mengunggah file atau perlu memperbarui dokumen yang sudah terkirim, silakan cantumkan ID/Judul Naskah beserta detail perbaikannya di pesan lanjutan agar Admin Redaksi dapat membuka akses revisi atau mengganti file Anda."
      },
      {
        keywords: ["plagiarisme", "plagiat", "turnitin", "similarity", "kemiripan", "orisinalitas", "asli", "hak cipta", "pernah terbit"],
        answer:
          "Setiap naskah wajib merupakan karya asli penulis dengan tingkat kemiripan (similarity/Turnitin) maksimal 20%. Hak cipta tetap melekat pada penulis, sedangkan Portal Publikasi Limas berhak mempublikasikannya secara terbuka untuk kepentingan akademik."
      },
      {
        keywords: ["jenis karya", "tulisan apa saja", "esai", "kti", "karya tulis", "artikel", "opini", "resensi", "skripsi", "tugas kuliah", "lomba"],
        answer:
          "Portal Publikasi LIMAS menerima beragam karya tulis ilmiah seperti Karya Tulis Ilmiah (KTI), Esai Ilmiah, dan Opini dari tugas kuliah atau lomba yang telah dirapikan sesuai kaidah penulisan akademik."
      },
      {
        keywords: ["format", "template", "pdf", "docx", "word", "ukuran file", "maksimal", "struktur", "abstrak", "sitasi", "daftar pustaka", "apa", "chicago"],
        answer:
          "Naskah wajib berformat PDF atau DOCX (ukuran maksimal 10 MB) dengan struktur standar: Judul, Nama Penulis & Afiliasi, Abstrak, Kata Kunci, Pendahuluan, Metode, Pembahasan, Kesimpulan, serta Daftar Pustaka (gaya APA edisi ke-7 atau Chicago)."
      },
      {
        keywords: ["cara unggah", "cara upload", "mengunggah", "kirim naskah", "submit", "tim", "kelompok", "anggota", "penulis kedua", "co-author"],
        answer:
          "Langkah unggah naskah: (1) Masuk ke akun penulis, (2) Pilih menu 'Unggah Naskah' di sidebar atau tombol '+ Unggah Naskah', (3) Isi metadata dan lampirkan dokumen. Untuk karya tim/kelompok, cantumkan seluruh nama anggota pada kolom penulis sesuai urutan kontribusi."
      },
      {
        keywords: ["unduh", "download", "baca naskah", "akses gratis", "tanpa login", "mengutip", "sitasi karya"],
        answer:
          "Seluruh naskah yang telah terbit di Portal Publikasi LIMAS dapat dibaca dan diunduh secara terbuka (open access) oleh pengunjung maupun mahasiswa tanpa harus login. Cantumkan nama penulis, tahun, judul naskah, dan nama Portal Publikasi LIMAS saat mengutip."
      },
      {
        keywords: ["sertifikat", "loa", "surat keterangan", "bukti publikasi", "bukti terbit", "skpi", "portofolio"],
        answer:
          "Setiap naskah yang lolos kurasi akan memperoleh halaman publikasi permanen di Portal Publikasi LIMAS yang dapat dilampirkan sebagai bukti karya ilmiah untuk SKPI maupun portofolio akademik. Jika memerlukan surat keterangan terbit resmi dari UKMF LIMAS, silakan ajukan melalui tiket ini agar diteruskan ke Admin."
      },
      {
        keywords: ["forum", "diskusi", "chat", "obrolan", "mengobrol", "tanya penulis"],
        answer:
          "Untuk berdiskusi atau mengobrol secara terbuka dengan sesama penulis dan anggota UKMF LIMAS, buka menu garis tiga (sidebar) di pojok kiri atas lalu pilih 'Forum Diskusi Umum'."
      },
      {
        keywords: ["login", "masuk", "daftar", "registrasi", "password", "sandi", "lupa sandi", "buat akun", "edit profil", "ganti nama", "nim"],
        answer:
          "Klik tombol 'Masuk / Daftar Akun' di menu sidebar untuk masuk atau mendaftarkan akun baru menggunakan email aktif. Setelah masuk, Anda dapat memperbarui nama, NIM, dan program studi melalui tombol 'Edit Profil' di panel akun."
      },
      {
        keywords: ["biaya", "bayar", "gratis", "tarif", "berbayar", "pungutan"],
        answer:
          "Seluruh proses pengunggahan, kurasi redaksi, hingga publikasi karya tulis ilmiah di Portal Publikasi UKMF LIMAS FISIP Universitas Jember sepenuhnya gratis (tidak dipungut biaya apa pun)."
      },
      {
        keywords: ["limas", "profil", "tentang", "sekretariat", "fisip", "unej", "universitas jember", "jam kerja", "operasional", "redaksi"],
        answer:
          "Kalis adalah portal repositori ilmiah resmi yang dikelola oleh UKMF LIMAS (Lingkar Mahasiswa Studi Sosial dan Politik) FISIP Universitas Jember. Layanan kurasi dan respons Admin aktif pada hari kerja (Senin–Jumat, pukul 08.00–16.00 WIB)."
      }
    ];

    let bestMatch = null;
    let highestScore = 0;

    for (const item of knowledgeBase) {
      let score = 0;
      for (const kw of item.keywords) {
        if (text.includes(kw)) {
          score += kw.includes(" ") ? 2 : 1;
        }
      }
      if (score > highestScore) {
        highestScore = score;
        bestMatch = item.answer;
      }
    }

    return highestScore > 0 ? bestMatch : null;
  }

  function loadTickets() {
    try {
      const raw = localStorage.getItem(TICKETS_KEY);
      if (raw === null) {
        const initialSample = [
          {
            id: "TKT-2026001",
            senderName: "Nadia Putri Maharani",
            senderEmail: "nadia.fisip@unej.ac.id",
            senderRole: "Penulis Terdaftar",
            category: "Unggah & Kurasi Naskah",
            subject: "Estimasi waktu peninjauan naskah KTI baru",
            message:
              "Halo, kira-kira berapa lama proses kurasi hingga naskah tayang di halaman publikasi?",
            createdAt: "24 Nov 2026, 09:15",
            status: "bot_answered",
            unreadByUser: false,
            unreadByAdmin: false,
            replies: [
              {
                id: "REP-101",
                senderName: "Bot Asisten Portal Publikasi LIMAS",
                senderRole: "bot",
                text: "Proses kurasi kelengkapan metadata dan dokumen naskah oleh tim redaksi UKMF LIMAS membutuhkan waktu 1–2 hari kerja. Status peninjauan dapat Anda pantau langsung pada halaman Publikasi.",
                createdAt: "24 Nov 2026, 09:15"
              }
            ]
          }
        ];
        localStorage.setItem(TICKETS_KEY, JSON.stringify(initialSample));
        return initialSample;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveTickets(tickets) {
    try {
      localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets));
    } catch (e) {}
  }

  function getUserTickets(allTickets, user) {
    if (user && user.email) {
      const emailLower = user.email.toLowerCase();
      return allTickets.filter(
        (t) => (t.senderEmail || "").toLowerCase() === emailLower
      );
    }
    const guestIds = getGuestTicketIds();
    return allTickets.filter((t) => guestIds.includes(t.id));
  }

  function injectSidebarLinks() {
    const sideMenu = document.querySelector(".side-menu-card");
    if (!sideMenu) return;

    const currentPath = window.location.pathname;
    const isForumPage = currentPath.endsWith("diskusi.html");
    const isHelpPage = currentPath.endsWith("bantuan.html");

    if (!sideMenu.querySelector('a[href="diskusi.html"]')) {
      const forumLink = document.createElement("a");
      forumLink.href = "diskusi.html";
      forumLink.className = "side-nav-item" + (isForumPage ? " active" : "");
      forumLink.style.textDecoration = "none";
      forumLink.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
        </svg>
        <span>Forum Diskusi Umum</span>
      `;
      sideMenu.appendChild(forumLink);
    }

    if (!sideMenu.querySelector('a[href="bantuan.html"]')) {
      const helpLink = document.createElement("a");
      helpLink.href = "bantuan.html";
      helpLink.className = "side-nav-item" + (isHelpPage ? " active" : "");
      helpLink.style.textDecoration = "none";
      helpLink.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        <span>Pusat Bantuan & CS</span>
      `;
      sideMenu.appendChild(helpLink);
    }
  }

  function injectStyles() {
    if (document.getElementById("kalis-cs-styles")) return;
    const style = document.createElement("style");
    style.id = "kalis-cs-styles";
    style.textContent = `
      .kcs-fab {
        position: fixed;
        right: 22px;
        bottom: 22px;
        z-index: 320;
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 12px 18px;
        border-radius: 999px;
        background: linear-gradient(150deg, #111927 0%, #162238 70%, #223352 100%);
        color: #fcfbf8;
        border: 1.5px solid #c8963e;
        box-shadow: 0 14px 32px rgba(17, 25, 39, 0.28);
        font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
        font-size: 0.86rem;
        font-weight: 600;
        cursor: pointer;
        transition: transform 0.25s ease, box-shadow 0.25s ease;
      }
      .kcs-fab:hover {
        transform: translateY(-3px);
        box-shadow: 0 18px 36px rgba(17, 25, 39, 0.34);
      }
      .kcs-fab-icon {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: rgba(200, 150, 62, 0.2);
        color: #f3d299;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .kcs-fab-badge {
        background: #9a3412;
        color: #ffffff;
        border: 1px solid #fed7aa;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 999px;
        line-height: 1.2;
      }
      .kcs-fab-badge.hidden {
        display: none;
      }

      .kcs-panel {
        position: fixed;
        right: 22px;
        bottom: 82px;
        width: 430px;
        max-width: calc(100vw - 28px);
        max-height: calc(100vh - 110px);
        background: #ffffff;
        border: 1px solid #e2dcd0;
        border-top: 3.5px solid #c8963e;
        border-radius: 18px;
        box-shadow: 0 24px 54px -12px rgba(17, 25, 39, 0.32);
        z-index: 330;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
        color: #18181b;
      }
      .kcs-panel.hidden {
        display: none;
      }

      .kcs-header {
        background: linear-gradient(160deg, #111927 0%, #192740 72%, #213252 100%);
        color: #ffffff;
        padding: 16px 20px;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .kcs-header-title {
        font-family: "Merriweather", Georgia, serif;
        font-size: 1.02rem;
        font-weight: 700;
        margin: 0 0 3px;
        color: #ffffff;
      }
      .kcs-header-sub {
        font-size: 0.76rem;
        color: rgba(244, 241, 234, 0.8);
        margin: 0;
      }
      .kcs-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .kcs-icon-btn {
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.22);
        color: #ffffff;
        border-radius: 8px;
        padding: 5px 9px;
        font-size: 0.76rem;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .kcs-tabs {
        display: flex;
        background: #fcfbf8;
        border-bottom: 1px solid #e2dcd0;
        padding: 0 12px;
        gap: 4px;
      }
      .kcs-tab {
        appearance: none;
        border: none;
        background: transparent;
        padding: 11px 12px;
        font-size: 0.8rem;
        font-weight: 600;
        color: #52525b;
        cursor: pointer;
        border-bottom: 2.5px solid transparent;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .kcs-tab.active {
        color: #162238;
        border-bottom-color: #c8963e;
      }
      .kcs-tab-count {
        background: #f1ede4;
        color: #9a6b1f;
        border: 1px solid #dfd7c7;
        font-size: 0.7rem;
        padding: 1px 6px;
        border-radius: 999px;
      }

      .kcs-body {
        padding: 16px 18px;
        overflow-y: auto;
        flex: 1;
        background: #f7f5f0;
      }

      .kcs-card {
        background: #ffffff;
        border: 1px solid #e2dcd0;
        border-radius: 12px;
        padding: 14px 16px;
        margin-bottom: 12px;
      }

      .kcs-quick-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
      }
      .kcs-quick-chip {
        background: #fcfbf8;
        border: 1px solid #dfd7c7;
        color: #162238;
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 0.72rem;
        font-weight: 600;
        cursor: pointer;
      }
      .kcs-quick-chip:hover {
        background: #f1ede4;
        border-color: #c8963e;
      }

      .kcs-field {
        margin-bottom: 11px;
      }
      .kcs-field label {
        display: block;
        font-size: 0.78rem;
        font-weight: 600;
        color: #18181b;
        margin-bottom: 4px;
      }
      .kcs-input,
      .kcs-select,
      .kcs-textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 11px;
        border: 1px solid #c8bfae;
        border-radius: 8px;
        background: #ffffff;
        font-family: inherit;
        font-size: 0.84rem;
        color: #18181b;
      }

      .kcs-btn-primary {
        width: 100%;
        padding: 10px 14px;
        border-radius: 9px;
        border: none;
        background: #162238;
        color: #fcfbf8;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
      }

      .kcs-btn-gold {
        padding: 8px 13px;
        border-radius: 8px;
        border: 1px solid #c8963e;
        background: #c8963e;
        color: #111927;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
      }

      .kcs-btn-outline {
        padding: 6px 11px;
        border-radius: 7px;
        border: 1px solid #c8bfae;
        background: #ffffff;
        color: #162238;
        font-size: 0.76rem;
        font-weight: 600;
        cursor: pointer;
      }

      .kcs-btn-danger-soft {
        padding: 5px 10px;
        border-radius: 7px;
        border: 1px solid #fecaca;
        background: #fef2f2;
        color: #b91c1c;
        font-size: 0.73rem;
        font-weight: 600;
        cursor: pointer;
      }
      .kcs-btn-danger-soft:hover {
        background: #fee2e2;
      }

      .kcs-ticket-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
        flex-wrap: wrap;
      }
      .kcs-status {
        font-size: 0.7rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 5px;
      }
      .kcs-status.open {
        background: #fefce8;
        color: #9a6b1f;
        border: 1px solid #fde68a;
      }
      .kcs-status.bot_answered {
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
      }
      .kcs-status.answered {
        background: #f0fdf4;
        color: #166534;
        border: 1px solid #bbf7d0;
      }
      .kcs-ticket-cat {
        font-size: 0.72rem;
        color: #52525b;
        font-weight: 600;
      }
      .kcs-ticket-subject {
        font-size: 0.9rem;
        font-weight: 700;
        color: #162238;
        margin: 0 0 4px;
      }
      .kcs-ticket-meta {
        font-size: 0.74rem;
        color: #52525b;
        margin-bottom: 8px;
      }
      .kcs-ticket-msg {
        font-size: 0.83rem;
        line-height: 1.55;
        color: #27272a;
        background: #fcfbf8;
        border: 1px solid #e2dcd0;
        border-radius: 8px;
        padding: 9px 11px;
        margin-bottom: 10px;
      }

      .kcs-reply-box {
        background: #f4f1ea;
        border: 1px solid #dfd7c7;
        border-left: 3.5px solid #c8963e;
        border-radius: 8px;
        padding: 9px 11px;
        margin-top: 8px;
      }
      .kcs-reply-box.is-bot-reply {
        background: #f8fafc;
        border-color: #cbd5e1;
        border-left-color: #2563eb;
      }
      .kcs-reply-box.is-user-followup {
        background: #ffffff;
        border-left-color: #162238;
      }
      .kcs-reply-head {
        display: flex;
        justify-content: space-between;
        font-size: 0.73rem;
        font-weight: 700;
        color: #162238;
        margin-bottom: 4px;
      }
      .kcs-reply-text {
        font-size: 0.82rem;
        line-height: 1.55;
        color: #18181b;
      }

      .kcs-escalate-btn {
        width: 100%;
        margin-top: 9px;
        padding: 7px 10px;
        border-radius: 7px;
        border: 1px dashed #c8963e;
        background: #fefce8;
        color: #9a6b1f;
        font-size: 0.77rem;
        font-weight: 700;
        cursor: pointer;
      }
      .kcs-escalate-btn:hover {
        background: #fef9c3;
      }

      .kcs-alert {
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
        color: #166534;
        font-size: 0.8rem;
        font-weight: 600;
        padding: 9px 12px;
        border-radius: 8px;
        margin-bottom: 12px;
      }

      @media (max-width: 480px) {
        .kcs-fab {
          right: 14px;
          bottom: 14px;
          padding: 10px 14px;
        }
        .kcs-panel {
          right: 10px;
          bottom: 70px;
          width: calc(100vw - 20px);
        }
      }
    `;
    document.head.appendChild(style);
  }

  let activeTab = "ask";
  let adminFilter = "open";
  let flashMessage = "";

  function initHelpWidget() {
    injectSidebarLinks();

    const p = window.location.pathname;
    if (p.endsWith("bantuan.html") || p.endsWith("diskusi.html")) return;

    injectStyles();

    const user = getCurrentUser();
    const isAdmin = user && user.role === "admin";
    if (isAdmin) activeTab = "admin";

    const wrapper = document.createElement("div");
    wrapper.id = "kalisCustomerServiceRoot";
    wrapper.innerHTML = `
      <button type="button" id="kcsToggleBtn" class="kcs-fab" aria-label="Buka Pusat Bantuan & CS">
        <span class="kcs-fab-icon" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        </span>
        <span id="kcsFabLabel">${isAdmin ? "Panel Keluhan Admin" : "Bantuan & CS"}</span>
        <span id="kcsFabBadge" class="kcs-fab-badge hidden">0</span>
      </button>

      <section id="kcsPanel" class="kcs-panel hidden" aria-label="Pusat Bantuan Kalis">
        <div class="kcs-header">
          <div>
            <h3 class="kcs-header-title">${isAdmin ? "Layanan Redaksi — Mode Admin" : "Asisten Bantuan & CS Kalis"}</h3>
            <p class="kcs-header-sub">${isAdmin ? "Tiket yang diteruskan bot untuk dijawab Admin" : "Dijawab cepat oleh Bot, atau diteruskan ke Admin"}</p>
          </div>
          <div class="kcs-header-actions">
            <a href="bantuan.html" class="kcs-icon-btn" title="Buka Layar Penuh">Layar Penuh</a>
            <button type="button" id="kcsCloseBtn" class="kcs-icon-btn" aria-label="Tutup">&times;</button>
          </div>
        </div>

        <div id="kcsTabsBar" class="kcs-tabs"></div>
        <div id="kcsBody" class="kcs-body"></div>
      </section>
    `;

    document.body.appendChild(wrapper);

    const toggleBtn = document.getElementById("kcsToggleBtn");
    const closeBtn = document.getElementById("kcsCloseBtn");
    const panel = document.getElementById("kcsPanel");

    toggleBtn.addEventListener("click", () => {
      const opening = panel.classList.contains("hidden");
      panel.classList.toggle("hidden");
      if (opening) {
        markVisibleTicketsAsRead();
        renderPanelContent();
      }
    });

    closeBtn.addEventListener("click", () => panel.classList.add("hidden"));

    updateBadgeCount();
    renderPanelContent();

    window.addEventListener("storage", (e) => {
      if (e.key === TICKETS_KEY) {
        updateBadgeCount();
        if (!panel.classList.contains("hidden")) renderPanelContent();
      }
    });
  }

  function markVisibleTicketsAsRead() {
    const user = getCurrentUser();
    const isAdmin = user && user.role === "admin";
    const tickets = loadTickets();
    let changed = false;

    if (!isAdmin && activeTab === "history") {
      getUserTickets(tickets, user).forEach((t) => {
        if (t.unreadByUser) {
          t.unreadByUser = false;
          changed = true;
        }
      });
    }

    if (changed) {
      saveTickets(tickets);
      updateBadgeCount();
    }
  }

  function updateBadgeCount() {
    const badge = document.getElementById("kcsFabBadge");
    if (!badge) return;

    const user = getCurrentUser();
    const isAdmin = user && user.role === "admin";
    const tickets = loadTickets();

    const count = isAdmin
      ? tickets.filter((t) => t.status === "open").length
      : getUserTickets(tickets, user).filter((t) => t.unreadByUser).length;

    if (count > 0) {
      badge.textContent = count;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  function getStatusLabel(status) {
    if (status === "answered") return { cls: "answered", text: "Dijawab Admin" };
    if (status === "bot_answered") return { cls: "bot_answered", text: "Dijawab Bot Asisten" };
    return { cls: "open", text: "Diteruskan ke Admin" };
  }

  function renderPanelContent() {
    const tabsBar = document.getElementById("kcsTabsBar");
    const body = document.getElementById("kcsBody");
    if (!tabsBar || !body) return;

    const user = getCurrentUser();
    const isAdmin = user && user.role === "admin";
    const allTickets = loadTickets();
    const myTickets = getUserTickets(allTickets, user);
    const openAdminCount = allTickets.filter((t) => t.status === "open").length;

    if (isAdmin) {
      tabsBar.innerHTML = `
        <button type="button" class="kcs-tab ${activeTab === "admin" ? "active" : ""}" data-tab="admin">
          Perlu Jawaban Admin <span class="kcs-tab-count">${openAdminCount}</span>
        </button>
      `;
    } else {
      tabsBar.innerHTML = `
        <button type="button" class="kcs-tab ${activeTab === "ask" ? "active" : ""}" data-tab="ask">
          Tanya Bot / Admin
        </button>
        <button type="button" class="kcs-tab ${activeTab === "history" ? "active" : ""}" data-tab="history">
          Riwayat & Balasan <span class="kcs-tab-count">${myTickets.length}</span>
        </button>
      `;
    }

    tabsBar.querySelectorAll("button.kcs-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        flashMessage = "";
        markVisibleTicketsAsRead();
        renderPanelContent();
      });
    });

    const alertHtml = flashMessage ? `<div class="kcs-alert">${escapeHtml(flashMessage)}</div>` : "";

    if (!isAdmin && activeTab === "ask") {
      body.innerHTML = `
        ${alertHtml}
        <form id="kcsNewTicketForm" class="kcs-card" style="margin-bottom:0;">
          <div style="font-size:0.74rem; font-weight:600; color:#52525b; margin-bottom:6px;">Topik Cepat Bot:</div>
          <div class="kcs-quick-chips">
            <button type="button" class="kcs-quick-chip" data-qsubj="Estimasi waktu kurasi naskah" data-qmsg="Berapa lama proses kurasi hingga naskah tayang?">Durasi Kurasi</button>
            <button type="button" class="kcs-quick-chip" data-qsubj="Ketentuan format & batas plagiarisme" data-qmsg="Apa saja syarat format file dan batas maksimal plagiarisme naskah?">Format & Plagiarisme</button>
            <button type="button" class="kcs-quick-chip" data-qsubj="Bukti publikasi / sertifikat SKPI" data-qmsg="Apakah penulis mendapatkan bukti terbit atau sertifikat untuk SKPI?">Bukti Terbit & SKPI</button>
            <button type="button" class="kcs-quick-chip" data-qsubj="Unggah karya tim / co-author" data-qmsg="Bagaimana cara mengunggah naskah yang ditulis secara berkelompok?">Naskah Tim</button>
          </div>

          <div class="kcs-field">
            <label>Nama Lengkap *</label>
            <input type="text" id="kcsName" class="kcs-input" required value="${user ? escapeHtml(user.name) : ""}" placeholder="Nama lengkap Anda" />
          </div>
          <div class="kcs-field">
            <label>Email Aktif *</label>
            <input type="email" id="kcsEmail" class="kcs-input" required value="${user ? escapeHtml(user.email) : ""}" placeholder="nama@email.com" />
          </div>
          <div class="kcs-field">
            <label>Kategori Bantuan *</label>
            <select id="kcsCategory" class="kcs-select" required>
              <option value="Unggah & Kurasi Naskah">Unggah & Kurasi Naskah</option>
              <option value="Format, Plagiarisme & Sitasi">Format, Plagiarisme & Sitasi</option>
              <option value="Bukti Publikasi & SKPI">Bukti Publikasi & SKPI</option>
              <option value="Akun & Akses Login">Akun & Akses Login</option>
              <option value="Keluhan & Kendala Teknis">Keluhan & Kendala Teknis</option>
              <option value="Pertanyaan Umum">Pertanyaan Umum</option>
            </select>
          </div>
          <div class="kcs-field">
            <label>Subjek *</label>
            <input type="text" id="kcsSubject" class="kcs-input" required placeholder="Ringkasan pertanyaan Anda" />
          </div>
          <div class="kcs-field">
            <label>Detail Pertanyaan / Keluhan *</label>
            <textarea id="kcsMessage" class="kcs-textarea" rows="3" required placeholder="Tuliskan pertanyaan Anda. Bot akan menjawab otomatis atau meneruskannya ke Admin..."></textarea>
          </div>
          <button type="submit" class="kcs-btn-primary">Kirim Pertanyaan</button>
        </form>
      `;

      body.querySelectorAll(".kcs-quick-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          document.getElementById("kcsSubject").value = chip.dataset.qsubj;
          document.getElementById("kcsMessage").value = chip.dataset.qmsg;
        });
      });

      document.getElementById("kcsNewTicketForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const senderName = document.getElementById("kcsName").value.trim();
        const senderEmail = document.getElementById("kcsEmail").value.trim();
        const category = document.getElementById("kcsCategory").value;
        const subject = document.getElementById("kcsSubject").value.trim();
        const message = document.getElementById("kcsMessage").value.trim();
        if (!senderName || !senderEmail || !subject || !message) return;

        const botReplyText = getBotResponse(subject, message, category);
        const now = formatNow();

        const newTicket = {
          id: "TKT-" + Date.now(),
          senderName,
          senderEmail,
          senderRole: user ? "Penulis Terdaftar" : "Pengunjung Tamu",
          category,
          subject,
          message,
          createdAt: now,
          status: botReplyText ? "bot_answered" : "open",
          unreadByUser: false,
          unreadByAdmin: !botReplyText,
          replies: [
            {
              id: "REP-" + Date.now(),
              senderName: "Bot Asisten Kalis",
              senderRole: "bot",
              text: botReplyText
                ? botReplyText
                : "Pertanyaan/keluhan Anda memerlukan penanganan langsung dari tim redaksi. Tiket ini telah otomatis diteruskan ke Admin UKMF LIMAS. Mohon tunggu tanggapan Admin.",
              createdAt: now
            }
          ]
        };

        const tickets = loadTickets();
        tickets.unshift(newTicket);
        saveTickets(tickets);
        saveGuestTicketId(newTicket.id);
        updateBadgeCount();

        flashMessage = botReplyText
          ? "Bot Asisten Portal Publikasi LIMAS telah menjawab pertanyaan Anda!"
          : "Pertanyaan tidak dapat dijawab bot dan telah diteruskan ke Admin.";
        activeTab = "history";
        renderPanelContent();
      });
      return;
    }

    if (!isAdmin && activeTab === "history") {
      if (myTickets.length === 0) {
        body.innerHTML = `
          ${alertHtml}
          <div class="kcs-card" style="text-align:center; padding:24px 16px;">
            <p style="font-weight:700; color:#162238; margin:0 0 6px;">Belum Ada Riwayat Pertanyaan</p>
            <p style="font-size:0.82rem; color:#52525b; margin:0 0 12px;">Ajukan pertanyaan ke Bot Asisten atau Admin Redaksi.</p>
            <button type="button" id="kcsGoAskBtn" class="kcs-btn-primary">Tulis Pertanyaan</button>
          </div>
        `;
        document.getElementById("kcsGoAskBtn")?.addEventListener("click", () => {
          activeTab = "ask";
          renderPanelContent();
        });
        return;
      }

      body.innerHTML =
        alertHtml +
        `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
          <span style="font-size:0.75rem; font-weight:600; color:#52525b;">Menampilkan ${myTickets.length} tiket</span>
          <button type="button" id="kcsClearUserHistoryBtn" class="kcs-btn-danger-soft">
            Bersihkan Riwayat
          </button>
        </div>` +
        myTickets
          .map((t) => {
            const st = getStatusLabel(t.status);
            const repliesHtml = (t.replies || [])
              .map((r) => {
                const roleCls =
                  r.senderRole === "bot"
                    ? "is-bot-reply"
                    : r.senderRole === "admin"
                    ? ""
                    : "is-user-followup";
                return `
                  <div class="kcs-reply-box ${roleCls}">
                    <div class="kcs-reply-head">
                      <span>${escapeHtml(r.senderName)}</span>
                      <span style="font-weight:400; color:#52525b;">${escapeHtml(r.createdAt)}</span>
                    </div>
                    <div class="kcs-reply-text">${formatMultiline(r.text)}</div>
                  </div>
                `;
              })
              .join("");

            const escalateBtnHtml =
              t.status === "bot_answered"
                ? `<button type="button" class="kcs-escalate-btn" data-escalate-id="${escapeHtml(t.id)}">
                    Jawaban bot belum membantu? Hubungkan ke Admin
                  </button>`
                : "";

            return `
              <div class="kcs-card">
                <div class="kcs-ticket-top">
                  <span class="kcs-ticket-cat">${escapeHtml(t.category)}</span>
                  <span class="kcs-status ${st.cls}">${st.text}</span>
                </div>
                <h4 class="kcs-ticket-subject">${escapeHtml(t.subject)}</h4>
                <div class="kcs-ticket-meta">ID: ${escapeHtml(t.id)} • ${escapeHtml(t.createdAt)}</div>
                <div class="kcs-ticket-msg">${formatMultiline(t.message)}</div>
                ${repliesHtml}
                ${escalateBtnHtml}
                <form class="kcs-followup-form" data-id="${escapeHtml(t.id)}" style="margin-top:10px; display:flex; gap:6px;">
                  <input type="text" class="kcs-input" placeholder="Balas pesan (otomatis ke Admin)..." required />
                  <button type="submit" class="kcs-btn-outline">Kirim</button>
                </form>
              </div>
            `;
          })
          .join("");

      document.getElementById("kcsClearUserHistoryBtn")?.addEventListener("click", () => {
        if (!confirm("Hapus semua riwayat tiket bantuan Anda?")) return;
        const myIds = new Set(myTickets.map((t) => t.id));
        const remaining = loadTickets().filter((t) => !myIds.has(t.id));
        saveTickets(remaining);
        if (!user || !user.email) {
          try {
            localStorage.removeItem(GUEST_IDS_KEY);
          } catch (e) {}
        }
        updateBadgeCount();
        flashMessage = "Riwayat tiket Anda berhasil dibersihkan.";
        renderPanelContent();
      });

      body.querySelectorAll("[data-escalate-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tickets = loadTickets();
          const target = tickets.find((item) => item.id === btn.dataset.escalateId);
          if (target) {
            target.status = "open";
            target.unreadByAdmin = true;
            target.replies = target.replies || [];
            target.replies.push({
              id: "REP-" + Date.now(),
              senderName: "Bot Asisten Kalis",
              senderRole: "bot",
              text: "Baik, percakapan ini telah diteruskan ke Admin Redaksi UKMF LIMAS. Mohon tunggu balasan Admin.",
              createdAt: formatNow()
            });
            saveTickets(tickets);
            updateBadgeCount();
            flashMessage = "Tiket berhasil dihubungkan ke Admin!";
            renderPanelContent();
          }
        });
      });

      body.querySelectorAll(".kcs-followup-form").forEach((form) => {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const text = form.querySelector("input").value.trim();
          if (!text) return;
          const tickets = loadTickets();
          const target = tickets.find((item) => item.id === form.dataset.id);
          if (target) {
            target.replies = target.replies || [];
            target.replies.push({
              id: "REP-" + Date.now(),
              senderName: target.senderName,
              senderRole: "user",
              text,
              createdAt: formatNow()
            });
            target.status = "open";
            target.unreadByAdmin = true;
            saveTickets(tickets);
            updateBadgeCount();
            flashMessage = "Pesan lanjutan diteruskan ke Admin.";
            renderPanelContent();
          }
        });
      });
      return;
    }

    // Mode Admin
    const filtered = allTickets.filter((t) => {
      if (adminFilter === "open") return t.status === "open";
      if (adminFilter === "bot_answered") return t.status === "bot_answered";
      if (adminFilter === "answered") return t.status === "answered";
      return true;
    });

    const clearAllAdminBtnHtml =
      allTickets.length > 0
        ? `<button type="button" id="kcsClearAllAdminBtn" class="kcs-btn-danger-soft" style="margin-left:auto;">Bersihkan Riwayat</button>`
        : "";

    body.innerHTML =
      alertHtml +
      `<div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-bottom:12px;">
        <button type="button" class="kcs-btn-outline" data-filter="open" style="${adminFilter === "open" ? "background:#162238;color:#fff;" : ""}">Perlu Admin (${openAdminCount})</button>
        <button type="button" class="kcs-btn-outline" data-filter="bot_answered" style="${adminFilter === "bot_answered" ? "background:#162238;color:#fff;" : ""}">Dijawab Bot</button>
        <button type="button" class="kcs-btn-outline" data-filter="answered" style="${adminFilter === "answered" ? "background:#162238;color:#fff;" : ""}">Selesai</button>
        <button type="button" class="kcs-btn-outline" data-filter="all" style="${adminFilter === "all" ? "background:#162238;color:#fff;" : ""}">Semua</button>
        ${clearAllAdminBtnHtml}
      </div>` +
      (filtered.length === 0
        ? `<div class="kcs-card" style="text-align:center; padding:24px; color:#52525b;">Tidak ada tiket pada kategori ini.</div>`
        : filtered
            .map((t) => {
              const st = getStatusLabel(t.status);
              const repliesHtml = (t.replies || [])
                .map((r) => {
                  const roleCls =
                    r.senderRole === "bot"
                      ? "is-bot-reply"
                      : r.senderRole === "admin"
                      ? ""
                      : "is-user-followup";
                  return `
                    <div class="kcs-reply-box ${roleCls}">
                      <div class="kcs-reply-head">
                        <span>${escapeHtml(r.senderName)}</span>
                        <span style="font-weight:400; color:#52525b;">${escapeHtml(r.createdAt)}</span>
                      </div>
                      <div class="kcs-reply-text">${formatMultiline(r.text)}</div>
                    </div>
                  `;
                })
                .join("");

              return `
                <div class="kcs-card">
                  <div class="kcs-ticket-top">
                    <span class="kcs-ticket-cat">${escapeHtml(t.category)}</span>
                    <span class="kcs-status ${st.cls}">${st.text}</span>
                  </div>
                  <h4 class="kcs-ticket-subject">${escapeHtml(t.subject)}</h4>
                  <div class="kcs-ticket-meta">Dari: <strong>${escapeHtml(t.senderName)}</strong> (${escapeHtml(t.senderEmail)})</div>
                  <div class="kcs-ticket-msg">${formatMultiline(t.message)}</div>
                  ${repliesHtml}
                  <form class="kcs-admin-reply-form" data-id="${escapeHtml(t.id)}" style="margin-top:10px;">
                    <textarea class="kcs-textarea" rows="2" required placeholder="Tulis jawaban resmi Admin Limas..."></textarea>
                    <div style="display:flex; justify-content:space-between; margin-top:8px;">
                      <button type="button" class="kcs-btn-outline kcs-delete-btn" data-id="${escapeHtml(t.id)}" style="color:#9a3412;">Hapus</button>
                      <button type="submit" class="kcs-btn-gold">Kirim Jawaban Admin</button>
                    </div>
                  </form>
                </div>
              `;
            })
            .join(""));

    document.getElementById("kcsClearAllAdminBtn")?.addEventListener("click", () => {
      if (!confirm("Hapus seluruh riwayat tiket dari semua pengguna?")) return;
      saveTickets([]);
      updateBadgeCount();
      flashMessage = "Seluruh riwayat tiket berhasil dibersihkan.";
      renderPanelContent();
    });

    body.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        adminFilter = btn.dataset.filter;
        renderPanelContent();
      });
    });

    body.querySelectorAll(".kcs-admin-reply-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const replyText = form.querySelector("textarea").value.trim();
        if (!replyText) return;
        const tickets = loadTickets();
        const target = tickets.find((item) => item.id === form.dataset.id);
        if (target) {
          target.replies = target.replies || [];
          target.replies.push({
            id: "REP-" + Date.now(),
            senderName: user ? `${user.name} (Admin Limas)` : "Admin Redaksi Limas",
            senderRole: "admin",
            text: replyText,
            createdAt: formatNow()
          });
          target.status = "answered";
          target.unreadByUser = true;
          target.unreadByAdmin = false;
          saveTickets(tickets);
          updateBadgeCount();
          flashMessage = "Jawaban Admin berhasil dikirim!";
          renderPanelContent();
        }
      });
    });

    body.querySelectorAll(".kcs-delete-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        saveTickets(loadTickets().filter((item) => item.id !== btn.dataset.id));
        updateBadgeCount();
        flashMessage = "Tiket dihapus.";
        renderPanelContent();
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHelpWidget);
  } else {
    initHelpWidget();
  }
})();
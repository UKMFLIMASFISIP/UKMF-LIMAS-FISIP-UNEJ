/**
 * Sistem Keamanan & Moderasi Otomatis Forum Diskusi Kalis UKMF LIMAS
 * - Kata kasar 3x dalam 15 menit -> Mute otomatis 10 menit
 * - Pesan sama 5x berturut-turut dalam 10 menit -> Mute otomatis 15 menit
 * - Log riwayat mute & kontrol Ban permanen khusus Admin
 */
(function () {
  if (window.__KALIS_CHAT_SECURITY_LOADED__) return;
  window.__KALIS_CHAT_SECURITY_LOADED__ = true;

  const STORAGE_KEYS = {
    TRACKER: "kalis_chat_sec_tracker_v1",
    MUTES: "kalis_chat_sec_mutes_v1",
    BANS: "kalis_chat_sec_bans_v1",
    LOGS: "kalis_chat_sec_logs_v1"
  };

  // Daftar kata kasar / tidak pantas (dapat ditambah sesuai kebutuhan)
  const BAD_WORDS = [
    "anjing", "anjir", "anjay", "babi", "bangsat", "bajingan", "kontol",
    "memek", "jembut", "ngentot", "entot", "pepek", "perek", "lonte",
    "pelacur", "tolol", "goblok", "goblog", "idiot", "bego", "dongok",
    "kampret", "keparat", "brengsek", "sialan", "tai", "taik", "asu",
    "jancok", "jancuk", "cuk", "cok", "pantek", "pukimak", "kimak",
    "sundala", "telaso", "*****", "*****", "*****", "*****", "*****"
  ];

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function getUserKey(user) {
    if (!user) return "";
    return String(user.email || user.name || "").trim().toLowerCase();
  }

  function formatDuration(ms) {
    if (ms <= 0) return "0 detik";
    const totalSec = Math.ceil(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins > 0 && secs > 0) return `${mins} menit ${secs} detik`;
    if (mins > 0) return `${mins} menit`;
    return `${secs} detik`;
  }

  function formatDateTime(ts) {
    try {
      return new Date(ts).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (e) {
      return "-";
    }
  }

  // Normalisasi teks untuk mendeteksi kata kasar (termasuk yang disamarkan dengan spasi/simbol)
  function containsProfanity(text) {
    const rawLower = String(text || "").toLowerCase();
    // Ganti angka umum pengganti huruf (4->a, 1->i, 3->e, 0->o, 5->s, 7->t)
    const leetNormalized = rawLower
      .replace(/4/g, "a")
      .replace(/1/g, "i")
      .replace(/3/g, "e")
      .replace(/0/g, "o")
      .replace(/5/g, "s")
      .replace(/7/g, "t");

    // Pecah per kata bersih
    const words = leetNormalized.replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
    // Gabungkan tanpa spasi/simbol untuk menangkap trik seperti "a.n.j.i.n.g" atau "b a b i"
    const collapsed = leetNormalized.replace(/[^a-z]/g, "");

    for (let i = 0; i < BAD_WORDS.length; i++) {
      const bad = BAD_WORDS[i];
      if (words.includes(bad)) return true;
      if (bad.length >= 4 && collapsed.includes(bad)) return true;
    }
    return false;
  }

  function normalizeMessageForSpam(text) {
    return String(text || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function addSecurityLog(entry) {
    const logs = readStore(STORAGE_KEYS.LOGS, []);
    logs.unshift(
      Object.assign(
        {
          id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          timestamp: Date.now()
        },
        entry
      )
    );
    // Simpan maksimal 200 log terbaru
    if (logs.length > 200) logs.length = 200;
    writeStore(STORAGE_KEYS.LOGS, logs);
  }

  function getUserRestriction(user) {
    if (!user || user.role === "admin") {
      return { blocked: false };
    }
    const uKey = getUserKey(user);
    if (!uKey) return { blocked: false };

    // 1. Cek Ban Permanen
    const bans = readStore(STORAGE_KEYS.BANS, {});
    if (bans[uKey]) {
      return {
        blocked: true,
        type: "ban",
        reason: bans[uKey].reason || "Melanggar tata tertib forum diskusi.",
        bannedAt: bans[uKey].bannedAt,
        message: `Akun Anda telah di-BAN dari forum diskusi oleh Admin. Alasan: ${bans[uKey].reason || "Pelanggaran tata tertib forum."}`
      };
    }

    // 2. Cek Mute Aktif
    const mutes = readStore(STORAGE_KEYS.MUTES, {});
    const muteInfo = mutes[uKey];
    if (muteInfo) {
      const now = Date.now();
      if (muteInfo.until > now) {
        const remaining = formatDuration(muteInfo.until - now);
        return {
          blocked: true,
          type: "mute",
          until: muteInfo.until,
          reason: muteInfo.reason,
          message: `Anda sedang di-MUTE selama ${remaining} karena ${muteInfo.reason}.`
        };
      } else {
        // Waktu mute sudah habis, hapus status aktif
        delete mutes[uKey];
        writeStore(STORAGE_KEYS.MUTES, mutes);
      }
    }

    return { blocked: false };
  }

  function applyMute(user, durationMs, reason, triggerSample) {
    const uKey = getUserKey(user);
    const now = Date.now();
    const until = now + durationMs;

    const mutes = readStore(STORAGE_KEYS.MUTES, {});
    mutes[uKey] = {
      userKey: uKey,
      name: user.name || "Pengguna",
      email: user.email || "-",
      until: until,
      durationMinutes: Math.round(durationMs / 60000),
      reason: reason,
      mutedAt: now
    };
    writeStore(STORAGE_KEYS.MUTES, mutes);

    addSecurityLog({
      action: "AUTO_MUTE",
      userKey: uKey,
      name: user.name || "Pengguna",
      email: user.email || "-",
      reason: reason,
      durationMinutes: Math.round(durationMs / 60000),
      until: until,
      sample: triggerSample || ""
    });
  }

  /**
   * Dipanggil tepat sebelum pesan dikirim di diskusi.html
   * Mengembalikan { allowed: true } atau { allowed: false, alertMessage: "..." }
   */
  function validateOutgoingMessage(user, text) {
    if (!user || user.role === "admin") {
      return { allowed: true };
    }

    // Cek apakah sedang di-ban atau di-mute
    const restriction = getUserRestriction(user);
    if (restriction.blocked) {
      return {
        allowed: false,
        alertMessage: restriction.message
      };
    }

    const uKey = getUserKey(user);
    const now = Date.now();
    const tracker = readStore(STORAGE_KEYS.TRACKER, {});
    if (!tracker[uKey]) {
      tracker[uKey] = {
        profanityTimestamps: [],
        recentMessages: []
      };
    }

    const userTrack = tracker[uKey];
    const FIFTEEN_MIN = 15 * 60 * 1000;
    const TEN_MIN = 10 * 60 * 1000;

    // Bersihkan riwayat yang sudah kedaluwarsa
    userTrack.profanityTimestamps = (userTrack.profanityTimestamps || []).filter(
      (ts) => now - ts <= FIFTEEN_MIN
    );
    userTrack.recentMessages = (userTrack.recentMessages || []).filter(
      (item) => now - item.ts <= TEN_MIN
    );

    // ATURAN 1: Kata kasar 3x dalam 15 menit -> Mute 10 menit
    if (containsProfanity(text)) {
      userTrack.profanityTimestamps.push(now);
      const count = userTrack.profanityTimestamps.length;

      if (count >= 3) {
        // Reset hitungan pelanggaran setelah dijatuhi mute
        userTrack.profanityTimestamps = [];
        writeStore(STORAGE_KEYS.TRACKER, tracker);

        const reasonText = "berkata kasar sebanyak 3 kali dalam 15 menit";
        applyMute(user, 10 * 60 * 1000, reasonText, text);

        return {
          allowed: false,
          alertMessage:
            "⛔ Pelanggaran ke-3! Anda telah berkata kasar 3 kali dalam 15 menit. Akun Anda otomatis di-MUTE selama 10 menit."
        };
      } else {
        writeStore(STORAGE_KEYS.TRACKER, tracker);
        const sisa = 3 - count;
        return {
          allowed: false,
          alertMessage: `⚠️ Peringatan (${count}/3): Pesan mengandung kata kasar dan diblokir. ${sisa} pelanggaran lagi dalam 15 menit akan dikenai Mute 10 menit.`
        };
      }
    }

    // ATURAN 2: Pesan sama berturut-turut 5x dalam 10 menit -> Mute 15 menit
    const normText = normalizeMessageForSpam(text);
    userTrack.recentMessages.push({ text: normText, ts: now });

    // Cek 5 pesan terakhir milik pengguna ini dalam rentang 10 menit
    const lastFive = userTrack.recentMessages.slice(-5);
    if (lastFive.length === 5 && lastFive.every((m) => m.text === normText)) {
      userTrack.recentMessages = [];
      writeStore(STORAGE_KEYS.TRACKER, tracker);

      const reasonText = "mengirim pesan yang sama 5 kali berturut-turut dalam 10 menit (Spam)";
      applyMute(user, 15 * 60 * 1000, reasonText, text);

      return {
        allowed: false,
        alertMessage:
          "⛔ Terdeteksi Spam! Anda mengirim pesan yang sama 5 kali berturut-turut dalam 10 menit. Akun Anda otomatis di-MUTE selama 15 menit."
      };
    }

    writeStore(STORAGE_KEYS.TRACKER, tracker);
    return { allowed: true };
  }

  // === AKSI ADMIN: UNMUTE, BAN, UNBAN ===
  function adminUnmuteUser(userKey, adminUser) {
    const mutes = readStore(STORAGE_KEYS.MUTES, {});
    const target = mutes[userKey];
    if (target) {
      delete mutes[userKey];
      writeStore(STORAGE_KEYS.MUTES, mutes);
      addSecurityLog({
        action: "ADMIN_UNMUTE",
        userKey: userKey,
        name: target.name || userKey,
        email: target.email || "-",
        reason: `Mute dicabut oleh ${adminUser ? adminUser.name : "Admin"}`
      });
    }
  }

  function adminBanUser(userKey, name, email, reason, adminUser) {
    const bans = readStore(STORAGE_KEYS.BANS, {});
    const mutes = readStore(STORAGE_KEYS.MUTES, {});

    bans[userKey] = {
      userKey: userKey,
      name: name || userKey,
      email: email || "-",
      reason: reason || "Pelanggaran berulang pada forum diskusi.",
      bannedAt: Date.now(),
      bannedBy: adminUser ? adminUser.name : "Admin Limas"
    };
    // Hapus dari daftar mute sementara karena sudah dinaikkan menjadi Ban
    if (mutes[userKey]) delete mutes[userKey];

    writeStore(STORAGE_KEYS.BANS, bans);
    writeStore(STORAGE_KEYS.MUTES, mutes);

    addSecurityLog({
      action: "ADMIN_BAN",
      userKey: userKey,
      name: name || userKey,
      email: email || "-",
      reason: reason || "Di-ban permanen oleh Admin"
    });
  }

  function adminUnbanUser(userKey, adminUser) {
    const bans = readStore(STORAGE_KEYS.BANS, {});
    const target = bans[userKey];
    if (target) {
      delete bans[userKey];
      writeStore(STORAGE_KEYS.BANS, bans);
      addSecurityLog({
        action: "ADMIN_UNBAN",
        userKey: userKey,
        name: target.name || userKey,
        email: target.email || "-",
        reason: `Ban dicabut oleh ${adminUser ? adminUser.name : "Admin"}`
      });
    }
  }

  // === UI MODAL LOG KEAMANAN & BAN (KHUSUS ADMIN) ===
  function injectSecurityStyles() {
    if (document.getElementById("kalisChatSecStyles")) return;
    const style = document.createElement("style");
    style.id = "kalisChatSecStyles";
    style.textContent = `
      .sec-admin-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
        font-size: 0.78rem;
        font-weight: 700;
        padding: 6px 12px;
        border-radius: 9px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .sec-admin-btn:hover {
        background: #fee2e2;
        border-color: #fca5a5;
      }
      .sec-badge-count {
        background: #dc2626;
        color: #ffffff;
        font-size: 0.68rem;
        padding: 1px 6px;
        border-radius: 999px;
      }
      .sec-overlay {
        position: fixed;
        inset: 0;
        background: rgba(17, 25, 39, 0.72);
        backdrop-filter: blur(3px);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .sec-overlay.hidden {
        display: none;
      }
      .sec-modal-box {
        width: 100%;
        max-width: 680px;
        max-height: calc(100vh - 32px);
        display: flex;
        flex-direction: column;
        background: #ffffff;
        border-radius: 18px;
        border: 1px solid #e2dcd0;
        border-top: 4px solid #dc2626;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(17, 25, 39, 0.4);
      }
      .sec-modal-head {
        background: linear-gradient(155deg, #111927 0%, #1e293b 100%);
        color: #ffffff;
        padding: 16px 22px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .sec-modal-head h3 {
        margin: 0 0 2px;
        font-size: 1.05rem;
        font-family: 'Merriweather', Georgia, serif;
        color: #ffffff;
      }
      .sec-modal-head p {
        margin: 0;
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.78);
      }
      .sec-close-btn {
        background: rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(255, 255, 255, 0.25);
        color: #ffffff;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        font-size: 1.2rem;
        cursor: pointer;
      }
      .sec-tabs {
        display: flex;
        gap: 6px;
        padding: 10px 20px;
        background: #f4f1ea;
        border-bottom: 1px solid #e2dcd0;
      }
      .sec-tab-btn {
        border: 1px solid #d6cfc2;
        background: #ffffff;
        color: #3f3f46;
        font-size: 0.78rem;
        font-weight: 700;
        padding: 6px 12px;
        border-radius: 8px;
        cursor: pointer;
      }
      .sec-tab-btn.active {
        background: #162238;
        color: #ffffff;
        border-color: #162238;
      }
      .sec-modal-body {
        padding: 18px 20px 22px;
        background: #fcfbf8;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .sec-item-card {
        background: #ffffff;
        border: 1px solid #e2dcd0;
        border-radius: 12px;
        padding: 12px 14px;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      .sec-item-meta {
        font-size: 0.75rem;
        color: #52525b;
        margin-top: 3px;
        line-height: 1.45;
      }
      .sec-pill {
        display: inline-block;
        font-size: 0.68rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 999px;
        margin-left: 6px;
      }
      .sec-pill.mute { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
      .sec-pill.ban { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
      .sec-pill.ok { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
      .sec-actions {
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .sec-btn-sm {
        font-size: 0.74rem;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 7px;
        cursor: pointer;
        border: 1px solid transparent;
      }
      .sec-btn-ban { background: #dc2626; color: #ffffff; }
      .sec-btn-ban:hover { background: #b91c1c; }
      .sec-btn-unmute { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
      .sec-btn-unban { background: #f0fdf4; color: #15803d; border-color: #bbf7d0; }
      .sec-empty {
        text-align: center;
        padding: 28px 16px;
        color: #71717a;
        font-size: 0.84rem;
        background: #ffffff;
        border: 1px dashed #d6cfc2;
        border-radius: 12px;
      }
    `;
    document.head.appendChild(style);
  }

  let activeTab = "logs";

  function openSecurityModal(adminUser) {
    injectSecurityStyles();
    let overlay = document.getElementById("kalisChatSecurityModal");

    if (!overlay) {
      const html = `
        <div id="kalisChatSecurityModal" class="sec-overlay hidden" role="dialog" aria-modal="true">
          <div class="sec-modal-box">
            <div class="sec-modal-head">
              <div>
                <h3>🛡️ Panel Keamanan & Moderasi Chat</h3>
                <p>Riwayat pelanggaran otomatis (Mute) serta kontrol Ban pengguna forum</p>
              </div>
              <button type="button" id="closeSecModalBtn" class="sec-close-btn">&times;</button>
            </div>
            <div class="sec-tabs">
              <button type="button" class="sec-tab-btn active" data-sec-tab="logs">Log Riwayat Mute & Pelanggaran</button>
              <button type="button" class="sec-tab-btn" data-sec-tab="active">Mute Aktif</button>
              <button type="button" class="sec-tab-btn" data-sec-tab="bans">Daftar Pengguna Di-Ban</button>
            </div>
            <div id="secModalBody" class="sec-modal-body"></div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML("beforeend", html);
      overlay = document.getElementById("kalisChatSecurityModal");

      document.getElementById("closeSecModalBtn").addEventListener("click", () => {
        overlay.classList.add("hidden");
      });
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.add("hidden");
      });
      overlay.querySelectorAll(".sec-tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTab = btn.getAttribute("data-sec-tab");
          overlay.querySelectorAll(".sec-tab-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          renderSecurityModalBody(adminUser);
        });
      });
    }

    renderSecurityModalBody(adminUser);
    overlay.classList.remove("hidden");
  }

  function renderSecurityModalBody(adminUser) {
    const body = document.getElementById("secModalBody");
    if (!body) return;

    const logs = readStore(STORAGE_KEYS.LOGS, []);
    const mutes = readStore(STORAGE_KEYS.MUTES, {});
    const bans = readStore(STORAGE_KEYS.BANS, {});
    const now = Date.now();

    // Bersihkan mute yang sudah lewat
    let mutesChanged = false;
    Object.keys(mutes).forEach((k) => {
      if (mutes[k].until <= now) {
        delete mutes[k];
        mutesChanged = true;
      }
    });
    if (mutesChanged) writeStore(STORAGE_KEYS.MUTES, mutes);

    if (activeTab === "logs") {
      if (!logs.length) {
        body.innerHTML = `<div class="sec-empty">Belum ada riwayat pelanggaran atau auto-mute di forum diskusi.</div>`;
        return;
      }

      body.innerHTML = logs
        .map((item) => {
          const isBanned = Boolean(bans[item.userKey]);
          const isMuted = Boolean(mutes[item.userKey]);

          let badgeHtml = `<span class="sec-pill mute">Auto-Mute ${item.durationMinutes || ""}m</span>`;
          if (item.action === "ADMIN_BAN") badgeHtml = `<span class="sec-pill ban">Di-Ban Admin</span>`;
          else if (item.action === "ADMIN_UNBAN") badgeHtml = `<span class="sec-pill ok">Ban Dicabut</span>`;
          else if (item.action === "ADMIN_UNMUTE") badgeHtml = `<span class="sec-pill ok">Mute Dicabut</span>`;

          const actionButtons = isBanned
            ? `<button type="button" class="sec-btn-sm sec-btn-unban" data-unban="${item.userKey}">Cabut Ban</button>`
            : `${
                isMuted
                  ? `<button type="button" class="sec-btn-sm sec-btn-unmute" data-unmute="${item.userKey}">Lepas Mute</button>`
                  : ""
              }
               <button type="button" class="sec-btn-sm sec-btn-ban" data-ban="${item.userKey}" data-name="${encodeURIComponent(
                item.name
              )}" data-email="${encodeURIComponent(item.email)}">Ban Pengguna</button>`;

          return `
            <div class="sec-item-card">
              <div style="flex:1; min-width:220px;">
                <div style="font-weight:700; font-size:0.88rem; color:#18181b;">
                  ${item.name} <span style="font-weight:400; color:#71717a;">(${item.email})</span>
                  ${badgeHtml}
                </div>
                <div class="sec-item-meta">
                  <strong>Keterangan:</strong> ${item.reason}<br/>
                  <strong>Waktu:</strong> ${formatDateTime(item.timestamp)}
                  ${item.sample ? `<br/><strong>Pemicu:</strong> <em style="color:#b91c1c;">"${item.sample.slice(0, 80)}"</em>` : ""}
                </div>
              </div>
              <div class="sec-actions">${actionButtons}</div>
            </div>
          `;
        })
        .join("");
    } else if (activeTab === "active") {
      const activeList = Object.values(mutes);
      if (!activeList.length) {
        body.innerHTML = `<div class="sec-empty">Tidak ada pengguna yang sedang dalam status Mute saat ini.</div>`;
        return;
      }

      body.innerHTML = activeList
        .map(
          (m) => `
          <div class="sec-item-card">
            <div style="flex:1; min-width:220px;">
              <div style="font-weight:700; font-size:0.88rem; color:#18181b;">
                ${m.name} (${m.email})
                <span class="sec-pill mute">Sisa ${formatDuration(m.until - now)}</span>
              </div>
              <div class="sec-item-meta">
                <strong>Alasan:</strong> ${m.reason}<br/>
                <strong>Berakhir pada:</strong> ${formatDateTime(m.until)}
              </div>
            </div>
            <div class="sec-actions">
              <button type="button" class="sec-btn-sm sec-btn-unmute" data-unmute="${m.userKey}">Lepas Mute</button>
              <button type="button" class="sec-btn-sm sec-btn-ban" data-ban="${m.userKey}" data-name="${encodeURIComponent(
            m.name
          )}" data-email="${encodeURIComponent(m.email)}">Ban Permanen</button>
            </div>
          </div>
        `
        )
        .join("");
    } else if (activeTab === "bans") {
      const banList = Object.values(bans);
      if (!banList.length) {
        body.innerHTML = `<div class="sec-empty">Belum ada pengguna yang di-ban dari forum diskusi.</div>`;
        return;
      }

      body.innerHTML = banList
        .map(
          (b) => `
          <div class="sec-item-card">
            <div style="flex:1; min-width:220px;">
              <div style="font-weight:700; font-size:0.88rem; color:#18181b;">
                ${b.name} (${b.email})
                <span class="sec-pill ban">Banned</span>
              </div>
              <div class="sec-item-meta">
                <strong>Alasan Ban:</strong> ${b.reason}<br/>
                <strong>Waktu Ban:</strong> ${formatDateTime(b.bannedAt)} oleh ${b.bannedBy}
              </div>
            </div>
            <div class="sec-actions">
              <button type="button" class="sec-btn-sm sec-btn-unban" data-unban="${b.userKey}">Cabut Ban</button>
            </div>
          </div>
        `
        )
        .join("");
    }

    // Pasang event listener tombol aksi Admin
    body.querySelectorAll("[data-unmute]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-unmute");
        adminUnmuteUser(key, adminUser);
        renderSecurityModalBody(adminUser);
        updateAdminBadgeCount();
      });
    });

    body.querySelectorAll("[data-ban]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-ban");
        const name = decodeURIComponent(btn.getAttribute("data-name") || key);
        const email = decodeURIComponent(btn.getAttribute("data-email") || "-");
        const reason = prompt(
          `Masukkan alasan ban untuk ${name}:`,
          "Pelanggaran berulang pada forum diskusi Kalis."
        );
        if (reason === null) return;
        adminBanUser(key, name, email, reason.trim() || "Pelanggaran tata tertib forum.", adminUser);
        renderSecurityModalBody(adminUser);
        updateAdminBadgeCount();
      });
    });

    body.querySelectorAll("[data-unban]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-unban");
        if (!confirm("Cabut status ban pengguna ini sehingga dapat kembali berdiskusi?")) return;
        adminUnbanUser(key, adminUser);
        renderSecurityModalBody(adminUser);
        updateAdminBadgeCount();
      });
    });
  }

  function updateAdminBadgeCount() {
    const badge = document.getElementById("secAdminLogBadge");
    if (!badge) return;
    const logs = readStore(STORAGE_KEYS.LOGS, []);
    badge.textContent = logs.length;
  }

  function mountAdminSecurityButton(adminUser) {
    if (!adminUser || adminUser.role !== "admin") return;
    injectSecurityStyles();

    const headerActions = document.querySelector(".chat-header-actions");
    if (!headerActions || document.getElementById("openSecLogBtn")) return;

    const logs = readStore(STORAGE_KEYS.LOGS, []);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "openSecLogBtn";
    btn.className = "sec-admin-btn";
    btn.innerHTML = `🛡️ Log Keamanan <span id="secAdminLogBadge" class="sec-badge-count">${logs.length}</span>`;
    btn.addEventListener("click", () => openSecurityModal(adminUser));

    headerActions.insertBefore(btn, headerActions.firstChild);
  }

  window.KalisChatSecurity = {
    validateOutgoingMessage: validateOutgoingMessage,
    getUserRestriction: getUserRestriction,
    openSecurityModal: openSecurityModal,
    mountAdminSecurityButton: mountAdminSecurityButton,
    adminBanUser: adminBanUser,
    adminUnbanUser: adminUnbanUser,
    adminUnmuteUser: adminUnmuteUser
  };
})();
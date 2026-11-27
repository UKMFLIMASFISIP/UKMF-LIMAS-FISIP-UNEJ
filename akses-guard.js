(function () {
  const BLOCKED_USERS_KEY = "kalis_blocked_users_v1";
  const USER_KEY = "kalis_current_user_v1";

  function getBlockedUsers() {
    try {
      const raw = localStorage.getItem(BLOCKED_USERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveBlockedUsers(list) {
    try {
      localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function findBlockedRecord(email) {
    if (!email) return null;
    const lower = String(email).trim().toLowerCase();
    return getBlockedUsers().find((item) => (item.email || "").toLowerCase() === lower) || null;
  }

  function getActiveUser() {
    try {
      const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function forceLogoutUser() {
    try {
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(USER_KEY);
    } catch (e) {}
  }

  function escapeText(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showBlockedScreen(record) {
    if (document.getElementById("kalisBlockedScreenOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "kalisBlockedScreenOverlay";
    overlay.setAttribute("role", "alertdialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.style.cssText = [
      "position: fixed",
      "inset: 0",
      "z-index: 999999",
      "background: rgba(17, 25, 39, 0.94)",
      "backdrop-filter: blur(6px)",
      "display: flex",
      "align-items: center",
      "justify-content: center",
      "padding: 20px",
      "font-family: 'Inter', sans-serif"
    ].join(";");

    const reasonText = record.reason || "Melanggar tata tertib dan etika akademik portal Kalis UKMF LIMAS.";
    const blockedDate = record.blockedAt || "-";

    overlay.innerHTML =
      '<div style="max-width:460px; width:100%; background:#ffffff; border-radius:18px; border-top:4px solid #dc2626; padding:28px 26px; box-shadow:0 24px 60px rgba(0,0,0,0.45); text-align:center;">' +
      '<div style="width:56px; height:56px; margin:0 auto 14px; border-radius:50%; background:#fef2f2; border:1px solid #fecaca; color:#dc2626; display:flex; align-items:center; justify-content:center; font-size:1.6rem; font-weight:700;">&#128683;</div>' +
      '<h2 style="margin:0 0 8px; font-family:\'Merriweather\', serif; font-size:1.25rem; color:#162238;">Akses Akun Diblokir</h2>' +
      '<p style="margin:0 0 16px; font-size:0.88rem; color:#52525b; line-height:1.6;">Akun <strong>' + escapeText(record.email) + '</strong> telah diblokir oleh Admin UKMF LIMAS sehingga tidak dapat mengakses portal ini.</p>' +
      '<div style="background:#fef2f2; border:1px solid #fecaca; border-radius:10px; padding:12px 14px; text-align:left; margin-bottom:18px;">' +
      '<div style="font-size:0.72rem; font-weight:700; text-transform:uppercase; color:#991b1b; margin-bottom:4px;">Alasan Pemblokiran</div>' +
      '<div style="font-size:0.85rem; color:#7f1d1d; line-height:1.5;">' + escapeText(reasonText) + '</div>' +
      '<div style="font-size:0.73rem; color:#991b1b; margin-top:6px;">Waktu blokir: ' + escapeText(blockedDate) + '</div>' +
      '</div>' +
      '<a href="login.html" style="display:inline-block; width:100%; box-sizing:border-box; padding:11px 18px; border-radius:10px; background:#162238; color:#ffffff; font-weight:600; font-size:0.88rem; text-decoration:none;">Kembali ke Halaman Masuk</a>' +
      '</div>';

    document.body.style.overflow = "hidden";
    document.body.appendChild(overlay);
  }

  function enforceAccessPolicy() {
    const user = getActiveUser();
    if (!user || user.role === "admin") return;

    const blockedRecord = findBlockedRecord(user.email);
    if (blockedRecord) {
      forceLogoutUser();
      if (document.body) {
        showBlockedScreen(blockedRecord);
      } else {
        window.addEventListener("DOMContentLoaded", function () {
          showBlockedScreen(blockedRecord);
        });
      }
    }
  }

  // Cegah login ulang pada halaman login.html jika email masuk daftar blokir
  window.addEventListener(
    "submit",
    function (e) {
      const form = e.target;
      if (!form) return;
      const emailInput = form.querySelector('input[type="email"], input[name*="email" i], #loginEmail, #email');
      if (!emailInput) return;

      const typedEmail = (emailInput.value || "").trim().toLowerCase();
      const blockedRecord = findBlockedRecord(typedEmail);
      if (blockedRecord) {
        e.preventDefault();
        e.stopImmediatePropagation();
        forceLogoutUser();
        showBlockedScreen(blockedRecord);
      }
    },
    true
  );

  // Pantau perubahan blokir secara real-time antar-tab browser
  window.addEventListener("storage", function (e) {
    if (e.key === BLOCKED_USERS_KEY || e.key === USER_KEY) {
      enforceAccessPolicy();
    }
  });

  // Ekspor fungsi agar dapat dipanggil oleh halaman Admin
  window.KalisAccessGuard = {
    STORAGE_KEY: BLOCKED_USERS_KEY,
    getBlockedUsers: getBlockedUsers,
    isEmailBlocked: function (email) {
      return Boolean(findBlockedRecord(email));
    },
    getBlockedRecord: findBlockedRecord,
    blockUser: function (email, name, reason, adminName) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail) return false;
      const list = getBlockedUsers().filter((u) => (u.email || "").toLowerCase() !== cleanEmail);
      list.unshift({
        email: cleanEmail,
        name: name || cleanEmail,
        reason: (reason || "").trim() || "Pelanggaran etika dan tata tertib forum UKMF LIMAS.",
        blockedBy: adminName || "Admin Limas",
        blockedAt: new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        })
      });
      saveBlockedUsers(list);
      return true;
    },
    unblockUser: function (email) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const updated = getBlockedUsers().filter((u) => (u.email || "").toLowerCase() !== cleanEmail);
      saveBlockedUsers(updated);
    }
  };

  enforceAccessPolicy();
})();
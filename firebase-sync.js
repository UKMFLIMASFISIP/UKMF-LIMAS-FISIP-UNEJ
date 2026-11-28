/**
 * Jembatan Sinkronisasi Otomatis Firebase Firestore & Auth untuk Portal Publikasi LIMAS
 * Project: portal-publikasi-limas
 */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBUC-vzUdnbQTqJOawOCm5pxhp_aNt-LCs",
  authDomain: "portal-publikasi-limas.firebaseapp.com",
  projectId: "portal-publikasi-limas",
  storageBucket: "portal-publikasi-limas.firebasestorage.app",
  messagingSenderId: "903763854723",
  appId: "1:903763854723:web:f1710bf66edc069bf262b6",
  measurementId: "G-V8NLPXB015"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

window.KalisAuthBridge = {
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
};

const ADMIN_EMAIL = "ukmflimas0@gmail.com";

const SYNC_KEYS = {
  ARTICLES: "kalis_articles_v1",
  CHAT_MESSAGES: "kalis_chat_messages_v1",
  GENERAL_CHAT: "kalis_general_chat_v1",
  BLOCKED_USERS: "kalis_blocked_users_v1",
  CUSTOM_BANNED: "kalis_chat_banned_words_v1",
  SEC_LOGS: "kalis_chat_sec_logs_v1",
  SEC_MUTES: "kalis_chat_sec_mutes_v1",
  SEC_BANS: "kalis_chat_sec_bans_v1",
  CURRENT_USER: "kalis_current_user_v1",
  SUPPORT_TICKETS: "kalis_support_tickets_v1"
};

const USER_LIST_KEYS = ["kalis_users_v1", "kalis_registered_users_v1"];
let isApplyingFromCloud = false;
let hasLoadedTicketsFromCloud = false;
let protectedUnsubscribers = [];
let lastKnownCloudChatIds = new Set();

const originalSetItem = localStorage.setItem.bind(localStorage);

function waitForAuthReady() {
  if (typeof auth.authStateReady === "function") {
    return auth.authStateReady();
  }
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, () => {
      unsub();
      resolve();
    });
  });
}

function notifySessionExpiredIfNeeded() {
  const toast = document.getElementById("toastNotification");
  const msg = "Sesi keamanan telah kedaluwarsa. Silakan keluar dan login ulang agar data tersimpan ke server.";
  if (toast) {
    toast.textContent = msg;
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 4000);
  } else {
    alert(msg);
  }
}

function sanitizeUserForCloud(user) {
  if (!user || typeof user !== "object") return null;
  const { password, ...safeUser } = user;
  const emailLower = (safeUser.email || "").toLowerCase().trim();
  safeUser.email = emailLower;
  safeUser.role = emailLower === ADMIN_EMAIL ? "admin" : "penulis";
  return safeUser;
}

function applyUsersListLocally(usersList) {
  const cleaned = usersList.map(sanitizeUserForCloud).filter(Boolean);
  const serialized = JSON.stringify(cleaned);
  for (const key of USER_LIST_KEYS) {
    try {
      originalSetItem(key, serialized);
      sessionStorage.setItem(key, serialized);
    } catch (e) {}
  }
}

async function pushUsersToFirestore(usersList) {
  if (!auth.currentUser || !Array.isArray(usersList)) return;
  const activeEmail = (auth.currentUser.email || "").toLowerCase().trim();
  const isAdminUser = activeEmail === ADMIN_EMAIL;

  for (const user of usersList) {
    const safeUser = sanitizeUserForCloud(user);
    if (!safeUser || !safeUser.email) continue;
    if (!isAdminUser && safeUser.email !== activeEmail) continue;

    const docId = safeUser.email.replace(/[^a-z0-9@._-]/g, "_");
    try {
      await setDoc(doc(db, "users", docId), safeUser, { merge: true });
    } catch (err) {}
  }
}

// 1. Sinkronkan koleksi publik "articles"
onSnapshot(collection(db, "articles"), (snapshot) => {
  const cloudArticles = [];
  snapshot.forEach((docSnap) => cloudArticles.push(docSnap.data()));
  cloudArticles.sort((a, b) => (b.year || 0) - (a.year || 0) || (b.id || 0) - (a.id || 0));

  isApplyingFromCloud = true;
  const serialized = JSON.stringify(cloudArticles);
  originalSetItem(SYNC_KEYS.ARTICLES, serialized);
  try { sessionStorage.setItem(SYNC_KEYS.ARTICLES, serialized); } catch (e) {}
  isApplyingFromCloud = false;

  window.dispatchEvent(new StorageEvent("storage", { key: SYNC_KEYS.ARTICLES, newValue: serialized }));
});

function stopProtectedListeners() {
  protectedUnsubscribers.forEach((unsub) => {
    try { unsub(); } catch (e) {}
  });
  protectedUnsubscribers = [];
  hasLoadedTicketsFromCloud = false;
  lastKnownCloudChatIds = new Set();
}

function startProtectedListeners(firebaseUser) {
  stopProtectedListeners();
  const activeEmail = (firebaseUser.email || "").toLowerCase().trim();
  const isAdminUser = activeEmail === ADMIN_EMAIL;

  // 2. Sinkronkan koleksi "chat_messages"
  const chatQuery = query(collection(db, "chat_messages"), orderBy("timestamp", "asc"), limit(200));
  protectedUnsubscribers.push(
    onSnapshot(chatQuery, (snapshot) => {
      const cloudChats = [];
      const freshIds = new Set();
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        cloudChats.push(data);
        freshIds.add(docSnap.id);
      });

      lastKnownCloudChatIds = freshIds;
      isApplyingFromCloud = true;
      const serialized = JSON.stringify(cloudChats);
      originalSetItem(SYNC_KEYS.GENERAL_CHAT, serialized);
      originalSetItem(SYNC_KEYS.CHAT_MESSAGES, serialized);
      isApplyingFromCloud = false;

      window.dispatchEvent(new StorageEvent("storage", { key: SYNC_KEYS.GENERAL_CHAT, newValue: serialized }));
      window.dispatchEvent(new StorageEvent("storage", { key: SYNC_KEYS.CHAT_MESSAGES, newValue: serialized }));
      window.dispatchEvent(new Event("kalis-cloud-updated"));
    })
  );

  // 3. Sinkronkan keamanan chat
  protectedUnsubscribers.push(
    onSnapshot(doc(db, "chat_security", "state"), (docSnap) => {
      if (!docSnap.exists()) return;
      const data = docSnap.data();

      isApplyingFromCloud = true;
      if (data.blockedUsers) originalSetItem(SYNC_KEYS.BLOCKED_USERS, JSON.stringify(data.blockedUsers));
      if (data.customBanned) originalSetItem(SYNC_KEYS.CUSTOM_BANNED, JSON.stringify(data.customBanned));
      if (data.logs) originalSetItem(SYNC_KEYS.SEC_LOGS, JSON.stringify(data.logs));
      if (data.mutes) originalSetItem(SYNC_KEYS.SEC_MUTES, JSON.stringify(data.mutes));
      if (data.bans) originalSetItem(SYNC_KEYS.SEC_BANS, JSON.stringify(data.bans));
      isApplyingFromCloud = false;

      window.dispatchEvent(new Event("kalis-cloud-updated"));
    })
  );

  // 4. Sinkronkan koleksi "users" (tanpa kata sandi)
  protectedUnsubscribers.push(
    onSnapshot(collection(db, "users"), (snapshot) => {
      const cloudUsers = [];
      snapshot.forEach((docSnap) => cloudUsers.push(docSnap.data()));
      if (cloudUsers.length > 0) {
        isApplyingFromCloud = true;
        applyUsersListLocally(cloudUsers);
        isApplyingFromCloud = false;
        window.dispatchEvent(new Event("kalis-cloud-updated"));
      }
    })
  );

  // 5. Sinkronkan koleksi "support_tickets"
  protectedUnsubscribers.push(
    onSnapshot(collection(db, "support_tickets"), (snapshot) => {
      const cloudTickets = [];
      snapshot.forEach((docSnap) => {
        const t = docSnap.data();
        const ticketOwner = (t.userEmail || t.email || "").toLowerCase().trim();
        if (isAdminUser || !ticketOwner || ticketOwner === activeEmail) {
          cloudTickets.push(t);
        }
      });
      cloudTickets.sort((a, b) => String(b.id || "").localeCompare(String(a.id || "")));

      hasLoadedTicketsFromCloud = true;
      isApplyingFromCloud = true;
      const serialized = JSON.stringify(cloudTickets);
      originalSetItem(SYNC_KEYS.SUPPORT_TICKETS, serialized);
      isApplyingFromCloud = false;

      window.dispatchEvent(new StorageEvent("storage", { key: SYNC_KEYS.SUPPORT_TICKETS, newValue: serialized }));
    })
  );
}

onAuthStateChanged(auth, (firebaseUser) => {
  if (firebaseUser) {
    startProtectedListeners(firebaseUser);
  } else {
    stopProtectedListeners();
  }
});

// === INTERSEP PENYIMPANAN KE FIRESTORE ===
localStorage.setItem = async function (key, value) {
  originalSetItem(key, value);
  if (isApplyingFromCloud) return;

  await waitForAuthReady();

  if (!auth.currentUser) {
    if (
      key === SYNC_KEYS.GENERAL_CHAT ||
      key === SYNC_KEYS.CHAT_MESSAGES ||
      key === SYNC_KEYS.ARTICLES ||
      key === SYNC_KEYS.SUPPORT_TICKETS
    ) {
      notifySessionExpiredIfNeeded();
    }
    return;
  }

  try {
    if (key === SYNC_KEYS.ARTICLES) {
      const list = JSON.parse(value || "[]");
      if (!Array.isArray(list)) return;
      for (const art of list) {
        if (!art || !art.id) continue;
        if (JSON.stringify(art).length > 950000) continue;
        await setDoc(doc(db, "articles", String(art.id)), art, { merge: true });
      }
    }

    if (key === SYNC_KEYS.GENERAL_CHAT || key === SYNC_KEYS.CHAT_MESSAGES) {
      const msgs = JSON.parse(value || "[]");
      if (!Array.isArray(msgs)) return;

      const isAdminUser = (auth.currentUser.email || "").toLowerCase().trim() === ADMIN_EMAIL;

      if (msgs.length === 0) {
        if (!isAdminUser) return;
        const snap = await getDocs(collection(db, "chat_messages"));
        for (const d of snap.docs) {
          await deleteDoc(doc(db, "chat_messages", d.id));
        }
        lastKnownCloudChatIds = new Set();
        return;
      }

      // Hanya hapus ID pesan yang sebelumnya memang ada di cloud lalu dihapus oleh pengguna/admin
      const validIds = new Set(msgs.map((m) => String(m.id || m.timestamp)));
      for (const oldId of lastKnownCloudChatIds) {
        if (!validIds.has(oldId)) {
          await deleteDoc(doc(db, "chat_messages", oldId));
        }
      }

      // Kirim pesan terbaru ke Firestore dengan timestamp numerik yang valid
      const latestMsg = msgs[msgs.length - 1];
      const msgId = String(latestMsg.id || latestMsg.timestamp || Date.now());
      const payload = Object.assign({}, latestMsg, {
        id: latestMsg.id || msgId,
        timestamp: typeof latestMsg.timestamp === "number" ? latestMsg.timestamp : Date.now()
      });

      await setDoc(doc(db, "chat_messages", msgId), payload, { merge: true });
      lastKnownCloudChatIds.add(msgId);
    }

    if (key === SYNC_KEYS.SUPPORT_TICKETS) {
      const tickets = JSON.parse(value || "[]");
      if (!Array.isArray(tickets)) return;

      if (!hasLoadedTicketsFromCloud && tickets.length === 1 && tickets[0].id === "TKT-2026001") {
        return;
      }

      const isAdminUser = (auth.currentUser.email || "").toLowerCase().trim() === ADMIN_EMAIL;
      if (isAdminUser) {
        const snap = await getDocs(collection(db, "support_tickets"));
        const validIds = new Set(tickets.map((t) => String(t.id)));
        for (const d of snap.docs) {
          if (!validIds.has(d.id)) {
            await deleteDoc(doc(db, "support_tickets", d.id));
          }
        }
      }

      for (const t of tickets) {
        if (!t || !t.id) continue;
        await setDoc(doc(db, "support_tickets", String(t.id)), t, { merge: true });
      }
    }

    if (
      key === SYNC_KEYS.BLOCKED_USERS ||
      key === SYNC_KEYS.CUSTOM_BANNED ||
      key === SYNC_KEYS.SEC_LOGS ||
      key === SYNC_KEYS.SEC_MUTES ||
      key === SYNC_KEYS.SEC_BANS
    ) {
      const isAdminUser = (auth.currentUser.email || "").toLowerCase().trim() === ADMIN_EMAIL;
      if (!isAdminUser) return;

      const blockedUsers = JSON.parse(localStorage.getItem(SYNC_KEYS.BLOCKED_USERS) || "[]");
      const customBanned = JSON.parse(localStorage.getItem(SYNC_KEYS.CUSTOM_BANNED) || "[]");
      const logs = JSON.parse(localStorage.getItem(SYNC_KEYS.SEC_LOGS) || "[]");
      const mutes = JSON.parse(localStorage.getItem(SYNC_KEYS.SEC_MUTES) || "{}");
      const bans = JSON.parse(localStorage.getItem(SYNC_KEYS.SEC_BANS) || "{}");
      await setDoc(
        doc(db, "chat_security", "state"),
        { blockedUsers, customBanned, logs, mutes, bans, updatedAt: Date.now() },
        { merge: true }
      );
    }

    if (USER_LIST_KEYS.includes(key)) {
      await pushUsersToFirestore(JSON.parse(value || "[]"));
    } else if (key === SYNC_KEYS.CURRENT_USER) {
      if (!value || value === "null") {
        await signOut(auth);
      } else {
        const activeUser = JSON.parse(value);
        if (activeUser && activeUser.email) await pushUsersToFirestore([activeUser]);
      }
    }
  } catch (err) {
    console.error("Gagal menyinkronkan ke Firebase:", err);
  }
};

window.KalisCloudDeleteArticle = async function (articleId) {
  await waitForAuthReady();
  if (!auth.currentUser) return;
  try {
    await deleteDoc(doc(db, "articles", String(articleId)));
  } catch (e) {}
};

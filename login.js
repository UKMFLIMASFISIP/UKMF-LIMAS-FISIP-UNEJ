// =========================================================================
// KONFIGURASI EMAILJS UNTUK PENGIRIMAN KODE V2L KE KOTAK MASUK EMAIL ASLI
// Isi ketiga nilai di bawah ini dengan akun gratis dari https://www.emailjs.com
// =========================================================================
const EMAILJS_CONFIG = {
  PUBLIC_KEY: "wccp-_oZVDCekjzes",   // Contoh: "user_aBcDeFgHiJkLmN"
  SERVICE_ID: "service_zf68vm8",   // Contoh: "service_kalis123"
  TEMPLATE_ID: "template_2nvbroh"  // Contoh: "template_v2l_otp"
};

function isEmailJsReady() {
  return (
    typeof emailjs !== "undefined" &&
    EMAILJS_CONFIG.PUBLIC_KEY !== "YOUR_PUBLIC_KEY" &&
    EMAILJS_CONFIG.SERVICE_ID !== "YOUR_SERVICE_ID" &&
    EMAILJS_CONFIG.TEMPLATE_ID !== "YOUR_TEMPLATE_ID"
  );
}

if (isEmailJsReady()) {
  emailjs.init({ publicKey: EMAILJS_CONFIG.PUBLIC_KEY });
}

// =========================================================================
// PENYIMPANAN DATA AKUN & SESI
// =========================================================================
const STORAGE_KEYS = {
  USERS: "kalis_users_v1",
  CURRENT_USER: "kalis_current_user_v1"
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
  try {
    localStorage.setItem(key, serialized);
  } catch (e) {}
  try {
    sessionStorage.setItem(key, serialized);
  } catch (e) {}
}

// Akun bawaan Admin Limas
const adminAccount = {
  id: "admin-1",
  name: "Admin Limas",
  institution: "Pengelola PPLHub Limas",
  email: "admin@limas.id",
  password: "admin123",
  role: "admin"
};

let users = readStorage(STORAGE_KEYS.USERS, [adminAccount]);
if (!Array.isArray(users) || users.length === 0) {
  users = [adminAccount];
}
if (!users.some((u) => u.email.toLowerCase() === adminAccount.email)) {
  users.unshift(adminAccount);
}
writeStorage(STORAGE_KEYS.USERS, users);

// =========================================================================
// VALIDASI EMAIL ASLI (FILTER DOMAIN RESMI & PENYEDIA EMAIL AKTIF)
// =========================================================================
function validateRealEmail(email) {
  const basicRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!basicRegex.test(email)) {
    return { valid: false, message: "Format alamat email tidak valid." };
  }

  const [localPart, domain] = email.toLowerCase().split("@");

  // 1. Tolak nama email yang hanya berisi angka (contoh: 123@gmail.com atau 123456@gmail.com)
  if (/^\d+$/.test(localPart)) {
    return { valid: false, message: "Nama email tidak boleh hanya berisi angka." };
  }

  // 2. Gmail resmi mewajibkan minimal 6 karakter sebelum @gmail.com
  if ((domain === "gmail.com" || domain === "googlemail.com") && localPart.length < 6) {
    return { valid: false, message: "Alamat Gmail asli minimal terdiri dari 6 karakter." };
  }

  // 3. Tolak kata-kata percobaan asal-asalan
  if (localPart.length < 4 || /^(test|testing|asal|coba|admin123|user|abcd|qwerty)$/.test(localPart)) {
    return { valid: false, message: "Gunakan alamat email pribadi atau institusi yang asli." };
  }

  // 4. Daftar penyedia email aktif & domain instansi resmi
  const allowedProviders = [
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.co.id",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "icloud.com",
    "limas.id"
  ];

  const officialDomainSuffixes = [
    ".ac.id",
    ".sch.id",
    ".co.id",
    ".or.id",
    ".go.id",
    ".edu"
  ];

  const isAllowedProvider = allowedProviders.includes(domain);
  const isOfficialDomain = officialDomainSuffixes.some((suffix) => domain.endsWith(suffix));

  if (!isAllowedProvider && !isOfficialDomain) {
    return {
      valid: false,
      message: "Gunakan email aktif (@gmail.com, @yahoo.com, @outlook.com, atau domain resmi .ac.id / .co.id)."
    };
  }

  return { valid: true };
}

// =========================================================================
// ELEMEN DOM & NAVIGASI
// =========================================================================
const urlParams = new URLSearchParams(window.location.search);
const nextAction = urlParams.get("next");

const redirectNotice = document.getElementById("redirectNotice");
if (nextAction === "upload" && redirectNotice) {
  redirectNotice.classList.remove("hidden");
}

const authTabs = document.getElementById("authTabs");
const showLoginTab = document.getElementById("showLoginTab");
const showRegisterTab = document.getElementById("showRegisterTab");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");
const registerSubmitBtn = document.getElementById("registerSubmitBtn");

const v2lSection = document.getElementById("v2lSection");
const v2lForm = document.getElementById("v2lForm");
const v2lTargetEmail = document.getElementById("v2lTargetEmail");
const otpInput = document.getElementById("otpInput");
const resendOtpBtn = document.getElementById("resendOtpBtn");
const resendTimerText = document.getElementById("resendTimerText");
const cancelV2lBtn = document.getElementById("cancelV2lBtn");
const v2lSimBox = document.getElementById("v2lSimBox");
const v2lSimCode = document.getElementById("v2lSimCode");

const authPageTitle = document.getElementById("authPageTitle");
const authPageSubtitle = document.getElementById("authPageSubtitle");
const toastNotification = document.getElementById("toastNotification");

let pendingAuth = null; // Menyimpan data sementara menunggu kode V2L
let countdownTimer = null;

function showToast(message) {
  if (!toastNotification) return;
  toastNotification.textContent = message;
  toastNotification.classList.remove("hidden");
  setTimeout(() => {
    toastNotification.classList.add("hidden");
  }, 3800);
}

function redirectToHome() {
  if (nextAction === "upload") {
    window.location.href = "index.html?openUpload=1";
  } else {
    window.location.href = "index.html";
  }
}

// Tombol Lihat / Sembunyikan Kata Sandi
document.querySelectorAll(".toggle-pass-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetInput = document.getElementById(btn.dataset.target);
    if (!targetInput) return;
    const isPassword = targetInput.type === "password";
    targetInput.type = isPassword ? "text" : "password";
    btn.textContent = isPassword ? "Tutup" : "Lihat";
  });
});

// Perpindahan Tab Masuk / Daftar
showLoginTab.addEventListener("click", () => {
  showLoginTab.classList.add("active");
  showRegisterTab.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
  authPageTitle.textContent = "Masuk ke Portal Publikasi LIMAS";
});

showRegisterTab.addEventListener("click", () => {
  showRegisterTab.classList.add("active");
  showLoginTab.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
  authPageTitle.textContent = "Daftar Akun Penulis Portal Publikasi LIMAS";
});

// =========================================================================
// LOGIKA VERIFIKASI 2 LANGKAH (V2L / OTP)
// =========================================================================
function generateOtpCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function startResendCooldown(seconds = 30) {
  clearInterval(countdownTimer);
  let remaining = seconds;
  resendOtpBtn.disabled = true;
  resendOtpBtn.innerHTML = `Kirim Ulang Kode (<span id="resendTimerText">${remaining}</span>d)`;

  countdownTimer = setInterval(() => {
    remaining -= 1;
    const timerSpan = document.getElementById("resendTimerText");
    if (remaining > 0) {
      if (timerSpan) timerSpan.textContent = remaining;
    } else {
      clearInterval(countdownTimer);
      resendOtpBtn.disabled = false;
      resendOtpBtn.textContent = "Kirim Ulang Kode Sekarang";
    }
  }, 1000);
}

async function dispatchOtpToEmail(userData, otpCode) {
  if (isEmailJsReady()) {
    v2lSimBox.classList.add("hidden");
    await emailjs.send(EMAILJS_CONFIG.SERVICE_ID, EMAILJS_CONFIG.TEMPLATE_ID, {
      to_email: userData.email,
      to_name: userData.name,
      otp_code: otpCode,
      otp: otpCode,
      code: otpCode,
      app_name: "Portal Publikasi LIMAS"
    });
  } else {
    v2lSimCode.textContent = otpCode;
    v2lSimBox.classList.remove("hidden");
  }
}

async function initiateV2lStep(userData, mode) {
  const otpCode = generateOtpCode();
  pendingAuth = {
    mode,
    userData,
    otp: otpCode,
    expiresAt: Date.now() + 5 * 60 * 1000 // Berlaku 5 menit
  };

  try {
    await dispatchOtpToEmail(userData, otpCode);

    // Sembunyikan tab & form awal, tampilkan layar input kode V2L
    authTabs.classList.add("hidden");
    loginForm.classList.add("hidden");
    registerForm.classList.add("hidden");
    v2lSection.classList.remove("hidden");

    authPageTitle.textContent = "Verifikasi 2 Langkah (V2L)";
    authPageSubtitle.textContent = "Periksa kotak masuk atau folder spam email Anda untuk melihat kode OTP.";
    v2lTargetEmail.textContent = userData.email;
    otpInput.value = "";
    otpInput.focus();

    startResendCooldown(30);
    showToast("Kode verifikasi 6 digit telah dikirim!");
  } catch (error) {
    pendingAuth = null;
    showToast("Gagal mengirim email verifikasi. Pastikan konfigurasi EmailJS benar.");
  }
}

// Batalkan proses V2L dan kembali ke form awal
cancelV2lBtn.addEventListener("click", () => {
  clearInterval(countdownTimer);
  const previousMode = pendingAuth ? pendingAuth.mode : "login";
  pendingAuth = null;

  v2lSection.classList.add("hidden");
  authTabs.classList.remove("hidden");
  authPageSubtitle.textContent = "Dilindungi Verifikasi 2 Langkah (V2L) untuk memastikan keaslian email pengguna.";

  if (previousMode === "register") {
    showRegisterTab.click();
  } else {
    showLoginTab.click();
  }
});

// Kirim ulang kode OTP
resendOtpBtn.addEventListener("click", async () => {
  if (!pendingAuth) return;
  const newOtp = generateOtpCode();
  pendingAuth.otp = newOtp;
  pendingAuth.expiresAt = Date.now() + 5 * 60 * 1000;

  try {
    await dispatchOtpToEmail(pendingAuth.userData, newOtp);
    startResendCooldown(30);
    showToast("Kode verifikasi baru telah dikirim ulang!");
  } catch (e) {
    showToast("Gagal mengirim ulang kode verifikasi.");
  }
});

// Hanya izinkan input angka pada kotak OTP
otpInput.addEventListener("input", () => {
  otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 6);
});

// Verifikasi Kode OTP yang dimasukkan pengguna
v2lForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!pendingAuth) return;

  const enteredCode = otpInput.value.trim();

  if (Date.now() > pendingAuth.expiresAt) {
    showToast("Kode verifikasi sudah kedaluwarsa. Klik 'Kirim Ulang Kode'.");
    return;
  }

  if (enteredCode !== pendingAuth.otp) {
    showToast("Kode verifikasi salah! Silakan periksa kembali.");
    otpInput.focus();
    return;
  }

  // Jika mode pendaftaran baru, simpan akun permanen ke daftar pengguna
  const verifiedUser = pendingAuth.userData;
  if (pendingAuth.mode === "register") {
    users.push(verifiedUser);
    writeStorage(STORAGE_KEYS.USERS, users);
  }

  const sessionUser = {
    id: verifiedUser.id,
    name: verifiedUser.name,
    institution: verifiedUser.institution,
    email: verifiedUser.email,
    role: verifiedUser.role
  };

  clearInterval(countdownTimer);
  pendingAuth = null;
  writeStorage(STORAGE_KEYS.CURRENT_USER, sessionUser);

  showToast(`Verifikasi berhasil! Selamat datang, ${sessionUser.name}.`);
  setTimeout(() => {
    redirectToHome();
  }, 500);
});

// =========================================================================
// SUBMIT FORM LOGIN & REGISTER
// =========================================================================
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;

  const matchedUser = users.find(
    (u) => u.email.toLowerCase() === email && u.password === password
  );

  if (!matchedUser) {
    showToast("Email atau kata sandi salah!");
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Mengirim Kode V2L...";
  await initiateV2lStep(matchedUser, "login");
  loginSubmitBtn.disabled = false;
  loginSubmitBtn.textContent = "Lanjut ke Verifikasi 2 Langkah";
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("regName").value.trim();
  const institution = document.getElementById("regInstitution").value.trim();
  const email = document.getElementById("regEmail").value.trim().toLowerCase();
  const password = document.getElementById("regPassword").value;

  const emailCheck = validateRealEmail(email);
  if (!emailCheck.valid) {
    showToast(emailCheck.message);
    return;
  }

  if (users.some((u) => u.email.toLowerCase() === email)) {
    showToast("Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.");
    return;
  }

  const newUser = {
    id: "user-" + Date.now(),
    name,
    institution,
    email,
    password,
    role: "writer"
  };

  registerSubmitBtn.disabled = true;
  registerSubmitBtn.textContent = "Mengirim Kode V2L...";
  await initiateV2lStep(newUser, "register");
  registerSubmitBtn.disabled = false;
  registerSubmitBtn.textContent = "Kirim Kode Verifikasi ke Email";
});
const EYE_OPEN_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>`;

const EYE_OFF_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
    <line x1="1" y1="1" x2="23" y2="23"></line>
  </svg>`;

document.querySelectorAll(".toggle-pass-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = btn.parentElement.querySelector("input");
    if (!input) return;

    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    btn.innerHTML = isHidden ? EYE_OFF_ICON : EYE_OPEN_ICON;
  });
});
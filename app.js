// app.js (final) — works with the latest index.html IDs

const API_BASE = "http://localhost:4000";

// Auth mode: true = login, false = register
let isLoginMode = true;

// Auth elements (ONE card)
const authForm = document.getElementById("authForm");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const authButton = document.getElementById("authButton");
const authMsg = document.getElementById("authMsg");
const authSwitchText = document.getElementById("authSwitchText");
const authSwitchLink = document.getElementById("authSwitchLink");
const logoutBtn = document.getElementById("logoutBtn");

// Contacts elements
const contactForm = document.getElementById("contactForm");
const refreshBtn = document.getElementById("refreshBtn");
const contactsList = document.getElementById("contactsList");
const contactMsg = document.getElementById("contactMsg");

// Token storage
let token = localStorage.getItem("token") || "";

// ---------------------- Helpers ----------------------

function setMsg(el, text, ok = true) {
  if (!el) return;
  el.textContent = text || "";
  el.style.color = ok ? "#28c76f" : "#ff4d4f";
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (s) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[s]));
}

// ---------------------- Auth UI ----------------------

function applyAuthModeUI() {
  if (isLoginMode) {
    authTitle.textContent = "Welcome Back";
    authSubtitle.textContent = "Sign in to access your contacts";
    authButton.textContent = "Sign In";
    authSwitchText.textContent = "Don't have an account?";
    authSwitchLink.textContent = "Create one";
  } else {
    authTitle.textContent = "Create Account";
    authSubtitle.textContent = "Register to start managing contacts";
    authButton.textContent = "Register";
    authSwitchText.textContent = "Already have an account?";
    authSwitchLink.textContent = "Sign in";
  }
  setMsg(authMsg, "");
}

function setLoggedInUI(isLoggedIn) {
  // Optional UX: disable contact creation if not logged in
  if (contactForm) {
    [...contactForm.elements].forEach((el) => {
      // keep submit disabled too when logged out
      if (el.tagName === "BUTTON" || el.tagName === "INPUT") {
        el.disabled = !isLoggedIn;
      }
    });
  }

  if (refreshBtn) refreshBtn.disabled = !isLoggedIn;
  if (logoutBtn) logoutBtn.style.display = isLoggedIn ? "block" : "none";

  if (!isLoggedIn) {
    if (contactsList) contactsList.innerHTML = "";
  }
}

// Toggle login/register
authSwitchLink.addEventListener("click", (e) => {
  e.preventDefault();
  isLoginMode = !isLoginMode;
  applyAuthModeUI();
});

// ✅ Auth submit handler (Login OR Register)
authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setMsg(authMsg, "");

  const formData = new FormData(authForm);
  const payload = {
    email: formData.get("email"),
    password: formData.get("password")
  };

  try {
    if (isLoginMode) {
      // LOGIN
      const data = await api("/api/users/login", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      token = data.token;
      localStorage.setItem("token", token);

      setMsg(authMsg, "Logged in successfully ✅", true);
      setLoggedInUI(true);
      await loadContacts();
    } else {
      // REGISTER
      await api("/api/users/register", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      setMsg(authMsg, "Account created ✅ Please sign in.", true);

      // Switch back to login mode after successful register
      isLoginMode = true;
      applyAuthModeUI();
    }

    authForm.reset();
  } catch (err) {
    setMsg(authMsg, err.message, false);
  }
});

// Logout
logoutBtn.addEventListener("click", () => {
  token = "";
  localStorage.removeItem("token");
  setMsg(authMsg, "Logged out ✅", true);
  setLoggedInUI(false);
});

// ---------------------- Contacts ----------------------

async function loadContacts() {
  if (!token) {
    setLoggedInUI(false);
    return;
  }

  try {
    const data = await api("/api/contacts");
    const contacts = data.contacts || [];

    contactsList.innerHTML = "";

    if (contacts.length === 0) {
      contactsList.innerHTML = `<li class="small">No contacts yet.</li>`;
      return;
    }

    for (const c of contacts) {
      const li = document.createElement("li");
      li.innerHTML = `
        <strong>${escapeHtml(c.name)}</strong> — ${escapeHtml(c.phone)}
        ${c.email ? ` <span class="small">(${escapeHtml(c.email)})</span>` : ""}
      `;
      contactsList.appendChild(li);
    }
  } catch (err) {
    // If token expired/invalid, force logout UI
    setMsg(contactMsg, err.message, false);
    token = "";
    localStorage.removeItem("token");
    setLoggedInUI(false);
  }
}

contactForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setMsg(contactMsg, "");

  if (!token) {
    setMsg(contactMsg, "Please sign in first.", false);
    return;
  }

  const fd = new FormData(contactForm);
  const payload = {
    name: fd.get("name"),
    phone: fd.get("phone"),
    email: fd.get("email") || ""
  };

  try {
    await api("/api/contacts", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    setMsg(contactMsg, "Contact added ✅", true);
    contactForm.reset();
    await loadContacts();
  } catch (err) {
    setMsg(contactMsg, err.message, false);
  }
});

refreshBtn.addEventListener("click", () => {
  setMsg(contactMsg, "");
  loadContacts();
});

// ---------------------- Init ----------------------

applyAuthModeUI();
setLoggedInUI(!!token);
if (token) loadContacts();

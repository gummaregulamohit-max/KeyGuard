/* ==========================================================================
   KeyGuard — optional Sign in (kept in this browser only)

   The header's "Sign in" button opens the Account window: full name, email,
   optional WhatsApp number and a password. There is no server and no real
   account: the profile lives in localStorage on this device.

   - Signing in never gates anything: plans, prices and ordering work the
     same for everyone. Once signed in, the header greets the customer and
     their details are added to WhatsApp messages (withCustomer() in main.js),
     which they can switch off.
   - The password follows the email address as it's typed ("linked"); "Edit"
     lets the customer choose their own. It is stored only as a salted
     PBKDF2-SHA256 hash, never as text, and is used for one thing: signing
     back in on this device after "Sign out" (which keeps the details).
     "Remove my details" deletes everything.
   - This is a convenience, not security: anyone using this browser can read
     or clear its storage.
   ========================================================================== */
(function () {
  "use strict";

  const STORE_KEY = "keyguard.account";
  const PBKDF2_ITERATIONS = 150000;
  const MIN_PASSWORD = 6;

  const $ = (sel, root = document) => root.querySelector(sel);

  /* ---------- Field rules (used for the forms and for anything read back from storage) ---------- */
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  const cleanName = (v) => str(v).replace(/\s+/g, " ").slice(0, 80);
  const cleanEmail = (v) => str(v).toLowerCase();
  const validEmail = (v) => v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v);

  // WhatsApp number -> "+<country code><number>"; "" when empty, null when invalid.
  // A bare 10-digit number is taken as Indian (+91), like the store's own number.
  function normalizePhone(raw) {
    const s = str(raw);
    if (!s) return "";
    if (!/^\+?[\d\s().-]+$/.test(s)) return null;
    let d = s.replace(/\D/g, "");
    if (!s.startsWith("+")) {
      if (d.length === 11 && d[0] === "0") d = d.slice(1); // 0 98765 43210
      if (d.length === 10) d = "91" + d;
      else if (!(d.length === 12 && d.startsWith("91"))) return null;
    }
    if (d.startsWith("91")) return /^91[6-9]\d{9}$/.test(d) ? `+${d}` : null; // Indian mobiles start 6–9
    return d.length >= 8 && d.length <= 15 && d[0] !== "0" ? `+${d}` : null;
  }
  const formatPhone = (p) => (/^\+91\d{10}$/.test(p) ? `+91 ${p.slice(3, 8)} ${p.slice(8)}` : p || "");

  /* ---------- Password hash (Web Crypto) ----------
     crypto.subtle exists only on secure pages (https, localhost, file). Elsewhere no
     password is kept, and "Sign out" simply removes the details. */
  const subtle = window.crypto && window.crypto.subtle;
  const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(password, salt, iterations) {
    const key = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
    return toB64(new Uint8Array(bits));
  }
  async function hashPassword(password) {
    if (!subtle) return null;
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    return { salt: toB64(salt), hash: await derive(password, salt, PBKDF2_ITERATIONS), iter: PBKDF2_ITERATIONS };
  }
  async function checkPassword(password, pw) {
    if (!subtle || !pw) return false;
    return (await derive(password, fromB64(pw.salt), pw.iter)) === pw.hash;
  }
  const validHash = (pw) => !!pw && typeof pw === "object" && /^[A-Za-z0-9+/=]{16,}$/.test(pw.salt) &&
    /^[A-Za-z0-9+/=]{40,}$/.test(pw.hash) && Number.isInteger(pw.iter) && pw.iter >= 10000 && pw.iter <= 5e6;

  /* ---------- Saved profile ---------- */
  const store = {
    read() { try { return JSON.parse(localStorage.getItem(STORE_KEY)); } catch { return null; } },
    write(v) { try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* private mode etc. */ } },
    clear() { try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ } },
  };
  function sanitize(v) {
    if (!v || typeof v !== "object") return null;
    const email = cleanEmail(v.email);
    const name = cleanName(v.name);
    if (!validEmail(email) || !name) return null;
    const pw = validHash(v.pw) ? { salt: v.pw.salt, hash: v.pw.hash, iter: v.pw.iter } : null;
    return {
      name,
      email,
      phone: normalizePhone(v.phone) || "",
      prefill: v.prefill !== false,
      pwLinked: v.pwLinked !== false,
      pw,
      // Without a password there's nothing to sign back in with, so never "signed out"
      signedIn: v.signedIn !== false || !pw,
    };
  }

  // Load, and rewrite anything older or malformed (e.g. a profile saved by an earlier version of the page)
  const raw = store.read();
  let user = sanitize(raw);
  if (raw && JSON.stringify(raw) !== JSON.stringify(user)) user ? store.write(user) : store.clear();

  let editing = false;    // "Edit details" form open
  let linked = true;      // password field follows the email field
  let busy = false;       // hashing in progress

  const signedIn = () => !!(user && user.signedIn);

  /* ---------- State changes ---------- */
  function emit() {
    document.dispatchEvent(new CustomEvent("keyguard:auth", { detail: { user: api.user } }));
  }
  function focusTitle() {
    const dlg = $("#authDialog");
    if (dlg && dlg.open) $("#authTitle").focus();
  }
  function commit(next) {
    user = next;
    editing = false;
    user ? store.write(user) : store.clear();
    resetForms();
    render();
    emit();
  }

  function signOut() {
    if (!user) return;
    if (!user.pw) return removeDetails();
    commit({ ...user, signedIn: false });
    close(); // the header now reads "Sign in"; focus returns to it
  }

  function removeDetails() {
    commit(null);
    focusTitle();
  }

  function setPrefill(on) {
    if (!user) return;
    user.prefill = on;
    store.write(user);
    emit();
  }

  /* ---------- Forms ---------- */
  const FIELDS = { name: "#authFieldName", email: "#authFieldEmail", phone: "#authFieldPhone", password: "#authFieldPassword" };

  function fieldError(input, msg) {
    $(`#${input.id}Err`).textContent = msg || "";
    if (msg) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  // Keep the password field in step with "linked" (follows the email) / custom
  function syncPassword() {
    const pw = $(FIELDS.password);
    const keepsOld = editing && user && user.pw && !user.pwLinked;
    pw.readOnly = linked;
    if (linked) pw.value = str($(FIELDS.email).value);
    pw.placeholder = linked ? "Same as your email address" : keepsOld ? "Leave blank to keep it" : "";
    $("#authPwMode").textContent = linked ? "Edit" : "Use my email";
    $("#authPwMode").setAttribute("aria-label", linked ? "Choose a different password" : "Use my email address as the password");
    $("#authFieldPasswordHint").textContent = linked
      ? "Matches your email address and updates with it."
      : keepsOld ? `Leave blank to keep your current password, or enter a new one (at least ${MIN_PASSWORD} characters).`
      : `At least ${MIN_PASSWORD} characters.`;
  }

  function hidePasswords(root = document) {
    root.querySelectorAll(".pw-toggle").forEach((b) => {
      $(`#${b.getAttribute("aria-controls")}`).type = "password";
      b.textContent = "Show";
      b.setAttribute("aria-pressed", "false");
    });
  }

  // Empty form for a new visitor, or filled in from `from` for "Edit details"
  function resetForms(from) {
    const form = $("#authForm");
    if (!form) return;
    form.reset();
    Object.values(FIELDS).forEach((sel) => fieldError($(sel), ""));
    if (from) {
      $(FIELDS.name).value = from.name;
      $(FIELDS.email).value = from.email;
      $(FIELDS.phone).value = formatPhone(from.phone);
    }
    linked = from ? from.pwLinked || !from.pw : true;
    $(FIELDS.password).value = "";
    syncPassword();
    $("#authSave").textContent = from ? "Save changes" : "Sign in";

    $("#authUnlock").reset();
    fieldError($("#authUnlockPassword"), "");
    hidePasswords();
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    syncPassword();
    const name = cleanName($(FIELDS.name).value);
    const email = cleanEmail($(FIELDS.email).value);
    const phone = normalizePhone($(FIELDS.phone).value);
    const password = $(FIELDS.password).value;
    const keepsOld = editing && user && user.pw && !user.pwLinked;
    const errors = {
      name: name ? "" : "Please enter your full name.",
      email: !email ? "Please enter your email address." : validEmail(email) ? "" : "That email address doesn't look right.",
      phone: phone === null ? "Enter a 10-digit mobile number, or + and your country code." : "",
      password: linked ? ""
        : !password ? (keepsOld ? "" : `Choose a password (at least ${MIN_PASSWORD} characters), or tap “Use my email”.`)
        : password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : "",
    };
    let firstBad = null;
    for (const [k, sel] of Object.entries(FIELDS)) {
      fieldError($(sel), errors[k]);
      if (errors[k] && !firstBad) firstBad = $(sel);
    }
    if (firstBad) return firstBad.focus();

    busy = true;
    $("#authSave").disabled = true;
    try {
      // Linked: the password IS the (lower-cased) email. Custom and left blank while editing: keep it.
      const pw = linked ? await hashPassword(email) : password ? await hashPassword(password) : user.pw;
      commit(sanitize({ name, email, phone, prefill: editing && user ? user.prefill : true, pwLinked: linked, pw, signedIn: true }));
      focusTitle();
    } catch {
      fieldError($(FIELDS.password), "Couldn't save on this browser. Please try again.");
    } finally {
      busy = false;
      $("#authSave").disabled = false;
    }
  }

  async function onUnlock(e) {
    e.preventDefault();
    if (busy || !user) return;
    const input = $("#authUnlockPassword");
    if (!input.value) {
      fieldError(input, "Enter your password.");
      return input.focus();
    }
    busy = true;
    $("#authUnlockBtn").disabled = true;
    try {
      // A linked password is the email, so ignore case and stray spaces for it
      const ok = await checkPassword(user.pwLinked ? cleanEmail(input.value) : input.value, user.pw);
      if (ok) {
        commit({ ...user, signedIn: true });
        focusTitle();
      } else {
        fieldError(input, "That password doesn't match.");
        input.select();
      }
    } catch {
      fieldError(input, "Couldn't check the password on this browser. Please try again.");
    } finally {
      busy = false;
      $("#authUnlockBtn").disabled = false;
    }
  }

  function startEdit() {
    if (!user) return;
    editing = true;
    resetForms(user);
    render();
    $(FIELDS.name).focus();
  }

  function cancelEdit() {
    editing = false;
    resetForms();
    render();
    $("#authEdit").focus();
  }

  /* ---------- Rendering ---------- */
  const firstName = (u) => u.name.split(" ")[0] || u.email.split("@")[0];
  const initials = (u) => (u.name || u.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

  // Initials when signed in, the person icon otherwise. textContent only: the name is user input.
  function paintAvatar(el, u) {
    if (u) el.textContent = initials(u);
    else el.innerHTML = '<svg><use href="#i-user"/></svg>';
  }

  function render() {
    const btn = $("#accountBtn");
    if (btn) {
      const on = signedIn();
      btn.classList.toggle("is-signed-in", on);
      btn.setAttribute("aria-label", on ? `Your account: ${user.name}` : "Sign in");
      $("#accountLabel").textContent = on ? `Hi, ${firstName(user)}` : "Sign in";
      paintAvatar($("#accountAvatar"), on ? user : null);
    }

    const dlg = $("#authDialog");
    if (!dlg) return;
    if (!signedIn()) editing = false;
    const state = !user ? "out" : !user.signedIn ? "locked" : editing ? "edit" : "in";
    dlg.dataset.state = state;
    $("#authTitle").textContent =
      state === "out" ? "Sign in to KeyGuard"
      : state === "locked" ? `Welcome back, ${firstName(user)}`
      : state === "edit" ? "Edit your details"
      : `Hi, ${firstName(user)}`;

    if (state === "locked") {
      paintAvatar($("#authLockAvatar"), user);
      $("#authLockName").textContent = user.name;
      $("#authLockEmail").textContent = user.email;
      $("#authLockUser").value = user.email;
    }
    if (state === "in") {
      paintAvatar($("#authAvatar"), user);
      $("#authName").textContent = user.name;
      $("#authEmail").textContent = user.email;
      $("#authPhone").textContent = formatPhone(user.phone);
      $("#authPhone").hidden = !user.phone;
      $("#authPrefill").checked = user.prefill;
    }
  }

  /* ---------- Account window ---------- */
  function open() {
    const dlg = $("#authDialog");
    if (!dlg) return;
    render();
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
    if (user && !user.signedIn) $("#authUnlockPassword").focus();
  }

  function close() {
    const dlg = $("#authDialog");
    if (!dlg || !dlg.open) return;
    if (typeof dlg.close === "function") dlg.close();
    else dlg.removeAttribute("open");
  }

  function init() {
    const btn = $("#accountBtn");
    const dlg = $("#authDialog");
    resetForms();
    render();
    if (!btn || !dlg) return;

    btn.addEventListener("click", open);
    $("#authClose").addEventListener("click", close);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    // Closing (×, Esc, backdrop) drops an unfinished edit and hides any revealed password
    dlg.addEventListener("close", () => {
      if (editing) { editing = false; resetForms(); render(); }
      hidePasswords();
    });
    // Links inside the window (e.g. "Order on WhatsApp") also close it
    dlg.addEventListener("click", (e) => { if (e.target.closest("a[href]")) close(); });

    $("#authForm").addEventListener("submit", onSubmit);
    $("#authUnlock").addEventListener("submit", onUnlock);
    $("#authEdit").addEventListener("click", startEdit);
    $("#authCancel").addEventListener("click", cancelEdit);
    $("#authSignOut").addEventListener("click", signOut);
    dlg.querySelectorAll("[data-auth-remove]").forEach((b) => b.addEventListener("click", removeDetails));
    $("#authPrefill").addEventListener("change", (e) => setPrefill(e.target.checked));

    // Password: "Edit" <-> "Use my email", and Show/Hide
    $("#authPwMode").addEventListener("click", () => {
      linked = !linked;
      if (!linked) $(FIELDS.password).value = "";
      fieldError($(FIELDS.password), "");
      syncPassword();
      if (!linked) $(FIELDS.password).focus();
    });
    dlg.querySelectorAll(".pw-toggle").forEach((b) => b.addEventListener("click", () => {
      const input = $(`#${b.getAttribute("aria-controls")}`);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      b.textContent = show ? "Hide" : "Show";
      b.setAttribute("aria-pressed", String(show));
    }));

    // Clear a field's error as soon as it's edited; the linked password follows the email
    dlg.addEventListener("input", (e) => {
      if (e.target.matches(".field input")) fieldError(e.target, "");
      if (e.target === $(FIELDS.email) && linked) syncPassword();
    });
    // Tidy the number once it's valid
    $(FIELDS.phone).addEventListener("blur", (e) => {
      const p = normalizePhone(e.target.value);
      if (p) e.target.value = formatPhone(p);
    });

    // Keep tabs in sync: signing in/out or removing details in one tab updates the others
    window.addEventListener("storage", (e) => {
      if (e.key !== STORE_KEY && e.key !== null) return;
      user = sanitize(store.read());
      render();
      emit();
    });
  }

  const api = {
    get user() {
      return signedIn() ? { name: user.name, email: user.email, phone: formatPhone(user.phone) } : null;
    },
    // What WhatsApp messages may include: only while signed in AND pre-fill is left on
    get prefillUser() {
      return signedIn() && user.prefill ? { name: user.name, email: user.email, phone: formatPhone(user.phone) } : null;
    },
    open,
    signOut,
  };
  window.KeyGuardAuth = api;

  init();
})();

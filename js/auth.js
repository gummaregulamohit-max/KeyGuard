/* ==========================================================================
   KeyGuard — optional account (kept in this browser only)

   The header's "Sign in" button opens the Account window with two tabs:
   - Create Account: full name, email, WhatsApp number and a password the
     customer chooses. Saved in localStorage on this device.
   - Sign In: email + password, checked against the account saved here.
     "Remember me" keeps them signed in after the browser closes; without it
     they're signed in for this browser session only.
   There is no server: no real account, nothing to sync between devices, and a
   forgotten password can't be emailed. "Forgot Password?" explains that and
   offers to remove the saved account so they can create it again.

   - Signing in never gates anything: plans, prices and ordering work the
     same for everyone. Once signed in, the header greets the customer and
     their details are added to WhatsApp messages (withCustomer() in main.js),
     which they can switch off.
   - The password is stored only as a salted PBKDF2-SHA256 hash, never as text.
   - This is a convenience, not security: anyone using this browser can read
     or clear its storage.
   ========================================================================== */
(function () {
  "use strict";

  const STORE_KEY = "keyguard.account";
  const SESSION_KEY = "keyguard.session"; // signed in without "Remember me": this browser session only
  const PBKDF2_ITERATIONS = 150000;
  const MIN_PASSWORD = 8;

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
     password is kept, the account just stays signed in, and "Sign out" removes it. */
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

  /* ---------- Saved account ---------- */
  const store = {
    read() { try { return JSON.parse(localStorage.getItem(STORE_KEY)); } catch { return null; } },
    write(v) { try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* private mode etc. */ } },
    clear() { try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ } },
  };
  const session = {
    get() { try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; } },
    set(v) { try { sessionStorage.setItem(SESSION_KEY, v); } catch { /* ignore */ } },
    clear() { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } },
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
      pw,
      // Accounts from the earlier version could have the email as their password
      pwLinked: v.pwLinked === true,
      // Without a password there's nothing to sign back in with, so never "signed out"
      signedIn: v.signedIn !== false || !pw,
    };
  }

  // Load, and rewrite anything older or malformed (e.g. a profile saved by an earlier version of the page)
  const raw = store.read();
  let user = sanitize(raw);
  if (raw && JSON.stringify(raw) !== JSON.stringify(user)) user ? store.write(user) : store.clear();

  let tab = "signin";   // which tab shows while signed out
  let editing = false;  // "Edit details" open while signed in
  let busy = false;     // hashing in progress

  const signedIn = () => !!(user && (user.signedIn || session.get() === user.email));
  const viewState = () => (signedIn() ? (editing ? "edit" : "in") : tab);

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
    if (!user) session.clear();
    resetForms();
    render();
    emit();
  }

  function signOut() {
    if (!user) return;
    if (!user.pw) return removeAccount(); // nothing to sign back in with
    session.clear();
    commit({ ...user, signedIn: false });
    tab = "signin";
    close(); // the header now reads "Sign in"; focus returns to it
  }

  function removeAccount() {
    commit(null);
    tab = "create";
    render();
    focusTitle();
  }

  function setPrefill(on) {
    if (!user) return;
    user.prefill = on;
    store.write(user);
    emit();
  }

  /* ---------- Form helpers ---------- */
  function setError(input, msg) {
    $(`#${input.id}Err`).textContent = msg || "";
    if (msg) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  // Shows each message under its field; focuses the first problem. Returns true when all are fine.
  function showErrors(pairs) {
    let first = null;
    for (const [input, msg] of pairs) {
      setError(input, msg);
      if (msg && !first) first = input;
    }
    if (first) first.focus();
    return !first;
  }
  function hidePasswords() {
    document.querySelectorAll("#authDialog .pw-toggle").forEach((b) => {
      $(`#${b.getAttribute("aria-controls")}`).type = "password";
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", "Show password");
    });
  }
  function showForgot(open) {
    const box = $("#authForgotBox");
    if (!box) return;
    box.hidden = !open;
    $("#authForgot").setAttribute("aria-expanded", String(open));
    if (!open) return;
    $("#authForgotText").textContent = user
      ? `Your password is saved only on this device, so it can't be emailed to you. To start again, remove the account saved here (${user.email}) and create a new one.`
      : "There's no account saved on this device yet, so there's nothing to reset. Use Create Account to make one.";
    $("#authForgotRemove").hidden = !user;
  }

  // Empty forms; with `from`, the Create form is filled in for "Edit details"
  function resetForms(from) {
    const signinForm = $("#authSignin");
    if (!signinForm) return;
    signinForm.reset();
    $("#authCreate").reset();
    document.querySelectorAll("#authDialog .input-wrap input").forEach((i) => setError(i, ""));
    if (user && !signedIn()) $("#authSigninEmail").value = user.email; // returning customer
    if (from) {
      $("#authCreateName").value = from.name;
      $("#authCreateEmail").value = from.email;
      $("#authCreatePhone").value = formatPhone(from.phone);
    }
    showForgot(false);
    hidePasswords();
  }

  /* ---------- Sign In ---------- */
  async function onSignIn(e) {
    e.preventDefault();
    if (busy) return;
    const emailEl = $("#authSigninEmail");
    const pwEl = $("#authSigninPassword");
    const email = cleanEmail(emailEl.value);
    const password = pwEl.value;
    const ok = showErrors([
      [emailEl, !email ? "Please enter your email address." : validEmail(email) ? "" : "That email address doesn't look right."],
      [pwEl, password ? "" : "Please enter your password."],
    ]);
    if (!ok) return;
    if (!user || user.email !== email || !user.pw) {
      showErrors([[emailEl, "There's no account with this email on this device. Use Create Account to make one."]]);
      return;
    }
    busy = true;
    $("#authSigninBtn").disabled = true;
    try {
      // An account from the earlier version may use its email as the password: ignore case for that one
      const match = await checkPassword(user.pwLinked ? cleanEmail(password) : password, user.pw);
      if (!match) {
        showErrors([[pwEl, "Incorrect password. Try again, or use Forgot Password?"]]);
        pwEl.select();
        return;
      }
      const remember = $("#authRemember").checked;
      if (remember) session.clear();
      else session.set(user.email);
      commit({ ...user, signedIn: remember });
      focusTitle();
    } catch {
      showErrors([[pwEl, "Couldn't check the password on this browser. Please try again."]]);
    } finally {
      busy = false;
      $("#authSigninBtn").disabled = false;
    }
  }

  /* ---------- Create Account / Edit details ---------- */
  async function onCreate(e) {
    e.preventDefault();
    if (busy) return;
    const nameEl = $("#authCreateName"), emailEl = $("#authCreateEmail"), phoneEl = $("#authCreatePhone"), pwEl = $("#authCreatePassword");
    const name = cleanName(nameEl.value);
    const email = cleanEmail(emailEl.value);
    const phone = normalizePhone(phoneEl.value);
    const password = pwEl.value;
    const edit = editing && user;
    // Editing an old account whose password was its email: changing the email needs a new password
    const needsNewPw = !edit || (user.pwLinked && email !== user.email) || !user.pw;
    const ok = showErrors([
      [nameEl, name ? "" : "Please enter your full name."],
      [emailEl, !email ? "Please enter your email address."
        : !validEmail(email) ? "That email address doesn't look right."
        : !edit && user && user.email === email && user.pw ? "An account with this email is already saved on this device. Use Sign In instead."
        : ""],
      [phoneEl, !str(phoneEl.value) ? "Please enter your WhatsApp mobile number."
        : phone === null ? "Enter a 10-digit mobile number, or + and your country code." : ""],
      [pwEl, password ? (password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : "")
        : needsNewPw ? (edit ? "Please choose a new password." : `Please create a password (at least ${MIN_PASSWORD} characters).`) : ""],
    ]);
    if (!ok) return;

    busy = true;
    $("#authCreateBtn").disabled = true;
    try {
      const pw = password ? await hashPassword(password) : user.pw; // blank while editing: keep it
      session.clear();
      commit(sanitize({
        name, email, phone, pw,
        prefill: edit ? user.prefill : true,
        pwLinked: password ? false : edit ? user.pwLinked : false,
        signedIn: true,
      }));
      focusTitle();
    } catch {
      showErrors([[pwEl, "Couldn't save on this browser. Please try again."]]);
    } finally {
      busy = false;
      $("#authCreateBtn").disabled = false;
    }
  }

  function startEdit() {
    if (!signedIn()) return;
    editing = true;
    resetForms(user);
    render();
    $("#authCreateName").focus();
  }

  function cancelEdit() {
    editing = false;
    resetForms();
    render();
    $("#authEdit").focus();
  }

  function setTab(next, focusTab) {
    if (signedIn() || tab === next) return;
    tab = next;
    resetForms();
    render();
    if (focusTab) $(next === "signin" ? "#authTabSignin" : "#authTabCreate").focus();
  }

  /* ---------- Rendering ---------- */
  const firstName = (u) => u.name.split(" ")[0] || u.email.split("@")[0];
  const initials = (u) => (u.name || u.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

  // Initials when signed in, the person icon otherwise. textContent only: the name is user input.
  function paintAvatar(el, u) {
    if (u) el.textContent = initials(u);
    else el.innerHTML = '<svg><use href="#i-user"/></svg>';
  }

  const COPY = {
    signin: ["Welcome Back", "Sign in to continue to your account"],
    create: ["Create Your Account", "Sign up to continue to your account"],
    edit: ["Edit Your Details", "Update the details saved on this device"],
  };

  function render() {
    const on = signedIn();
    const btn = $("#accountBtn");
    if (btn) {
      btn.classList.toggle("is-signed-in", on);
      btn.setAttribute("aria-label", on ? `Your account: ${user.name}` : "Sign in");
      $("#accountLabel").textContent = on ? `Hi, ${firstName(user)}` : "Sign in";
      paintAvatar($("#accountAvatar"), on ? user : null);
    }

    const dlg = $("#authDialog");
    if (!dlg) return;
    if (!on) editing = false;
    const state = viewState();
    dlg.dataset.state = state;
    const [title, sub] = state === "in" ? [`Hi, ${firstName(user)}`, "You're signed in on this device"] : COPY[state];
    $("#authTitle").textContent = title;
    $("#authSub").textContent = sub;

    for (const t of dlg.querySelectorAll(".auth-tab")) {
      const selected = t.dataset.tab === state;
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1;
    }

    // Create / Edit form wording
    const edit = state === "edit";
    $("#authCreateBtnText").textContent = edit ? "Save Changes" : "Create Account";
    $("#authCreatePasswordLabel").textContent = edit ? "New Password" : "Password";
    $("#authCreatePassword").placeholder = edit ? "Leave blank to keep your current password" : "Create a secure password";
    const note = $("#authReplaceNote");
    note.hidden = !(state === "create" && user);
    if (user) note.textContent = `Creating an account replaces the one saved on this device (${user.email}).`;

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
    if (!signedIn()) tab = "signin"; // opens on "Welcome Back"
    resetForms();
    render();
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
    // Returning customer: their email is filled in, so start at the password
    if (!signedIn() && user) $("#authSigninPassword").focus();
    else $("#authTitle").focus();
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
    render();
    if (!btn || !dlg) return;

    btn.addEventListener("click", open);
    $("#authClose").addEventListener("click", close);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    // Closing (×, Esc, backdrop) drops an unfinished edit and anything typed
    dlg.addEventListener("close", () => { editing = false; resetForms(); render(); });
    // Links inside the window (e.g. "Order on WhatsApp") also close it
    dlg.addEventListener("click", (e) => { if (e.target.closest("a[href]")) close(); });

    // Tabs and the "Create Account" / "Sign In" links under the forms (focus lands on the new tab)
    dlg.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab, true)));
    $(".auth-tabs").addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      setTab(e.key === "Home" ? "signin" : e.key === "End" ? "create" : tab === "signin" ? "create" : "signin", true);
    });

    $("#authSignin").addEventListener("submit", onSignIn);
    $("#authCreate").addEventListener("submit", onCreate);
    $("#authForgot").addEventListener("click", () => showForgot($("#authForgotBox").hidden));
    $("#authForgotClose").addEventListener("click", () => { showForgot(false); $("#authForgot").focus(); });
    $("#authForgotRemove").addEventListener("click", () => { removeAccount(); $("#authCreateName").focus(); });
    $("#authEdit").addEventListener("click", startEdit);
    $("#authCancel").addEventListener("click", cancelEdit);
    $("#authSignOut").addEventListener("click", signOut);
    $("#authRemove").addEventListener("click", removeAccount);
    $("#authPrefill").addEventListener("change", (e) => setPrefill(e.target.checked));

    // Show/hide password (the eye)
    dlg.querySelectorAll(".pw-toggle").forEach((b) => b.addEventListener("click", () => {
      const input = $(`#${b.getAttribute("aria-controls")}`);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      b.setAttribute("aria-pressed", String(show));
      b.setAttribute("aria-label", show ? "Hide password" : "Show password");
    }));
    // Clear a field's error as soon as it's edited; tidy the number once it's valid
    dlg.addEventListener("input", (e) => { if (e.target.matches(".input-wrap input")) setError(e.target, ""); });
    $("#authCreatePhone").addEventListener("blur", (e) => {
      const p = normalizePhone(e.target.value);
      if (p) e.target.value = formatPhone(p);
    });

    // Keep tabs in sync: signing in/out or removing the account in one tab updates the others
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

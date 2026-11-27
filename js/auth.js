/* ==========================================================================
   KeyGuard — optional Google sign-in (Google Identity Services)

   Signing in never gates anything: plans, prices and ordering work the same
   for everyone. It only lets the page greet the customer and add their name
   and email to WhatsApp messages (see withCustomer() in main.js).

   The GIS library is loaded on demand, the first time someone opens the
   Sign in window, and its button is rendered from JS into #gsiButton — so
   there are no g_id_onload / g_id_signin elements on the page.
   ========================================================================== */
(function () {
  "use strict";

  const cfg = window.KEYGUARD || {};
  const GSI_SRC = "https://accounts.google.com/gsi/client";
  const STORE_KEY = "keyguard.account";
  const CLIENT_ID = String(cfg.googleClientId || "").trim();
  const configured = /^[\w-]+\.apps\.googleusercontent\.com$/.test(CLIENT_ID) && !/^YOUR_/i.test(CLIENT_ID);
  const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  const $ = (sel, root = document) => root.querySelector(sel);

  /* ---------- Saved profile (this device only; the page works without it) ---------- */
  const store = {
    read() { try { return JSON.parse(localStorage.getItem(STORE_KEY)); } catch { return null; } },
    write(v) { try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* private mode etc. */ } },
    clear() { try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ } },
  };
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  function sanitize(v) {
    if (!v || typeof v !== "object" || !str(v.email)) return null;
    const picture = str(v.picture);
    return {
      name: str(v.name),
      givenName: str(v.givenName),
      email: str(v.email),
      picture: /^https:\/\//.test(picture) ? picture : "",
      prefill: v.prefill !== false,
    };
  }

  let user = sanitize(store.read());

  /* ---------- ID token → profile ----------
     Google returns a signed JWT. We only DECODE its payload here (base64url JSON);
     this page has no server, so the token is not verified and the result is used
     purely to personalise the page — never to unlock anything. */
  function decodeJwtPayload(token) {
    const part = String(token || "").split(".")[1];
    if (!part) throw new Error("the response from Google was incomplete");
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    // Decode as UTF-8 so names like "Ananyā" or "मोहित" come through intact
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  }

  function profileFrom(claims) {
    // Cheap sanity checks on the decoded claims (not a substitute for server-side verification)
    if (claims.aud !== CLIENT_ID) throw new Error("the sign-in was issued for a different site");
    if (!/^(https:\/\/)?accounts\.google\.com$/.test(claims.iss)) throw new Error("the sign-in didn't come from Google");
    if (typeof claims.exp === "number" && claims.exp * 1000 < Date.now() - 60000) throw new Error("the sign-in expired, please try again");
    const p = sanitize({ name: claims.name, givenName: claims.given_name, email: claims.email, picture: claims.picture });
    if (!p) throw new Error("Google didn't share an email address");
    return p;
  }

  /* ---------- Load + initialise GIS on demand ---------- */
  let gsiReady = null;
  function loadGsi() {
    const ready = () => window.google && window.google.accounts && window.google.accounts.id;
    if (ready()) return Promise.resolve(ready());
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      s.onload = () => (ready() ? resolve(ready()) : reject(new Error("GIS did not initialise")));
      s.onerror = () => { s.remove(); reject(new Error("GIS failed to load")); };
      document.head.appendChild(s);
    });
  }
  function initGsi() {
    if (!gsiReady) {
      gsiReady = loadGsi().then((id) => {
        id.initialize({
          client_id: CLIENT_ID,
          callback: onCredential,
          ux_mode: "popup",
          auto_select: false,
          context: "signin",
        });
        return id;
      }).catch((err) => { gsiReady = null; throw err; }); // allow "Try again"
    }
    return gsiReady;
  }

  function onCredential(response) {
    try {
      setUser(profileFrom(decodeJwtPayload(response && response.credential)));
      setStatus("");
    } catch (err) {
      setStatus(`Sign-in didn't complete: ${err.message}.`, { error: true });
    }
  }

  /* ---------- State changes ---------- */
  function emit() {
    document.dispatchEvent(new CustomEvent("keyguard:auth", { detail: { user: api.user } }));
  }

  function setUser(p) {
    user = p;
    store.write(user);
    render();
    emit();
    const dlg = $("#authDialog");
    if (dlg && dlg.open) $("#authTitle").focus();
  }

  function signOut() {
    user = null;
    store.clear();
    const id = window.google && window.google.accounts && window.google.accounts.id;
    if (id) id.disableAutoSelect();
    render();
    emit();
    const dlg = $("#authDialog");
    if (dlg && dlg.open) { $("#authTitle").focus(); renderGoogleButton(); }
  }

  function setPrefill(on) {
    if (!user) return;
    user.prefill = on;
    store.write(user);
    emit();
  }

  /* ---------- Rendering ---------- */
  const firstName = (u) => u.givenName || u.name.split(/\s+/)[0] || u.email.split("@")[0];
  const initials = (u) => (u.name || u.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

  // Fills an avatar slot with the Google photo, falling back to initials.
  // Built with DOM APIs (never innerHTML) because the name comes from the token.
  function paintAvatar(el, u) {
    el.textContent = "";
    if (!u) {
      el.innerHTML = '<svg><use href="#i-user"/></svg>';
      return;
    }
    const fallback = () => { el.textContent = initials(u); };
    if (!u.picture) return fallback();
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onerror = fallback;
    img.src = u.picture;
    el.appendChild(img);
  }

  function render() {
    const btn = $("#accountBtn");
    if (btn) {
      btn.hidden = !(configured || isLocal || user);
      btn.classList.toggle("is-signed-in", !!user);
      btn.setAttribute("aria-label", user ? `Your account: ${user.name || user.email}` : "Sign in");
      $("#accountLabel").textContent = user ? firstName(user) : "Sign in";
      paintAvatar($("#accountAvatar"), user);
    }

    const dlg = $("#authDialog");
    if (!dlg) return;
    dlg.dataset.state = user ? "in" : "out";
    $("#authTitle").textContent = user ? "You're signed in" : "Sign in to KeyGuard";
    if (user) {
      paintAvatar($("#authAvatar"), user);
      $("#authName").textContent = user.name || firstName(user);
      $("#authEmail").textContent = user.email;
      $("#authPrefill").checked = user.prefill;
    }
  }

  function setStatus(text, { error = false, retry = false } = {}) {
    const el = $("#authStatus");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-error", error);
    $("#authRetry").hidden = !retry;
  }

  function renderGoogleButton() {
    const slot = $("#gsiButton");
    slot.textContent = "";
    if (!configured) {
      slot.hidden = true;
      // Only reachable on localhost (the button is hidden on the live site), so this is for the site owner
      setStatus("Google sign-in isn't set up yet: paste your OAuth Client ID into GOOGLE_CLIENT_ID in js/config.js.", { error: true });
      return;
    }
    if (location.protocol === "file:") {
      slot.hidden = true;
      setStatus("Google sign-in needs the site to be served over http(s). Run a local server (e.g. npx serve .) and open it from there.", { error: true });
      return;
    }
    slot.hidden = false;
    slot.classList.add("is-loading");
    setStatus("");
    initGsi().then((id) => {
      slot.classList.remove("is-loading");
      slot.textContent = "";
      id.renderButton(slot, {
        type: "standard",
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text: "continue_with",
        logo_alignment: "left",
        width: Math.max(200, Math.min(400, Math.floor(slot.clientWidth))),
      });
    }).catch(() => {
      slot.classList.remove("is-loading");
      setStatus("Couldn't reach Google. Check your connection (or ad blocker) and try again.", { error: true, retry: true });
    });
  }

  /* ---------- Account window ---------- */
  function open() {
    const dlg = $("#authDialog");
    if (!dlg) return;
    render();
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
    if (!user) renderGoogleButton();
  }

  function close() {
    const dlg = $("#authDialog");
    if (typeof dlg.close === "function") dlg.close();
    else dlg.removeAttribute("open");
  }

  function init() {
    const btn = $("#accountBtn");
    const dlg = $("#authDialog");
    render();
    if (!btn || !dlg) return;

    btn.addEventListener("click", open);
    // Start fetching GIS as soon as someone shows intent, so the button is ready on open
    const warm = () => { if (configured && !user && location.protocol !== "file:") initGsi().catch(() => {}); };
    btn.addEventListener("pointerenter", warm, { once: true });
    btn.addEventListener("focus", warm, { once: true });

    $("#authClose").addEventListener("click", close);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    $("#authSignOut").addEventListener("click", signOut);
    $("#authRetry").addEventListener("click", renderGoogleButton);
    $("#authPrefill").addEventListener("change", (e) => setPrefill(e.target.checked));
    // Links inside the window (e.g. "Order on WhatsApp") also close it
    dlg.addEventListener("click", (e) => { if (e.target.closest("a[href]")) close(); });

    // Keep tabs in sync: signing out in one tab signs out the others
    window.addEventListener("storage", (e) => {
      if (e.key !== STORE_KEY) return;
      user = sanitize(store.read());
      render();
      emit();
    });

    if (!configured && isLocal) {
      console.info("[KeyGuard] Google sign-in: set GOOGLE_CLIENT_ID in js/config.js to enable it.");
    }
  }

  const api = {
    get user() { return user ? { name: user.name, email: user.email, picture: user.picture } : null; },
    // What WhatsApp messages may include: only when signed in AND the customer left pre-fill on
    get prefillUser() { return user && user.prefill ? { name: user.name, email: user.email } : null; },
    open,
    signOut,
  };
  window.KeyGuardAuth = api;

  init();
})();

(function () {
  "use strict";

  const cfg = window.KEYGUARD;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- WhatsApp links ----------
     Every WhatsApp link keeps its base message in data-wa; the href is built from it.
     That lets wireWhatsApp() rebuild them all when the customer signs in or out. */

  // Signed in or details saved (and pre-fill left on)? Introduce the customer after the greeting:
  // "Hi KeyGuard, this is Asha (asha@gmail.com, +91 98765 43210). I'd like to order: …"
  function withCustomer(text) {
    const auth = window.KeyGuardAuth;
    const u = auth && auth.prefillUser;
    if (!u) return text;
    const contact = [u.email, u.phone].filter(Boolean).join(", ");
    const who = u.name ? `${u.name} (${contact})` : contact;
    const m = /^(Hi [^,\n]+,)\s*([\s\S]*)$/.exec(text);
    if (!m) return `${text}\n\n— ${who}`;
    const rest = m[2] ? m[2][0].toUpperCase() + m[2].slice(1) : "";
    return `${m[1]} this is ${who}. ${rest}`;
  }

  const waLink = (text) =>
    `https://wa.me/${cfg.whatsappNumber}?text=${encodeURIComponent(withCustomer(text))}`;

  function setWa(el) {
    el.href = waLink(el.dataset.wa);
    el.target = "_blank";
    el.rel = "noopener";
  }

  function wireWhatsApp(root = document) {
    $$("[data-wa]", root).forEach(setWa);
  }

  /* ---------- Products ---------- */
  const fmt = (n) => cfg.currency + n.toLocaleString("en-IN");
  const off = (p) => Math.round((1 - p.price / p.mrp) * 100);
  const priceRow = (p) =>
    `<span class="price">${fmt(p.price)}</span>` +
    (p.mrp > p.price
      ? `<span class="mrp">${fmt(p.mrp)}</span><span class="save">${off(p)}% off</span>`
      : "");

  function orderMessage(product, plan) {
    return `Hi ${cfg.businessName}, I'd like to order:\n` +
      `• ${product.name}\n• Plan: ${plan.label}\n• Price: ${fmt(plan.price)}\n\n` +
      `Please share payment details. I'd also like free remote installation.`;
  }

  function renderProducts() {
    const grid = $("#productGrid");
    grid.innerHTML = cfg.products.map((p, i) => {
      const defaultPlan = 0;
      const plan = p.plans[defaultPlan];
      const planButtons = p.plans.length > 1
        ? `<div class="plan-picker" role="radiogroup" aria-label="Choose plan for ${p.name}">
            ${p.plans.map((pl, j) => `
              <button type="button" role="radio" class="plan${j === defaultPlan ? " is-active" : ""}"
                aria-checked="${j === defaultPlan}" data-plan="${j}">${pl.label}</button>`).join("")}
           </div>`
        : `<div class="plan-single">${plan.label}</div>`;

      return `
        <article class="card brand-${p.brand}" data-brand="${p.brand}" data-index="${i}">
          ${p.badge ? `<span class="badge">${p.badge}</span>` : ""}
          ${p.plans.some((pl) => pl.image)
            ? `<div class="card-media${plan.image ? "" : " is-empty"}">
                 <img src="${plan.image || ""}" alt="${p.name} — ${plan.label}"
                   width="1000" height="1000" loading="lazy" decoding="async"${plan.image ? "" : " hidden"}>
                 <div class="media-ph" aria-hidden="true">
                   <svg><use href="#i-shield"/></svg>
                   <strong>${p.name}</strong><span>${plan.label}</span>
                 </div>
               </div>`
            : ""}
          <div class="card-top">
            <span class="brand-tag">${p.brandLabel}</span>
            <h3>${p.name}</h3>
          </div>
          ${planButtons}
          <div class="price-row">${priceRow(plan)}</div>
          <ul class="features">
            ${p.features.map((f) => `<li><svg><use href="#i-check"/></svg>${f}</li>`).join("")}
            <li class="feat-bonus"><svg><use href="#i-headset"/></svg>Free remote installation</li>
          </ul>
          ${upiEnabled(p)
            ? `<button type="button" class="btn btn-buy btn-block buy-now">
                 <svg><use href="#i-qr"/></svg> Buy Now · Pay via UPI
               </button>`
            : ""}
          <a class="btn btn-wa btn-block order" href="#">
            <svg><use href="#i-whatsapp"/></svg> Order on WhatsApp
          </a>
        </article>`;
    }).join("");
    // Order messages go in data-wa (set via the DOM, so no attribute escaping);
    // wireWhatsApp() turns them into links.
    $$(".card", grid).forEach((card) => {
      const p = cfg.products[+card.dataset.index];
      $(".order", card).dataset.wa = orderMessage(p, p.plans[0]);
    });

    // Plan switching updates price + order link; Buy Now opens the UPI window
    grid.addEventListener("click", (e) => {
      const buy = e.target.closest(".buy-now");
      if (buy) {
        const card = buy.closest(".card");
        const product = cfg.products[+card.dataset.index];
        openPayment(product, product.plans[+(card.dataset.plan || 0)]);
        return;
      }
      const btn = e.target.closest(".plan");
      if (!btn) return;
      const card = btn.closest(".card");
      const product = cfg.products[+card.dataset.index];
      const plan = product.plans[+btn.dataset.plan];
      card.dataset.plan = btn.dataset.plan;

      $$(".plan", card).forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-checked", active);
      });
      $(".price-row", card).innerHTML = priceRow(plan);
      const media = $(".card-media", card);
      if (media) {
        const img = $("img", media);
        media.classList.toggle("is-empty", !plan.image);
        img.hidden = !plan.image;
        if (plan.image) {
          img.src = plan.image;
          img.alt = `${product.name} — ${plan.label}`;
        }
        $(".media-ph span", media).textContent = plan.label;
      }
      const orderLink = $(".order", card);
      orderLink.dataset.wa = orderMessage(product, plan);
      setWa(orderLink);
    });
  }

  /* ---------- UPI "Buy Now" payment window ---------- */
  const upi = cfg.upi || {};
  function upiEnabled(product) {
    // Every product gets UPI unless `upi.brands` is set to limit it to specific brands.
    const brands = upi.brands || [];
    return !!upi.id && (brands.length === 0 || brands.includes(product.brand));
  }

  // PhonePe is strict about the UPI link: the VPA must stay raw (no "%40" for "@"),
  // and name/note should be plain letters, digits and spaces (spaces as %20).
  const clean = (s) => s.replace(/[^A-Za-z0-9 -]+/g, " ").replace(/\s+/g, " ").trim();
  const enc = (s) => clean(s).replace(/ /g, "%20");
  // Payment note: whole words up to `max` encoded chars, so the payer's app
  // never shows a half-cut word (the order ref always comes first).
  function noteParam(s, max = 40) {
    let out = "";
    for (const w of clean(s).split(" ")) {
      const next = out ? `${out}%20${w}` : w;
      if (next.length > max) break;
      out = next;
    }
    return out;
  }

  // With a merchant UPI ID + merchant code (mc), the QR becomes a merchant (P2M)
  // payment, which lets payers choose a bank account OR a RuPay credit card.
  // Without them it's a personal (P2P) payment: bank accounts only.
  function upiUri(amount, note, ref) {
    const mc = String(upi.merchantCode || "").replace(/\D/g, "");
    const params = [
      `pa=${upi.id.trim()}`,
      `pn=${enc(upi.payeeName || cfg.businessName)}`,
    ];
    if (mc) params.push(`mc=${mc}`, `tr=${ref.replace(/[^A-Za-z0-9]/g, "")}`);
    params.push(
      `am=${amount.toFixed(2)}`,
      `cu=INR`,
      `tn=${noteParam(note)}`,
    );
    return "upi://pay?" + params.join("&");
  }

  const newRef = () =>
    "KG-" + Date.now().toString(36).slice(-4).toUpperCase() +
    Math.random().toString(36).slice(2, 4).toUpperCase();

  /* ---------- Order state ----------
     One place owns the payment status. Today it's driven by the customer
     (manual UPI + screenshot); a payment gateway can later drive it by calling
     KeyGuardOrders.setStatus() from its success/failure callback or status poll. */
  const ORDER_STATUS = Object.freeze({
    PENDING: "pending",                             // QR shown, countdown running
    AWAITING_CONFIRMATION: "awaiting_confirmation", // customer opened WhatsApp to send the screenshot
    SUCCESS: "success",                             // customer confirmed the screenshot was sent
    FAILED: "failed",                               // time ran out, payment didn't go through, or window closed
  });
  const FAIL_REASON = Object.freeze({
    EXPIRED: "expired",
    NOT_COMPLETED: "not_completed",
    CANCELLED: "cancelled",
  });
  const FAIL_TEXT = {
    [FAIL_REASON.EXPIRED]: (min) => `The ${min}-minute payment time limit ran out before the payment was confirmed.`,
    [FAIL_REASON.NOT_COMPLETED]: () => "The payment didn't go through. No order was placed.",
    [FAIL_REASON.CANCELLED]: () => "The payment window was closed before the payment was confirmed.",
  };
  // Allowed moves. SUCCESS and FAILED are final: "Try again" starts a new order with a new ref.
  const TRANSITIONS = {
    [ORDER_STATUS.PENDING]: [ORDER_STATUS.AWAITING_CONFIRMATION, ORDER_STATUS.FAILED],
    [ORDER_STATUS.AWAITING_CONFIRMATION]: [ORDER_STATUS.SUCCESS, ORDER_STATUS.FAILED],
    [ORDER_STATUS.SUCCESS]: [],
    [ORDER_STATUS.FAILED]: [],
  };
  const timerMinutes = () => upi.timerMinutes || 5;

  let order = null;    // the current order (see createOrder for its shape)
  let current = null;  // { product, plan } — kept so "Try again" can start a fresh order
  let timer = null;

  function createOrder(product, plan) {
    const now = Date.now();
    return {
      ref: newRef(),
      method: "upi_manual",          // e.g. "razorpay" / "cashfree" once a gateway is connected
      product: product.name,
      brand: product.brand,
      plan: plan.label,
      amount: plan.price,
      currency: "INR",
      status: ORDER_STATUS.PENDING,
      failReason: null,
      createdAt: now,
      expiresAt: now + timerMinutes() * 60 * 1000,
      updatedAt: now,
      history: [{ status: ORDER_STATUS.PENDING, at: now }],
    };
  }

  // The only function that changes an order's status. Returns false for a move
  // that isn't allowed (e.g. anything after SUCCESS/FAILED), so late timer ticks
  // or double clicks can never flip a finished order.
  function setOrderStatus(status, failReason = null) {
    if (!order || !TRANSITIONS[order.status].includes(status)) return false;
    const now = Date.now();
    order.status = status;
    order.failReason = status === ORDER_STATUS.FAILED ? failReason : null;
    order.updatedAt = now;
    order.history.push(order.failReason ? { status, reason: order.failReason, at: now } : { status, at: now });
    if (status === ORDER_STATUS.SUCCESS || status === ORDER_STATUS.FAILED) stopTimer();
    renderOrder();
    // Hook for analytics, a backend, or a gateway integration.
    document.dispatchEvent(new CustomEvent("keyguard:order", { detail: { ...order, history: [...order.history] } }));
    return true;
  }

  function renderOrder() {
    const dlg = $("#payDialog");
    dlg.dataset.state = order.status;
    $$(".pay-ref", dlg).forEach((el) => { el.textContent = order.ref; });
    if (order.status === ORDER_STATUS.FAILED) {
      $("#payFailReason").textContent = FAIL_TEXT[order.failReason](timerMinutes());
    }
    // Move focus to the result heading so screen readers announce it
    if (dlg.open && (order.status === ORDER_STATUS.SUCCESS || order.status === ORDER_STATUS.FAILED)) {
      $(`.pay-view-${order.status} h3`, dlg).focus();
    }
  }

  // Exposed for a future gateway integration (or debugging in the console).
  window.KeyGuardOrders = {
    STATUS: ORDER_STATUS,
    FAIL_REASON,
    get current() { return order ? { ...order, history: [...order.history] } : null; },
    setStatus: setOrderStatus,
  };

  function renderQr(text) {
    const box = $("#payQr");
    box.innerHTML = "";
    if (typeof window.qrcode !== "function") {
      box.innerHTML = `<p class="pay-qr-error">Couldn't load the QR code. Pay to the UPI ID below instead.</p>`;
      return;
    }
    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const img = new Image();
    img.src = qr.createDataURL(8, 2);
    img.alt = "UPI payment QR code";
    box.appendChild(img);
  }

  /* ---------- Countdown ---------- */
  function startTimer() {
    const dlg = $("#payDialog");
    const total = order.expiresAt - order.createdAt;
    const tick = () => {
      const left = Math.max(0, order.expiresAt - Date.now());
      const s = Math.ceil(left / 1000);
      $("#payTime").textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      $("#payBar").style.transform = `scaleX(${left / total})`;
      dlg.classList.toggle("is-urgent", left > 0 && left <= 60000);
      if (left <= 0) setOrderStatus(ORDER_STATUS.FAILED, FAIL_REASON.EXPIRED);
    };
    stopTimer();
    timer = setInterval(tick, 250);
    tick();
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
    $("#payDialog").classList.remove("is-urgent");
  }

  /* ---------- Payment window ---------- */
  // Starts a brand-new order (new ref, new QR, full timer) for the current product/plan.
  function startOrder() {
    const { product, plan } = current;
    order = createOrder(product, plan);
    const uri = upiUri(order.amount, `${order.ref} ${product.name} ${plan.label}`, order.ref);
    const details = `• Order ref: ${order.ref}\n• ${product.name}\n• Plan: ${plan.label}\n• Amount: ${fmt(order.amount)}`;

    renderQr(uri);
    $("#payAppLink").href = uri;
    $("#paySend").dataset.wa =
      `Hi ${cfg.businessName}, I've paid via UPI.\n${details}\n\n` +
      `Attaching the payment screenshot. Please share my license key and set up remote installation.`;
    $("#payHelp").dataset.wa =
      `Hi ${cfg.businessName}, my UPI payment showed as failed on the website, but money may have been debited.\n${details}\n\n` +
      `Attaching the payment screenshot.`;
    setWa($("#paySend"));
    setWa($("#payHelp"));
    renderOrder();
    startTimer();
  }

  function openPayment(product, plan) {
    const dlg = $("#payDialog");
    current = { product, plan };
    dlg.className = `pay-dialog brand-${product.brand}`;
    $("#payProduct").textContent = product.name;
    $("#payPlan").textContent = plan.label;
    $("#payAmount").textContent = fmt(plan.price);
    $("#payUpiId").textContent = upi.id;
    startOrder();
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  }

  function initPayment() {
    const dlg = $("#payDialog");
    if (!dlg) return;
    const close = () => {
      if (typeof dlg.close === "function") dlg.close();
      else { dlg.removeAttribute("open"); onClosed(); }
    };
    // Closing mid-payment fails the order; a finished order is left as it is.
    const onClosed = () => {
      // The "close" event fires asynchronously; ignore it if the window was already reopened.
      if (dlg.open) return;
      setOrderStatus(ORDER_STATUS.FAILED, FAIL_REASON.CANCELLED);
      stopTimer();
    };
    dlg.addEventListener("close", onClosed);
    $("#payClose").addEventListener("click", close);
    $("#payDone").addEventListener("click", close);
    // Click on the backdrop closes the window
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });

    // Step 1 → 2: customer opens WhatsApp to send the screenshot (the link opens normally)
    $("#paySend").addEventListener("click", () => setOrderStatus(ORDER_STATUS.AWAITING_CONFIRMATION));
    // Screenshot sent → Successful
    $("#payConfirm").addEventListener("click", () => setOrderStatus(ORDER_STATUS.SUCCESS));
    // Customer reports the payment didn't go through → Failed
    $("#payNotThrough").addEventListener("click", () => setOrderStatus(ORDER_STATUS.FAILED, FAIL_REASON.NOT_COMPLETED));
    // Failed → new order with a fresh QR and timer
    $("#payRetry").addEventListener("click", startOrder);

    const copyBtn = $("#payCopy");
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(upi.id);
      } catch {
        const t = document.createElement("textarea");
        t.value = upi.id;
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        t.remove();
      }
      copyBtn.classList.add("is-copied");
      copyBtn.setAttribute("aria-label", "Copied");
      setTimeout(() => {
        copyBtn.classList.remove("is-copied");
        copyBtn.setAttribute("aria-label", "Copy UPI ID");
      }, 1600);
    });
  }

  /* ---------- Brand filter ---------- */
  function applyFilter(brand) {
    $$(".filters .chip").forEach((c) => {
      const active = c.dataset.filter === brand;
      c.classList.toggle("is-active", active);
      c.setAttribute("aria-selected", active);
    });
    $$("#productGrid .card").forEach((card) => {
      card.hidden = !(brand === "all" || card.dataset.brand === brand);
    });
  }

  function initFilters() {
    $(".filters").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (chip) applyFilter(chip.dataset.filter);
    });
    // Footer links jump to a filtered view
    $$("[data-jump]").forEach((a) =>
      a.addEventListener("click", () => applyFilter(a.dataset.jump))
    );
  }

  /* ---------- Remote tool tabs (accessible) ---------- */
  function initTools() {
    const tabs = $$(".tool-tab");
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active);
        t.tabIndex = active ? 0 : -1;
        const panel = document.getElementById(t.getAttribute("aria-controls"));
        panel.hidden = !active;
        panel.classList.toggle("is-active", active);
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        let n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") n = 0;
        if (e.key === "End") n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); select(tabs[n], true); }
      });
    });
  }

  /* ---------- Mobile nav ---------- */
  function initNav() {
    const toggle = $("#navToggle");
    const links = $("#navLinks");
    const close = () => {
      links.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    };
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    links.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    // Tapping anywhere else (e.g. the account button) closes the menu too
    document.addEventListener("click", (e) => {
      if (!links.contains(e.target) && !toggle.contains(e.target)) close();
    });

    const header = $(".site-header");
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Reveal on scroll ---------- */
  function initReveal() {
    const items = $$(".card, .step, .trust-item, .tools, .faq details, .cta-card");
    if (!("IntersectionObserver" in window) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    items.forEach((el) => el.classList.add("reveal"));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -40px 0px" });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- Footer details ---------- */
  function initFooter() {
    $("#year").textContent = new Date().getFullYear();
    $("#footerHours").textContent = cfg.supportHours;
    const email = $("#footerEmail");
    email.textContent = cfg.email;
    email.href = `mailto:${cfg.email}`;
  }

  /* ---------- Post-purchase support handle ----------
     Shown only where it's labeled "post-purchase support"; ordering always uses WhatsApp. */
  function initSupportHandle() {
    const s = cfg.postPurchaseSupport || {};
    const handle = String(s.handle || "").trim();
    $$("[data-support-block]").forEach((el) => { el.hidden = !handle; });
    $$("[data-support]").forEach((a) => {
      a.textContent = handle;
      if (s.url) {
        a.href = s.url;
        a.target = "_blank";
        a.rel = "noopener";
      } else {
        a.removeAttribute("href"); // plain text until a link is configured
      }
    });
  }

  renderProducts();
  initPayment();
  initFilters();
  initTools();
  initNav();
  initFooter();
  initSupportHandle();
  wireWhatsApp();
  initReveal();
  // Signing in/out (js/auth.js) changes what the WhatsApp messages include
  document.addEventListener("keyguard:auth", () => wireWhatsApp());
})();

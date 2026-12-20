/* ==========================================================================
   KeyGuard — site configuration
   Edit this file to change your WhatsApp number, business details,
   products and prices. No other file needs to change.
   ========================================================================== */

window.KEYGUARD = {
  // WhatsApp number in international format, digits only (no +, spaces or dashes).
  // +91 99022 27238
  // All sales and ordering go through this number.
  whatsappNumber: "919902227238",

  businessName: "KeyGuard",
  // The hours below use non-breaking spaces (they look like normal ones): they keep "10 AM to 7 PM IST" together on one line,
  // so on narrow screens the text only wraps after "Saturday,".
  supportHours: "Monday – Saturday, 10 AM to 7 PM IST",
  email: "support@example.com",
  currency: "₹",

  // Post-purchase support ONLY (help with a key someone has already bought).
  // It's always labeled that way on the page and is never used for orders.
  // Set `url` to the profile/chat link for this handle to make it clickable;
  // leave `handle` empty to hide it everywhere.
  postPurchaseSupport: {
    handle: "@keyguardsupport",
    url: "",
  },

  // UPI "Buy Now" payments. The QR is generated with the exact plan price filled in.
  // The Buy Now button is shown on EVERY product (all brands, all plans).
  // To limit it to certain brands only, add e.g. `brands: ["mcafee"]`.
  // `timerMinutes` is how long the QR stays valid.
  //
  // RuPay CREDIT CARDS on UPI only work when paying a MERCHANT UPI ID (NPCI rule).
  // A personal ID like the one below accepts bank-account payments only.
  // To accept RuPay credit cards too: create a free merchant account (PhonePe Business,
  // Google Pay for Business or Paytm for Business), then set `id` to the merchant UPI ID
  // and `merchantCode` to the 4-digit MCC shown in that app/QR (the "mc=" value).
  // Leave `merchantCode` empty while using a personal ID.
  //
  // `id` and `payeeName` are copied from the account's own PhonePe QR (ICICI Bank XX16):
  //   upi://pay?pa=gummaregulamohit1016@axl&pn=MOHIT KUMAR G&...
  // PhonePe also shows this account as gummaregulamohit1016@ybl; both handles reach the same
  // account, but the QR uses @axl. Keeping `payeeName` equal to the bank-registered name
  // avoids "name doesn't match" warnings in some UPI apps.
  upi: {
    id: "gummaregulamohit1016@axl",
    payeeName: "MOHIT KUMAR G",
    merchantCode: "",
    timerMinutes: 5,
    maxAmount: 100000, // UPI's usual limit for one payment; bigger carts are ordered on WhatsApp
  },

  // Products. `price` is your selling price. `mrp` (list price) is optional —
  // when set, the card shows it crossed out with a "% off" label.
  // badge is optional ("Best Seller", "Best Value", etc.).
  // image is optional per plan — the card shows it and swaps it when the plan changes.
  // Image naming: <Brand><users><years>, e.g. McAfee31 = 3 users, 1 year.
  // Each brand is listed top tier first: Total → Internet Security → Antivirus.
  products: [
    // ---------- McAfee ----------
    {
      brand: "mcafee",
      brandLabel: "McAfee",
      name: "McAfee Total Protection",
      badge: "Best Seller",
      plans: [
        { label: "1 User · 1 Year", price: 1199, image: "images/mcafee/McAfee-Total-Protection-11.jpg" },
        { label: "1 User · 3 Years", price: 2849, image: "images/mcafee/McAfee-Total-Protection-13.jpg" },
        { label: "3 Users · 1 Year", price: 2849, image: "images/mcafee/McAfee-Total-Protection-31.jpg" },
        { label: "5 Users · 1 Year", price: 3849, image: "images/mcafee/McAfee-Total-Protection-51.jpg" },
        { label: "10 Users · 1 Year", price: 4849, image: "images/mcafee/McAfee-Total-Protection-101.jpg" },
      ],
      features: ["Everything in Internet Security", "Secure VPN", "Identity monitoring", "Windows, Mac, Android, iOS"],
    },
    {
      brand: "mcafee",
      brandLabel: "McAfee",
      name: "McAfee Internet Security",
      plans: [
        { label: "1 User · 1 Year", price: 999, image: "images/mcafee/McAfee-Internet-Security-11.jpg" },
        { label: "1 User · 3 Years", price: 2249, image: "images/mcafee/McAfee-Internet-Security-13.jpg" },
        { label: "3 Users · 1 Year", price: 2149, image: "images/mcafee/McAfee-Internet-Security-31.jpg" },
      ],
      features: ["Everything in Antivirus", "Firewall", "Password manager", "Safe web browsing"],
    },
    {
      brand: "mcafee",
      brandLabel: "McAfee",
      name: "McAfee Antivirus",
      plans: [
        { label: "1 Device · 1 Year", price: 849, image: "images/mcafee/McAfee-Antivirus-11.jpg" },
      ],
      features: ["Real-time malware protection", "Virus & spyware scans", "Automatic updates", "Windows"],
    },

    // ---------- Kaspersky ----------
    {
      brand: "kaspersky",
      brandLabel: "Kaspersky",
      name: "Kaspersky Total Security",
      badge: "Popular",
      plans: [
        { label: "1 Device · 1 Year", price: 799, image: "images/Kaspersky/Kaspersky-Total-Security-11.jpg" },
        { label: "1 Device · 3 Years", price: 1949, image: "images/Kaspersky/Kaspersky-Total-Security-13.jpg" },
        { label: "3 Devices · 3 Years", price: 4849, image: "images/Kaspersky/Kaspersky-Total-Security-33.jpg" },
      ],
      features: ["Everything in Internet Security", "Password manager", "File backup & encryption", "Kaspersky Safe Kids"],
    },
    {
      brand: "kaspersky",
      brandLabel: "Kaspersky",
      name: "Kaspersky Internet Security",
      plans: [
        { label: "1 Device · 1 Year", price: 749, image: "images/Kaspersky/Kaspersky-Internet-Security-11.jpg" },
        { label: "1 Device · 3 Years", price: 1649, image: "images/Kaspersky/Kaspersky-Internet-Security-13.jpg" },
        { label: "3 Devices · 3 Years", price: 3749, image: "images/Kaspersky/Kaspersky-Internet-Security-33.jpg" },
      ],
      features: ["Everything in Anti-Virus", "Firewall", "Safe Money (secure banking)", "Webcam protection"],
    },
    {
      brand: "kaspersky",
      brandLabel: "Kaspersky",
      name: "Kaspersky Anti-Virus",
      plans: [
        { label: "1 Device · 1 Year", price: 649, image: "images/Kaspersky/Kaspersky-Antivirus-11.jpg" },
        { label: "1 Device · 3 Years", price: 1149, image: "images/Kaspersky/Kaspersky-Antivirus-13.jpg" },
        { label: "3 Devices · 3 Years", price: 3249, image: "images/Kaspersky/Kaspersky-Antivirus-33.jpg" },
      ],
      features: ["Real-time antivirus", "Anti-phishing", "Ransomware protection", "Windows"],
    },

    // ---------- Quick Heal ----------
    {
      brand: "quickheal",
      brandLabel: "Quick Heal",
      name: "Quick Heal Total Security",
      badge: "Best Value",
      plans: [
        { label: "1 User · 1 Year", price: 1549, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2011.jpg" },
        { label: "1 User · 3 Years", price: 2449, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2013.jpg" },
        { label: "2 Users · 1 Year", price: 2149, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2021.jpg" },
        { label: "2 Users · 3 Years", price: 3849, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2023.jpg" },
        { label: "3 Users · 1 Year", price: 3149, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2031.jpg" },
        { label: "3 Users · 3 Years", price: 6249, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2033.jpg" },
        { label: "5 Users · 1 Year", price: 3949, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2051.jpg" },
        { label: "5 Users · 3 Years", price: 7499, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%2053.jpg" },
        { label: "10 Users · 1 Year", price: 7450, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%20101.jpg" },
        { label: "10 Users · 3 Years", price: 11249, image: "images/Quick%20Heal/Quick%20Heal%20Total%20Security%20103.jpg" },
      ],
      features: ["Everything in Internet Security", "Ransomware protection", "Safe banking", "Anti-tracker & webcam protection"],
    },
    {
      brand: "quickheal",
      brandLabel: "Quick Heal",
      name: "Quick Heal Internet Security",
      plans: [
        { label: "1 User · 1 Year", price: 1149, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%2011.jpg" },
        { label: "1 User · 3 Years", price: 1949, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%2013.jpg" },
        { label: "3 Users · 1 Year", price: 2849, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%2031.jpg" },
        { label: "3 Users · 3 Years", price: 4849, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%2033.jpg" },
        { label: "5 Users · 1 Year", price: 4249, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%2051.jpg" },
        { label: "5 Users · 3 Years", price: 7249, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%2053.jpg" },
        { label: "10 Users · 1 Year", price: 4449, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%20101.jpg" },
        { label: "10 Users · 3 Years", price: 8749, image: "images/Quick%20Heal/Quick%20Heal%20Internet%20Security%20103.jpg" },
      ],
      features: ["Everything in AntiVirus Pro", "Firewall", "Browsing protection", "Parental control"],
    },
    {
      brand: "quickheal",
      brandLabel: "Quick Heal",
      name: "Quick Heal AntiVirus Pro",
      plans: [
        { label: "1 User · 1 Year", price: 749, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2011.jpg" },
        { label: "1 User · 3 Years", price: 1649, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2013.jpg" },
        { label: "2 Users · 1 Year", price: 1199, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2021.jpg" },
        { label: "2 Users · 3 Years", price: 2249, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2023.jpg" },
        { label: "3 Users · 1 Year", price: 1649, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2031.jpg" },
        { label: "5 Users · 1 Year", price: 2349, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2051.jpg" },
        { label: "5 Users · 3 Years", price: 4449, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%2053.jpg" },
        { label: "10 Users · 1 Year", price: 3149, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%20101.jpg" },
        { label: "10 Users · 3 Years", price: 5999, image: "images/Quick%20Heal/Quick%20Heal%20Antivirus%20Pro%20103.jpg" },
      ],
      features: ["Antivirus & anti-malware", "Email protection", "USB drive protection", "Windows"],
    },
  ],
};

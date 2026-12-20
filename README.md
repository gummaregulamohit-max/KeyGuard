# KeyGuard — landing page

Static, dependency-free landing page (HTML + CSS + vanilla JS). One small build command (Node, no
packages) turns the source page into the published `index.html` / `Keyguard.html` — see
[index.html and Keyguard.html](#indexhtml-and-keyguardhtml-identical-generated).

## Run locally

Open `index.html` in a browser, or serve the folder (open `index.src.html` to preview edits to
`css/` and `js/` without rebuilding):

```bash
npx serve .          # or: python -m http.server 8080
```

## Customise

Everything business-specific lives in **`js/config.js`**:

| Setting | What it does |
|---|---|
| `whatsappNumber` | Digits only, with country code (e.g. `919876543210`). Every "Order" / "WhatsApp" button uses it. |
| `supportHours`, `email` | Shown in the footer. |
| `products` | Product cards. Each product has a `brand` (`mcafee` / `kaspersky` / `quickheal`), `name`, optional `badge`, `features`, and one or more `plans` with `label`, `mrp` and `price`. |
| `postPurchaseSupport` | The `@keyguardsupport` handle, always labeled "post-purchase support only". Set `url` to its profile/chat link to make it clickable; empty `handle` hides it. Ordering never uses it. |

When someone taps **Order on WhatsApp**, the chat opens with the product, plan and price pre-filled.

To add a WhatsApp button anywhere in the HTML, give a link a `data-wa` attribute with the message:

```html
<a href="#" class="btn btn-wa" data-wa="Hi KeyGuard, ...">Chat</a>
```

## Cart

Every product card has an **Add to Cart** button next to **Buy Now** and **Order on WhatsApp**. The cart
button in the top bar shows the number of licenses and the running total (an icon with the count on
phones) and opens the Cart window, where customers change quantities (1–10 per plan), remove plans, and
then either:

- **Pay via UPI** — one QR code for the whole total, through the same payment window as Buy Now; or
- **Order on WhatsApp** — one message listing every plan, quantity and the total.

The cart is a temporary list kept in `localStorage` in that browser. Only the plan and quantity are
saved: prices always come from `js/config.js`, and a plan you remove from there leaves the cart too. It
empties once the customer confirms the payment; closing the payment window keeps it as it was.
UPI has a limit of about ₹1,00,000 per payment, so bigger carts are ordered on WhatsApp
(`upi.maxAmount` in `js/config.js`).

## Sign in (optional)

The **Sign in** button sits in the top bar, next to the cart (WhatsApp ordering stays on the floating
WhatsApp button, the hero, every product card and the CTA section). It opens the Account window, in
the site’s dark theme, with two tabs:

- **Sign In** (shown first, "Welcome Back"): email and password. **Remember me** keeps the customer
  signed in after the browser closes; without it they're signed in until the browser closes.
  **Forgot Password?** explains that passwords can't be emailed (there's no server) and offers to
  remove the account saved on that device so they can create it again.
- **Create Account**: full name, email, WhatsApp mobile number and a password they choose
  (8+ characters). A bare 10-digit number is treated as Indian (+91); other countries need the `+`
  and country code. A device holds one account; creating another replaces it (the form says so).

Once signed in:

- **Nothing is gated** — plans, prices and ordering are the same for everyone, signed in or not.
- The header greets the customer ("Hi, Mohit") and their name, email and number are added to the
  WhatsApp messages, so orders are easier to match. They can switch that off, **Edit details**
  (leave the password blank to keep it), **Sign out** (the account stays saved for next time) or
  remove the account from the device.

How it works: everything is kept in `localStorage` in that browser only — there is no server and no
real account. The password is never stored as text, only as a salted PBKDF2-SHA256 hash. Hashing
needs an https page (GitHub Pages is https; `localhost` works too). On a plain-http host the password
isn't kept, and **Sign out** simply removes the account.

> This is a convenience, not security: anyone using that browser can read or clear its storage.
> Real accounts (signing in on another device, password reset by email, order history) need a server.

## index.html and Keyguard.html (identical, generated)

`index.html` (the home page) and `Keyguard.html` are **byte-for-byte identical**. Both are built from
`index.src.html` with everything packed into the one file: the CSS, all JS (including `js/config.js`),
the QR library and the brand images. They don't need `css/` or `js/` at run time, so a browser can never
mix an old cached stylesheet or script with a new page after a deploy, and "Buy Now" QR codes work
offline. Product photos still load from `images/` (5+ MB, too big to embed); without that folder the
cards show their no-photo layout. Google Fonts is still a link, so offline it uses the system font.

**Don't edit `index.html` or `Keyguard.html` by hand.** Edit `index.src.html`, `css/` or `js/`, then
rebuild both:

```bash
node tools/build-standalone.mjs
```

Commit the rebuilt `index.html` and `Keyguard.html` along with your changes.

## Structure

```
index.src.html    the page to edit: hero, trust bar, products, how it works, remote tools, FAQ, CTA, footer
index.html        generated from index.src.html (the published home page) — don't edit
Keyguard.html     identical copy of index.html, generated by the same build — don't edit
css/styles.css    dark theme; colour tokens at the top under :root
js/config.js      number, contact details, products & prices
js/auth.js        optional Sign in: header button, Account window, profile kept in localStorage
js/main.js        renders product cards, cart, UPI payment window, plan switcher, brand filter, tool tabs, mobile nav, WhatsApp links
tools/            build-standalone.mjs (builds index.html + Keyguard.html) and vendor/ (QR library it inlines)
```

## Before going live

- Replace the placeholder WhatsApp number, email and sample prices in `js/config.js`.
- Check the product names and feature lists against the vendors' current lineups.
- Only use vendor logos if your reseller agreement allows it. The page currently uses text brand names only.

## Deploy

Upload the folder to any static host: Netlify (drag and drop), Vercel, GitHub Pages or Cloudflare Pages.

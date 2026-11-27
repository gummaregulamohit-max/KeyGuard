# KeyGuard — landing page

Static, dependency-free landing page (HTML + CSS + vanilla JS). No build step.

## Run locally

Open `index.html` in a browser, or serve the folder:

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

## Sign in (optional)

The **Sign in** button sits in the top bar next to **Order on WhatsApp** (on phones the Order button
shrinks to a WhatsApp icon). It opens the Account window: **Full name**, **Email address**,
**WhatsApp mobile number** (optional) and **Password**.

- **Nothing is gated** — plans, prices and ordering are the same for everyone.
- Once signed in, the header greets the customer ("Hi, Mohit") and their name, email and number are
  added to the WhatsApp messages, so orders are easier to match. They can switch that off, or
  **Edit details**, from the same window.
- **Password:** it matches the email address automatically and follows it as it's typed. **Edit**
  lets the customer choose their own (6+ characters); **Use my email** links it back. It's needed for
  one thing: signing back in on that device after **Sign out**, which keeps the details.
  **Remove my details** deletes them.
- A bare 10-digit number is treated as Indian (+91); other countries need the `+` and country code.
- The example values shown in the empty fields are placeholders in the Account window in
  `index.html`; visitors type their own.

How it works: everything is kept in `localStorage` in that browser only — there is no server and no
real account. The password is never stored as text, only as a salted PBKDF2-SHA256 hash. Hashing
needs an https page (GitHub Pages is https; `localhost` works too). On a plain-http host the password
isn't kept, and **Sign out** simply removes the details.

> This is a convenience, not security. Anyone using that browser can read or clear its storage, and a
> password that equals the email address can be guessed by anyone who knows the email. Real accounts
> (signing in on another device, protecting order history) need a server.

## Structure

```
index.html        sections: hero, trust bar, products, how it works, remote tools, FAQ, CTA, footer
css/styles.css    dark theme; colour tokens at the top under :root
js/config.js      number, contact details, products & prices
js/auth.js        optional Sign in: header button, Account window, profile kept in localStorage
js/main.js        renders product cards, plan switcher, brand filter, tool tabs, mobile nav, WhatsApp links
```

## Before going live

- Replace the placeholder WhatsApp number, email and sample prices in `js/config.js`.
- Check the product names and feature lists against the vendors' current lineups.
- Only use vendor logos if your reseller agreement allows it. The page currently uses text brand names only.

## Deploy

Upload the folder to any static host: Netlify (drag and drop), Vercel, GitHub Pages or Cloudflare Pages.

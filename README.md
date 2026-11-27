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
| `GOOGLE_CLIENT_ID` | Optional Google sign-in (see below). Top of the file. |
| `postPurchaseSupport` | The `@keyguardsupport` handle, always labeled "post-purchase support only". Set `url` to its profile/chat link to make it clickable; empty `handle` hides it. Ordering never uses it. |

When someone taps **Order on WhatsApp**, the chat opens with the product, plan and price pre-filled.

To add a WhatsApp button anywhere in the HTML, give a link a `data-wa` attribute with the message:

```html
<a href="#" class="btn btn-wa" data-wa="Hi KeyGuard, ...">Chat</a>
```

## Google sign-in (optional)

Customers can sign in with Google from the header. It never gates anything — plans, prices and
ordering are the same for everyone. Once signed in, their name and email are added to the
WhatsApp messages (they can switch that off in the account window), so orders are easier to match.

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create an
   **OAuth client ID** of type **Web application**.
2. Under **Authorized JavaScript origins** add every address the site runs on — just the origin,
   no path: e.g. `https://<your-user>.github.io` and `http://localhost:8080` for local testing.
3. Paste the Client ID into `GOOGLE_CLIENT_ID` at the top of `js/config.js`.

The **Sign in** button is always in the top bar, next to **Order on WhatsApp** (on phones the Order
button shrinks to a WhatsApp icon). Until step 3 is done, the window it opens shows a greyed-out
"Continue with Google" button and says sign-in is coming soon (on localhost it shows setup instructions
instead). Google sign-in doesn't work from a `file://` page — use a local server.

How it works: `js/auth.js` loads `https://accounts.google.com/gsi/client` only when someone opens the
Sign in window, renders Google's button with JavaScript, and decodes the returned ID token in the
browser. There is no server, so the token is **not verified** — it's used only to personalise the page.
The name/email/photo are kept in `localStorage` on that device until the customer signs out.

## Structure

```
index.html        sections: hero, trust bar, products, how it works, remote tools, FAQ, CTA, footer
css/styles.css    dark theme; colour tokens at the top under :root
js/config.js      number, contact details, products & prices, Google Client ID
js/auth.js        optional Google sign-in: header button, account window, profile
js/main.js        renders product cards, plan switcher, brand filter, tool tabs, mobile nav, WhatsApp links
```

## Before going live

- Replace the placeholder WhatsApp number, email and sample prices in `js/config.js`.
- Check the product names and feature lists against the vendors' current lineups.
- Only use vendor logos if your reseller agreement allows it. The page currently uses text brand names only.

## Deploy

Upload the folder to any static host: Netlify (drag and drop), Vercel, GitHub Pages or Cloudflare Pages.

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

When someone taps **Order on WhatsApp**, the chat opens with the product, plan and price pre-filled.

To add a WhatsApp button anywhere in the HTML, give a link a `data-wa` attribute with the message:

```html
<a href="#" class="btn btn-wa" data-wa="Hi KeyGuard, ...">Chat</a>
```

## Structure

```
index.html        sections: hero, trust bar, products, how it works, remote tools, FAQ, CTA, footer
css/styles.css    dark theme; colour tokens at the top under :root
js/config.js      number, contact details, products & prices
js/main.js        renders product cards, plan switcher, brand filter, tool tabs, mobile nav
```

## Before going live

- Replace the placeholder WhatsApp number, email and sample prices in `js/config.js`.
- Check the product names and feature lists against the vendors' current lineups.
- Only use vendor logos if your reseller agreement allows it. The page currently uses text brand names only.

## Deploy

Upload the folder to any static host: Netlify (drag and drop), Vercel, GitHub Pages or Cloudflare Pages.

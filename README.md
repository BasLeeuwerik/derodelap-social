# De Rode Lap – Social Post Maker

A static web app for making social media images and captions from products at derodelap.nl.

- Pick a product, platform (Instagram, X, TikTok, Threads, Mastodon, Bluesky) and template
- Download the PNG and copy the caption (with UTM links and a character counter per platform)

## Products
`.github/workflows/update-products.yml` runs every night (or by hand via *Actions → Update products → Run workflow*).
It fetches products from the WooCommerce Store API and saves `data/products.json` plus the product photos in `data/images/`.

## Hosting
Settings → Pages → Deploy from branch `main`, folder `/`.

## Customize
Colors, font and hashtags: `data/brand.json`. Platforms and templates: top of `app.js`.

# De Rode Lap – Social Post Maker

A static web app for making social media images and captions from products at derodelap.nl.

- Pick a product, platform (Instagram, X, TikTok, Threads, Mastodon, Bluesky) and template:
  *Product in de spotlight*, *Aanbieding* (discount starburst), *Nieuw binnen* (cream version) and
  *Statement* (big headline like the homepage; use `|` in the headline for a line break)
- Product photos are framed automatically: the plain backdrop is cropped away and the print takes the product's shape
- Download the PNG and copy the caption (with UTM links and a character counter per platform)

## Products
`.github/workflows/update-products.yml` runs every night (or by hand via *Actions → Update products → Run workflow*).
It fetches products from the WooCommerce Store API and saves `data/products.json` plus the product photos in `data/images/`.

## Hosting
Settings → Pages → Deploy from branch `main`, folder `/`.

## Customize
Colors, font and hashtags: `data/brand.json`.
The heading font (BN Dopeneck, the font of derodelap.nl) is loaded from the shop's own website when the tool opens;
it is not stored in this repo. If it can't be loaded, Anton is used instead. Platforms and templates: top of `app.js`.

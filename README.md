# De Rode Lap – Social Post Maker

A static web app for making social media images and captions from products at derodelap.nl.

- Pick a product, platform (Instagram, X, TikTok, Threads, Mastodon, Bluesky) and template:
  *Product in de spotlight*, *Aanbieding* (discount starburst), *Nieuw binnen* (cream version) and
  *Statement* (big headline like the homepage; press Enter or type `|` in the headline for a line break)
- *Mededeling*: an announcement without a product, for example when the webshop is offline, shipping is slower
  around the holidays or you're on a break (or write your own). It looks like a notice taped up in the shop's style;
  the caption is written from your text
- Product photos are framed automatically: the plain backdrop is cropped away and the print takes the product's shape
- Download the PNG and copy the caption (with UTM links and a character counter per platform)
- Instagram story and TikTok: make an animated MP4 video, with its own animation per template

## On your phone
The preview stays at the top while you scroll through the settings, and the buttons stay at the bottom.
Tap the preview to see it full screen. On phones that support it, **Delen** opens the share sheet
(Instagram, X, *Save image* …) and copies the caption at the same time, so you can paste it into your post.
Add the page to your home screen to use it like an app.

## Video
For *Instagram story* and *TikTok* there's a **Video** button and a length slider
(up to 60 seconds for a story, 10 minutes for TikTok). Every template has its own animation:
*Spotlight* opens with the logo and lets the print land; *Aanbieding* opens with the discount and slams
everything in; *Nieuw binnen* lifts a De Rode Lap lid off the new product; *Statement* reveals the headline
like a poster going up; *Mededeling* drops the notice in and lets it swing on its tape. Tap the preview to play the animation before you make the video.

The video is drawn frame by frame and saved as an MP4 (H.264, 30 fps), so it plays smoothly even when your phone is slow.
On a phone, tap **Video delen** when it's ready to open the share sheet. Tap the button while it's busy to stop.
The MP4 is put together with [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT licence), included in `vendor/`.

## Products
`.github/workflows/update-products.yml` runs every night (or by hand via *Actions → Update products → Run workflow*).
It fetches products from the WooCommerce Store API and saves `data/products.json` plus the product photos in `data/images/`
and small versions for the product list in `data/thumbs/`. Custom orders for individual customers are skipped.

## Hosting
Settings → Pages → Deploy from branch `main`, folder `/`.

## Customize
Colors, font and hashtags: `data/brand.json`.
The heading font (BN Dopeneck, the font of derodelap.nl) is loaded from the shop's own website when the tool opens;
it is not stored in this repo. If it can't be loaded, Anton is used instead. Platforms and templates: top of `app.js`.

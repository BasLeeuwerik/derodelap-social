// Fetches products from the WooCommerce Store API (public, no key needed)
// and saves them plus local copies of the main image (for drawing on a canvas
// without CORS problems) and a small thumbnail (for the product list).
import { writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const SHOP = process.env.SHOP_URL || "https://derodelap.nl";
const out = [];

// Custom orders for individual customers are not shop products: never save them
const isCustomOrder = (p) =>
  (p.categories || []).some((c) => /^custom$/i.test(c.name) || c.slug === "custom") || /custom\s+bestelling/i.test(p.name);

const extOf = (url) => (url.split("?")[0].match(/\.(jpe?g|png|webp|gif)$/i) || [, "jpg"])[1];

// Download `url` to `file` unless it is already there; returns the path, or null when it failed
async function save(url, file) {
  if (existsSync(file)) return file;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    await writeFile(file, Buffer.from(await r.arrayBuffer()));
    return file;
  } catch { return null; }
}

// Smallest version of the photo that is still at least 150px wide (sharp at 48px on phone screens)
function thumbUrl(img) {
  const best = (img.srcset || "").split(",")
    .map((s) => { const [url, w] = s.trim().split(/\s+/); return { url, w: parseInt(w, 10) }; })
    .filter((c) => c.url && c.w >= 150)
    .sort((a, b) => a.w - b.w)[0];
  return best && best.w <= 400 ? best.url : img.thumbnail || img.src;
}

await mkdir("data/images", { recursive: true });
await mkdir("data/thumbs", { recursive: true });

for (let page = 1; ; page++) {
  const res = await fetch(`${SHOP}/wp-json/wc/store/v1/products?per_page=100&page=${page}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} on page ${page}`);
  const items = await res.json();
  if (!items.length) break;
  for (const p of items) {
    if (isCustomOrder(p)) continue;
    const div = 10 ** (p.prices?.currency_minor_unit ?? 2);
    const img = p.images?.[0];
    let image = null, thumb = null;
    if (img) {
      image = await save(img.src, `data/images/${p.id}.${extOf(img.src)}`);
      const t = thumbUrl(img);
      thumb = await save(t, `data/thumbs/${p.id}.${extOf(t)}`);
    }
    out.push({
      id: p.id,
      name: p.name,
      url: p.permalink,
      price: Number(p.prices.price) / div,
      regularPrice: Number(p.prices.regular_price) / div,
      onSale: p.on_sale,
      currency: p.prices.currency_symbol || "€",
      shortDescription: (p.short_description || "").replace(/<[^>]+>/g, "").trim(),
      categories: (p.categories || []).map((c) => c.name),
      image,
      thumb,
      inStock: p.is_in_stock,
    });
  }
}

await writeFile("data/products.json", JSON.stringify(out, null, 2));
console.log(`Saved ${out.length} products`);

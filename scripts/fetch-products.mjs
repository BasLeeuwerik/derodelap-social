// Fetches products from the WooCommerce Store API (public, no key needed)
// and saves them plus resized-free local copies of the main image, so the
// browser can draw them on a canvas without CORS problems.
import { writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const SHOP = process.env.SHOP_URL || "https://derodelap.nl";
const out = [];

// Custom orders for individual customers are not shop products: never save them
const isCustomOrder = (p) =>
  (p.categories || []).some((c) => /^custom$/i.test(c.name) || c.slug === "custom") || /custom\s+bestelling/i.test(p.name);
await mkdir("data/images", { recursive: true });

for (let page = 1; ; page++) {
  const res = await fetch(`${SHOP}/wp-json/wc/store/v1/products?per_page=100&page=${page}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} on page ${page}`);
  const items = await res.json();
  if (!items.length) break;
  for (const p of items) {
    if (isCustomOrder(p)) continue;
    const div = 10 ** (p.prices?.currency_minor_unit ?? 2);
    const img = p.images?.[0];
    let local = null;
    if (img) {
      const src = img.thumbnail && img.thumbnail !== img.src ? img.src : img.src;
      const ext = (src.split("?")[0].match(/\.(jpe?g|png|webp)$/i) || [, "jpg"])[1];
      local = `data/images/${p.id}.${ext}`;
      if (!existsSync(local)) {
        try {
          const r = await fetch(src);
          if (r.ok) await writeFile(local, Buffer.from(await r.arrayBuffer()));
          else local = null;
        } catch { local = null; }
      }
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
      image: local,
      inStock: p.is_in_stock,
    });
  }
}

await writeFile("data/products.json", JSON.stringify(out, null, 2));
console.log(`Saved ${out.length} products`);

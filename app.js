const PLATFORMS = {
  instagram: { label: "Instagram feed", w: 1080, h: 1350, limit: 2200, utm: "instagram" },
  igstory:   { label: "Instagram story", w: 1080, h: 1920, limit: 2200, utm: "instagram" },
  x:         { label: "X", w: 1600, h: 900, limit: 280, utm: "x" },
  tiktok:    { label: "TikTok", w: 1080, h: 1920, limit: 2200, utm: "tiktok" },
  threads:   { label: "Threads", w: 1080, h: 1350, limit: 500, utm: "threads" },
  mastodon:  { label: "Mastodon", w: 1200, h: 675, limit: 500, utm: "mastodon" },
  bluesky:   { label: "Bluesky", w: 1200, h: 675, limit: 300, utm: "bluesky" },
};

const TEMPLATES = {
  spotlight: { label: "Product in de spotlight", headline: (p) => p.name },
  sale:      { label: "Aanbieding", headline: () => "SALE" },
  nieuw:     { label: "Nieuw binnen", headline: () => "NIEUW" },
};

const $ = (id) => document.getElementById(id);
const canvas = $("canvas"), ctx = canvas.getContext("2d");
let brand, products = [], logo, photo = null, uploaded = null;

const money = (p, v) => `${p.currency}${v.toFixed(2).replace(".", ",")}`;
const current = () => products.find((p) => String(p.id) === $("product").value) || products[0];

function loadImage(src) {
  return new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
}

function trackedUrl(p, platform) {
  if (!brand.utm) return p.url;
  const u = new URL(p.url);
  u.searchParams.set("utm_source", PLATFORMS[platform].utm);
  u.searchParams.set("utm_medium", "social");
  u.searchParams.set("utm_campaign", $("template").value);
  return u.toString();
}

function buildCaption() {
  const p = current(), plat = $("platform").value, t = $("template").value;
  const price = p.onSale ? `Nu ${money(p, p.price)} (was ${money(p, p.regularPrice)})` : money(p, p.price);
  const intro = { spotlight: `✨ ${p.name}`, sale: `🔥 Aanbieding: ${p.name}`, nieuw: `🆕 Nieuw binnen: ${p.name}` }[t];
  const tags = [...brand.hashtags, ...p.categories.map((c) => "#" + c.toLowerCase().replace(/[^a-z0-9]/g, ""))].join(" ");
  // Short platforms get a short caption
  const short = PLATFORMS[plat].limit <= 300;
  return [intro, short ? "" : p.shortDescription, price, trackedUrl(p, plat), tags].filter(Boolean).join("\n\n");
}

function updateCount() {
  const lim = PLATFORMS[$("platform").value].limit, n = [...$("caption").value].length;
  $("count").innerHTML = `<span class="${n > lim ? "over" : ""}">${n} / ${lim} tekens</span>`;
}

function cover(img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function wrap(text, maxW, size, maxLines = 3, font = '"Archivo Black"') {
  ctx.font = `${size}px ${font}`;
  const words = text.split(" "), lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += "…"; }
  return lines;
}

function draw() {
  const p = current(); if (!p) return;
  const { w, h } = PLATFORMS[$("platform").value], t = $("template").value;
  const C = brand.colors, u = Math.min(w, h) / 100, F = `"${brand.font}"`;
  canvas.width = w; canvas.height = h;
  $("size").textContent = `${w} × ${h} px`;
  const landscape = w > h, pad = 6 * u;

  // Red page background, like the site
  ctx.fillStyle = C.primary; ctx.fillRect(0, 0, w, h);

  // Text column and white product card
  const card = landscape
    ? { x: w - pad - (h - 2 * pad), y: pad, w: h - 2 * pad, h: h - 2 * pad }
    : { x: pad, y: h * 0.36, w: w - 2 * pad, h: h * 0.64 - pad };
  const col = landscape ? { x: pad, y: pad, w: card.x - 2 * pad } : { x: pad, y: pad, w: w - 3 * pad - 12 * u };

  ctx.fillStyle = C.light; ctx.fillRect(card.x, card.y, card.w, card.h);
  const img = uploaded || photo;
  if (img) {
    const s = Math.min(card.w / img.width, card.h / img.height) * 0.92; // contain, like the shop grid
    const iw = img.width * s, ih = img.height * s;
    ctx.drawImage(img, card.x + (card.w - iw) / 2, card.y + (card.h - ih) / 2, iw, ih);
  } else {
    ctx.fillStyle = C.primary; ctx.globalAlpha = .2; ctx.font = `${14 * u}px ${F}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("FOTO", card.x + card.w / 2, card.y + card.h / 2); ctx.globalAlpha = 1; ctx.textAlign = "left";
  }

  // Cream label bar on the card (like "ACTUELE PRODUCTEN")
  const label = ($("headline").value || TEMPLATES[t].headline(p)).toUpperCase();
  const barLabel = t === "spotlight" ? "UIT DE WINKEL" : label;
  ctx.font = `${5.5 * u}px ${F}`; ctx.textBaseline = "middle";
  const bh = 9 * u;
  ctx.fillStyle = C.cream; ctx.fillRect(card.x, card.y, card.w, bh);
  ctx.fillStyle = C.primary; ctx.fillText(barLabel, card.x + 2.5 * u, card.y + bh / 2 + .3 * u);
  ctx.fillRect(card.x, card.y + bh, card.w, .4 * u);

  // Big title in cream condensed caps
  const title = (t === "spotlight" ? label : p.name).toUpperCase();
  ctx.textBaseline = "top"; ctx.fillStyle = C.cream;
  const size = landscape ? 10 * u : 9 * u, maxLines = landscape ? 4 : 2;
  let y = col.y;
  for (const line of wrap(title, col.w, size, maxLines, F)) { ctx.fillText(line, col.x, y); y += size * 1.05; }
  y += 2 * u;

  // Price
  ctx.font = `${7 * u}px ${F}`; ctx.fillStyle = C.light;
  const priceTxt = money(p, p.price);
  ctx.fillText(priceTxt, col.x, y);
  if (p.onSale && p.regularPrice > p.price) {
    const pw = ctx.measureText(priceTxt).width, old = money(p, p.regularPrice);
    ctx.font = `${4.5 * u}px ${F}`; ctx.globalAlpha = .75;
    const ox = col.x + pw + 3 * u, oy = y + 2.2 * u, ow = ctx.measureText(old).width;
    ctx.fillText(old, ox, oy); ctx.fillRect(ox, oy + 2.4 * u, ow, .5 * u); ctx.globalAlpha = 1;
  }

  // Logo + url bottom-left (landscape) or top-right (portrait)
  const ls = 12 * u;
  if (landscape) {
    ctx.fillStyle = C.cream; ctx.fillRect(col.x - u, h - pad - ls - u, ls + 2 * u, ls + 2 * u);
    ctx.drawImage(logo, col.x, h - pad - ls, ls, ls);
    ctx.font = `${4 * u}px ${F}`; ctx.fillStyle = C.cream; ctx.textBaseline = "middle";
    ctx.fillText(brand.website.toUpperCase(), col.x + ls + 3 * u, h - pad - ls / 2);
  } else {
    ctx.fillStyle = C.cream; ctx.fillRect(w - pad - ls - u, pad - u, ls + 2 * u, ls + 2 * u);
    ctx.drawImage(logo, w - pad - ls, pad, ls, ls);
    ctx.font = `${3.6 * u}px ${F}`; ctx.fillStyle = C.cream; ctx.textBaseline = "bottom"; ctx.textAlign = "right";
    ctx.fillText(brand.website.toUpperCase(), w - pad, card.y - 2 * u); ctx.textAlign = "left";
  }
}

async function selectProduct() {
  const p = current(); uploaded = null; $("upload").value = ""; photo = null;
  if (p?.image) { try { photo = await loadImage(p.image); } catch {} }
  $("headline").value = "";
  refresh();
}

function refresh() { $("caption").value = buildCaption(); updateCount(); draw(); }

function fillProducts() {
  const q = $("search").value.toLowerCase(), sel = $("product"), prev = sel.value;
  sel.innerHTML = "";
  for (const p of products.filter((p) => p.name.toLowerCase().includes(q))) sel.add(new Option(`${p.name} — ${money(p, p.price)}`, p.id));
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev; else if (sel.options.length) sel.selectedIndex = 0;
}

async function init() {
  [brand, products] = await Promise.all(["data/brand.json", "data/products.json"].map((u) => fetch(u).then((r) => r.json())));
  const decode = (t) => { const e = document.createElement("textarea"); e.innerHTML = t; return e.value; };
  for (const p of products) { p.name = decode(p.name); p.shortDescription = decode(p.shortDescription); p.categories = p.categories.map(decode); }
  logo = await loadImage("assets/logo.svg");
  await document.fonts.load('40px "Archivo Black"'); await document.fonts.load(`40px "${brand.font}"`); await document.fonts.load("600 20px Archivo");
  for (const [k, v] of Object.entries(PLATFORMS)) $("platform").add(new Option(`${v.label} (${v.w}×${v.h})`, k));
  for (const [k, v] of Object.entries(TEMPLATES)) $("template").add(new Option(v.label, k));
  fillProducts();

  $("search").oninput = () => { fillProducts(); selectProduct(); };
  $("product").onchange = selectProduct;
  $("platform").onchange = refresh;
  $("template").onchange = () => { $("headline").value = ""; refresh(); };
  $("headline").oninput = draw;
  $("caption").oninput = updateCount;
  $("upload").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    uploaded = await loadImage(URL.createObjectURL(f)); draw();
  };
  $("download").onclick = () => {
    const a = document.createElement("a");
    a.download = `derodelap-${current().id}-${$("platform").value}.png`;
    a.href = canvas.toDataURL("image/png"); a.click();
  };
  $("copy").onclick = async () => { await navigator.clipboard.writeText($("caption").value); $("copy").textContent = "Gekopieerd!"; setTimeout(() => ($("copy").textContent = "Kopieer bijschrift"), 1500); };
  await selectProduct();
}
init();

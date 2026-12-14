const PLATFORMS = {
  instagram: { label: "Instagram feed", short: "IG feed", w: 1080, h: 1350, limit: 2200, utm: "instagram" },
  igstory:   { label: "Instagram story", short: "IG story", w: 1080, h: 1920, limit: 2200, utm: "instagram" },
  x:         { label: "X", short: "X", w: 1600, h: 900, limit: 280, utm: "x" },
  tiktok:    { label: "TikTok", short: "TikTok", w: 1080, h: 1920, limit: 2200, utm: "tiktok" },
  threads:   { label: "Threads", short: "Threads", w: 1080, h: 1350, limit: 500, utm: "threads" },
  mastodon:  { label: "Mastodon", short: "Mastodon", w: 1200, h: 675, limit: 500, utm: "mastodon" },
  bluesky:   { label: "Bluesky", short: "Bluesky", w: 1200, h: 675, limit: 300, utm: "bluesky" },
};

// Shop categories that say nothing about the product itself
const META_CATEGORY = /^(nieuw in de winkel|overig|korting en gratis producten|custom|uncategori[sz]ed|geen categorie)$/i;

const TEMPLATES = {
  spotlight: { label: "Product in de spotlight", short: "Spotlight", theme: "red", angle: -2.5,
               sub: (p) => p.categories.find((c) => !META_CATEGORY.test(c)) || "Uit de winkel" },
  sale:      { label: "Aanbieding", short: "Aanbieding", theme: "red", angle: 2.5, sub: () => "Aanbieding" },
  nieuw:     { label: "Nieuw binnen", short: "Nieuw binnen", theme: "cream", angle: -2.5, sub: () => "Nieuw binnen" },
  statement: { label: "Statement (zoals de homepage)", short: "Statement", theme: "red", angle: 5, sub: () => "Nu op derodelap.nl" },
};
const CTA = "BESTEL NU OP DERODELAP.NL";

const $ = (id) => document.getElementById(id);
const canvas = $("canvas"), ctx = canvas.getContext("2d");
let brand, products = [], photo = null, uploaded = null, F = "", CAP = 0.73, selectedId = null;
const marks = {};

const money = (p, v) => `${p.currency}${v.toFixed(2).replace(".", ",")}`;
const current = () => products.find((p) => p.id === selectedId) || products[0];
const val = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rad = (d) => (d * Math.PI) / 180;

function loadImage(src) {
  return new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
}

// ---------- captions ----------

function trackedUrl(p, platform) {
  if (!brand.utm) return p.url;
  const u = new URL(p.url);
  u.searchParams.set("utm_source", PLATFORMS[platform].utm);
  u.searchParams.set("utm_medium", "social");
  u.searchParams.set("utm_campaign", val("template"));
  return u.toString();
}

function buildCaption() {
  const p = current(), plat = val("platform"), t = val("template");
  const price = p.onSale ? `Nu ${money(p, p.price)} (was ${money(p, p.regularPrice)})` : money(p, p.price);
  const intro = { spotlight: `✨ ${p.name}`, sale: `🔥 Aanbieding: ${p.name}`, nieuw: `🆕 Nieuw binnen: ${p.name}`, statement: `📢 ${p.name}` }[t];
  const tags = [...brand.hashtags, ...p.categories.filter((c) => !META_CATEGORY.test(c)).map((c) => "#" + c.toLowerCase().replace(/[^a-z0-9]/g, ""))].join(" ");
  // Short platforms get a short caption
  const short = PLATFORMS[plat].limit <= 300;
  return [intro, short ? "" : p.shortDescription, price, trackedUrl(p, plat), tags].filter(Boolean).join("\n\n");
}

function updateCount() {
  const lim = PLATFORMS[val("platform")].limit, n = [...$("caption").value].length;
  $("count").innerHTML = `<span class="${n > lim ? "over" : ""}">${n} / ${lim} tekens</span>`;
}

// ---------- brand assets ----------

function theme(name) {
  const C = brand.colors;
  return name === "cream"
    ? { bg: C.cream, text: C.primary, tagBg: C.primary, tagText: C.cream, sticker: C.primary, stickerText: C.cream,
        bar: C.primary, barText: C.cream, mark: C.primary, dots: "rgba(220,69,60,.13)", grain: 0.05 }
    : { bg: C.primary, text: C.cream, tagBg: C.cream, tagText: C.primary, sticker: C.cream, stickerText: C.primary,
        bar: C.cream, barText: C.primary, mark: C.cream, dots: "rgba(80,0,0,.14)", grain: 0.06 };
}

// Turn the square logo (DE / RODE / LAP) into a one-line wordmark, like the site header
async function buildWordmark() {
  const img = await loadImage("assets/logo-letters.svg");
  const S = 12, src = document.createElement("canvas");
  src.width = src.height = 100 * S;
  src.getContext("2d").drawImage(img, 0, 0, 100 * S, 100 * S);
  const rows = [[14.9, 15.05, 46.45], [14.9, 40.7, 84.85], [14.9, 66.4, 65.85]], RH = 18.55, GAP = 8;
  const total = rows.reduce((s, r) => s + r[2] - r[0], 0) + GAP * (rows.length - 1);
  const out = document.createElement("canvas");
  out.width = Math.ceil(total * S); out.height = Math.ceil(RH * S);
  const o = out.getContext("2d");
  let x = 0;
  for (const [x0, y0, x1] of rows) {
    o.drawImage(src, x0 * S, y0 * S, (x1 - x0) * S, RH * S, x * S, 0, (x1 - x0) * S, RH * S);
    x += x1 - x0 + GAP;
  }
  marks.base = out;
}

function mark(color) {
  if (!marks[color]) {
    const c = document.createElement("canvas");
    c.width = marks.base.width; c.height = marks.base.height;
    const x = c.getContext("2d");
    x.drawImage(marks.base, 0, 0);
    x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    marks[color] = c;
  }
  return marks[color];
}

// ---------- product photos ----------

// Find the product inside the photo (ignoring a plain or gradient backdrop) so it can be framed tightly.
const infoCache = new WeakMap();
function analyze(img) {
  if (infoCache.has(img)) return infoCache.get(img);
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const k = Math.min(1, 400 / Math.max(W, H)), sw = Math.max(2, Math.round(W * k)), sh = Math.max(2, Math.round(H * k));
  const c = document.createElement("canvas"); c.width = sw; c.height = sh;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0, sw, sh);
  const d = x.getImageData(0, 0, sw, sh).data;
  const px = (X, Y) => { const i = (Y * sw + X) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
  const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 45;
  const lerp = (a, b, t) => a.map((v, j) => v + (b[j] - v) * t);
  const transparent = px(0, 0)[3] < 20;
  const rows = new Array(sh).fill(0), cols = new Array(sw).fill(0);
  for (let Y = 0; Y < sh; Y++) {
    const a = px(0, Y), b = px(sw - 1, Y);
    for (let X = 0; X < sw; X++) {
      const p = px(X, Y);
      if (p[3] <= 20) continue;
      if (!transparent) {
        const rowBg = lerp(a, b, X / (sw - 1)), colBg = lerp(px(X, 0), px(X, sh - 1), Y / (sh - 1));
        const sat = Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
        if (sat < 25 && p[0] + p[1] + p[2] > rowBg[0] + rowBg[1] + rowBg[2]) continue; // lighter middle of a backdrop
        if (near(p, rowBg) || near(p, colBg)) continue;
      }
      rows[Y]++; cols[X]++;
    }
  }
  // Ignore rows/columns with only a few stray specks (dust, noise)
  let t = -1, bt = -1, l = -1, r = -1;
  rows.forEach((n, Y) => { if (n > sw * 0.03) { if (t < 0) t = Y; bt = Y; } });
  cols.forEach((n, X) => { if (n > sh * 0.03) { if (l < 0) l = X; r = X; } });
  const corners = [px(0, 0), px(sw - 1, 0), px(0, sh - 1), px(sw - 1, sh - 1)];
  const avg = [0, 1, 2].map((j) => Math.round(corners.reduce((s, q) => s + q[j], 0) / 4));
  const bg = transparent ? "#ffffff" : `rgb(${avg.join(",")})`;
  let box = { x: 0, y: 0, w: W, h: H };
  if (r >= 0) {
    const bw = (r - l + 1) / k, bh = (bt - t + 1) / k;
    if (bw < W * 0.92 || bh < H * 0.92) {
      const m = Math.max(bw, bh) * 0.07;
      const x0 = Math.max(0, l / k - m), y0 = Math.max(0, t / k - m);
      const x1 = Math.min(W, (r + 1) / k + m), y1 = Math.min(H, (bt + 1) / k + m);
      box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
  }
  const info = { img, W, H, box, bg };
  infoCache.set(img, info);
  return info;
}

// Part of the photo to show in a frame with aspect ratio `ar`: the product plus real backdrop around it.
function cropFor(info, ar, zoom, whole) {
  let { x, y, w, h } = whole ? { x: 0, y: 0, w: info.W, h: info.H } : info.box;
  if (w / h > ar) { const n = w / ar; y -= (n - h) / 2; h = n; } else { const n = h * ar; x -= (n - w) / 2; w = n; }
  const cx = x + w / 2, cy = y + h / 2;
  w /= zoom; h /= zoom; x = cx - w / 2; y = cy - h / 2;
  if (w <= info.W) x = clamp(x, 0, info.W - w);
  if (h <= info.H) y = clamp(y, 0, info.H - h);
  return { x, y, w, h };
}

// drawImage with a source rectangle that may stick out of the photo (that part stays backdrop colour)
function drawCropped(info, c, dx, dy, dw, dh) {
  const sx = Math.max(0, c.x), sy = Math.max(0, c.y), ex = Math.min(info.W, c.x + c.w), ey = Math.min(info.H, c.y + c.h);
  if (ex <= sx || ey <= sy) return;
  const kx = dw / c.w, ky = dh / c.h;
  ctx.drawImage(info.img, sx, sy, ex - sx, ey - sy, dx + (sx - c.x) * kx, dy + (sy - c.y) * ky, (ex - sx) * kx, (ey - sy) * ky);
}

// ---------- drawing helpers ----------

function setFont(size, track = 0) { ctx.font = `${size}px ${F}`; ctx.letterSpacing = `${size * track}px`; }

function wrapLines(text, maxW) {
  const lines = [];
  for (const para of text.split("|")) {
    let line = "";
    for (const word of para.trim().split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = word; } else line = t;
    }
    if (line) lines.push(line);
  }
  return lines;
}

// Largest font size at which `text` fits in maxW × maxH on at most maxLines lines
function fitText(text, maxW, maxH, maxSize, minSize, maxLines, leading = 1.2) {
  let f;
  for (let size = maxSize; ; size *= 0.97) {
    if (size < minSize) size = minSize;
    setFont(size);
    const lines = wrapLines(text, maxW), cap = size * CAP, adv = cap * leading;
    f = { size, lines, cap, adv, h: cap + (lines.length - 1) * adv };
    if (lines.length <= maxLines && f.h <= maxH && lines.every((l) => ctx.measureText(l).width <= maxW)) return f;
    if (size === minSize) break;
  }
  // Still too long at the smallest size: cut off with an ellipsis
  const max = clamp(Math.floor((maxH - f.cap) / f.adv) + 1, 1, maxLines);
  if (f.lines.length > max) {
    f.lines = f.lines.slice(0, max);
    let last = f.lines[max - 1];
    while (last.length > 1 && ctx.measureText(`${last}...`).width > maxW) last = last.slice(0, -1);
    f.lines[max - 1] = `${last.replace(/[\s,.;:–-]+$/, "")}...`;
    f.h = f.cap + (max - 1) * f.adv;
  }
  return f;
}

function textItem(f, color) {
  return { h: f.h, draw(x, y) {
    setFont(f.size); ctx.fillStyle = color; ctx.textBaseline = "alphabetic";
    f.lines.forEach((l, i) => ctx.fillText(l, x, y + f.cap + i * f.adv));
  } };
}

function gapItem(h) { return { h, draw() {} }; }

// Label in a block, like "ACTUELE PRODUCTEN" on the site
function tagItem(text, size, maxW, bg, fg) {
  let s = size;
  const measure = () => { setFont(s, 0.03); return ctx.measureText(text).width + s * 0.9; };
  while (measure() > maxW && s > size * 0.5) s *= 0.95;
  const bw = measure(), cap = s * CAP, bh = cap + s * 0.7;
  return { h: bh, w: bw, draw(x, y) {
    ctx.fillStyle = bg; ctx.fillRect(x, y, bw, bh);
    setFont(s, 0.03); ctx.fillStyle = fg; ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x + s * 0.45, y + s * 0.35 + cap);
  } };
}

function priceItem(p, size, color) {
  const now = money(p, p.price), was = p.onSale && p.regularPrice > p.price ? money(p, p.regularPrice) : null;
  const cap = size * CAP, small = size * 0.55;
  return { h: cap, draw(x, y) {
    setFont(size); ctx.fillStyle = color; ctx.textBaseline = "alphabetic";
    ctx.fillText(now, x, y + cap);
    if (!was) return;
    const wx = x + ctx.measureText(now).width + size * 0.3;
    setFont(small); ctx.globalAlpha = 0.7;
    ctx.fillText(was, wx, y + cap);
    ctx.fillRect(wx - small * 0.05, y + cap - small * CAP * 0.55, ctx.measureText(was).width + small * 0.1, Math.max(2, small * 0.08));
    ctx.globalAlpha = 1;
  } };
}

function halftone(c, cx, cy, R, step, maxR, color) {
  c.fillStyle = color;
  for (let row = 0, y = cy - R; y <= cy + R; y += step, row++) {
    for (let x = cx - R + (row % 2) * step / 2; x <= cx + R; x += step) {
      const dot = maxR * (1 - Math.hypot(x - cx, y - cy) / R);
      if (dot < maxR * 0.12) continue;
      c.beginPath(); c.arc(x, y, dot, 0, Math.PI * 2); c.fill();
    }
  }
}

let grainTile;
function grain(c, alpha) {
  if (!grainTile) {
    grainTile = document.createElement("canvas"); grainTile.width = grainTile.height = 256;
    const gx = grainTile.getContext("2d"), id = gx.createImageData(256, 256);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = Math.random() * 255;
    }
    gx.putImageData(id, 0, 0);
  }
  c.save(); c.globalAlpha = alpha; c.fillStyle = c.createPattern(grainTile, "repeat"); c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
}

// The background (colour, halftone dots, grain) only depends on size and theme: draw it once and
// reuse it, so typing doesn't redraw thousands of dots. Keeps the last two (phones have little memory).
const backgrounds = new Map();
function background(w, h, u, th, story) {
  const key = `${w}x${h} ${th.bg} ${story}`;
  let bg = backgrounds.get(key);
  if (bg) { backgrounds.delete(key); backgrounds.set(key, bg); return bg; }
  bg = document.createElement("canvas"); bg.width = w; bg.height = h;
  const c = bg.getContext("2d");
  c.fillStyle = th.bg; c.fillRect(0, 0, w, h);
  halftone(c, w, 0, 62 * u, 2.4 * u, 1.05 * u, th.dots);
  if (story) halftone(c, 0, h, 70 * u, 2.4 * u, 1.05 * u, th.dots); // fills the area under the app's caption
  grain(c, th.grain);
  if (backgrounds.size >= 2) { const [k, old] = backgrounds.entries().next().value; old.width = old.height = 0; backgrounds.delete(k); }
  backgrounds.set(key, bg);
  return bg;
}

// White print with the product photo, slightly tilted; `stack` adds two prints behind it (like the homepage)
function drawCard(cx, cy, cw, ch, border, angle, info, stack, opts) {
  const shadow = (blur, off) => { ctx.shadowColor = "rgba(40,0,0,.32)"; ctx.shadowBlur = blur; ctx.shadowOffsetY = off; };
  ctx.save(); ctx.translate(cx, cy);
  if (stack) {
    for (const [da, k] of [[9, 0.05], [4.5, 0.025]]) {
      ctx.save(); ctx.translate(cw * k, -ch * k * 0.3); ctx.rotate(rad(angle + da));
      shadow(border * 2, border * 0.6); ctx.fillStyle = "#fbf8f2"; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    }
  }
  ctx.rotate(rad(angle));
  shadow(border * 3, border); ctx.fillStyle = "#fff"; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  ctx.shadowColor = "transparent";
  const ix = -cw / 2 + border, iy = -ch / 2 + border, iw = cw - 2 * border, ih = ch - 2 * border;
  if (info) {
    ctx.fillStyle = info.bg; ctx.fillRect(ix, iy, iw, ih);
    drawCropped(info, cropFor(info, iw / ih, opts.zoom, opts.whole), ix, iy, iw, ih);
  } else {
    ctx.fillStyle = brand.colors.primary; ctx.globalAlpha = 0.2; setFont(ih * 0.2);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("FOTO", 0, 0);
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }
  ctx.restore();
}

// Round price sticker, or a starburst for discounts
function drawSticker(cx, cy, r, angle, fill, color, lines, burst) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rad(angle));
  ctx.shadowColor = "rgba(40,0,0,.3)"; ctx.shadowBlur = r * 0.22; ctx.shadowOffsetY = r * 0.05;
  ctx.fillStyle = fill; ctx.beginPath();
  if (burst) {
    const n = 22;
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, rr = i % 2 ? r * 0.86 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath();
  } else ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill(); ctx.shadowColor = "transparent";
  if (!burst) {
    ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.lineWidth = r * 0.025;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  }
  const maxW = r * (burst ? 1.3 : 1.42);
  const fitted = lines.map((l) => {
    let s = r * l.rel; setFont(s, l.track || 0);
    while (ctx.measureText(l.text).width > maxW && s > 4) { s *= 0.95; setFont(s, l.track || 0); }
    return { ...l, s, cap: s * CAP };
  });
  const gap = r * 0.13, total = fitted.reduce((a, l) => a + l.cap, 0) + gap * (fitted.length - 1);
  let y = -total / 2;
  ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  for (const l of fitted) {
    setFont(l.s, l.track || 0); ctx.globalAlpha = l.dim ? 0.75 : 1;
    ctx.fillText(l.text, 0, y + l.cap);
    if (l.strike) { const tw = ctx.measureText(l.text).width; ctx.fillRect(-tw / 2 - l.s * 0.05, y + l.cap * 0.45, tw + l.s * 0.1, Math.max(2, l.s * 0.09)); }
    ctx.globalAlpha = 1; y += l.cap + gap;
  }
  ctx.textAlign = "left"; ctx.restore();
}

function drawBar(b, text, bg, fg) {
  ctx.fillStyle = bg; ctx.fillRect(b.x, b.y, b.w, b.h);
  let s = b.h * 0.46; setFont(s, 0.04);
  while (ctx.measureText(text).width > b.w * 0.9) { s *= 0.95; setFont(s, 0.04); }
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText(text, b.x + b.w / 2, b.y + (b.h + s * CAP) / 2);
  ctx.textAlign = "left";
}

// ---------- the post ----------

function draw() {
  const p = current(); if (!p) return;
  const key = val("template"), T = TEMPLATES[key], th = theme(T.theme);
  const { w, h } = PLATFORMS[val("platform")];
  canvas.width = w; canvas.height = h;
  $("size").textContent = `${PLATFORMS[val("platform")].label} · ${w} × ${h} px`;

  const u = Math.min(w, h) / 100, pad = 6 * u;
  const kind = w / h > 1.25 ? "landscape" : h / w > 1.5 ? "story" : "portrait";
  const land = kind === "landscape", story = kind === "story";
  const statement = key === "statement", sale = key === "sale", showPrice = $("showPrice").checked;
  const head = ($("headline").value.trim() || p.name).replace(/\s*\n\s*/g, "|").toUpperCase();
  const sub = ($("subline").value.trim() || T.sub(p)).toUpperCase();
  const img = uploaded || photo, info = img ? analyze(img) : null;
  const opts = { zoom: Number($("zoom").value) / 100, whole: $("fit").checked };

  // Background with a halftone corner and a little print grain
  ctx.drawImage(background(w, h, u, th, story), 0, 0);

  // Stories/TikTok: keep text clear of the app's own buttons at the top and bottom
  const top = story ? h * 0.1 : pad;
  const colW = land ? w * (statement ? 0.5 : 0.45) - pad : w - 2 * pad;

  // Wordmark, like the site header
  const navH = (land ? 4.4 : 3.6) * u, mk = mark(th.mark), mkW = (navH * mk.width) / mk.height;
  ctx.drawImage(mk, pad, top, mkW, navH);

  // Call-to-action bar, like the cream bars on the site: in the text column (landscape)
  // or as a full-width strip along the bottom (portrait, story)
  let bar = null, bottom;
  if (land) {
    bottom = h - pad;
    if (!statement) bar = { x: pad, y: bottom - 9 * u, w: colW, h: 9 * u };
  } else {
    const base = story ? h * 0.86 : h;
    if (!statement) bar = { x: 0, y: base - 7.5 * u, w, h: 7.5 * u };
    bottom = bar ? bar.y - 3 * u : story ? base : h - pad;
  }

  // Label: above the headline (landscape) or opposite the wordmark (portrait, story)
  const before = [], after = [];
  if (!statement) {
    const tag = tagItem(sub, (land ? 4 : 3.4) * u, land ? colW : w - 2 * pad - mkW - 4 * u,
      sale ? brand.colors.dark : th.tagBg, sale ? brand.colors.cream : th.tagText);
    if (land) before.push(tag, gapItem(2.8 * u));
    else tag.draw(w - pad - tag.w, top + (navH - tag.h) / 2);
  }

  // Text: headline, then subline (statement) or price (sale)
  const textTop = top + navH + (land ? 6 : 4.5) * u;
  const textBottom = (bar && land ? bar.y : bottom) - 5 * u;
  if (statement) after.push(gapItem(3.2 * u), textItem(fitText(sub, colW, 13 * u, (land ? 7 : 6) * u, 3 * u, 2), th.text));
  if (sale && showPrice) after.push(gapItem(3.2 * u), priceItem(p, (land ? 10 : 8) * u, th.text));
  const fixedH = [...before, ...after].reduce((s, i) => s + i.h, 0);

  // The sticker hangs off the print by `over`, so keep room for it next to the print
  const r = (story ? 13 : land ? 12.5 : 11.5) * u * (statement ? 0.85 : 1);
  const over = sale || showPrice ? r * 0.95 : 0;
  const border = 1.7 * u, fill = statement ? 0.86 : 0.95, gapAbove = 4.5 * u, cardW = w - 2 * pad - over;
  const ar = info ? clamp(opts.whole ? info.W / info.H : info.box.w / info.box.h, 0.75, 1.34) : 1;
  // Biggest print in the product's own shape that fits in aw × ah
  const printSize = (aw, ah) => {
    let iw = aw * fill - 2 * border, ih = iw / ar;
    if (ih + 2 * border > ah * fill) { ih = ah * fill - 2 * border; iw = ih * ar; }
    return { cw: iw + 2 * border, ch: ih + 2 * border };
  };

  let headFit;
  if (land) {
    headFit = fitText(head, colW, textBottom - textTop - fixedH, (statement ? 15 : 13) * u, 4.5 * u, statement ? 5 : 4);
  } else {
    // The headline gets a fixed share so the product keeps most of the space...
    const base = (statement ? (story ? 40 : 32) : (story ? 30 : 22)) * u;
    const maxSize = (statement ? (story ? 14 : 13) : story ? 13 : 12) * u;
    headFit = fitText(head, colW, base, maxSize, 4.5 * u, statement ? 5 : 4);
    // ...but if the print can't use all the height (wide products), the headline grows into what's left
    const areaH = (f) => bottom - (textTop + fixedH + f.h + gapAbove);
    const ch0 = printSize(cardW, areaH(headFit)).ch;
    const slack = areaH(headFit) * fill - ch0;
    if (slack > 3 * u) {
      const bigger = fitText(head, colW, Math.min(headFit.h + slack / fill, base * 1.8), maxSize * 1.25, 4.5 * u, statement ? 6 : 5);
      if (printSize(cardW, areaH(bigger)).ch >= ch0 - u) headFit = bigger;
    }
  }
  const items = [...before, textItem(headFit, th.text), ...after];
  const textH = items.reduce((s, i) => s + i.h, 0);
  let y = land ? textTop + Math.max(0, (textBottom - textTop - textH) / 2) : textTop;
  for (const it of items) { it.draw(pad, y); y += it.h; }

  // Product print: framed to the product's own shape
  const area = land
    ? { x: pad + colW + 4 * u + over, y: top, w: w - pad - (pad + colW + 4 * u + over), h: bottom - top }
    : { x: pad, y: y + gapAbove, w: cardW, h: bottom - (y + gapAbove) };
  const { cw, ch } = printSize(area.w, area.h);
  // Portrait: centre print + sticker together; landscape: centre the print in its column
  const cx = land ? area.x + area.w / 2 : pad + (w - 2 * pad - cw - over) / 2 + cw / 2, cy = area.y + area.h / 2;
  drawCard(cx, cy, cw, ch, border, T.angle, info, statement, opts);

  // Sticker on the edge of the print
  let sx = land ? cx - cw / 2 + r * 0.05 : cx + cw / 2 - r * 0.05;
  const sy = clamp(cy - ch / 2 + r * 0.85, r + u, h - r - u);
  sx = clamp(sx, r + 1.5 * u, w - r - 1.5 * u);
  if (sale) {
    const pct = p.onSale && p.regularPrice > p.price ? Math.round((1 - p.price / p.regularPrice) * 100) : 0;
    const lines = pct > 0 ? [{ text: `-${pct}%`, rel: 0.62 }, { text: "KORTING", rel: 0.2, track: 0.08 }] : [{ text: "SALE", rel: 0.55 }];
    drawSticker(sx, sy, r, 10, brand.colors.cream, brand.colors.primary, lines, true);
  } else if (showPrice) {
    const lines = p.onSale && p.regularPrice > p.price
      ? [{ text: money(p, p.regularPrice), rel: 0.24, strike: true, dim: true }, { text: money(p, p.price), rel: 0.5 }]
      : [{ text: money(p, p.price), rel: 0.52 }];
    drawSticker(sx, sy, r, -8, th.sticker, th.stickerText, lines, false);
  }

  if (bar) drawBar(bar, CTA, th.bar, th.barText);
  ctx.letterSpacing = "0px";
}

// ---------- UI ----------

const norm = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const el = (tag, props) => Object.assign(document.createElement(tag), props);
let rows = [], loadSeq = 0, autoPick, toastTimer;

// Redraw at most once per frame: typing and the zoom slider fire many events
let queued = false;
function redraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; draw(); prepareExport(); });
}

function refresh() {
  const p = current(), t = TEMPLATES[val("template")];
  $("headline").placeholder = p.name.toUpperCase();
  $("subline").placeholder = t.sub(p).toUpperCase();
  $("caption").value = buildCaption(); updateCount(); redraw();
}

function setZoom(v) { $("zoom").value = v; $("zoomOut").value = `${v}%`; }

async function selectProduct(id) {
  selectedId = id;
  const p = current(), seq = ++loadSeq;
  uploaded = null; photo = null; $("upload").value = "";
  $("headline").value = ""; $("subline").value = ""; setZoom(100);
  $("stage").classList.toggle("busy", !!p?.image);
  let img = null;
  if (p?.image) { try { img = await loadImage(p.image); } catch {} }
  if (seq !== loadSeq) return; // another product was picked in the meantime
  photo = img;
  $("stage").classList.remove("busy");
  refresh();
}

// Product list: one radio button per product, with thumbnail, name and price
function buildProductList() {
  const list = $("productList");
  const lazy = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.src = e.target.dataset.src; lazy.unobserve(e.target); }
  }, { root: list, rootMargin: "400px 0px" });
  rows = products.map((p) => {
    const radio = el("input", { type: "radio", name: "product", value: p.id });
    const src = p.thumb || p.image, thumb = el(src ? "img" : "span", { className: "thumb" });
    if (src) { thumb.alt = ""; thumb.dataset.src = src; lazy.observe(thumb); }
    const meta = el("span", { className: "pmeta", textContent: money(p, p.price) });
    if (p.onSale && p.regularPrice > p.price) meta.classList.add("sale");
    if (!p.inStock) meta.append(el("small", { textContent: "uitverkocht" }));
    const row = el("label", { className: "prow" });
    row.append(radio, thumb, el("span", { className: "pname", textContent: p.name }), meta);
    return Object.assign(row, { pid: p.id, radio, text: norm(`${p.name} ${p.categories.join(" ")}`) });
  });
  list.replaceChildren(...rows, el("p", { className: "empty", textContent: "Geen producten gevonden", hidden: true }));
  list.onchange = (e) => selectProduct(Number(e.target.value));
}

function choose(id) {
  const row = rows.find((r) => r.pid === id);
  if (row) row.radio.checked = true;
  selectProduct(id);
}

function filterProducts() {
  const words = norm($("search").value).split(/\s+/).filter(Boolean);
  let n = 0;
  for (const row of rows) { row.hidden = !words.every((w) => row.text.includes(w)); if (!row.hidden) n++; }
  $("productList").querySelector(".empty").hidden = n > 0;
  $("productList").scrollTop = 0;
  $("pcount").textContent = words.length ? `${n} van ${products.length} producten` : `${products.length} producten`;
  // The chosen product was filtered out: show the first match once typing pauses
  clearTimeout(autoPick);
  const chosen = rows.find((r) => r.radio.checked);
  if (n && (!chosen || chosen.hidden)) autoPick = setTimeout(() => choose(rows.find((r) => !r.hidden).pid), 350);
}

// Tap buttons for platform and template
function chips(box, name, items, checked) {
  for (const [key, item] of Object.entries(items)) {
    const chip = el("label", { className: "chip", title: item.w ? `${item.label} · ${item.w}×${item.h}` : item.label });
    chip.append(el("input", { type: "radio", name, value: key, checked: key === checked }), el("span", { textContent: item.short }));
    box.append(chip);
  }
}

// ---------- download / share ----------

const fileName = () => `derodelap-${current().id}-${val("template")}-${val("platform")}.png`;
const toBlob = () => new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("PNG maken lukte niet"))), "image/png"));
const canShareFiles = (() => {
  try { return !!navigator.canShare?.({ files: [new File([""], "post.png", { type: "image/png" })] }); } catch { return false; }
})();

// The PNG is made in the background after each change, so "Delen" can open the
// share sheet straight from the tap (Safari doesn't allow waiting for it first)
let version = 0, ready = null, prepTimer;
function prepareExport() {
  const v = ++version;
  ready = null; clearTimeout(prepTimer);
  if (canShareFiles) prepTimer = setTimeout(() => pngNow(v).catch(() => {}), 700);
}
async function pngNow(v = version) {
  const blob = await toBlob();
  if (v === version) ready = blob;
  return blob;
}

async function download() {
  const url = URL.createObjectURL(ready || (await pngNow()));
  const a = el("a", { href: url, download: fileName() });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function share() {
  // Copy the caption in the same tap: apps like Instagram ignore shared text, so it's ready to paste
  copyText($("caption").value).then((ok) => ok && toast("Bijschrift gekopieerd: plak het bij je post"));
  const file = new File([ready || (await pngNow())], fileName(), { type: "image/png" });
  try {
    await navigator.share({ files: [file] });
  } catch (e) {
    if (e.name === "NotAllowedError") toast("Tik nog een keer op Delen");
    else if (e.name !== "AbortError") toast("Delen lukte niet: gebruik Download");
  }
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  // Older browsers: copy from a hidden text box
  const ta = el("textarea", { value: text, readOnly: true });
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.append(ta); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  ta.remove();
  return ok;
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 4000);
}

// Full-screen view of the post
function openViewer() {
  const big = $("big");
  big.width = canvas.width; big.height = canvas.height;
  big.getContext("2d").drawImage(canvas, 0, 0);
  document.body.classList.add("zoomed");
  $("viewer").showModal();
}

async function init() {
  [brand, products] = await Promise.all(["data/brand.json", "data/products.json"].map((u) => fetch(u).then((r) => r.json())));
  const decode = (t) => { const e = document.createElement("textarea"); e.innerHTML = t; return e.value; };
  for (const p of products) { p.name = decode(p.name).replace(/\s+/g, " ").trim(); p.shortDescription = decode(p.shortDescription); p.categories = p.categories.map(decode); }
  // The shop's own heading font is loaded straight from derodelap.nl (not copied into this repo)
  const fallback = brand.fallbackFont || "Anton";
  if (brand.fontUrl) {
    try {
      const face = new FontFace(brand.font, `url(${brand.fontUrl})`, { weight: "100 900", display: "block" });
      document.fonts.add(await face.load());
    } catch { console.warn(`${brand.font} kon niet geladen worden; ${fallback} wordt gebruikt`); }
  }
  F = `"${brand.font}", "${fallback}"`;
  await Promise.all([document.fonts.load(`40px "${fallback}"`), buildWordmark()]);
  ctx.font = `100px ${F}`;
  CAP = ctx.measureText("H").actualBoundingBoxAscent / 100 || CAP;

  chips($("platforms"), "platform", PLATFORMS, "instagram");
  chips($("templates"), "template", TEMPLATES, "spotlight");
  buildProductList();

  $("search").oninput = filterProducts;
  $("search").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } }; // closes the phone keyboard
  $("platforms").onchange = refresh;
  $("templates").onchange = () => { $("headline").value = ""; $("subline").value = ""; refresh(); };
  for (const id of ["headline", "subline"]) $(id).oninput = redraw;
  for (const id of ["fit", "showPrice"]) $(id).onchange = redraw;
  $("zoom").oninput = () => { setZoom($("zoom").value); redraw(); };
  $("caption").oninput = updateCount;
  $("upload").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    uploaded = await loadImage(URL.createObjectURL(f)); redraw();
  };
  $("stage").onclick = openViewer;
  $("viewer").onclick = () => $("viewer").close();
  $("viewer").onclose = () => { document.body.classList.remove("zoomed"); $("big").width = $("big").height = 0; }; // frees memory (iPhones are strict)
  $("share").hidden = !canShareFiles;
  $("share").onclick = share;
  $("download").onclick = download;
  $("copy").onclick = async () => {
    const ok = await copyText($("caption").value);
    $("copy").textContent = ok ? "Gekopieerd!" : "Lukt niet";
    setTimeout(() => ($("copy").textContent = "Kopieer bijschrift"), 1500);
  };

  if (products.length) choose(products[0].id);
  filterProducts();
}
init();

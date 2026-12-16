const PLATFORMS = {
  instagram: { label: "Instagram feed", short: "IG feed", w: 1080, h: 1350, limit: 2200, utm: "instagram" },
  igstory:   { label: "Instagram story", short: "IG story", video: 60, w: 1080, h: 1920, limit: 2200, utm: "instagram" },
  x:         { label: "X", short: "X", w: 1600, h: 900, limit: 280, utm: "x" },
  tiktok:    { label: "TikTok", short: "TikTok", video: 600, w: 1080, h: 1920, limit: 2200, utm: "tiktok" },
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
  mededeling: { label: "Mededeling (zonder product)", short: "Mededeling", theme: "red", angle: -1.5, notice: true, sub: () => notice().tag },
};

// Ready-made texts for the Mededeling template (everything can be changed in the form)
const NOTICES = {
  offline:  { short: "Website offline", label: "De webshop is even niet bereikbaar", emoji: "🛠️", tag: "Mededeling", link: false,
              head: "Webshop tijdelijk offline", text: "De webshop is even niet bereikbaar. We werken eraan en zijn er snel weer!" },
  shipping: { short: "Verzending vertraagd", label: "Bestellingen zijn langer onderweg", emoji: "📦", tag: "Let op",
              head: "Verzending vertraagd", text: "Door de drukte rond de feestdagen kan je bestelling langer onderweg zijn. Bedankt voor je geduld!" },
  holiday:  { short: "Vakantie", label: "Even geen verzending", emoji: "🌴", tag: "Vakantie",
              head: "We zijn even weg", text: "We nemen even vakantie. Bestellen kan gewoon: we versturen alles zodra we terug zijn." },
  own:      { short: "Eigen tekst", label: "Schrijf je eigen mededeling", emoji: "📢", tag: "Mededeling", head: "", text: "" },
};
const notice = () => NOTICES[val("notice")] || NOTICES.offline;
const CTA = "BESTEL NU OP DERODELAP.NL";

const $ = (id) => document.getElementById(id);
const canvas = $("canvas"), ctx = canvas.getContext("2d");
let brand, products = [], photo = null, uploaded = null, F = "", BODY = "", CAP = 0.73, selectedId = null;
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

function trackedUrl(url, platform) {
  if (!brand.utm) return url;
  const u = new URL(url);
  u.searchParams.set("utm_source", PLATFORMS[platform].utm);
  u.searchParams.set("utm_medium", "social");
  u.searchParams.set("utm_campaign", val("template"));
  return u.toString();
}

function buildCaption() {
  const plat = val("platform"), t = val("template");
  if (TEMPLATES[t].notice) {
    // Announcement: its headline and text, and a link to the shop (not while the shop is offline)
    const n = notice(), head = $("headline").value.replace(/\s*[\n|]\s*/g, " ").trim() || n.head || "Mededeling";
    const link = n.link === false ? "" : trackedUrl(`https://${brand.website}/`, plat);
    return [`${n.emoji} ${head}`, $("message").value.trim(), link, brand.hashtags.join(" ")].filter(Boolean).join("\n\n");
  }
  const p = current();
  const price = p.onSale ? `Nu ${money(p, p.price)} (was ${money(p, p.regularPrice)})` : money(p, p.price);
  const intro = { spotlight: `✨ ${p.name}`, sale: `🔥 Aanbieding: ${p.name}`, nieuw: `🆕 Nieuw binnen: ${p.name}`, statement: `📢 ${p.name}` }[t];
  const tags = [...brand.hashtags, ...p.categories.filter((c) => !META_CATEGORY.test(c)).map((c) => "#" + c.toLowerCase().replace(/[^a-z0-9]/g, ""))].join(" ");
  // Short platforms get a short caption
  const short = PLATFORMS[plat].limit <= 300;
  return [intro, short ? "" : p.shortDescription, price, trackedUrl(p.url, plat), tags].filter(Boolean).join("\n\n");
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

// Heading font (BN Dopeneck), or with `body` the shop's text font (Rubik)
function setFont(size, track = 0, body = false) { ctx.font = body ? `500 ${size}px ${BODY}` : `${size}px ${F}`; ctx.letterSpacing = `${size * track}px`; }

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
function fitText(text, maxW, maxH, maxSize, minSize, maxLines, leading = 1.2, body = false) {
  let f;
  for (let size = maxSize; ; size *= 0.97) {
    if (size < minSize) size = minSize;
    setFont(size, 0, body);
    const lines = wrapLines(text, maxW), cap = size * CAP, adv = cap * leading;
    f = { size, lines, cap, adv, h: cap + (lines.length - 1) * adv, body };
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

// `each(box, paint)` (videos only) lets the caller draw every line with its own entrance effect
function textItem(f, color, role) {
  return { h: f.h, role, draw(x, y, each) {
    setFont(f.size, 0, f.body); ctx.fillStyle = color; ctx.textBaseline = "alphabetic";
    f.lines.forEach((l, i) => {
      const base = y + f.cap + i * f.adv;
      if (!each) return ctx.fillText(l, x, base);
      setFont(f.size, 0, f.body);
      each({ x, top: base - f.cap, w: ctx.measureText(l).width, cap: f.cap, size: f.size, text: l }, (dx = 0, dy = 0, n = l.length) => {
        setFont(f.size, 0, f.body); ctx.fillStyle = color; ctx.textBaseline = "alphabetic";
        ctx.fillText(l.slice(0, n), x + dx, base + dy);
        return ctx.measureText(l.slice(0, n)).width;
      });
    });
  } };
}

function gapItem(h) { return { h, draw() {} }; }

// Label in a block, like "ACTUELE PRODUCTEN" on the site. In videos `k` (0..1) unrolls it from the right
function tagItem(text, size, maxW, bg, fg) {
  let s = size;
  const measure = () => { setFont(s, 0.03); return ctx.measureText(text).width + s * 0.9; };
  while (measure() > maxW && s > size * 0.5) s *= 0.95;
  const bw = measure(), cap = s * CAP, bh = cap + s * 0.7;
  return { h: bh, w: bw, draw(x, y, k = 1) {
    if (k >= 1) {
      ctx.fillStyle = bg; ctx.fillRect(x, y, bw, bh);
      setFont(s, 0.03); ctx.fillStyle = fg; ctx.textBaseline = "alphabetic";
      ctx.fillText(text, x + s * 0.45, y + s * 0.35 + cap);
      return;
    }
    if (k <= 0) return;
    const ww = bw * outExpo(clamp(k / 0.55, 0, 1)), kt = outCubic(clamp((k - 0.35) / 0.65, 0, 1)), xx = x + bw - ww;
    ctx.fillStyle = bg; ctx.fillRect(xx, y, ww, bh);
    if (kt <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(xx, y, ww, bh); ctx.clip();
    setFont(s, 0.03); ctx.fillStyle = fg; ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x + s * 0.45, y + s * 0.35 + cap + (1 - kt) * bh);
    ctx.restore();
  } };
}

// Price, with the old price struck through; in videos `strike` (0..1) draws the line across
function priceItem(p, size, color) {
  const now = money(p, p.price), was = p.onSale && p.regularPrice > p.price ? money(p, p.regularPrice) : null;
  const cap = size * CAP, small = size * 0.55;
  return { h: cap, role: "price", draw(x, y, each, strike = 1) {
    const paint = (dx = 0, dy = 0) => {
      const X = x + dx, Y = y + dy, a = ctx.globalAlpha;
      setFont(size); ctx.fillStyle = color; ctx.textBaseline = "alphabetic";
      ctx.fillText(now, X, Y + cap);
      if (!was) return;
      const wx = X + ctx.measureText(now).width + size * 0.3;
      setFont(small); ctx.globalAlpha = a * 0.7;
      ctx.fillText(was, wx, Y + cap);
      ctx.fillRect(wx - small * 0.05, Y + cap - small * CAP * 0.55, (ctx.measureText(was).width + small * 0.1) * strike, Math.max(2, small * 0.08));
      ctx.globalAlpha = a;
    };
    if (!each) return paint();
    setFont(size); let pw = ctx.measureText(now).width;
    if (was) { setFont(small); pw += size * 0.3 + ctx.measureText(was).width; }
    each({ x, top: y, w: pw, cap, size, text: now }, paint);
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

// White print with the product photo, slightly tilted; `stack` adds two prints behind it (like the homepage).
// opts.fx (videos only): lift (shadow while in the air), stack [0..1, 0..1] (back prints sliding in),
// front (offset of the front print, false = not yet), photoZoom, cover (lid over the photo, 1 = closed), glint (light sweep 0..1)
function drawCard(cx, cy, cw, ch, border, angle, info, stack, opts) {
  const fx = opts.fx || {};
  const shadow = (blur, off, l = 1) => { ctx.shadowColor = "rgba(40,0,0,.32)"; ctx.shadowBlur = blur * l; ctx.shadowOffsetY = off * l; };
  ctx.save(); ctx.translate(cx, cy);
  if (stack) {
    [[9, 0.05], [4.5, 0.025]].forEach(([da, k], j) => {
      const s = fx.stack ? fx.stack[j] : 1;
      if (s <= 0) return;
      ctx.save(); ctx.translate(cw * k + (1 - s) * cw * 1.4, -ch * k * 0.3); ctx.rotate(rad(angle + da + (1 - s) * 28));
      shadow(border * 2, border * 0.6); ctx.fillStyle = "#fbf8f2"; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    });
  }
  if (fx.front === false) { ctx.restore(); return; }
  if (fx.front) { ctx.translate(fx.front.dx || 0, fx.front.dy || 0); ctx.rotate(rad(fx.front.rot || 0)); }
  ctx.rotate(rad(angle));
  shadow(border * 3, border, fx.lift || 1); ctx.fillStyle = "#fff"; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  ctx.shadowColor = "transparent";
  const ix = -cw / 2 + border, iy = -ch / 2 + border, iw = cw - 2 * border, ih = ch - 2 * border;
  if (fx.cover >= 1) {
    // lid closed: the photo is hidden (also while fading in, when it would otherwise show through)
  } else if (info) {
    ctx.fillStyle = info.bg; ctx.fillRect(ix, iy, iw, ih);
    drawCropped(info, cropFor(info, iw / ih, opts.zoom * (fx.photoZoom || 1), opts.whole), ix, iy, iw, ih);
  } else {
    ctx.fillStyle = brand.colors.primary; ctx.globalAlpha = 0.2; setFont(ih * 0.2);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("FOTO", 0, 0);
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }
  if (fx.cover > 0 || fx.glint != null) {
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
    if (fx.glint != null) {
      // A band of light sweeping across the photo
      const gx = ix - iw * 0.45 + fx.glint * iw * 1.9, band = iw * 0.22, vx = Math.cos(rad(22)) * band, vy = Math.sin(rad(22)) * band;
      const g = ctx.createLinearGradient(gx - vx, -vy, gx + vx, vy);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,.42)"); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
    }
    if (fx.cover > 0) {
      // A De Rode Lap lid that slides up off the photo, with a soft shadow under its edge
      const py = iy - ih * (1 - fx.cover), edge = py + ih, sh = ih * 0.07;
      const sg = ctx.createLinearGradient(0, edge, 0, edge + sh);
      sg.addColorStop(0, "rgba(40,0,0,.3)"); sg.addColorStop(1, "rgba(40,0,0,0)");
      ctx.fillStyle = sg; ctx.fillRect(ix, edge, iw, sh);
      ctx.fillStyle = brand.colors.primary; ctx.fillRect(ix, py, iw, ih);
      const lm = mark(brand.colors.cream), lw = iw * 0.62, lh = (lw * lm.height) / lm.width;
      ctx.drawImage(lm, -lw / 2, py + ih / 2 - lh / 2, lw, lh);
    }
    ctx.restore();
  }
  ctx.restore();
}

// Round price sticker, or a starburst for discounts; `spin` turns only the burst's points (videos)
function drawSticker(cx, cy, r, angle, fill, color, lines, burst, spin = 0) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rad(angle));
  ctx.shadowColor = "rgba(40,0,0,.3)"; ctx.shadowBlur = r * 0.22; ctx.shadowOffsetY = r * 0.05;
  ctx.fillStyle = fill; ctx.beginPath();
  if (burst) {
    const n = 22;
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n + rad(spin), rr = i % 2 ? r * 0.86 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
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

function star(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}

// Call-to-action bar; in videos `scroll` (px) turns it into a running ticker with stars in between
function drawBar(b, text, bg, fg, scroll = 0) {
  ctx.fillStyle = bg; ctx.fillRect(b.x, b.y, b.w, b.h);
  let s = b.h * 0.46; setFont(s, 0.04);
  while (ctx.measureText(text).width > b.w * 0.9) { s *= 0.95; setFont(s, 0.04); }
  if (!scroll) {
    ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText(text, b.x + b.w / 2, b.y + (b.h + s * CAP) / 2);
    ctx.textAlign = "left";
    return;
  }
  const by = b.y + (b.h + s * CAP) / 2, tw = ctx.measureText(text).width, unit = tw + s * 2.2;
  let x = b.x + (b.w - tw) / 2 - scroll;
  x -= Math.ceil((x - b.x) / unit) * unit;
  ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip();
  ctx.fillStyle = fg; ctx.textBaseline = "alphabetic";
  for (; x < b.x + b.w; x += unit) { ctx.fillText(text, x, by); star(x + tw + s * 1.1, by - (s * CAP) / 2, s * 0.42); }
  ctx.restore();
}

// ---------- animation (video) ----------

// animT = seconds into the video (null = the still image), animLen = length of the video in seconds
let animT = null, animLen = 8;
const prog = (t, start, dur) => clamp((t - start) / dur, 0, 1);
const lerp = (a, b, k) => a + (b - a) * k;
const outCubic = (x) => 1 - (1 - x) ** 3;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const inOutCubic = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
const inOutSine = (x) => (1 - Math.cos(Math.PI * x)) / 2;
const outBack = (x, s = 1.7) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
// Gentle endless sway that eases in from `start`
const wave = (t, start, speed, amp) => (t < start ? 0 : Math.sin((t - start) * speed) * amp * outCubic(Math.min(1, (t - start) / 0.8)));
// Repeating moment: progress 0..1 of a `dur`-long event every `every` s from `start`, otherwise null
const beat = (t, start, every, dur) => { if (t < start) return null; const k = ((t - start) % every) / dur; return k <= 1 ? k : null; };
const glintAt = (k) => (k === null ? null : inOutSine(k));
// Distance covered by something that speeds up smoothly to `speed` px/s
const run = (t, start, speed, ramp = 0.8) => { const d = t - start; return d <= 0 ? 0 : d < ramp ? (speed * d * d) / (2 * ramp) : speed * (d - ramp / 2); };
// Damped shake after an impact at `t0`
const shake = (t, t0, amp) => (t < t0 ? 0 : amp * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 55));

// Each template has its own choreography: where every part of the post is at time t
const MOTION = {
  // Confident: the logo opens big and settles in the corner, lines rise up, the print lands softly
  spotlight(t, L, w, h, u) {
    const e = prog(t, 1.45, 1.0), o = outCubic(e), st = prog(t, 2.15, 0.55);
    return {
      mark: { sting: inOutCubic(prog(t, 0.45, 0.75)), punch: 1 + 0.12 * (1 - outCubic(prog(t, 0, 0.45))) },
      tag: { k: prog(t, 1.0, 0.7) },
      line: (role, i) => ({ kind: "rise", k: outExpo(prog(t, 1.05 + i * 0.1, 0.9)) }),
      card: { show: e > 0, dy: (1 - outBack(e, 1.15)) * h * 0.5 + wave(t, 2.45, 1.3, 0.35 * u), rot: (1 - o) * -14 + wave(t, 2.45, 0.9, 0.35),
              s: 1 + (1 - o) * 0.06, lift: 1 + (1 - o) * 2.5, glint: glintAt(beat(t, 2.6, 4.5, 0.9)),
              photoZoom: 1 + 0.1 * (1 - outCubic(prog(t, 1.45, 1.6))) + 0.04 * inOutSine(prog(t, 3.05, Math.max(1, L - 3.05))) },
      sticker: { s: outBack(st, 2.2), rot: (1 - outCubic(st)) * -35 + wave(t, 2.7, 2.4, 3) },
      bar: { mode: "wipe", k: outExpo(prog(t, 2.4, 0.8)), scroll: run(t, 3.3, 0.11 * w) },
    };
  },
  // Loud and fast: the discount opens the video, the headline slams in, the print crashes in with a shake
  sale(t, L, w, h, u) {
    const land = 1.4, e = prog(t, 0.95, land - 0.95), o = outCubic(e), pop = prog(t, 0, 0.45);
    const fly = inOutCubic(prog(t, 0.85, land - 0.85)), pulse = beat(t, 1.7, 0.75, 0.32);
    const throb = t > 0.45 ? 1 + 0.06 * Math.sin((t - 0.45) * 16) * (1 - fly) : 1;
    return {
      mark: { alpha: outCubic(prog(t, 0.5, 0.3)), dy: -(1 - outExpo(prog(t, 0.5, 0.5))) * 6 * u },
      tag: { k: prog(t, 0.55, 0.4) },
      line: (role, i) => ({ kind: "slam", k: prog(t, 0.65 + i * 0.09, 0.42) }),
      strike: outCubic(prog(t, 1.75, 0.35)),
      card: { show: e > 0, s: lerp(1.45, 1, outBack(e, 1.6)), rot: (1 - o) * 14 + wave(t, 1.9, 1.4, 0.5), dy: wave(t, 1.9, 1.8, 0.3 * u),
              alpha: Math.min(1, e * 6), lift: 1 + (1 - o) * 3, glint: glintAt(beat(t, 2.0, 3, 0.6)),
              photoZoom: 1 + 0.03 * inOutSine(prog(t, land, Math.max(1, L - land))) },
      sticker: { s: outBack(pop, 2.4) * throb * (pulse === null ? 1 : 1 + 0.09 * Math.sin(pulse * Math.PI)),
                 rot: (1 - outCubic(pop)) * 220, spin: Math.max(0, t - land) * 24, fly, big: 2.3 },
      bar: { mode: "slide", k: outExpo(prog(t, 1.65, 0.5)), scroll: run(t, 2.15, 0.17 * w, 0.5) },
      shake: { x: shake(t, land, 1.4 * u), y: shake(t + 0.02, land, 1.0 * u) },
    };
  },
  // Calm, like unpacking: slow fades, then a De Rode Lap lid lifts off the new product
  nieuw(t, L, w, h, u) {
    const e = prog(t, 1.6, 1.1), io = inOutCubic(e), st = prog(t, 3.4, 0.7);
    return {
      mark: { sting: inOutCubic(prog(t, 0.75, 0.9)), alpha: outCubic(prog(t, 0, 0.6)) },
      tag: { k: prog(t, 1.25, 0.9) },
      line: (role, i) => ({ kind: "rise", k: inOutCubic(prog(t, 1.3 + i * 0.16, 1.1)) }),
      card: { show: e > 0, alpha: outCubic(prog(t, 1.6, 0.5)), dy: (1 - io) * 10 * u + wave(t, 2.9, 0.9, 0.3 * u), rot: (1 - io) * 3 + wave(t, 2.9, 0.7, 0.25),
              cover: 1 - inOutCubic(prog(t, 2.5, 1.0)), glint: glintAt(beat(t, 3.9, 6, 1.2)),
              photoZoom: 1 + 0.16 * (1 - outCubic(prog(t, 2.5, 2.0))) + 0.03 * inOutSine(prog(t, 4.5, Math.max(1, L - 4.5))) },
      sticker: { s: lerp(0.55, 1, outBack(st, 1.4)), alpha: outCubic(Math.min(1, st * 2)), rot: (1 - outCubic(st)) * 12 + wave(t, 4.1, 1.3, 2) },
      bar: { mode: "wipe", k: inOutCubic(prog(t, 3.7, 1.0)), scroll: run(t, 4.7, 0.07 * w, 1.2) },
    };
  },
  // A poster going up: colour blocks reveal the lines, the subline is typed, the prints are thrown on the pile
  statement(t, L, w, h, u) {
    const e = prog(t, 2.0, 0.65), o = outCubic(e), st = prog(t, 2.55, 0.5);
    return {
      mark: { clip: outExpo(prog(t, 0.05, 0.6)) },
      line: (role, i, n) => {
        if (role !== "sub") return { kind: "block", k: prog(t, 0.3 + i * 0.2, 0.8) };
        const start = 0.75 + n * 0.2 + (i - n) * 0.7, end = start + 0.7;
        return { kind: "type", k: prog(t, start, 0.7), cursor: t >= start && t < end + 1.6 && (t < end || Math.floor(t * 2.6) % 2 === 0) };
      },
      card: { show: t >= 1.5, stack: [outCubic(prog(t, 1.5, 0.6)), outCubic(prog(t, 1.72, 0.6))],
              front: e > 0 ? { dx: (1 - outBack(e, 1.25)) * w * 1.05, rot: (1 - o) * 20 } : false, lift: 1 + (1 - o) * 2,
              dy: wave(t, 2.8, 1.1, 0.3 * u), glint: glintAt(beat(t, 3.0, 5, 0.9)),
              photoZoom: 1 + 0.04 * inOutSine(prog(t, 2.65, Math.max(1, L - 2.65))) },
      sticker: { s: outBack(st, 2.4), rot: (1 - outCubic(st)) * 50 + wave(t, 3.1, 2, 2.5) },
    };
  },
  // An announcement: the notice drops in and swings on its tape, then the text appears and the "!" sticker pops
  mededeling(t, L, w, h, u) {
    const drop = outCubic(prog(t, 0.3, 0.7)), d = t - 0.85, st = prog(t, 2.3, 0.5), ping = beat(t, 3.6, 3, 0.5);
    return {
      mark: { clip: outExpo(prog(t, 0.05, 0.6)) },
      tag: { k: prog(t, 0.4, 0.7) },
      card: { show: t >= 0.3, dy: -(1 - drop) * h * 0.85, lift: 1 + (1 - drop) * 2.2, tape: outBack(prog(t, 0.95, 0.3), 2.2),
              rot: (1 - drop) * -10 + (d > 0 ? 7 * Math.exp(-d * 2.3) * Math.sin(d * 6.2) : 0) + wave(t, 3.2, 1.1, 0.35) },
      line: (role, i, n) => (role === "head" ? { kind: "rise", k: outExpo(prog(t, 1.2 + i * 0.12, 0.9)) }
                                              : { kind: "fade", k: outCubic(prog(t, 1.7 + n * 0.1 + (i - n) * 0.09, 0.6)) }),
      rule: (n) => outExpo(prog(t, 1.45 + n * 0.1, 0.6)),
      sticker: { s: outBack(st, 2.4) * (ping === null ? 1 : 1 + 0.1 * Math.sin(ping * Math.PI)), rot: (1 - outCubic(st)) * -45 + wave(t, 2.9, 2.3, 4) },
      bar: { mode: "wipe", k: outExpo(prog(t, 2.0, 0.8)), scroll: run(t, 2.9, 0.08 * w) },
    };
  },
};

// One line of text coming in: m = { kind, k (0..1), cursor }; paint(dx, dy, chars) draws it
function lineEffect(m, box, paint, accent) {
  const { kind, k } = m, { x, top, w, cap, size } = box;
  if (k <= 0 && !m.cursor) return;
  ctx.save();
  if (kind === "rise") {
    // slides up from behind an invisible edge
    ctx.beginPath(); ctx.rect(x - size, top - size * 0.45, w + 2 * size, cap + size * 0.7); ctx.clip();
    paint(0, (1 - k) * size * 1.25);
  } else if (kind === "slam") {
    const s = 1 + 0.9 * (1 - outBack(k, 1.8)), cx = x + w / 2, cy = top + cap / 2;
    ctx.globalAlpha *= Math.min(1, k * 5);
    ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    paint(0, 0);
  } else if (kind === "block") {
    // a colour block runs across, then pulls back and leaves the text behind
    const bx = x - size * 0.12, bw = w + size * 0.24, by = top - size * 0.16, bh = cap + size * 0.32;
    ctx.fillStyle = accent;
    if (k < 0.5) ctx.fillRect(bx, by, bw * outExpo(k * 2), bh);
    else {
      const cut = bx + bw * inOutCubic(k * 2 - 1);
      ctx.save(); ctx.beginPath(); ctx.rect(bx - size, by - size, cut - bx + size, bh + 2 * size); ctx.clip(); paint(0, 0); ctx.restore();
      if (cut < bx + bw) { ctx.fillStyle = accent; ctx.fillRect(cut, by, bx + bw - cut, bh); }
    }
  } else if (kind === "fade") {
    ctx.globalAlpha *= clamp(k, 0, 1);
    paint(0, (1 - k) * size * 0.5);
  } else if (kind === "type") {
    const n = Math.round(clamp(k, 0, 1) * box.text.length), tw = n > 0 ? paint(0, 0, n) : 0;
    if (m.cursor) { ctx.fillStyle = accent; ctx.fillRect(x + tw + size * 0.08, top - size * 0.05, Math.max(2, size * 0.1), cap + size * 0.1); }
  }
  ctx.restore();
}

// The wordmark. In videos it can open big in the middle of the frame and move to its corner (sting),
// fade or drop in, or be wiped in from the left
function drawMark(mk, x, y, mw, mh, m) {
  if (!m) return ctx.drawImage(mk, x, y, mw, mh);
  const W = canvas.width, H = canvas.height, k = m.sting ?? 1, bigW = W * 0.74 * (m.punch || 1);
  const sw = bigW * (mw / bigW) ** k, sh = (sw * mh) / mw;
  const cx = lerp(W / 2, x + mw / 2, k), cy = lerp(H * 0.46, y + mh / 2, k) + (m.dy || 0);
  ctx.save(); ctx.globalAlpha *= m.alpha ?? 1;
  if (m.clip != null) { ctx.beginPath(); ctx.rect(x, y - mh, mw * m.clip, mh * 3); ctx.clip(); }
  ctx.drawImage(mk, cx - sw / 2, cy - sh / 2, sw, sh);
  ctx.restore();
}

// A strip of tape with torn ends; in videos k (0..1) slaps it on
function drawTape(x, y, tw, tH, angle, k = 1) {
  if (!(k > 0)) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rad(angle));
  if (k < 1) { const s = lerp(1.5, 1, k); ctx.scale(s, s); ctx.globalAlpha *= Math.min(1, k * 2.5); }
  const n = 8, z = tH / n;
  ctx.beginPath(); ctx.moveTo(-tw / 2, -tH / 2); ctx.lineTo(tw / 2, -tH / 2);
  for (let i = 1; i <= n; i++) ctx.lineTo(tw / 2 + (i % 2) * z * 0.8, -tH / 2 + i * z);
  ctx.lineTo(-tw / 2, tH / 2);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(-tw / 2 - (i % 2) * z * 0.8, -tH / 2 + i * z);
  ctx.closePath();
  ctx.shadowColor = "rgba(40,0,0,.2)"; ctx.shadowBlur = tH * 0.3; ctx.shadowOffsetY = tH * 0.05;
  ctx.fillStyle = "rgba(255,253,246,.68)"; ctx.fill();
  ctx.restore();
}

// The bar along the bottom; in videos it wipes or slides in and becomes a running ticker
function placeBar(bar, text, th, M) {
  if (!M) return drawBar(bar, text, th.bar, th.barText);
  if (!(M.bar.k > 0)) return;
  ctx.save();
  if (M.bar.mode === "wipe") { ctx.beginPath(); ctx.rect(bar.x, bar.y, bar.w * M.bar.k, bar.h); ctx.clip(); }
  else ctx.translate(0, (1 - M.bar.k) * (canvas.height - bar.y));
  drawBar(bar, text, th.bar, th.barText, M.bar.scroll);
  ctx.restore();
}

// Announcement without a product: a notice taped up on the wall, with a big headline, an optional
// message and a "!" sticker on its corner. In videos it drops in and swings on its tape.
function drawNotice({ w, h, u, pad, top, navH, mkW, land, story, th, M, angle, head, tag, text }) {
  const C = brand.colors, paper = "#fbf8f2";
  const tg = tagItem(tag, (land ? 4 : 3.4) * u, w - 2 * pad - mkW - 4 * u, th.tagBg, th.tagText);
  tg.draw(w - pad - tg.w, top + (navH - tg.h) / 2, M ? M.tag.k : 1);
  const base = story ? h * 0.86 : h, bar = { x: 0, y: base - 7.5 * u, w, h: 7.5 * u };
  // The notice fills the space between the header and the bar; the headline keeps clear of the sticker
  const aTop = top + navH + (land ? 5 : 6.5) * u, aH = bar.y - (land ? 4.5 : 6) * u - aTop;
  const r = (story ? 9 : land ? 7 : 8.5) * u;
  const cw = land ? Math.min(w - 2 * pad, w * 0.74) : w - 2 * pad - 2 * u, ip = (land ? 5.5 : 6.5) * u, iw = cw - 2 * ip;
  const headF = fitText(head, iw - r * 0.9, aH * (text ? 0.5 : 0.8), (story ? 15 : land ? 12.5 : 13) * u, 4.5 * u, 4);
  const gap = 3.4 * u, ruleH = 0.75 * u;
  const bodyF = text ? fitText(text, iw, aH - 2 * ip - headF.h - 2 * gap - ruleH, (land ? 4.4 : 4.6) * u, 2.6 * u, 9, 1.85, true) : null;
  const contentH = headF.h + (bodyF ? 2 * gap + ruleH + bodyF.h + bodyF.size * 0.25 : 0);
  const ch = clamp(contentH + 2 * ip, aH * (story ? 0.52 : 0.62), aH), cx = w / 2, cy = aTop + aH / 2;
  const c = M ? M.card : {};
  if (!M || c.show) {
    ctx.save(); ctx.globalAlpha = c.alpha ?? 1;
    // It hangs from the tape at the top, so it turns around that point
    ctx.translate(cx + (c.dx || 0), cy - ch / 2 + (c.dy || 0)); ctx.rotate(rad(angle + (c.rot || 0))); ctx.translate(0, ch / 2);
    const lift = c.lift || 1;
    ctx.shadowColor = "rgba(40,0,0,.32)"; ctx.shadowBlur = 5 * u * lift; ctx.shadowOffsetY = 1.7 * u * lift;
    ctx.fillStyle = paper; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    ctx.shadowColor = "transparent";
    const x = -cw / 2 + ip, n = headF.lines.length;
    let y = -contentH / 2, lineNo = 0;
    const each = M ? (box, paint) => lineEffect(M.line(lineNo < n ? "head" : "body", lineNo++, n), box, paint, C.primary) : undefined;
    textItem(headF, C.primary, "head").draw(x, y, each);
    if (bodyF) {
      y += headF.h + gap;
      ctx.fillStyle = C.primary; ctx.fillRect(x, y, iw * 0.14 * (M ? M.rule(n) : 1), ruleH);
      textItem(bodyF, C.dark, "body").draw(x, y + ruleH + gap, each);
    }
    drawTape(0, -ch / 2, Math.min(cw * 0.3, 24 * u), 5.2 * u, -3, M ? c.tape : 1);
    // "!" sticker with a paper-white edge, on the corner
    const st = M ? M.sticker : null;
    if (!st || st.s > 0) {
      ctx.save(); ctx.translate(cw / 2 - r * 0.55, -ch / 2 + r * 0.3);
      if (st) { ctx.scale(st.s, st.s); ctx.rotate(rad(st.rot || 0)); }
      ctx.shadowColor = "rgba(40,0,0,.3)"; ctx.shadowBlur = r * 0.22; ctx.shadowOffsetY = r * 0.05;
      ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2); ctx.fill();
      drawSticker(0, 0, r, 10, C.primary, C.cream, [{ text: "!", rel: 1.05 }], false);
      ctx.restore();
    }
    ctx.restore();
  }
  placeBar(bar, brand.website.toUpperCase(), th, M);
}

// ---------- the post ----------

function draw() {
  const key = val("template"), T = TEMPLATES[key], th = theme(T.theme), p = current();
  if (!p && !T.notice) return;
  const { w, h } = PLATFORMS[val("platform")];
  canvas.width = w; canvas.height = h;
  const size = `${PLATFORMS[val("platform")].label} · ${w} × ${h} px`;
  if ($("size").textContent !== size) $("size").textContent = size;

  const u = Math.min(w, h) / 100, pad = 6 * u;
  const kind = w / h > 1.25 ? "landscape" : h / w > 1.5 ? "story" : "portrait";
  const land = kind === "landscape", story = kind === "story";
  const statement = key === "statement", sale = key === "sale", showPrice = $("showPrice").checked;
  const head = ($("headline").value.trim() || (T.notice ? notice().head || "Mededeling" : p.name)).replace(/\s*\n\s*/g, "|").toUpperCase();
  const sub = ($("subline").value.trim() || T.sub(p)).toUpperCase();
  const img = T.notice ? null : uploaded || photo, info = img ? analyze(img) : null;
  const opts = { zoom: Number($("zoom").value) / 100, whole: $("fit").checked };

  // Background with a halftone corner and a little print grain
  ctx.drawImage(background(w, h, u, th, story), 0, 0);
  // Videos: where every part of the post is at this moment
  const M = animT === null ? null : MOTION[key](animT, animLen, w, h, u);
  if (M?.shake) { ctx.save(); ctx.translate(M.shake.x, M.shake.y); }

  // Stories/TikTok: keep text clear of the app's own buttons at the top and bottom
  const top = story ? h * 0.1 : pad;
  const colW = land ? w * (statement ? 0.5 : 0.45) - pad : w - 2 * pad;

  // Wordmark, like the site header
  const navH = (land ? 4.4 : 3.6) * u, mk = mark(th.mark), mkW = (navH * mk.width) / mk.height;
  drawMark(mk, pad, top, mkW, navH, M?.mark);

  // Announcement: no product, its own layout
  if (T.notice) {
    const text = $("message").value.trim().replace(/\s*\n\s*/g, "|");
    drawNotice({ w, h, u, pad, top, navH, mkW, land, story, th, M, angle: T.angle, head, tag: sub, text });
    if (M?.shake) ctx.restore();
    ctx.letterSpacing = "0px";
    return;
  }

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
    else tag.draw(w - pad - tag.w, top + (navH - tag.h) / 2, M ? M.tag.k : 1);
  }

  // Text: headline, then subline (statement) or price (sale)
  const textTop = top + navH + (land ? 6 : 4.5) * u;
  const textBottom = (bar && land ? bar.y : bottom) - 5 * u;
  if (statement) after.push(gapItem(3.2 * u), textItem(fitText(sub, colW, 13 * u, (land ? 7 : 6) * u, 3 * u, 2), th.text, "sub"));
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
  const items = [...before, textItem(headFit, th.text, "head"), ...after];
  const textH = items.reduce((s, i) => s + i.h, 0);
  let y = land ? textTop + Math.max(0, (textBottom - textTop - textH) / 2) : textTop;
  let lineNo = 0;
  for (const it of items) {
    if (!M || !it.role) it.draw(pad, y);
    else it.draw(pad, y, (box, paint) => lineEffect(M.line(it.role, lineNo++, headFit.lines.length), box, paint, th.text), M.strike ?? 1);
    y += it.h;
  }

  // Product print: framed to the product's own shape
  const area = land
    ? { x: pad + colW + 4 * u + over, y: top, w: w - pad - (pad + colW + 4 * u + over), h: bottom - top }
    : { x: pad, y: y + gapAbove, w: cardW, h: bottom - (y + gapAbove) };
  const { cw, ch } = printSize(area.w, area.h);
  // Portrait: centre print + sticker together; landscape: centre the print in its column
  const cx = land ? area.x + area.w / 2 : pad + (w - 2 * pad - cw - over) / 2 + cw / 2, cy = area.y + area.h / 2;
  if (!M) drawCard(cx, cy, cw, ch, border, T.angle, info, statement, opts);
  else if (M.card.show) {
    const c = M.card;
    ctx.save(); ctx.globalAlpha = c.alpha ?? 1;
    ctx.translate(cx + (c.dx || 0), cy + (c.dy || 0)); ctx.rotate(rad(c.rot || 0)); ctx.scale(c.s || 1, c.s || 1); ctx.translate(-cx, -cy);
    drawCard(cx, cy, cw, ch, border, T.angle, info, statement, { ...opts, fx: c });
    ctx.restore();
  }

  // Sticker on the edge of the print
  let sx = land ? cx - cw / 2 + r * 0.05 : cx + cw / 2 - r * 0.05;
  const sy = clamp(cy - ch / 2 + r * 0.85, r + u, h - r - u);
  sx = clamp(sx, r + 1.5 * u, w - r - 1.5 * u);
  // In videos the sticker can pop, spin, pulse or fly in from the middle of the frame
  const placeSticker = (angle, fillC, textC, lines, burst) => {
    const st = M?.sticker;
    if (!st) return drawSticker(sx, sy, r, angle, fillC, textC, lines, burst);
    if (!(st.s > 0) || st.alpha === 0) return;
    const fly = st.fly ?? 1, sc = st.s * lerp(st.big || 1, 1, fly);
    ctx.save(); ctx.globalAlpha *= st.alpha ?? 1;
    ctx.translate(lerp(w / 2, sx, fly), lerp(h * 0.5, sy, fly)); ctx.scale(sc, sc); ctx.translate(-sx, -sy);
    drawSticker(sx, sy, r, angle + (st.rot || 0), fillC, textC, lines, burst, st.spin || 0);
    ctx.restore();
  };
  if (sale) {
    const pct = p.onSale && p.regularPrice > p.price ? Math.round((1 - p.price / p.regularPrice) * 100) : 0;
    const lines = pct > 0 ? [{ text: `-${pct}%`, rel: 0.62 }, { text: "KORTING", rel: 0.2, track: 0.08 }] : [{ text: "SALE", rel: 0.55 }];
    placeSticker(10, brand.colors.cream, brand.colors.primary, lines, true);
  } else if (showPrice) {
    const lines = p.onSale && p.regularPrice > p.price
      ? [{ text: money(p, p.regularPrice), rel: 0.24, strike: true, dim: true }, { text: money(p, p.price), rel: 0.5 }]
      : [{ text: money(p, p.price), rel: 0.52 }];
    placeSticker(-8, th.sticker, th.stickerText, lines, false);
  }

  if (M?.shake) ctx.restore(); // the full-width bar doesn't shake
  if (bar) placeBar(bar, CTA, th, M);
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
  clearVideo();
  requestAnimationFrame(() => { queued = false; draw(); prepareExport(); });
}

function refresh() {
  const p = current(), t = TEMPLATES[val("template")];
  document.body.classList.toggle("notice", !!t.notice); // hides the product settings
  $("headline").placeholder = (t.notice ? notice().head || "Mededeling" : p.name).toUpperCase();
  $("subline").placeholder = t.sub(p).toUpperCase();
  $("caption").value = buildCaption(); captionEdited = false; updateCount(); redraw();
  // Video only for story formats, up to the platform's maximum length
  const max = PLATFORMS[val("platform")].video;
  $("video").hidden = $("vlenField").hidden = !max;
  document.body.classList.toggle("video", !!max);
  if (max) { $("vlen").max = max; setLen(Math.min(Number($("vlen").value), max)); }
}

// Announcements: the caption follows what you type, until you change the caption yourself
let captionEdited = false;
function syncCaption() {
  if (!TEMPLATES[val("template")].notice || captionEdited) return;
  $("caption").value = buildCaption(); updateCount();
}

// Fill in the chosen ready-made announcement (the label field stays empty and shows its label)
let draft = null; // announcement text, kept while you look at other templates
function applyNotice() {
  const n = notice();
  $("headline").value = n.head; $("message").value = n.text; $("subline").value = "";
  draft = null;
}

// Product templates start with empty text fields; the announcement keeps its own text. Fields above the
// template buttons appear or disappear, so the page scrolls along to keep the button under your finger.
function switchTemplate(input) {
  const chip = input.closest(".chip"), y0 = chip.getBoundingClientRect().top;
  const was = document.body.classList.contains("notice"), now = !!TEMPLATES[val("template")].notice;
  if (now && !was) {
    if (draft) { $("headline").value = draft.head; $("subline").value = draft.sub; $("message").value = draft.text; }
    else applyNotice();
  } else {
    if (was) draft = { head: $("headline").value, sub: $("subline").value, text: $("message").value };
    $("headline").value = ""; $("subline").value = "";
  }
  refresh();
  scrollBy(0, chip.getBoundingClientRect().top - y0);
}

function setLen(v) {
  $("vlen").value = v;
  $("vlenOut").value = v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")} min` : `${v} s`;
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

const fileName = () => `derodelap-${TEMPLATES[val("template")].notice ? val("notice") : current().id}-${val("template")}-${val("platform")}.png`;
const canvasBlob = () => new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("PNG maken lukte niet"))), "image/png"));
// Always the still image, also while an animation plays (toBlob copies the canvas straight away)
function toBlob() {
  if (animT === null) return canvasBlob();
  const t = animT; animT = null; draw();
  const blob = canvasBlob();
  animT = t; draw();
  return blob;
}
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

function saveFile(file) {
  const url = URL.createObjectURL(file);
  const a = el("a", { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function download() {
  saveFile(new File([ready || (await pngNow())], fileName(), { type: "image/png" }));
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

// ---------- video ----------

const FPS = 30;
// On phones a finished video is shared with a second tap (the share sheet needs a fresh tap)
const shareVideos = canShareFiles && matchMedia("(pointer: coarse)").matches;
let videoFile = null; // the last video made; cleared as soon as anything changes
let job = null;       // the video being made right now; tapping the button again sets job.stop

// k = progress (0..1) while a video is being made
function setVideoButton(k) {
  const b = $("video"), working = k != null;
  b.textContent = working ? `Stop · ${Math.floor(k * 100)}%` : videoFile ? (shareVideos ? "Video delen" : "Video opslaan") : "Video";
  b.classList.toggle("working", working);
  if (working) b.style.setProperty("--p", `${(k * 100).toFixed(1)}%`);
}
function clearVideo() { if (videoFile) { videoFile = null; setVideoButton(); } }

// Sharp for stories; long videos get a lower bitrate, so even 10 minutes stays around 150 MB
const bitrate = (seconds) => Math.round(clamp(1.2e9 / seconds, 2e6, 8e6));

async function encoderConfig(w, h, seconds) {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028"]) {
    const cfg = { codec, width: w, height: h, bitrate: bitrate(seconds), framerate: FPS, avc: { format: "avc" } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch {}
  }
  return null;
}

// Keeps the MP4 as the pieces the muxer writes, instead of one ever-growing buffer (too much memory
// for long videos on a phone). At the end the muxer fills in some bytes near the start of the file.
function piecesTarget(StreamTarget) {
  let parts = [], end = 0;
  const target = new StreamTarget({
    onData(data, position) {
      const e = position + data.byteLength;
      if (position < end) {
        // Overwrites earlier bytes: cut them out of the parts already there
        parts = parts.flatMap((q) => {
          const qe = q.position + q.data.byteLength;
          if (qe <= position || q.position >= e) return [q];
          const keep = [];
          if (q.position < position) keep.push({ position: q.position, data: q.data.subarray(0, position - q.position) });
          if (qe > e) keep.push({ position: e, data: q.data.subarray(e - q.position) });
          return keep;
        });
      }
      parts.push({ position, data });
      end = Math.max(end, e);
    },
  });
  target.blob = (type) => {
    parts.sort((a, b) => a.position - b.position);
    const out = [];
    let at = 0;
    for (const q of parts) {
      if (q.position > at) out.push(new Uint8Array(q.position - at)); // space the muxer kept free: zeros, as in a file
      out.push(q.data); at = q.position + q.data.byteLength;
    }
    parts = [];
    return new Blob(out, { type });
  };
  return target;
}

// Draws the animation frame by frame and encodes it as an MP4 (H.264): perfectly smooth, even on a slow phone
async function renderVideo(seconds, progress, job) {
  const cfg = await encoderConfig(canvas.width, canvas.height, seconds);
  if (!cfg) return recordVideo(seconds, progress, job);
  const { Muxer, StreamTarget } = await import("./vendor/mp4-muxer.mjs");
  const frames = Math.round(seconds * FPS), us = 1e6 / FPS, target = piecesTarget(StreamTarget);
  // The index goes at the start of the file (room is kept for it), so apps can start playing straight away
  const muxer = new Muxer({ target, video: { codec: "avc", width: cfg.width, height: cfg.height, frameRate: FPS },
                            fastStart: { expectedVideoChunks: frames } });
  let failed = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => { try { muxer.addVideoChunk(chunk, meta); } catch (e) { failed ??= e; } },
    error: (e) => (failed ??= e),
  });
  try {
    encoder.configure(cfg);
    for (let i = 0; i < frames; i++) {
      if (failed) throw failed;
      if (job.stop) return null;
      animT = i / FPS; draw();
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * us), duration: Math.round(us), alpha: "discard" });
      encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
      frame.close();
      // Let the encoder keep up, and give the page a moment now and then (progress, the Stop button)
      while (encoder.encodeQueueSize > 4 && !failed) await new Promise((ok) => setTimeout(ok, 1));
      if (i % 6 === 0) { progress(i / frames); await new Promise((ok) => setTimeout(ok)); }
    }
    await encoder.flush();
    if (failed) throw failed;
    muxer.finalize();
    return target.blob("video/mp4");
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

// Browsers without a video encoder: play the animation and record it as it plays
async function recordVideo(seconds, progress, job) {
  const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => window.MediaRecorder?.isTypeSupported?.(t));
  if (!type || !canvas.captureStream) throw new Error("deze browser kan geen video maken");
  const rec = new MediaRecorder(canvas.captureStream(FPS), { mimeType: type, videoBitsPerSecond: bitrate(seconds) }), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((ok) => (rec.onstop = ok));
  rec.start();
  const t0 = performance.now();
  await new Promise((ok) => {
    const frame = () => {
      animT = Math.min(seconds, (performance.now() - t0) / 1000); draw(); progress(animT / seconds);
      if (animT < seconds && !job.stop) requestAnimationFrame(frame); else ok();
    };
    frame();
  });
  rec.stop(); await done;
  return job.stop ? null : new Blob(chunks, { type: type.split(";")[0] });
}

async function shareVideo(file) {
  if (!navigator.canShare?.({ files: [file] })) return saveFile(file);
  copyText($("caption").value).then((ok) => ok && toast("Bijschrift gekopieerd: plak het bij je post"));
  try { await navigator.share({ files: [file] }); }
  catch (e) {
    if (e.name === "NotAllowedError") toast("Tik nog een keer op Video delen");
    else if (e.name !== "AbortError") saveFile(file);
  }
}

async function makeVideo() {
  if (job) { job.stop = true; return; } // tapped while it's being made: stop
  if (videoFile) return shareVideos ? shareVideo(videoFile) : saveFile(videoFile); // already made: share or save it again
  const seconds = Number($("vlen").value), me = (job = { stop: false });
  animLen = seconds;
  // Lock the settings so the video can't change halfway, and keep the screen on (long videos take a while)
  $("controls").inert = true; $("stage").disabled = true; setVideoButton(0);
  const awake = navigator.wakeLock?.request("screen").catch(() => null); // not awaited: rendering never waits for it
  try {
    const blob = await renderVideo(seconds, setVideoButton, me);
    if (blob) videoFile = new File([blob], fileName().replace(/\.png$/, blob.type.includes("mp4") ? ".mp4" : ".webm"), { type: blob.type });
  } catch (e) {
    toast(`Video maken lukte niet: ${e.message || e}`);
  } finally {
    job = null; animT = null; draw();
    $("controls").inert = false; $("stage").disabled = false; setVideoButton();
    awake?.then((lock) => lock?.release()).catch(() => {});
  }
  if (me.stop) return toast("Video gestopt");
  if (!videoFile) return;
  if (shareVideos) toast("Video klaar: tik op Video delen");
  else saveFile(videoFile);
}

// Full-screen view of the post; for video formats it plays the animation in a loop
let playing = 0;
function openViewer() {
  const big = $("big"), bctx = big.getContext("2d");
  big.width = canvas.width; big.height = canvas.height;
  bctx.drawImage(canvas, 0, 0);
  document.body.classList.add("zoomed");
  $("viewer").showModal();
  if (!PLATFORMS[val("platform")].video) return;
  const id = ++playing, t0 = performance.now();
  animLen = Number($("vlen").value);
  const frame = () => {
    if (id !== playing) return;
    animT = Math.min(animLen, ((performance.now() - t0) / 1000) % (animLen + 1)); // holds the end for a second, then starts over
    draw(); bctx.drawImage(canvas, 0, 0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function closeViewer() {
  playing++;
  if (animT !== null) { animT = null; draw(); }
  document.body.classList.remove("zoomed");
  $("big").width = $("big").height = 0; // frees memory (iPhones are strict)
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
  BODY = `"${brand.bodyFont || "Rubik"}", system-ui, sans-serif`;
  await Promise.all([document.fonts.load(`40px "${fallback}"`), document.fonts.load(`500 40px ${BODY}`).catch(() => {}), buildWordmark()]);
  ctx.font = `100px ${F}`;
  CAP = ctx.measureText("H").actualBoundingBoxAscent / 100 || CAP;

  chips($("platforms"), "platform", PLATFORMS, "instagram");
  chips($("templates"), "template", TEMPLATES, "spotlight");
  chips($("notices"), "notice", NOTICES, "offline");
  buildProductList();

  $("search").oninput = filterProducts;
  $("search").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } }; // closes the phone keyboard
  $("platforms").onchange = refresh;
  $("templates").onchange = (e) => switchTemplate(e.target);
  $("notices").onchange = () => { applyNotice(); refresh(); };
  for (const id of ["headline", "subline", "message"]) $(id).oninput = () => { redraw(); syncCaption(); };
  for (const id of ["fit", "showPrice"]) $(id).onchange = redraw;
  $("zoom").oninput = () => { setZoom($("zoom").value); redraw(); };
  $("caption").oninput = () => { captionEdited = true; updateCount(); };
  $("upload").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    uploaded = await loadImage(URL.createObjectURL(f)); redraw();
  };
  $("stage").onclick = openViewer;
  $("viewer").onclick = () => $("viewer").close();
  $("viewer").onclose = closeViewer;
  $("share").hidden = !canShareFiles;
  $("share").onclick = share;
  $("download").onclick = download;
  $("video").onclick = makeVideo;
  $("vlen").oninput = () => { setLen(Number($("vlen").value)); clearVideo(); };
  $("copy").onclick = async () => {
    const ok = await copyText($("caption").value);
    $("copy").textContent = ok ? "Gekopieerd!" : "Lukt niet";
    setTimeout(() => ($("copy").textContent = "Kopieer bijschrift"), 1500);
  };

  if (products.length) choose(products[0].id);
  filterProducts();
}
init();

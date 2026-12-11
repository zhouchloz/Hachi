/**
 * Share cards and the Full Reading image, drawn on canvas from dedicated export templates (PNG only, no PDF).
 * Nothing here captures the app's screen. Cards contain only what is passed in: no birth dates,
 * times, places or recovery codes are ever given to these functions.
 */
import { pillarOfGanzhi } from '../engine/bazi';
import type { ChartIn, ReadingView } from '../lib/api';
import { fillName } from './text';
import { LAYERS, PAW, pawFile, type PawId } from '../bond/paws';

/** Standard sharing card size. */
export const SIZES = { feed: [1080, 1350] } as const;
export type SizeKey = keyof typeof SIZES;
const C = { skyTop: '#464f91', skyMid: '#676fb2', skyLow: '#8f86c0', blush: '#f5d6d5', ivory: '#fff8ee', gold: '#fde9b8', gold2: '#e8c27a', ink: '#2b2a5e', inkSoft: '#4a4878', violet: '#4b3f8f', card: 'rgba(240,230,246,0.88)', edge: 'rgba(255,255,255,0.8)' };
const EL: Record<string, string> = { Wood: '#3f6b38', Fire: '#b93330', Earth: '#8a5318', Metal: '#544c47', Water: '#3454b4' };
const SERIF = 'Lora, "Noto Serif SC", Georgia, serif', SANS = 'Nunito, system-ui, sans-serif', GLYPH = '"Noto Serif SC", "Songti SC", serif';
const base = () => import.meta.env.BASE_URL;

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });
}
/** Waits for the web fonts the templates use. Falls back to system fonts if they cannot load. */
export async function fontsReady() {
  try {
    await Promise.race([Promise.all(['600 64px Lora', 'italic 500 32px Lora', '400 32px Nunito', '700 32px Nunito', '600 48px "Noto Serif SC"'].map((f) => document.fonts.load(f, 'Hachi 八字'))), new Promise((r) => setTimeout(r, 2500))]);
    await document.fonts.ready;
  } catch { /* use fallbacks */ }
}
function rng(seed: number) { let s = seed; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; }
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = C.gold; ctx.shadowColor = 'rgba(253,233,184,.9)'; ctx.shadowBlur = r;
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y); ctx.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r); ctx.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y); ctx.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r); ctx.fill(); ctx.restore();
}
async function sky(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 7) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, C.skyTop); g.addColorStop(0.55, C.skyMid); g.addColorStop(0.86, C.skyLow); g.addColorStop(1, '#c9b4d6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 5; i++) { const cx = r() * w, cy = r() * h * 0.8, rad = 180 + r() * 260; const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad); cg.addColorStop(0, 'rgba(214,196,230,.22)'); cg.addColorStop(1, 'rgba(214,196,230,0)'); ctx.fillStyle = cg; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 70; i++) { ctx.globalAlpha = 0.35 + r() * 0.6; ctx.fillStyle = r() > 0.7 ? C.gold : '#fff'; ctx.beginPath(); ctx.arc(r() * w, r() * h * 0.75, 1 + r() * 1.8, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 5; i++) sparkle(ctx, 60 + r() * (w - 120), 60 + r() * h * 0.5, 10 + r() * 10, 0.85);
  const m = await loadImage(base() + 'assets/scenes/mountains.png');
  if (m) { const mh = (w / m.width) * m.height; const off = document.createElement('canvas'); off.width = w; off.height = Math.ceil(mh); const o = off.getContext('2d')!; o.imageSmoothingQuality = 'high'; o.drawImage(m, 0, 0, w, mh); const fade = o.createLinearGradient(0, 0, 0, mh); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.45, 'rgba(0,0,0,1)'); o.globalCompositeOperation = 'destination-in'; o.fillStyle = fade; o.fillRect(0, 0, w, mh); ctx.globalAlpha = 0.9; ctx.drawImage(off, 0, h - mh); ctx.globalAlpha = 1; }
}
/** Greedy word wrap. Breaks over-long words so nothing can run off the card. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = []; let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let wd = word;
    while (ctx.measureText(wd).width > maxW) { let n = wd.length; while (n > 1 && ctx.measureText(wd.slice(0, n) + '-').width > maxW) n--; if (line) { lines.push(line); line = ''; } lines.push(wd.slice(0, n) + '-'); wd = wd.slice(n); }
    const t = line ? line + ' ' + wd : wd;
    if (ctx.measureText(t).width <= maxW) line = t; else { lines.push(line); line = wd; }
  }
  if (line) lines.push(line);
  return lines;
}
/** Draws wrapped text, shrinking the font until it fits `maxLines`. Returns the y after the block. */
function block(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, o: { font: (px: number) => string; size: number; min: number; lh: number; color: string; maxLines: number; align?: CanvasTextAlign }) {
  let size = o.size, lines: string[] = [];
  for (; size >= o.min; size -= 2) { ctx.font = o.font(size); lines = wrap(ctx, text, maxW); if (lines.length <= o.maxLines) break; }
  if (lines.length > o.maxLines) { lines = lines.slice(0, o.maxLines); let last = lines[o.maxLines - 1]; while (last.length > 1 && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1); lines[o.maxLines - 1] = last.replace(/[ ,;.]+$/, '') + '…'; }
  ctx.fillStyle = o.color; ctx.textAlign = o.align ?? 'center'; ctx.textBaseline = 'top';
  const lh = Math.round(Math.max(size, o.min) * o.lh);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}
function glass(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 44) {
  ctx.save(); ctx.shadowColor = 'rgba(43,42,94,.25)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18; roundRect(ctx, x, y, w, h, r); ctx.fillStyle = C.card; ctx.fill(); ctx.restore();
  roundRect(ctx, x, y, w, h, r); ctx.strokeStyle = C.edge; ctx.lineWidth = 2; ctx.stroke();
}
async function brand(ctx: CanvasRenderingContext2D, w: number, y: number, site: string, invite?: string) {
  // a dusk scrim so the wordmark and address stay readable over the bright horizon
  const hh = ctx.canvas.height, top = Math.max(0, y - 90);
  const scrim = ctx.createLinearGradient(0, top, 0, hh); scrim.addColorStop(0, 'rgba(43,42,94,0)'); scrim.addColorStop(0.45, 'rgba(43,42,94,.72)'); scrim.addColorStop(1, 'rgba(43,42,94,.86)');
  ctx.fillStyle = scrim; ctx.fillRect(0, top, w, hh - top);
  const wm = await loadImage(base() + 'assets/scenes/wordmark.svg');
  if (wm) { const ww = 230, wh = (ww / wm.width) * wm.height; ctx.drawImage(wm, (w - ww) / 2, y, ww, wh); y += wh + 6; }
  else { ctx.font = `600 56px ${SERIF}`; ctx.fillStyle = C.ivory; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('Hachi', w / 2, y); y += 70; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  if (invite) { ctx.font = `italic 500 30px ${SERIF}`; ctx.fillStyle = C.ivory; ctx.fillText(invite, w / 2, y); y += 44; }
  ctx.font = `700 28px ${SANS}`; ctx.fillStyle = C.gold; ctx.fillText(site, w / 2, y);
}
const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; return [c, ctx] as const; };
export const siteLabel = () => (import.meta.env.VITE_SITE_LABEL as string | undefined) || (typeof location !== 'undefined' && location.host && !/^(localhost|127\.)/.test(location.host) ? location.host : 'hachihachi.xyz');

/** The Four Pillars as four small cards. Used on the share card and in the report. */
function drawPillars(ctx: CanvasRenderingContext2D, chart: ChartIn, x: number, y: number, width: number, height: number, gap = 20) {
  const keys = ['year', 'month', 'day', 'hour'] as const, bw = (width - 3 * gap) / 4, k = height / 180;
  keys.forEach((key, i) => {
    const p = chart[key], bx = x + i * (bw + gap), cx = bx + bw / 2;
    roundRect(ctx, bx, y, bw, height, 24 * k); ctx.fillStyle = key === 'day' ? '#fff6e6' : 'rgba(255,255,255,.6)'; ctx.fill(); ctx.strokeStyle = key === 'day' ? C.gold2 : C.edge; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = `700 ${Math.round(22 * k)}px ${SANS}`; ctx.fillStyle = C.inkSoft; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(key.toUpperCase(), cx, y + 18 * k);
    if (p.status === 'ok') { const pl = pillarOfGanzhi(p.ganzhi!); ctx.font = `600 ${Math.round(54 * k)}px ${GLYPH}`; ctx.fillStyle = EL[pl.stemElement]; ctx.fillText(pl.stem, cx, y + 50 * k); ctx.fillStyle = EL[pl.branchElement]; ctx.fillText(pl.branch, cx, y + 110 * k); }
    else if (p.status === 'uncertain') { ctx.font = `600 ${Math.round(34 * k)}px ${GLYPH}`; ctx.fillStyle = C.inkSoft; ctx.fillText(p.candidates![0], cx, y + 56 * k); ctx.font = `700 ${Math.round(18 * k)}px ${SANS}`; ctx.fillText('OR', cx, y + 100 * k); ctx.font = `600 ${Math.round(34 * k)}px ${GLYPH}`; ctx.fillText(p.candidates![1], cx, y + 124 * k); }
    else { ctx.font = `600 ${Math.round(54 * k)}px ${SANS}`; ctx.fillStyle = 'rgba(74,72,120,.55)'; ctx.fillText('\u2013', cx, y + 50 * k); ctx.fillText('\u2013', cx, y + 110 * k); }
  });
}

export interface PersonalityCard { petName: string | null; archetype: string; chart: ChartIn; portraitPath: string | null }
/** Free card: pet name, personality archetype, the Four Pillars chart, portrait, Hachi branding and address. No reading text. */
export async function drawPersonalityCard(d: PersonalityCard): Promise<HTMLCanvasElement> {
  await fontsReady();
  const [w, h] = SIZES.feed; const [c, ctx] = canvasOf(w, h);
  await sky(ctx, w, h, 11);
  const pad = 84, brandH = 200, portraitH = 440, pillarsH = 250;
  const img = d.portraitPath ? await loadImage(base() + d.portraitPath) : null;
  let y = 100;
  if (img) y += portraitH - 44; else y += 110;   // the paws sit on the image's bottom edge and overlap the card
  const cardH = h - y - brandH - 50;
  glass(ctx, pad, y, w - pad * 2, cardH);
  // the portrait rests on the card's top edge, with a soft contact shadow under the paws
  if (img) { const pw = portraitH; ctx.save();   // portraits are square
     ctx.fillStyle = 'rgba(43,42,94,.2)'; ctx.filter = 'blur(9px)'; ctx.beginPath(); ctx.ellipse(w / 2, y + 4, 130, 10, 0, 0, 7); ctx.fill(); ctx.restore(); ctx.drawImage(img, (w - pw) / 2, 100, pw, portraitH); }
  const inner = w - pad * 2 - 100;
  let ty = y + (img ? 62 : 50);
  if (d.petName) ty = block(ctx, d.petName, w / 2, ty, inner, { font: (px) => `600 ${px}px ${SERIF}`, size: 76, min: 36, lh: 1.15, color: C.ink, maxLines: 1 }) + 8;
  ty = block(ctx, d.archetype, w / 2, ty, inner, { font: (px) => `600 ${px}px ${SERIF}`, size: 58, min: 30, lh: 1.16, color: C.violet, maxLines: 2 }) + 6;
  ctx.font = `600 26px ${GLYPH}`; ctx.fillStyle = C.inkSoft; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const py = Math.max(ty + 54, y + cardH - pillarsH - 46);
  ctx.fillText('Four Pillars  八字命盘', w / 2, py - 44);
  drawPillars(ctx, d.chart, pad + 50, py, inner, pillarsH, 22);
  await brand(ctx, w, h - brandH - 20, siteLabel(), 'What is your pet\u2019s secret?');
  return c;
}

/** The compatibility scene (sky, chosen paw, hand) composed from its layers at full resolution. */
async function scene(paw: PawId): Promise<HTMLCanvasElement | null> {
  const [W, H] = LAYERS.canvas;
  const [bg, pw, hd, mist] = await Promise.all([loadImage(base() + 'assets/scenes/bond/background.webp'), loadImage(base() + 'assets/' + pawFile(paw)), loadImage(base() + 'assets/scenes/bond/' + LAYERS.hand.file), loadImage(base() + 'assets/scenes/bond/' + LAYERS.mist.file)]);
  if (!bg) return null;
  const [c, x] = canvasOf(W, H);
  x.drawImage(bg, 0, 0, W, H);
  if (pw) { const b = PAW[paw].box; x.drawImage(pw, b[0], b[1], b[2] - b[0], b[3] - b[1]); }
  if (mist) x.drawImage(mist, LAYERS.mist.box[0], LAYERS.mist.box[1], LAYERS.mist.box[2] - LAYERS.mist.box[0], LAYERS.mist.box[3] - LAYERS.mist.box[1]);   // cloud in front of the paw's base
  if (hd) x.drawImage(hd, LAYERS.hand.box[0], LAYERS.hand.box[1]);
  return c;
}
/** Draws the scene across the full width at y, fading its top and bottom into the sky. Returns its height. */
async function drawScene(ctx: CanvasRenderingContext2D, paw: PawId, w: number, y: number): Promise<number> {
  const sc = await scene(paw); if (!sc) return 0;
  const h = Math.round((w / sc.width) * sc.height);
  const [off, o] = canvasOf(w, h); o.drawImage(sc, 0, 0, w, h);
  const fade = o.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.16, 'rgba(0,0,0,1)'); fade.addColorStop(0.84, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  o.globalCompositeOperation = 'destination-in'; o.fillStyle = fade; o.fillRect(0, 0, w, h);
  ctx.drawImage(off, 0, y);
  return h;
}
/** Champagne-gold ring with the percentage inside. */
function drawRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, percent: number) {
  const v = Math.max(0, Math.min(100, percent));
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 26, 0, Math.PI * 2); const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r + 26); halo.addColorStop(0, 'rgba(70,79,145,.55)'); halo.addColorStop(1, 'rgba(70,79,145,0)'); ctx.fillStyle = halo; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, '#fff3d6'); g.addColorStop(0.5, C.gold2); g.addColorStop(1, C.gold);
  ctx.shadowColor = 'rgba(253,233,184,.85)'; ctx.shadowBlur = 22; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.strokeStyle = g;
  if (v > 0) { ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (v / 100) * Math.PI * 2); ctx.stroke(); }
  ctx.shadowBlur = 16; ctx.shadowColor = 'rgba(43,42,94,.5)'; ctx.fillStyle = C.gold; ctx.textBaseline = 'alphabetic';
  const num = String(v), big = Math.round(r * 0.86), small = Math.round(r * 0.4);
  ctx.font = `600 ${big}px ${SERIF}`; const nw = ctx.measureText(num).width; ctx.font = `600 ${small}px ${SERIF}`; const pw = ctx.measureText('%').width;
  const x0 = cx - (nw + pw + 4) / 2, base0 = cy + big * 0.34;
  ctx.textAlign = 'left'; ctx.font = `600 ${big}px ${SERIF}`; ctx.fillText(num, x0, base0); ctx.font = `600 ${small}px ${SERIF}`; ctx.fillText('%', x0 + nw + 4, base0);
  ctx.restore();
}

export interface CompatibilityCard { ownerName: string | null; petName: string | null; title: string; description: string; percent: number | null; paw: PawId }
/** Compatibility card, 1080 x 1350: names (optional), the hand-and-paw scene with the chosen paw, percentage, archetype and its short description. No chart, no paragraphs. */
export async function drawCompatibilityCard(d: CompatibilityCard): Promise<HTMLCanvasElement> {
  await fontsReady();
  const [w, h] = SIZES.feed; const [c, ctx] = canvasOf(w, h);
  await sky(ctx, w, h, 23);
  const pad = 84, brandH = 200;
  const artY = 120, artH = await drawScene(ctx, d.paw, w, artY);
  const names = [d.ownerName, d.petName].filter(Boolean).join(' & ');
  ctx.save(); ctx.shadowColor = 'rgba(43,42,94,.55)'; ctx.shadowBlur = 18;
  ctx.font = `700 24px ${SANS}`; ctx.fillStyle = C.gold; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('C O M P A T I B I L I T Y   R E A D I N G', w / 2, 56);
  if (names) block(ctx, names, w / 2, 100, w - 160, { font: (px) => `600 ${px}px ${SERIF}`, size: 68, min: 36, lh: 1.15, color: C.ivory, maxLines: 1 });
  ctx.restore();
  let y = artY + (artH || 420) - 40;
  if (d.percent != null) { drawRing(ctx, w / 2, y + 88, 92, d.percent); y += 88 + 92 + 46; } else y += 30;
  const cardH = h - y - brandH - 30;
  glass(ctx, pad, y, w - pad * 2, cardH);
  let ty = y + Math.max(26, (cardH - 190) / 2);
  ty = block(ctx, d.title, w / 2, ty, w - pad * 2 - 90, { font: (px) => `600 ${px}px ${SERIF}`, size: 56, min: 34, lh: 1.16, color: C.violet, maxLines: 2 }) + 16;
  block(ctx, d.description, w / 2, ty, w - pad * 2 - 110, { font: (px) => `italic 500 ${px}px ${SERIF}`, size: 34, min: 24, lh: 1.4, color: C.ink, maxLines: Math.max(1, Math.floor((y + cardH - ty - 24) / 48)) });
  await brand(ctx, w, h - brandH - 16, siteLabel());
  return c;
}

/* ---------- Full Reading: one tall image, 1080 wide, built from blocks so it can be split cleanly ---------- */
type Item =
  | { t: 'over'; text: string } | { t: 'h'; text: string; size?: number; color?: string; center?: boolean } | { t: 'p'; text: string; size?: number; color?: string; italic?: boolean; center?: boolean }
  | { t: 'meter'; label: string; value: number } | { t: 'gap'; px: number } | { t: 'pillars'; chart: ChartIn };
const FW = 1080, CARD_X = 56, CARD_W = FW - CARD_X * 2, PADX = 56, TEXT_W = CARD_W - PADX * 2;
/** Mobile browsers limit canvas area (about 16.7 million pixels on iOS). Each part stays well under that. */
export const MAX_PART_HEIGHT = 10000;
const fontOf = (i: Extract<Item, { t: 'h' | 'p' }>) => i.t === 'h' ? `600 ${i.size ?? 44}px ${SERIF}` : `${i.italic ? 'italic ' : ''}${i.italic ? 500 : 400} ${i.size ?? 31}px ${i.italic ? SERIF : SANS}`;
function layout(ctx: CanvasRenderingContext2D, items: Item[], draw: boolean, y0: number): number {
  let y = y0;
  for (const i of items) {
    if (i.t === 'gap') { y += i.px; continue; }
    if (i.t === 'over') { if (draw) { ctx.font = `700 22px ${SANS}`; ctx.fillStyle = C.inkSoft; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(i.text.toUpperCase(), CARD_X + PADX, y); } y += 40; continue; }
    if (i.t === 'meter') { if (draw) { ctx.font = `700 26px ${SANS}`; ctx.fillStyle = C.inkSoft; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(i.label, CARD_X + PADX, y); for (let k = 0; k < 5; k++) { roundRect(ctx, CARD_X + PADX + 250 + k * 70, y + 7, 58, 16, 8); ctx.fillStyle = k < i.value ? C.violet : 'rgba(75,63,143,.18)'; ctx.fill(); } } y += 46; continue; }
    if (i.t === 'pillars') { if (draw) drawPillars(ctx, i.chart, CARD_X + PADX, y, TEXT_W, 230, 22); y += 230; continue; }
    const size = i.size ?? (i.t === 'h' ? 44 : 31), lh = Math.round(size * (i.t === 'h' ? 1.22 : 1.52));
    ctx.font = fontOf(i); const lines = wrap(ctx, i.text, TEXT_W);
    if (draw) { ctx.fillStyle = i.color ?? (i.t === 'h' ? C.violet : C.ink); ctx.textBaseline = 'top'; ctx.textAlign = i.center ? 'center' : 'left'; lines.forEach((l, k) => ctx.fillText(l, i.center ? FW / 2 : CARD_X + PADX, y + k * lh)); }
    y += lines.length * lh + (i.t === 'h' ? 10 : 18);
  }
  return y - y0;
}
/** A glass card holding the given items. `lift` leaves room above the card for something to overlap its top edge. */
function cardBlock(items: Item[], lift = 0): HTMLCanvasElement {
  const [m, mctx] = canvasOf(8, 8); void m;
  const inner = layout(mctx, items, false, 0), padY = 50, h = lift + inner + padY * 2 - 30;
  const [c, ctx] = canvasOf(FW, h + 30);
  glass(ctx, CARD_X, lift, CARD_W, h - lift, 40);
  ctx.save(); roundRect(ctx, CARD_X, lift, CARD_W, h - lift, 40); ctx.strokeStyle = 'rgba(232,194,122,.55)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  layout(ctx, items, true, lift + padY);
  return c;
}
/**
 * The complete reading as one or more tall PNG-ready canvases, 1080 wide. Contains only what the server
 * returned for this reading , no buttons or other controls.
 */
export async function drawFullReading(view: ReadingView, petName: string, ownerName: string | null, paw: PawId): Promise<HTMLCanvasElement[]> {
  await fontsReady();
  const blocks: HTMLCanvasElement[] = [];
  const s = view.summary!;
  // ---- cover: the portrait resting on the first card
  const img = s.portrait?.path ? await loadImage(base() + s.portrait.path) : null;
  const pw = 500, ph = img ? Math.round((pw / img.width) * img.height) : 0, overlap = 46;
  const cover: Item[] = [{ t: 'gap', px: img ? 30 : 0 }, { t: 'h', text: petName, size: 76, color: C.ink, center: true }, { t: 'h', text: s.archetypeTitle, size: 50, center: true }, { t: 'gap', px: 18 },
    { t: 'p', text: 'Four Pillars  八字命盘', size: 26, color: C.inkSoft, center: true }, { t: 'pillars', chart: view.chart! }];
  const cv = cardBlock(cover, img ? ph - overlap : 0);
  if (img) { const x = cv.getContext('2d')!; x.save(); x.fillStyle = 'rgba(43,42,94,.22)'; x.filter = 'blur(10px)'; x.beginPath(); x.ellipse(FW / 2, ph - overlap + 4, 150, 12, 0, 0, 7); x.fill(); x.restore(); x.drawImage(img, (FW - pw) / 2, 0, pw, ph); }
  blocks.push(cv);
  // ---- pillar readings
  for (const k of ['year', 'month', 'day', 'hour'] as const) {
    const p = view.pillars?.[k];
    if (!p || p.status === 'unavailable') continue;
    const entries = p.entry ? [p.entry] : p.candidates ?? [];
    if (!entries.length) continue; // nothing to show for this pillar
    const items: Item[] = [{ t: 'over', text: `${k} pillar` }, { t: 'h', text: p.title, size: 44 }];
    entries.forEach((e, i) => {
      if (entries.length > 1) items.push({ t: 'p', text: `${i === 0 ? 'If born earlier' : 'If born later'} (${e.ganzhi})`, size: 26, color: C.inkSoft, italic: true });
      if (e.archetypeTitle) items.push({ t: 'h', text: e.archetypeTitle, size: 34, color: C.ink });
      items.push({ t: 'p', text: e.interpretation ?? e.text ?? '' });
      if (k === 'day' && e.mischief != null) items.push({ t: 'meter', label: 'Mischief', value: e.mischief }, { t: 'meter', label: 'Attachment', value: e.attachment! });
    });
    blocks.push(cardBlock(items));
  }
  // ---- compatibility
  const comp = view.compatibility;
  if (comp) {
    const [m, mctx] = canvasOf(8, 8); void m; mctx.font = `600 64px ${SERIF}`;
    const names = ownerName ? `${ownerName} & ${petName}` : petName;
    const sc = await scene(paw), artH = sc ? Math.round((FW / sc.width) * sc.height) : 0;
    const head = 150, ring = comp.percent != null ? 250 : 20;
    const [c, ctx] = canvasOf(FW, head + artH - 60 + ring);
    ctx.save(); ctx.shadowColor = 'rgba(43,42,94,.5)'; ctx.shadowBlur = 16; ctx.font = `700 24px ${SANS}`; ctx.fillStyle = C.gold; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('C O M P A T I B I L I T Y   R E A D I N G', FW / 2, 24);
    block(ctx, names, FW / 2, 66, FW - 160, { font: (px) => `600 ${px}px ${SERIF}`, size: 64, min: 36, lh: 1.15, color: C.ivory, maxLines: 1 }); ctx.restore();
    await drawScene(ctx, paw, FW, head - 40);
    if (comp.percent != null) drawRing(ctx, FW / 2, head + artH - 100 + 124, 90, comp.percent);
    blocks.push(c);
    blocks.push(cardBlock([{ t: 'p', text: 'YOUR RELATIONSHIP ARCHETYPE', size: 22, color: C.inkSoft, center: true }, { t: 'h', text: comp.archetypeTitle, size: 52, center: true }, { t: 'p', text: comp.tagline, size: 32, italic: true, center: true }]));
    if (comp.sections) for (const [key, title] of [['howPetSeesYou', `How ${petName} Sees You`], ['whereYouMayClash', 'Where You May Clash'], ['relationshipAdvice', 'Relationship Advice']] as const)
      blocks.push(cardBlock([{ t: 'h', text: title, size: 40, color: C.ink }, { t: 'p', text: fillName(comp.sections[key], petName, comp.placeholderToken) }]));
  }
  // ---- closing: disclaimer and branding
  {
    const [c, ctx] = canvasOf(FW, 330);
    ctx.font = `400 23px ${SANS}`; ctx.fillStyle = C.ivory; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    wrap(ctx, 'Hachi readings are symbolic and for entertainment. They are not evidence of your pet’s actual ancestry, breed, behavior, health or future.', FW - 200).forEach((l, i) => ctx.fillText(l, FW / 2, 6 + i * 34));
    const wm = await loadImage(base() + 'assets/scenes/wordmark.svg');
    if (wm) { const ww = 250, wh = (ww / wm.width) * wm.height; ctx.drawImage(wm, (FW - ww) / 2, 110, ww, wh); }
    ctx.font = `700 28px ${SANS}`; ctx.fillStyle = C.gold; ctx.fillText(siteLabel(), FW / 2, 250);
    blocks.push(c);
  }
  // ---- stack the blocks into as few images as the size limit allows; never cut through a card
  const TOP = 90, GAP = 34, BOTTOM = 70;
  const parts: HTMLCanvasElement[][] = [[]]; let used = TOP + BOTTOM;
  for (const b of blocks) { if (parts[parts.length - 1].length && used + b.height + GAP > MAX_PART_HEIGHT) { parts.push([]); used = TOP + BOTTOM; } parts[parts.length - 1].push(b); used += b.height + GAP; }
  const out: HTMLCanvasElement[] = [];
  for (const [n, group] of parts.entries()) {
    const h = TOP + BOTTOM + group.reduce((a, b) => a + b.height + GAP, 0) - GAP;
    const [c, ctx] = canvasOf(FW, h);
    await sky(ctx, FW, h, 31 + n);
    if (n === parts.length - 1) { const sc = ctx.createLinearGradient(0, h - 520, 0, h); sc.addColorStop(0, 'rgba(43,42,94,0)'); sc.addColorStop(0.5, 'rgba(43,42,94,.74)'); sc.addColorStop(1, 'rgba(43,42,94,.88)'); ctx.fillStyle = sc; ctx.fillRect(0, h - 520, FW, 520); }
    ctx.font = `700 22px ${SANS}`; ctx.fillStyle = C.gold; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(parts.length > 1 ? `HACHI  ·  FULL READING  ·  PART ${n + 1} OF ${parts.length}` : 'HACHI  ·  FULL READING', FW / 2, 36);
    let y = TOP; for (const b of group) { ctx.drawImage(b, 0, y); y += b.height + GAP; }
    out.push(c);
  }
  return out;
}

export const toBlob = (c: HTMLCanvasElement, type = 'image/png', q?: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('export failed'))), type, q));
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
/** True only when this browser can hand an image file to the native share sheet. */
export function canShareFile(file: File) { try { return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }); } catch { return false; } }
export const fileSafe = (s: string) => s.normalize('NFKD').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'hachi';

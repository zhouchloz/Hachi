"""Cuts the 60 breed portraits out of the six supplied sheets and writes public/assets/breeds/<species>s/<id>.webp.

design/source/sheets/dogs-1..3.png, cats-1..3.png: ten portraits each, two rows of five, a label under every portrait.

Each portrait is about 300 px wide on its sheet. The cream paper, lavender clouds, stars, flowers, labels and paw icons
are removed (edge-guided watershed, then the cloud wash and the white rim are peeled from the outline), the portrait is
enlarged four times and placed, without stretching, on a 1024 x 1024 transparent canvas with its paws on the bottom
edge. Two files are written for each: a lossless WebP master in design/source/portraits-lossless/ (not deployed) and the
quality-94 WebP, with lossless transparency, that the site serves from public/assets/breeds/. Nothing here runs in the app.
SR_MODEL=<path> picks the enlarger: LapSRN_x4.pb (https://github.com/fannymonori/TF-LapSRN, a few seconds a portrait, the
one used for the committed files) or EDSR_x4.pb (https://github.com/Saafke/EDSR_Tensorflow, about two minutes a
portrait on two cores). Without it the script falls back to Lanczos. SR_CACHE=<dir> keeps enlargements between runs.
Needs: opencv-contrib-python-headless, scipy, scikit-image, pillow. Run: python3 scripts/build-portraits.py [--contact out.png] [--only id,id]
"""
import cv2, numpy as np, os, sys, json
from scipy import ndimage as ndi
from skimage.segmentation import watershed
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
SHEETS = [
    ('dog', 'dogs-1', ['shiba-inu', 'basset-hound', 'golden-retriever', 'cavalier-king-charles-spaniel', 'bernese-mountain-dog', 'poodle', 'german-shepherd', 'whippet', 'border-collie', 'italian-greyhound']),
    ('dog', 'dogs-2', ['akita', 'great-pyrenees', 'labrador-retriever', 'saint-bernard', 'rhodesian-ridgeback', 'cocker-spaniel', 'belgian-malinois', 'afghan-hound', 'australian-shepherd', 'saluki']),
    ('dog', 'dogs-3', ['shetland-sheepdog', 'newfoundland', 'siberian-husky', 'standard-poodle', 'rottweiler', 'vizsla', 'samoyed', 'belgian-tervuren', 'doberman', 'bichon-frise']),
    ('cat', 'cats-1', ['russian-blue', 'british-shorthair', 'abyssinian', 'ragdoll', 'maine-coon', 'siamese', 'egyptian-mau', 'persian', 'bengal', 'birman']),
    ('cat', 'cats-2', ['norwegian-forest-cat', 'ragamuffin', 'oriental-shorthair', 'chartreux', 'siberian', 'turkish-angora', 'ocicat', 'himalayan', 'cornish-rex', 'balinese']),
    ('cat', 'cats-3', ['nebelung', 'american-shorthair', 'savannah', 'japanese-bobtail', 'kurilian-bobtail', 'somali', 'burmese', 'tonkinese', 'bombay', 'scottish-fold']),
]
# The two bands of sheet rows that hold portraits: from the top (or the title line) to just above the first row of labels,
# and from just under those labels to just above the second row of labels.
ROWS = {'dogs-1': [(0, 417), (512, 884)], 'dogs-2': [(0, 367), (432, 776)], 'dogs-3': [(0, 357), (423, 782)],
        'cats-1': [(75, 426), (496, 811)], 'cats-2': [(0, 356), (419, 773)], 'cats-3': [(0, 362), (429, 785)]}
# Four portraits need a hint: ellipses (sheet pixels: centre x, centre y, radius x, radius y) that are certainly animal and
# are never peeled. The outline itself is still found from the painting.
#  - Bichon Frise: paper-white on paper, with an outline too faint in places for the edge search to hold.
#  - Russian Blue and British Shorthair: pale lavender-grey highlights the same colour as the cloud wash behind them.
#  - Oriental Shorthair: the lower chest, between the neck and the paws, is the same.
HINTS = {'dogs-3': [(1578, 583, 112, 106), (1580, 715, 120, 40)],
         'cats-1': [(215, 262, 100, 80), (215, 355, 105, 45), (565, 278, 128, 105), (565, 375, 140, 40)],
         'cats-2': [(895, 305, 95, 32)]}
# The opposite hint: ellipses that are certainly background.
#  - Saluki: cloud shows through a gap between the hanging ear feathering and the neck.
#  - British Shorthair: a flake of pale wash beside the left ear.
BG_HINTS = {'dogs-2': [(1485, 694, 12, 22)], 'cats-1': [(398, 233, 24, 15)]}
# Breeds painted with no white or cream anywhere on the coat.
NO_WHITE = {'newfoundland', 'rottweiler', 'vizsla', 'rhodesian-ridgeback', 'doberman', 'belgian-malinois', 'burmese', 'bombay', 'oriental-shorthair'}
WEB_QUALITY = 94   # lossy colour, lossless transparency
C = 1024
T = int(os.environ.get('THUMB', '200'))

def small_holes(m, limit=80):
    """Fills pinholes only. A larger hole is background seen through the coat (between an ear and the neck, say)."""
    holes, n = ndi.label(ndi.binary_fill_holes(m) & ~m)
    if not n: return m
    area = ndi.sum(np.ones(m.shape), holes, range(1, n + 1)); return m | np.isin(holes, 1 + np.where(area < limit)[0])

def segment(sheet, names):
    im = cv2.imread(f'{D}design/source/sheets/{sheet}.png'); H, W = im.shape[:2]; f = im.astype(np.float32); B, G, R = f[..., 0], f[..., 1], f[..., 2]
    lum = R + G + B
    # cream paper: bright and warm. Its exact shade drifts across the sheet, so it is read locally.
    paperish = (lum > 690) & (R >= B - 2) & (R - B < 34)
    w = cv2.GaussianBlur(paperish.astype(np.float32), (0, 0), 40) + 1e-3
    paper = np.dstack([cv2.GaussianBlur(f[..., c] * paperish, (0, 0), 40) / w for c in range(3)])
    is_paper = np.abs(f - paper).max(2) < 13
    # lavender cloud: bright, blue no weaker than red, and well short of green. No coat on these sheets is that colour.
    is_cloud = (B - G >= 12) & (R - G >= 6) & (B >= R - 12) & (lum > 585)
    bg_like = is_paper | is_cloud
    deep_cloud = (B - G >= 28) & (B >= R) & (lum > 585)
    # cloud, down to its palest wash. Most sheets use a pink-lilac wash; cats-1 uses a bluer one, and its two grey cats
    # carry pink-grey highlights that the wider pink range would take for cloud.
    if sheet == 'cats-1': cloudish = is_cloud | ((B - G >= 7) & (R - G >= 4) & (R - G <= 32) & (B >= R - 26) & (lum > 600))
    else: cloudish = is_cloud | ((B - G >= 3) & (R - G >= 4) & (R - G <= 50) & (B >= R - 36) & (lum > 600))
    rows = ROWS[sheet]
    # Edge strength: the painted outline of every animal, pale ones included, is the strongest edge around it.
    sm = cv2.GaussianBlur(f, (0, 0), 1.0); grad = np.zeros((H, W), np.float32)
    for c in range(3): grad = np.maximum(grad, np.hypot(cv2.Sobel(sm[..., c], cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(sm[..., c], cv2.CV_32F, 0, 1, ksize=3)) / 4)
    flat = bg_like & (grad < 6.5)
    solid = ndi.binary_opening(~bg_like, structure=np.ones((5, 5)))    # clearly not paper and not cloud
    out = []
    for r, (y0, y1) in enumerate(rows):
        band = np.zeros((H, W), bool); band[y0:y1] = True
        seed = np.zeros((H, W), bool); seed[y0:y0 + 2] = True; seed[y1 - 2:y1] = True; seed[y0:y1, :2] = True; seed[y0:y1, -2:] = True
        # sure background: flat paper or cloud reached from the edge of the row without crossing any edge
        sure_bg = ndi.binary_propagation(seed & flat, mask=ndi.binary_opening(flat, structure=np.ones((3, 3))) & band) | (seed & band)
        markers = np.zeros((H, W), np.int32); markers[sure_bg] = 1; markers[solid & band & ~sure_bg] = 2
        keep = np.zeros((H, W), np.uint8)
        for cx, cy, rx, ry in HINTS.get(sheet, []):
            if y0 <= cy < y1: cv2.ellipse(markers, (cx, cy), (rx, ry), 0, 0, 360, 2, -1); cv2.ellipse(keep, (cx, cy), (rx, ry), 0, 0, 360, 1, -1)
        keep = keep.astype(bool); drop = np.zeros((H, W), np.uint8)
        for cx, cy, rx, ry in BG_HINTS.get(sheet, []):
            if y0 <= cy < y1: cv2.ellipse(drop, (cx, cy), (rx, ry), 0, 0, 360, 1, -1)
        drop = drop.astype(bool)
        # everything else goes to whichever side reaches it across the weaker edge: pale coats fill from the face outwards
        # before the background can cross the outline
        ws = watershed(grad, markers, mask=band)
        fg = ws == 2
        fg = ndi.binary_opening(fg, structure=np.ones((3, 3)))
        body = ndi.binary_opening(fg, structure=np.ones((15, 15)))
        prof = body.sum(0).astype(np.float32); cw = W / 5; cuts = [0]
        for k in range(1, 5): lo, hi = int(cw * k - cw * 0.22), int(cw * k + cw * 0.22); cuts.append(lo + int(np.argmin(prof[lo:hi])))
        cuts.append(W)
        for k in range(5):
            cell = np.zeros((H, W), bool); cell[y0:y1, cuts[k]:cuts[k + 1]] = True
            lb, n = ndi.label(body & cell); assert n, f'{sheet}: nothing in row {r} column {k}'
            core = lb == 1 + int(np.argmax(ndi.sum(body & cell, lb, range(1, n + 1))))
            m = small_holes(fg & cell)
            lb2, n2 = ndi.label(m); m = lb2 == 1 + int(np.argmax(ndi.sum(core, lb2, range(1, n2 + 1))))
            # the sheets draw a paper-white rim round many portraits: peel it (at most 4 px), then keep the main piece
            # a wash of cloud can be left hanging on the outline: peel it from the outside, never across the outline itself
            rim = is_paper & (lum > 700)
            for _ in range(4): m &= ~(rim & ndi.binary_dilation(~m))
            for _ in range(5):   # wash and white rim alternate at the edge: peel the wash, then the rim only where wash came off
                wash = ndi.binary_opening(m & cloudish, structure=np.ones((2, 2)))
                gone = ndi.binary_dilation(ndi.binary_propagation(wash & ndi.binary_dilation(~m, iterations=3), mask=wash), iterations=1) & m
                if not gone.any(): break
                m &= ~gone; near = ndi.binary_dilation(gone, iterations=6)
                for _ in range(4): m &= ~(rim & near & ndi.binary_dilation(~m))
            # cloud seen through the coat (behind a hanging ear): saturated lavender, which no coat here is
            pk, npk = ndi.label(ndi.binary_opening(m & deep_cloud, structure=np.ones((3, 3))))
            if npk: m &= ~ndi.binary_dilation(np.isin(pk, 1 + np.where(ndi.sum(np.ones((H, W)), pk, range(1, npk + 1)) > 120)[0]), iterations=2)
            if names[r * 5 + k] in NO_WHITE:   # nothing on this animal is near-white, so near-white at its edge is leftover wash
                pale = ndi.binary_opening(m & (lum > 675) & (f.max(2) - f.min(2) < 45), structure=np.ones((2, 2)))
                m &= ~ndi.binary_dilation(ndi.binary_propagation(pale & ndi.binary_dilation(~m, iterations=3), mask=pale), iterations=1)
            # thin flakes of pale paper or wash that still hang off the outline
            m &= ~((is_paper | cloudish) & (lum > 690) & ~ndi.binary_dilation(ndi.binary_opening(m, structure=np.ones((7, 7))), iterations=3))
            m = ndi.binary_opening(m, structure=np.ones((3, 3))); lb2, n2 = ndi.label(m); m = small_holes(lb2 == 1 + int(np.argmax(ndi.sum(core, lb2, range(1, n2 + 1)))))
            m |= keep & cell   # hinted areas are never peeled
            m &= ~ndi.binary_dilation(ndi.binary_propagation(drop & m, mask=m & (drop | cloudish)), iterations=1)   # the hinted spot and the wash joined to it
            lb2, n2 = ndi.label(m); m = lb2 == 1 + int(np.argmax(ndi.sum(core, lb2, range(1, n2 + 1))))
            sl = ndi.find_objects(m.astype(int))[0]
            clipped = bool(m[:, min(cuts[k] + 1, W - 1)].any() and k > 0 or m[:, max(cuts[k + 1] - 2, 0)].any() and k < 4 or m[y0 + 1].any())
            out.append((r * 5 + k, im, m, sl, clipped))
    return out

def cutout(name, im, m, sl, sr):
    pad = 12; H, W = m.shape
    y0, y1, x0, x1 = max(sl[0].start - pad, 0), min(sl[0].stop + pad, H), max(sl[1].start - pad, 0), min(sl[1].stop + pad, W)
    mm = m[y0:y1, x0:x1]; rgb = im[y0:y1, x0:x1].copy()
    # outside the matte, repeat the nearest coat colour, so enlarging never pulls paper or cloud into the edge
    idx = ndi.distance_transform_edt(~mm, return_distances=False, return_indices=True); rgb = rgb[idx[0], idx[1]]
    key = os.environ.get('SR_CACHE') and os.path.join(os.environ['SR_CACHE'], f'{name}-{y0}-{y1}-{x0}-{x1}-{int(mm.sum())}.npy')
    if key and os.path.exists(key): big = np.load(key)
    else:
        big = sr(rgb)
        if key: np.save(key, big)
    S = big.shape[0] / rgb.shape[0]
    A = cv2.resize(mm.astype(np.float32), (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC)
    A = np.clip((cv2.GaussianBlur(A, (0, 0), 1.4 * S / 4 + 0.6) - 0.25) / 0.5, 0, 1)   # smooth outline, no stair-steps
    rgba = np.dstack([big[..., ::-1], (A * 255).astype(np.uint8)])
    ys, xs = np.where(A > 0.04); return Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA'), S

def place(img):
    w, h = img.size; s = min(C * 0.94 / w, C * 0.95 / h); nw, nh = round(w * s), round(h * s)
    img = img.resize((nw, nh), Image.LANCZOS); canvas = Image.new('RGBA', (C, C), (0, 0, 0, 0)); canvas.alpha_composite(img, ((C - nw) // 2, C - nh)); return canvas, s

def main():
    model = os.environ.get('SR_MODEL'); only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    if model and os.path.exists(model):
        kind = 'edsr' if 'edsr' in os.path.basename(model).lower() else 'lapsrn'
        net = cv2.dnn_superres.DnnSuperResImpl_create(); net.readModel(model); net.setModel(kind, 4); sr = net.upsample; how = {'edsr': 'EDSR', 'lapsrn': 'LapSRN'}[kind] + ' x4 super-resolution'
    else:
        sr = lambda x: cv2.resize(x, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4); how = 'Lanczos x4 (no SR_MODEL given)'
    sp = sys.argv[sys.argv.index('--species') + 1] if '--species' in sys.argv else None
    report = []; thumbs = []; quick = '--quick' in sys.argv
    if quick: sr = lambda x: x; how = 'quick matte check, nothing written'
    for species, sheet, names in SHEETS:
        for i, im, m, sl, clipped in segment(sheet, names):
            name = names[i]
            if only and name not in only or sp and species != sp: continue
            cut, S = cutout(name, im, m, sl, sr); canvas, s2 = place(cut)
            thumbs.append(canvas.resize((T, T), Image.LANCZOS))
            if not quick:
                os.makedirs(f'{D}design/source/portraits-lossless/{species}s', exist_ok=True)
                canvas.save(f'{D}design/source/portraits-lossless/{species}s/{name}.webp', lossless=True, quality=90, method=4, exact=False)    # master, kept for editing
                canvas.save(f'{D}public/assets/breeds/{species}s/{name}.webp', quality=WEB_QUALITY, alpha_quality=100, method=6, exact=False)  # what the site serves
            report.append({'species': species, 'id': name, 'sheet': sheet + '.png', 'sourcePx': [sl[1].stop - sl[1].start, sl[0].stop - sl[0].start], 'enlargedTimes': round(S * s2, 2)})
    if not only and not quick and not sp: json.dump({'method': how, 'canvas': [C, C], 'format': 'lossless WebP', 'portraits': report}, open(D + 'design/source/portraits-report.json', 'w'), indent=1)
    if sp and not quick: json.dump(report, open(f'/tmp/portraits-{sp}.json', 'w'))
    print(how, len(report), 'portraits')
    if '--contact' in sys.argv:
        cols = 10 if len(report) > 12 else 4; t = T; rowsn = -(-len(report) // cols)
        sheet = Image.new('RGB', (cols * t, rowsn * t), (92, 96, 171))
        for i, p in enumerate(report):
            sheet.paste(thumbs[i], ((i % cols) * t, (i // cols) * t), thumbs[i])
        sheet.save(sys.argv[sys.argv.index('--contact') + 1])
main()

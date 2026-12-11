"""Builds the layered compatibility scene from design/source/compatibility-touch.png.

Output (public/assets/scenes/bond/): background.webp (title, hand and paw removed) and hand.webp from
design/source/compatibility-touch.png, and twelve paw-<id>.webp cut from design/source/paw-library.png at their
original pixel size (never enlarged here), plus src/bond/layers.json with every layer's position on the scene.
Needs: opencv-python-headless, scipy, pillow. Masks (design/source/*-mask.npy) were made once with a seeded GrabCut.
Run: python3 scripts/build-bond-art.py
"""
import cv2, numpy as np, os, json
from scipy import ndimage as ndi
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
im = cv2.imread(D + 'design/source/compatibility-touch.png'); H, W = im.shape[:2]
paw = np.load(D + 'design/source/paw-mask.npy'); hand = np.load(D + 'design/source/hand-mask.npy')
TOP, BOT = 0, 848  # the glass card drawn in the reference starts below this row
b, g, r = [im[..., i].astype(int) for i in range(3)]
text = np.zeros((H, W), bool); reg = np.zeros((H, W), bool); reg[0:200, 390:1140] = True
text |= reg & (((r > 205) & (g > 195) & (b > 185)) | ((r > 215) & (g > 165) & (r - b > 40)))
text = ndi.binary_dilation(text, iterations=6)
holes = ndi.binary_dilation(paw | hand, iterations=7) | text
# Behind the paw and the hand, paint mist: each missing pixel takes a wide weighted average of the sky and cloud around the
# hole, so the fill is one soft wash with no bands or blocks, then a faint paper grain so it does not look airbrushed.
# (The paws now fade out at the base, so this area shows through them.)
valid = (~holes).astype(np.float32); imf = im.astype(np.float32); fill = np.zeros_like(imf); have = np.zeros((H, W), np.float32)
for sig in (28, 60, 130):
    wsum = cv2.GaussianBlur(valid, (0, 0), sig); est = np.dstack([cv2.GaussianBlur(imf[..., c] * valid, (0, 0), sig) for c in range(3)]) / (wsum[..., None] + 1e-6)
    take = np.clip(wsum / 0.2, 0, 1) * (1 - have); fill += est * take[..., None]; have += take
fill = cv2.GaussianBlur(fill / np.maximum(have, 1e-6)[..., None], (0, 0), 10)
grain = cv2.GaussianBlur(np.random.default_rng(3).standard_normal((H, W)).astype(np.float32), (0, 0), 0.8) * 2.2
wgt = np.maximum(cv2.GaussianBlur(ndi.binary_dilation(holes, iterations=12).astype(np.float32), (0, 0), 6), holes)[..., None]   # fully the fill inside every hole, feathered outside it
bg = np.clip(imf * (1 - wgt) + (fill + grain[..., None]) * wgt, 0, 255).astype(np.uint8)
out = D + 'public/assets/scenes/bond/'; os.makedirs(out, exist_ok=True); os.makedirs(D + 'src/bond', exist_ok=True)
Image.fromarray(cv2.cvtColor(bg[TOP:BOT], cv2.COLOR_BGR2RGB)).save(out + 'background.webp', quality=93, method=6)

def layer(mask, rgb=None):
    a = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.1); a[BOT:] = 0
    ys, xs = np.where(a > 0.01); box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    src = cv2.cvtColor(im, cv2.COLOR_BGR2RGB) if rgb is None else rgb
    return Image.fromarray(np.dstack([src, (a * 255).astype(np.uint8)])[box[1]:box[3], box[0]:box[2]], 'RGBA'), box

himg, hbox = layer(hand); himg.save(out + 'hand.webp', quality=95, method=6, exact=True)

# ---- the twelve paws from the paw library sheet, at native resolution
sheet = cv2.imread(D + 'design/source/paw-library.png'); SH, SW = sheet.shape[:2]
sf = sheet.astype(np.float32); sb, sg, sr = sf[..., 0], sf[..., 1], sf[..., 2]
syy, sxx = np.mgrid[0:SH, 0:SW].astype(np.float32)
skyish = (sb > sr + 45) & (sr + sg + sb < 470) & (syy < 600)
X = np.stack([np.ones_like(sxx), sxx / SW, syy / SH, (sxx / SW) ** 2, (syy / SH) ** 2, (sxx / SW) * (syy / SH)], -1)
sky = np.zeros_like(sf)
for c in range(3):
    coef, *_ = np.linalg.lstsq(X[skyish], sf[..., c][skyish], rcond=None); sky[..., c] = X @ coef
dist = np.sqrt(((sf - sky) ** 2).sum(2))
soft = np.clip((dist - 16) / 38, 0, 1)
ROWS = {'dog': (62, 272, ['golden', 'cream', 'black', 'chocolate', 'silver', 'multicolored'], ['Golden', 'Cream / White', 'Black', 'Chocolate', 'Silver / Grey', 'Multicolored']),
        'cat': (368, 560, ['golden-tabby', 'cream', 'black', 'silver', 'brown-tabby', 'calico'], ['Golden Tabby', 'Cream / White', 'Black', 'Silver / Grey', 'Brown Tabby', 'Calico'])}
COLS = [(12, 276), (276, 522), (522, 772), (772, 1018), (1018, 1262), (1262, 1524)]
SCALE = 1.9            # scene units per sheet pixel: on a 390 px wide phone the paw is drawn at about 2 image pixels per CSS pixel
FADE = (0.10, 0.44)     # where the base fade starts and ends, as a share of the way from the base to the toes
TIP = (704, 396)       # where the top-right corner of every paw's box sits on the 1560 x 848 scene, next to the fingertips
meta = {'canvas': [W, BOT - TOP], 'hand': {'file': 'hand.webp', 'box': hbox}, 'paws': {}}
for old in os.listdir(out):
    if old.startswith('paw-'): os.remove(out + old)
for species, (y0, y1, ids, labels) in ROWS.items():
    for (x0, x1), pid, label in zip(COLS, ids, labels):
        a = soft[y0:y1, x0:x1].copy()
        lab, n = ndi.label(a > 0.5); sizes = ndi.sum(a > 0.5, lab, range(1, n + 1)); core = ndi.binary_fill_holes(lab == 1 + int(np.argmax(sizes)))
        near = cv2.GaussianBlur(ndi.binary_dilation(core, iterations=14).astype(np.float32), (0, 0), 5)
        a = np.clip(np.maximum(a * np.clip(near * 1.2, 0, 1), cv2.GaussianBlur(core.astype(np.float32), (0, 0), 0.8)), 0, 1)
        ch, cw = a.shape; ry, rx = np.mgrid[0:ch, 0:cw]; a *= np.clip(np.minimum(np.minimum(rx, cw - 1 - rx), np.minimum(ry, ch - 1 - ry)) / 12.0, 0, 1)  # no cut edge where a halo meets its cell border
        A = a[..., None]; cell = sf[y0:y1, x0:x1]; bgc = sky[y0:y1, x0:x1]
        col = np.clip(np.where(A > 0.15, (cell - (1 - A) * bgc) / np.maximum(A, 0.15), cell), 0, 255)   # take the sky tint out of soft edges
        ys, xs = np.where(a > 0.03); bx = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        # The forearm is cut off where the painting ends. Dissolve that end into the scene: an alpha ramp along the limb, from
        # nothing at the lower-left base to full strength well before the pads, with a slow wobble so the edge reads as mist
        # and not as a straight gradient. Only transparency changes; fur, pads and colours above the ramp are untouched.
        t = 0.62 * (rx - bx[0]) / (bx[2] - bx[0]) + 0.38 * (bx[3] - ry) / (bx[3] - bx[1])
        rng = np.random.default_rng(7); wob = cv2.GaussianBlur(rng.standard_normal(a.shape).astype(np.float32), (0, 0), 9); wob *= 0.045 / (wob.std() + 1e-6)
        k = np.clip((t + wob - FADE[0]) / (FADE[1] - FADE[0]), 0, 1); a = a * (k * k * (3 - 2 * k))
        rgba = np.dstack([col[..., ::-1], a * 255]).astype(np.uint8)[bx[1]:bx[3], bx[0]:bx[2]]
        name = f'paw-{species}-{pid}.webp'; Image.fromarray(rgba, 'RGBA').save(out + name, quality=97, method=6, exact=True)
        w, h = (bx[2] - bx[0]) * SCALE, (bx[3] - bx[1]) * SCALE
        meta['paws'][f'{species}-{pid}'] = {'species': species, 'label': label, 'file': name, 'px': [int(bx[2] - bx[0]), int(bx[3] - bx[1])],
                                           'box': [round(TIP[0] - w), TIP[1], TIP[0], round(TIP[1] + h)]}
json.dump(meta, open(D + 'src/bond/layers.json', 'w'), indent=1)
print('built', len(meta['paws']), 'paws:', {k: v['px'] for k, v in meta['paws'].items()})

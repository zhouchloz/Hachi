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
FADE = (0.16, 0.50)     # where the base dissolve starts and ends, as a share of the way from the base to the toes
MIST_BGR = (236, 196, 208)   # the lavender of the scene's lit clouds (blue, green, red)
# scale, x, y (inside the mist box), mirrored, opacity
MIST_STAMPS = [(1.7, 120, 85, False, 1.0), (1.35, 400, 175, True, 0.95), (1.5, -70, 150, True, 0.9), (1.2, 300, 120, False, 0.8)]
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
        # The forearm is cut off where the painting ends. Let that end dissolve the way wet watercolour does: the fur thins out
        # along the limb behind an edge broken up at three scales (tufts, wisps, large lobes), never a straight line, and the
        # fur that remains there is washed towards the lavender of the mist. Pads and toes lie beyond the fade and are untouched.
        t = 0.62 * (rx - bx[0]) / (bx[2] - bx[0]) + 0.38 * (bx[3] - ry) / (bx[3] - bx[1])
        rng = np.random.default_rng(11 + len(meta['paws']))
        def cloud(sig, amp):
            n = cv2.GaussianBlur(rng.standard_normal(a.shape).astype(np.float32), (0, 0), sig); return n * (amp / (n.std() + 1e-6))
        edge = t + cloud(22, 0.085) + cloud(7, 0.05) + cloud(2.2, 0.03)
        k = np.clip((edge - FADE[0]) / (FADE[1] - FADE[0]), 0, 1); k = k * k * (3 - 2 * k)
        a = a * k
        wash = np.clip((0.62 - t) / 0.42, 0, 1)[..., None] * 0.6                      # how far the colour leans to mist, strongest at the base
        col = col * (1 - wash) + np.array(MIST_BGR, np.float32) * wash
        rgba = np.dstack([col[..., ::-1], a * 255]).astype(np.uint8)[bx[1]:bx[3], bx[0]:bx[2]]
        name = f'paw-{species}-{pid}.webp'; Image.fromarray(rgba, 'RGBA').save(out + name, quality=97, method=6, exact=True)
        w, h = (bx[2] - bx[0]) * SCALE, (bx[3] - bx[1]) * SCALE
        meta['paws'][f'{species}-{pid}'] = {'species': species, 'label': label, 'file': name, 'px': [int(bx[2] - bx[0]), int(bx[3] - bx[1])],
                                           'box': [round(TIP[0] - w), TIP[1], TIP[0], round(TIP[1] + h)]}
# ---- foreground mist: the scene's own painted cloud (upper left of the artwork), lifted off its sky and set in front of the
# base of the paw, so the limb comes out of a cloud. Three overlapping copies make one bank with an uneven top.
cy0, cy1, cx0, cx1 = 300, 505, 0, 232   # the cloud only: the sparkle to its upper right stays out
crop = im[cy0:cy1, cx0:cx1]; q = crop.astype(int)
stars = ndi.binary_dilation((q[..., 2] > 232) & (q[..., 1] > 205) & (q[..., 2] - q[..., 0] > 6), iterations=5)   # gold sparkles sit on the cloud: paint them out
src = cv2.inpaint(crop, stars.astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA).astype(np.float32); src = cv2.GaussianBlur(src, (0, 0), 0.6); cb, cg, cr = src[..., 0], src[..., 1], src[..., 2]
lit = np.clip((cr - cb + 64) / 34, 0, 1) * np.clip((cr + cg + cb - 470) / 60, 0, 1)   # cloud is pinker and lighter than the sky behind it
hh, ww = lit.shape; yy, xx = np.mgrid[0:hh, 0:ww]
lit *= np.clip(np.minimum(np.minimum(xx, ww - 1 - xx), np.minimum(yy, hh - 1 - yy)) / 26.0, 0, 1)
lit *= np.clip((ww - 1 - xx) / 60.0, 0, 1) * (src.min(2) < 236)        # extra fade towards the sparkle's glow, and no near-white glare
lit = cv2.GaussianBlur(lit, (0, 0), 1.2)
puff = np.dstack([src[..., ::-1], lit * 255]).astype(np.uint8)
MX0, MY0, MX1, MY1 = 0, 500, 720, 848
bank = Image.new('RGBA', (MX1 - MX0, MY1 - MY0), (0, 0, 0, 0))
def stamp(scale, x, y, flip, opacity):
    pimg = Image.fromarray(puff, 'RGBA'); pimg = pimg.transpose(Image.FLIP_LEFT_RIGHT) if flip else pimg
    pimg = pimg.resize((round(ww * scale), round(hh * scale)), Image.LANCZOS)
    al = np.array(pimg); al[..., 3] = (al[..., 3] * opacity).astype(np.uint8); bank.alpha_composite(Image.fromarray(al, 'RGBA'), (x, y))
for args in MIST_STAMPS: stamp(*args)
ba = np.array(bank).astype(np.float32); by, bxx = np.mgrid[0:bank.size[1], 0:bank.size[0]]
ba[..., 3] *= np.clip((bank.size[1] - 1 - by) / 30.0, 0, 1) * np.clip(bxx / 40.0, 0, 1) * np.clip((bank.size[0] - 1 - bxx) / 40.0, 0, 1)   # no edge where the bank meets its box
Image.fromarray(ba.astype(np.uint8), 'RGBA').save(out + 'mist.webp', quality=92, method=6, exact=True)
meta['mist'] = {'file': 'mist.webp', 'box': [MX0, MY0, MX1, MY1]}
json.dump(meta, open(D + 'src/bond/layers.json', 'w'), indent=1)
print('built', len(meta['paws']), 'paws:', {k: v['px'] for k, v in meta['paws'].items()})

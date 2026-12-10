"""Builds the layered compatibility scene from design/source/compatibility-touch.png.

Output (public/assets/scenes/bond/): background.webp (title, hand and paw removed), hand.webp, paw-<id>.webp,
and src/bond/layers.json with their positions. The paw variants are colour gradings of the one supplied paw
painting: same drawing, same shape. They are provisional until dedicated paw artwork is supplied.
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
bg = cv2.inpaint(im, holes.astype(np.uint8) * 255, 9, cv2.INPAINT_TELEA)
soft = cv2.GaussianBlur(bg, (0, 0), 14); big = ndi.binary_dilation(paw | hand, iterations=7); wgt = cv2.GaussianBlur(big.astype(np.float32), (0, 0), 4)[..., None]
bg = (bg * (1 - wgt) + soft * wgt).astype(np.uint8)
out = D + 'public/assets/scenes/bond/'; os.makedirs(out, exist_ok=True); os.makedirs(D + 'src/bond', exist_ok=True)
Image.fromarray(cv2.cvtColor(bg[TOP:BOT], cv2.COLOR_BGR2RGB)).save(out + 'background.webp', quality=93, method=6)

def layer(mask, rgb=None):
    a = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.1); a[BOT:] = 0
    ys, xs = np.where(a > 0.01); box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    src = cv2.cvtColor(im, cv2.COLOR_BGR2RGB) if rgb is None else rgb
    return Image.fromarray(np.dstack([src, (a * 255).astype(np.uint8)])[box[1]:box[3], box[0]:box[2]], 'RGBA'), box

himg, hbox = layer(hand); himg.save(out + 'hand.webp', quality=95, method=6, exact=True)
rgb = cv2.cvtColor(im, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
R, B = rgb[..., 0], rgb[..., 2]; mx = rgb.max(2); mn = rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1e-3); lum = 0.299 * R + 0.587 * rgb[..., 1] + 0.114 * B
xx = np.mgrid[0:H, 0:W][1]
pads = paw & (lum < 0.70) & (R > B) & (sat > 0.22) & (xx > 400); pads = ndi.binary_opening(pads, iterations=2)
lp, n = ndi.label(pads); sizes = ndi.sum(pads, lp, range(1, n + 1)); pads = np.isin(lp, [i + 1 for i, s in enumerate(sizes) if s > 900])
pads = ndi.binary_fill_holes(ndi.binary_dilation(pads, iterations=4))
padw = cv2.GaussianBlur(pads.astype(np.float32), (0, 0), 1.5)[..., None]
patch = np.clip((sat - 0.10) / 0.30, 0, 1)[..., None]  # 0 = white fur, 1 = the orange patch
shade = np.clip(lum / 0.97, 0, 1)[..., None]           # the painted light and shadow, kept as painted

def tone(col, gamma=1.0):
    c = np.array(col, np.float32) / 255; floor = 0.15 + 0.6 * float(c.mean())  # light colours keep their lightness
    return c * (floor + (1 - floor) * shade ** gamma)
def fur(base, patchcol):
    w = rgb if base is None else tone(base)
    return w if patchcol is None else w * (1 - patch) + tone(patchcol, 1.15) * patch
def padcol(col):
    if col is None: return rgb
    pl = np.clip((lum - 0.2) / 0.45, 0, 1)[..., None]; c = np.array(col, np.float32) / 255; return c * (0.6 + 0.5 * pl)

VARIANTS = {  # id: (label, fur base, patch colour, pad colour); None keeps the painting's own colour
    'ginger-white': ('Ginger and white', None, None, None),
    'white': ('White', None, (252, 246, 238), (238, 176, 184)),
    'cream': ('Cream', (250, 238, 218), (246, 226, 196), (222, 160, 162)),
    'golden': ('Golden', (246, 214, 160), (232, 176, 104), (92, 62, 54)),
    'brown-white': ('Brown and white', None, (150, 98, 62), (92, 62, 54)),
    'grey-white': ('Grey and white', None, (150, 152, 166), (238, 176, 184)),
    'black-white': ('Black and white', None, (62, 58, 70), (70, 58, 66)),
    'grey': ('Grey', (186, 188, 202), (150, 152, 166), (104, 96, 112)),
    'brown': ('Brown', (176, 128, 92), (140, 92, 60), (86, 58, 52)),
    'black': ('Black', (84, 80, 94), (58, 54, 66), (60, 50, 58)),
}
meta = {'canvas': [W, BOT - TOP], 'hand': {'file': 'hand.webp', 'box': hbox}, 'paws': {}}
for vid, (label, base, pc, pad) in VARIANTS.items():
    col = np.clip(fur(base, pc) * (1 - padw) + padcol(pad) * padw, 0, 1)
    img, box = layer(paw, (col * 255).astype(np.uint8)); img.save(out + f'paw-{vid}.webp', quality=95, method=6, exact=True)
    meta['paws'][vid] = {'label': label, 'file': f'paw-{vid}.webp'}; meta['pawBox'] = box
json.dump(meta, open(D + 'src/bond/layers.json', 'w'), indent=1)
print('built', len(VARIANTS), 'paws')

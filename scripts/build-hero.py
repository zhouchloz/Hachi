"""Builds the borderless homepage illustration from design/source/home-card.png.

The picture itself is not repainted. The drawn card border and the darker margin outside it are cut away, and the
sky fades to transparent toward all four edges so it melts into the page. Hachi, the moon, stars, blossoms and the
logo are detected (anything that stands out from the surrounding sky) and kept fully opaque right up to the edge.
Also prints the sky colours along the edges, which src/styles/app.css uses for the page background behind it.
Needs opencv-python-headless, pillow. Run: python3 scripts/build-hero.py
"""
import cv2, numpy as np, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
src = cv2.imread(D + 'design/source/home-card.png')
X0, Y0, X1, Y1, R, INSET = 110, 58, 1086, 1358, 85, 4          # the drawn border and its corner radius
im = src[Y0 + INSET:Y1 - INSET, X0 + INSET:X1 - INSET]; H, W = im.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
sky = cv2.medianBlur(im, 151)                                   # the sky without stars, blossoms, dog or lettering
diff = np.abs(im.astype(np.float32) - sky.astype(np.float32)).max(2)
ss = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
keep = ss((diff - 26) / 34)                                     # 1 where something is painted over the sky
keep = cv2.GaussianBlur(cv2.dilate(keep, np.ones((5, 5), np.uint8)), (0, 0), 2.2)
# the rounded corners of the old border: never kept
r = R - INSET
for cx, cy, sx, sy in [(r, r, -1, -1), (W - r, r, 1, -1), (r, H - r, -1, 1), (W - r, H - r, 1, 1)]:
    zone = ((xx - cx) * sx > 0) & ((yy - cy) * sy > 0)
    keep[zone] *= ss((r - 9 - np.hypot(xx - cx, yy - cy)[zone]) / 10)
SIDE, TOP, BOTTOM = 130, 110, 120
fade = ss(xx / SIDE) * ss((W - 1 - xx) / SIDE) * ss(yy / TOP) * ss((H - 1 - yy) / BOTTOM)
alpha = np.maximum(fade, keep)
edge = ss(np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) / 3)  # no hard pixel row at the very edge
alpha = np.clip(alpha * edge, 0, 1)
rgba = np.dstack([cv2.cvtColor(im, cv2.COLOR_BGR2RGB), (alpha * 255).astype(np.uint8)])
out = D + 'public/assets/scenes/hero.webp'
Image.fromarray(rgba, 'RGBA').save(out, quality=96, method=6, exact=True)
print('hero.webp', W, 'x', H, os.path.getsize(out), 'bytes')
# sky colour down the picture, taken just inside the faded zone: these are the stops of the page backdrop in app.css
stops = []
for f in [0.02, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.86, 0.98]:
    y = min(H - 1, int(f * (H - 1))); band = im[max(0, y - 14):y + 14].reshape(-1, 3).astype(np.float32)
    blue = band[(band[:, 0] > band[:, 2] + 40) & (band.sum(1) < 520)]   # plain night sky only: no moon, fur, blossom or lettering
    c = np.median(blue if len(blue) > 200 else band, 0)[::-1]
    stops.append('#' + ''.join('%02x' % int(round(v)) for v in c) + ' ' + str(round(f * 100)) + '%')
print('linear-gradient(180deg,' + ','.join(stops) + ')')

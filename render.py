"""Ramo ASCII — render web (copia del codigo de Oli con 3 ajustes minimos):
   1) 1280x720 (HD ligero para celular)
   2) crf 22 en vez de 18 (archivo mas pequeno, calidad casi igual)
   3) escribe frame a frame (el original acumulaba ~3.4GB en RAM y reventaba)
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import math, os, sys, subprocess, time
from tqdm import tqdm

CH = ' .:-=+*#%@'

def lerp(a, b, t): return a + (b - a) * t
def clamp(v, lo, hi): return max(lo, min(hi, v))

def build_grid(W, H, cw, ch):
    gx = np.arange(0, W, cw, dtype=np.float32) + cw / 2
    gy = np.arange(0, H, ch, dtype=np.float32) + ch / 2
    X, Y = np.meshgrid(gx, gy)
    return X.ravel(), Y.ravel()

def bloom(W, H, pts, iters=5, radius=26, strength=16):
    img = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(img)
    for x, y in pts: d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=strength)
    for i in range(iters):
        b = np.asarray(img, dtype=np.float32)
        k = np.ones((3, 3), np.float32) / 9
        pad = np.pad(b, 1, mode='edge')
        blur = sum(pad[r:r + H, c:c + W] * k[r, c] for r in range(3) for c in range(3))
        img = Image.fromarray(np.clip(blur * radius / 10 + b, 0, 255).astype(np.uint8))
        d = ImageDraw.Draw(img)
        for x, y in pts: d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=strength)
    return img

def rose_mask(t, W, H, cx, cy, s):
    m = np.zeros((H, W), np.float32)
    for i in range(14):
        r0 = s * (0.15 + i * 0.055)
        for j in range(180):
            a = j / 180 * 2 * np.pi
            r = r0 * (0.82 + 0.20 * math.sin(5 * a + i * 0.9))
            x = cx + r * math.cos(a + i * 0.22)
            y = cy + r * math.sin(a + i * 0.22) * 0.88
            if 0 <= int(x) < W and 0 <= int(y) < H: m[int(y), int(x)] = 1.0
    return m

def heart_pts(t, W, H, cx, cy, s, n=320):
    pts = []
    for i in range(n):
        u = i / n * 2 * math.pi
        x = 16 * math.sin(u) ** 3
        y = -(13 * math.cos(u) - 5 * math.cos(2 * u) - 2 * math.cos(3 * u) - math.cos(4 * u))
        pts.append((cx + x * s / 16, cy + y * s / 16))
    return pts

# ===== config web =====
W, H = 1280, 720
fps = 15
charW = charH = 9

X, Y = build_grid(W, H, charW, charH)
IDX_X = np.clip(X.astype(int), 0, W - 1)
IDX_Y = np.clip(Y.astype(int), 0, H - 1)
RP = np.sqrt(((X - W * 0.5) / (W * 0.5))**2 + ((Y - H * 0.52) / (H * 0.55))**2)  # radio por punto (N,)

def sample_max(field):
    """max del campo en la vecindad de cada celda de caracter (9x16)"""
    acc = np.zeros(len(X), field.dtype)
    for dy in (-8, -4, 0, 4, 8):
        for dx in (-4, -2, 0, 2, 4):
            np.maximum(acc, field[np.clip(IDX_Y + dy, 0, H - 1), np.clip(IDX_X + dx, 0, W - 1)], out=acc)
    return acc

def get_font():
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',
              '/System/Library/Fonts/Menlo.ttc', 'C:/Windows/Fonts/consola.ttf']:
        if os.path.exists(p):
            try: return ImageFont.truetype(p, 10)
            except Exception: pass
    return ImageFont.load_default()

FONT = get_font()

def mp4(path, w, h, f):
    p = subprocess.Popen(
        ['ffmpeg', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
         '-s', f'{w}x{h}', '-r', str(f), '-i', '-',
         '-vcodec', 'libx264', '-preset', 'fast', '-crf', '22',
         '-pix_fmt', 'yuv420p', path],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    class W_:
        def write(self, fr): p.stdin.write(fr.tobytes())
        def close(self): p.stdin.close(); p.wait()
    return W_()

def render_frame(x, y, t_override=None):
    t = t_override if t_override is not None else (x + y * 0.55) / fps

    if t < 10:
        s = min(W, H) * 0.42 * (1 + 0.05 * math.sin(t * 1.6))
        mask = rose_mask(t, W, H, W * 0.5, H * 0.52, s)
        c1, c2 = np.array([255, 24, 78], np.float32), np.array([255, 210, 235], np.float32)
        ph = (1 - RP) * 0.6 + np.sin(t * 1.4 - RP * 4) * 0.12
        col = c1[None, :] + (c2 - c1)[None, :] * np.clip(ph, 0, 1)[:, None]      # (N,3)
        bright = sample_max(mask) * (0.55 + 0.45 * np.sin(t * 2.2 - RP * 5)) * (1 - RP * 0.3)
    elif t < 19:
        q = (t - 10) / 9
        ease = q * q * (3 - 2 * q)
        s = min(W, H) * (0.30 + 0.05 * ease)
        pts = heart_pts(t, W, H, W * 0.5, H * 0.52, s)
        bloom_img = bloom(W, H, pts, iters=4, radius=30, strength=14)
        bl = np.asarray(bloom_img, np.float32) / 255
        m = rose_mask(t, W, H, W * 0.5, H * 0.52, s * 1.06)
        merged = np.clip(bl + m * (1 - ease), 0, 1)
        c1, c2 = np.array([255, 60, 90], np.float32), np.array([255, 230, 245], np.float32)
        ph = np.clip(1 - RP, 0, 1) * 0.7 + np.sin(t * 2 - RP * 3) * 0.15
        col = c1[None, :] + (c2 - c1)[None, :] * np.clip(ph, 0, 1)[:, None]
        bright = sample_max(merged) * (0.75 + 0.25 * np.sin(t * 3 - RP * 4))
    else:
        q = min((t - 19) / 7, 1)
        s = min(W, H) * 0.50 * (0.4 + 0.6 * q)
        pts = heart_pts(t, W, H, W * 0.5, H * 0.52, s, n=520)
        p2 = []
        for px, py in pts:
            jitter = 6 * math.sin(t * 4 + px * 0.05 + py * 0.03)
            p2.append((px + jitter, py + jitter * 0.6))
        bloom_img = bloom(W, H, p2, iters=4, radius=34, strength=16)
        bl = np.asarray(bloom_img, np.float32) / 255
        c1, c2 = np.array([255, 120, 150], np.float32), np.array([255, 240, 250], np.float32)
        ph = np.clip(1 - RP, 0, 1) * 0.8 + np.sin(t * 2.5 - RP * 3) * 0.2
        col = c1[None, :] + (c2 - c1)[None, :] * np.clip(ph, 0, 1)[:, None]
        bright = sample_max(bl) * (0.85 + 0.15 * np.sin(t * 4 - RP * 5)) * (1 - q * 0.05)

    noise = np.random.rand(len(X)).astype(np.float32) * 0.12
    bright = np.clip(bright + noise, 0, 1)
    idx = (bright * (len(CH) - 1)).astype(int)
    chosen = np.array([c for c in CH])[idx]

    img = Image.new('RGB', (W, H), (11, 7, 20))
    d = ImageDraw.Draw(img)
    for i in range(len(X)):
        if bright[i] > 0.10:
            v = 0.45 + 0.55 * bright[i]
            c0 = col[i]
            fill = tuple(int(min(255, c * v + 70 * bright[i])) for c in c0)
            d.text((X[i], Y[i]), chosen[i], font=FONT, fill=fill)
    return t, img

if __name__ == '__main__':
    if '--save' in sys.argv:
        total = 540
        step = max(1, len(X) // total)
        idxs = list(range(0, len(X), step))
        fps_out = max(1, int(round(len(idxs) / 36.0)))
        writer = mp4('ramo_rosa.mp4', W, H, fps_out)
        for i in tqdm(idxs, total=len(idxs)):
            x, y = X[i], Y[i]
            frame, p = render_frame(x, y, t_override=i / len(X) * 36.0)
            writer.write(p)
            time.sleep(0.004)
        writer.close()
        print('LISTO: ramo_rosa.mp4')
        sys.exit(0)

    # ---- (aqui originalmente seguia la GUI de tkinter; no necesaria para web) ----
    print('Usa --save para generar el video')

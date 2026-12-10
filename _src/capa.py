"""Gera capas de post (1200x675 .webp) e a imagem de compartilhamento padrão (og.png 1200x630).
Uso: python _src/capa.py "Título da capa" "Etiqueta" saida.webp [cor1] [cor2]
     python _src/capa.py --og
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = "C:/Windows/Fonts/"
def font(name, size):
    for n in name:
        p = os.path.join(FONTS, n)
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()
BOLD = ["segoeuib.ttf", "arialbd.ttf"]
SEMI = ["seguisb.ttf", "segoeui.ttf", "arial.ttf"]

def gradient(w, h, c1, c2):
    base = Image.new("RGB", (w, h), c1)
    top = Image.new("RGB", (w, h), c2)
    vert = Image.linear_gradient("L").resize((w, h))
    horiz = vert.rotate(90, expand=True).transpose(Image.FLIP_LEFT_RIGHT).resize((w, h))
    mask = Image.blend(horiz, vert, 0.35)
    return Image.composite(top, base, mask)

def blobs(img, colors):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    w, h = img.size
    for (x, y, r, c) in colors:
        d.ellipse((x * w - r, y * h - r, x * w + r, y * h + r), fill=c)
    layer = layer.filter(ImageFilter.GaussianBlur(90))
    img.paste(layer, (0, 0), layer)

def grid(img, alpha=18):
    d = ImageDraw.Draw(img, "RGBA")
    w, h = img.size
    for x in range(0, w, 48):
        d.line((x, 0, x, h), fill=(255, 255, 255, alpha))
    for y in range(0, h, 48):
        d.line((0, y, w, y), fill=(255, 255, 255, alpha))

def mark(d, x, y, s):
    d.rounded_rectangle((x, y, x + s, y + s), radius=s // 4, fill=(255, 255, 255))
    f = font(BOLD, int(s * 0.62))
    d.text((x + s / 2, y + s / 2 + 2), "U", font=f, fill=(31, 111, 235), anchor="mm")

def wrap(d, text, f, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= maxw:
            cur = t
        else:
            lines.append(cur); cur = w
    lines.append(cur)
    return lines

def capa(title, tag, out, c1="#0b1a3a", c2="#1f4fd1"):
    W, H = 1200, 675
    img = gradient(W, H, c1, c2)
    blobs(img, [(0.85, 0.2, 260, (124, 92, 255, 150)), (0.15, 0.95, 300, (6, 182, 212, 120)), (0.6, 0.7, 200, (79, 140, 255, 110))])
    grid(img)
    d = ImageDraw.Draw(img, "RGBA")
    mark(d, 70, 64, 56)
    d.text((142, 92), "UtiliDigital", font=font(BOLD, 30), fill=(255, 255, 255), anchor="lm")
    tf = font(SEMI, 24)
    tw = d.textlength(tag.upper(), font=tf)
    d.rounded_rectangle((70, 170, 70 + tw + 36, 214), radius=22, fill=(255, 255, 255, 38), outline=(255, 255, 255, 90))
    d.text((88, 192), tag.upper(), font=tf, fill=(255, 255, 255), anchor="lm")
    size = 66
    while True:
        f = font(BOLD, size)
        lines = wrap(d, title, f, 1000)
        if len(lines) <= 4 or size <= 44:
            break
        size -= 4
    y = 250
    for ln in lines:
        d.text((70, y), ln, font=f, fill=(255, 255, 255))
        y += int(size * 1.16)
    d.text((70, H - 60), "utilidigital.com.br", font=font(SEMI, 24), fill=(255, 255, 255, 200), anchor="lm")
    img.save(out, "WEBP", quality=82, method=6)
    print(out, os.path.getsize(out))

def og():
    W, H = 1200, 630
    img = gradient(W, H, "#0b1a3a", "#1f4fd1")
    blobs(img, [(0.85, 0.25, 280, (124, 92, 255, 150)), (0.1, 0.9, 300, (6, 182, 212, 120))])
    grid(img)
    d = ImageDraw.Draw(img, "RGBA")
    mark(d, 70, 70, 96)
    d.text((190, 118), "UtiliDigital", font=font(BOLD, 52), fill=(255, 255, 255), anchor="lm")
    f = font(BOLD, 64)
    y = 240
    for ln in ["Ferramentas online grátis", "que resolvem em segundos."]:
        d.text((70, y), ln, font=f, fill=(255, 255, 255)); y += 78
    d.text((70, 440), "CPF e CNPJ · Consulta CNPJ e CEP · PIX · QR Code · Senhas", font=font(SEMI, 30), fill=(255, 255, 255, 220))
    d.text((70, H - 64), "utilidigital.com.br", font=font(SEMI, 26), fill=(255, 255, 255, 200), anchor="lm")
    out = os.path.join(ROOT, "assets/img/og.png")
    img.save(out, optimize=True)
    print(out, os.path.getsize(out))

if __name__ == "__main__":
    if sys.argv[1:] == ["--og"]:
        og()
    else:
        capa(*sys.argv[1:])

"""產生程式圖示（網址列小圖示、建立捷徑、安裝檔都用這一組）：

* icons/icon-512.png、icon-192.png、maskable-512.png、apple-touch-icon.png、favicon-32.png
* favicon.ico（網頁）、packaging/icon.ico（Windows 執行檔與捷徑，含 16～256）

資料助秘系列的深藍到青綠圓角方塊；中間是三塊疊起來的 Scratch 式積木（橘＝控制、紫＝資料庫、綠＝資料表），
積木上有小凸起與凹槽；右上角一個資料庫圓柱；左下角「資料助秘」標籤。
字型用 tools/fonts/NotoSansTC-VF.ttf（思源黑體，OFL）。
用法：python tools/make_icon.py
"""
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = 1024


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def font(size, weight="Black"):
    for p in (os.path.join(HERE, "tools", "fonts", "NotoSansTC-VF.ttf"), r"C:\Windows\Fonts\msjhbd.ttc"):
        try:
            f = ImageFont.truetype(p, size)
            try:
                f.set_variation_by_name(weight)
            except Exception:
                pass
            return f
        except Exception:
            continue
    return ImageFont.load_default()


def block(d, x, y, w, h, col, dark, tab=True):
    """一塊 Scratch 積木：圓角長方形，上方有凹槽、下方有凸起（拼接用）。"""
    r = 26
    d.rounded_rectangle([x, y, x + w, y + h], radius=r, fill=col, outline=dark, width=8)
    nx = x + 70
    # 下方凸起
    d.rounded_rectangle([nx, y + h - 6, nx + 90, y + h + 26], radius=14, fill=col, outline=dark, width=8)
    d.rectangle([nx + 8, y + h - 14, nx + 82, y + h + 4], fill=col)
    if tab:
        # 上方凹槽（用背景色挖一個缺口的感覺：深色描邊的小槽）
        d.rounded_rectangle([nx, y - 2, nx + 90, y + 22], radius=12, fill=dark)


def draw(size_px=S, maskable=False):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        gd.line([(0, y), (S, y)], fill=lerp((22, 70, 140), (20, 150, 130), y / S) + (255,))
    mask = Image.new("L", (S, S), 0)
    if maskable:
        ImageDraw.Draw(mask).rectangle([0, 0, S, S], fill=255)
    else:
        ImageDraw.Draw(mask).rounded_rectangle([40, 40, S - 40, S - 40], radius=220, fill=255)
    img.paste(grad, (0, 0), mask)
    gloss = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(gloss).ellipse([-200, -560, S + 200, 380], fill=(255, 255, 255, 30))
    img = Image.alpha_composite(img, Image.composite(gloss, Image.new("RGBA", (S, S)), mask))

    k = 0.82 if maskable else 1.0         # 可遮罩版本（Android）內容縮小，避免被裁到
    def T(v):
        return int(S / 2 + (v - S / 2) * k)

    # 陰影
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    for (x, y, w, h) in ((210, 300, 520, 140), (270, 470, 470, 140), (210, 640, 560, 140)):
        sd.rounded_rectangle([T(x) + 12, T(y) + 22, T(x + w) + 12, T(y + h) + 22], radius=30, fill=(0, 0, 0, 120))
    img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(18)))
    d = ImageDraw.Draw(img)

    # 三塊積木（Scratch 配色）
    blocks = [((210, 300, 520, 140), (255, 171, 25), (207, 139, 23)),     # 橘：控制
              ((270, 470, 470, 140), (153, 102, 255), (119, 77, 203)),    # 紫：資料庫
              ((210, 640, 560, 140), (64, 191, 74), (56, 148, 56))]       # 綠：資料表
    for i, ((x, y, w, h), col, dark) in enumerate(blocks):
        block(d, T(x), T(y), int(w * k), int(h * k), col + (255,), dark + (255,), tab=i > 0)
    # 積木上的小圖案：▶、表格線、圓圈
    f = font(int(70 * k))
    d.polygon([(T(270), T(335)), (T(270), T(405)), (T(330), T(370))], fill=(255, 255, 255, 255))
    d.rounded_rectangle([T(360), T(345), T(660), T(395)], radius=int(25 * k), fill=(255, 255, 255, 235))
    for j in range(3):
        d.rounded_rectangle([T(330 + j * 120), T(505), T(430 + j * 120), T(575)], radius=int(12 * k), fill=(255, 255, 255, 230))
    for j in range(4):
        d.ellipse([T(270 + j * 110), T(675), T(340 + j * 110), T(745)], fill=(255, 255, 255, 235))
    _ = f

    # 右上角：資料庫圓柱
    cx, cy, rw, rh = T(800), T(250), int(95 * k), int(34 * k)
    hgt = int(150 * k)
    d.rectangle([cx - rw, cy, cx + rw, cy + hgt], fill=(236, 248, 255, 255))
    d.ellipse([cx - rw, cy + hgt - rh, cx + rw, cy + hgt + rh], fill=(236, 248, 255, 255))
    for yy in (cy + hgt // 3, cy + 2 * hgt // 3):
        d.arc([cx - rw, yy - rh, cx + rw, yy + rh], 0, 180, fill=(120, 170, 210, 255), width=8)
    d.ellipse([cx - rw, cy - rh, cx + rw, cy + rh], fill=(255, 255, 255, 255), outline=(120, 170, 210, 255), width=8)

    # 左下角「資料助秘」標籤
    if not maskable:
        tag = font(82)
        d.rounded_rectangle([100, 836, 470, 944], radius=40, fill=(255, 255, 255, 240))
        d.text((285, 890), "資料助秘", font=tag, fill=(22, 70, 140, 255), anchor="mm")
    return img.resize((size_px, size_px), Image.LANCZOS)


def main():
    icons = os.path.join(HERE, "icons")
    os.makedirs(icons, exist_ok=True)
    big = draw(1024)
    big.resize((512, 512), Image.LANCZOS).save(os.path.join(icons, "icon-512.png"))
    big.resize((192, 192), Image.LANCZOS).save(os.path.join(icons, "icon-192.png"))
    draw(512, maskable=True).save(os.path.join(icons, "maskable-512.png"))
    # Apple 主畫面圖示：不透明背景
    a = Image.new("RGBA", (180, 180), (22, 70, 140, 255))
    a.alpha_composite(big.resize((180, 180), Image.LANCZOS))
    a.convert("RGB").save(os.path.join(icons, "apple-touch-icon.png"))
    # 小尺寸：不放「資料助秘」字（太小看不清），只留積木
    small = draw(1024, maskable=False)
    small.resize((32, 32), Image.LANCZOS).save(os.path.join(icons, "favicon-32.png"))
    sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    big.save(os.path.join(HERE, "packaging", "icon.ico"), sizes=sizes)
    big.save(os.path.join(HERE, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
    for old in ("favicon.svg",):
        p = os.path.join(icons, old)
        if os.path.isfile(p):
            os.remove(p)
    print("完成")


if __name__ == "__main__":
    main()

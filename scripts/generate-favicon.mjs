/**
 * 从 public/favicon.svg 的设计生成 PNG / ICO（需本机 Python3 + Pillow）
 * 运行: node scripts/generate-favicon.mjs
 */
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = path.join(root, 'public')

const py = `
from pathlib import Path
from PIL import Image, ImageDraw

public = Path(${JSON.stringify(publicDir)})

def lerp(a, b, t):
    return int(a + (b - a) * t)

def bg_color(x, y, size):
    t = (x + y) / (2 * size)
    return (
        lerp(0x1e, 0x25, t),
        lerp(0x3a, 0x63, t),
        lerp(0x5f, 0xeb, t),
        255,
    )

def draw_icon(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    px = img.load()
    radius = max(2, size // 5)
    for y in range(size):
        for x in range(size):
            inside = True
            if x < radius and y < radius:
                inside = (x - radius) ** 2 + (y - radius) ** 2 <= radius ** 2
            elif x >= size - radius and y < radius:
                inside = (x - (size - radius)) ** 2 + (y - radius) ** 2 <= radius ** 2
            elif x < radius and y >= size - radius:
                inside = (x - radius) ** 2 + (y - (size - radius)) ** 2 <= radius ** 2
            elif x >= size - radius and y >= size - radius:
                inside = (x - (size - radius)) ** 2 + (y - (size - radius)) ** 2 <= radius ** 2
            if inside:
                px[x, y] = bg_color(x, y, size)

    draw = ImageDraw.Draw(img)
    cx, cy = size / 2, size / 2
    scale = size / 32
    stroke = max(1, int(1.8 * scale))

    def ellipse_box(ey, rx, ry):
        return [
            cx - rx * scale,
            cy + (ey - 16) * scale - ry * scale,
            cx + rx * scale,
            cy + (ey - 16) * scale + ry * scale,
        ]

    draw.ellipse(ellipse_box(9.5, 7.5, 2.8), fill=(255, 255, 255, 255))
    draw.arc(ellipse_box(9.5, 7.5, 2.8), 180, 0, fill=(255, 255, 255, 255), width=stroke)
    draw.arc(ellipse_box(14.7, 7.5, 2.8), 0, 180, fill=(255, 255, 255, 230), width=stroke)
    draw.arc(ellipse_box(19.9, 7.5, 2.8), 0, 180, fill=(255, 255, 255, 215), width=stroke)
    return img

for s in (16, 32, 180):
    draw_icon(s).save(public / f'favicon-{s}x{s}.png')

ico_images = [draw_icon(16), draw_icon(32)]
ico_images[0].save(
    public / 'favicon.ico',
    format='ICO',
    sizes=[(16, 16), (32, 32)],
    append_images=[ico_images[1]],
)
print('generated favicon png/ico in', public)
`

execFileSync('python3', ['-c', py], { stdio: 'inherit' })

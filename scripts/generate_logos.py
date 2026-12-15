import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = r"g:\1 - Pessoal\0 IA Ciencia\1 IA Matematica\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def rot_x(pts, a):
    c, s = math.cos(a), math.sin(a)
    y = pts[..., 1] * c - pts[..., 2] * s
    z = pts[..., 1] * s + pts[..., 2] * c
    out = pts.copy()
    out[..., 1] = y
    out[..., 2] = z
    return out


def rot_y(pts, a):
    c, s = math.cos(a), math.sin(a)
    x = pts[..., 0] * c + pts[..., 2] * s
    z = -pts[..., 0] * s + pts[..., 2] * c
    out = pts.copy()
    out[..., 0] = x
    out[..., 2] = z
    return out


def rot_z(pts, a):
    c, s = math.cos(a), math.sin(a)
    x = pts[..., 0] * c - pts[..., 1] * s
    y = pts[..., 0] * s + pts[..., 1] * c
    out = pts.copy()
    out[..., 0] = x
    out[..., 1] = y
    return out


def render_3d_emblem(size=1024):
    # Supersampled canvas for razor-sharp anti-aliasing
    S = size
    grid_lin = np.linspace(-1.28, 1.28, S, dtype=np.float32)
    gx, gy = np.meshgrid(grid_lin, -grid_lin)  # y up

    z_buf = np.full((S, S), -1e9, dtype=np.float32)
    col_buf = np.zeros((S, S, 4), dtype=np.float32)

    # Light directions (key + rim + fill)
    L1 = np.array([0.48, 0.65, 0.59], dtype=np.float32)
    L1 /= np.linalg.norm(L1)
    L2 = np.array([-0.65, -0.35, 0.67], dtype=np.float32)
    L2 /= np.linalg.norm(L2)

    def splat_sphere(center, radius, base_rgb, spec_rgb, shininess=48.0, glow=0.0):
        cx, cy, cz = center
        x0 = max(0, int((cx - radius - 1.28 * 0.02 - (-1.28)) / 2.56 * S) - 2)
        x1 = min(S, int((cx + radius + 1.28 * 0.02 - (-1.28)) / 2.56 * S) + 3)
        y0 = max(0, int((1.28 - (cy + radius + 1.28 * 0.02)) / 2.56 * S) - 2)
        y1 = min(S, int((1.28 - (cy - radius - 1.28 * 0.02)) / 2.56 * S) + 3)
        if x1 <= x0 or y1 <= y0:
            return

        dx = gx[y0:y1, x0:x1] - cx
        dy = gy[y0:y1, x0:x1] - cy
        r2 = dx * dx + dy * dy
        R2 = radius * radius
        mask = r2 < R2
        if not np.any(mask):
            return

        dz = np.zeros_like(r2)
        dz[mask] = np.sqrt(np.maximum(0.0, R2 - r2[mask]))
        pz = cz + dz

        upd = mask & (pz > z_buf[y0:y1, x0:x1])
        if not np.any(upd):
            return

        nx = dx[upd] / radius
        ny = dy[upd] / radius
        nz = dz[upd] / radius

        ndotl1 = np.maximum(0.0, nx * L1[0] + ny * L1[1] + nz * L1[2])
        ndotl2 = np.maximum(0.0, nx * L2[0] + ny * L2[1] + nz * L2[2])

        # Halfway vector for Blinn-Phong specular (V = (0,0,1))
        H1 = L1 + np.array([0.0, 0.0, 1.0], dtype=np.float32)
        H1 /= np.linalg.norm(H1)
        spec = np.power(np.maximum(0.0, nx * H1[0] + ny * H1[1] + nz * H1[2]), shininess)

        fresnel = np.power(np.maximum(0.0, 1.0 - nz), 2.5)

        rgb = (
            base_rgb[None, :] * (0.28 + 0.72 * ndotl1[:, None] + 0.22 * ndotl2[:, None] + glow)
            + spec_rgb[None, :] * (0.85 * spec[:, None] + 0.35 * fresnel[:, None])
        )
        rgb = np.clip(rgb, 0.0, 1.0)

        # Anti-aliased edge alpha
        dist_edge = radius - np.sqrt(r2[upd])
        px_size = 2.56 / S
        alpha = np.clip(dist_edge / (px_size * 1.15), 0.0, 1.0)

        z_sub = z_buf[y0:y1, x0:x1]
        z_sub[upd] = pz[upd]

        c_sub = col_buf[y0:y1, x0:x1]
        cur = c_sub[upd]
        # Blend over existing if edge is partially transparent, else replace
        new_rgba = np.concatenate([rgb, alpha[:, None]], axis=1)
        c_sub[upd] = new_rgba * alpha[:, None] + cur * (1.0 - alpha[:, None])
        c_sub[upd, 3] = np.maximum(cur[:, 3], alpha)

    def draw_3d_tube(pts, radius, col_fn, shininess=56.0, glow=0.0):
        N = len(pts)
        for i in range(N):
            p = pts[i]
            t_norm = i / max(1, N - 1)
            base_rgb, spec_rgb = col_fn(t_norm, p)
            splat_sphere(p, radius, base_rgb, spec_rgb, shininess=shininess, glow=glow)

    # 1. Mathematical 3D Trefoil Torus Knot (p=2, q=3) — deep indigo -> cobalt -> sky gradient
    steps_knot = 1100
    knot_pts = []
    for k in range(steps_knot):
        t = (k / steps_knot) * 2.0 * math.pi
        x = (math.sin(t) + 2.0 * math.sin(2.0 * t)) * 0.25
        y = (math.cos(t) - 2.0 * math.cos(2.0 * t)) * 0.25
        z = (-math.sin(3.0 * t)) * 0.27
        knot_pts.append([x, y, z])
    knot_pts = np.array(knot_pts, dtype=np.float32)
    knot_pts = rot_x(knot_pts, 0.35)
    knot_pts = rot_y(knot_pts, -0.28)

    def knot_color(t_norm, p):
        # Rich sapphire/indigo to luminous cyan
        mix = 0.5 + 0.5 * math.sin(t_norm * 2.0 * math.pi + 0.6)
        c1 = np.array([0.22, 0.19, 0.68], dtype=np.float32)  # Indigo
        c2 = np.array([0.02, 0.55, 0.85], dtype=np.float32)  # Cobalt/Sky
        base = c1 * (1.0 - mix) + c2 * mix
        spec = np.array([0.75, 0.92, 1.0], dtype=np.float32)
        return base, spec

    draw_3d_tube(knot_pts, radius=0.095, col_fn=knot_color, shininess=64.0)

    # 2. Physics Orbital Ring A (Amber-Gold 3D metallic ring)
    steps_ring = 800
    ring1 = []
    for k in range(steps_ring):
        t = (k / steps_ring) * 2.0 * math.pi
        ring1.append([math.cos(t) * 0.98, math.sin(t) * 0.42, 0.0])
    ring1 = np.array(ring1, dtype=np.float32)
    ring1 = rot_x(ring1, 0.48)
    ring1 = rot_z(ring1, -0.52)

    def ring1_color(_t, _p):
        return np.array([0.92, 0.58, 0.06], dtype=np.float32), np.array([1.0, 0.95, 0.78], dtype=np.float32)

    draw_3d_tube(ring1, radius=0.042, col_fn=ring1_color, shininess=72.0, glow=0.08)

    # 3. Physics Orbital Ring B (Teal-Emerald 3D metallic ring)
    ring2 = []
    for k in range(steps_ring):
        t = (k / steps_ring) * 2.0 * math.pi
        ring2.append([math.cos(t) * 0.96, math.sin(t) * 0.40, 0.0])
    ring2 = np.array(ring2, dtype=np.float32)
    ring2 = rot_x(ring2, -0.55)
    ring2 = rot_z(ring2, 0.58)

    def ring2_color(_t, _p):
        return np.array([0.05, 0.62, 0.56], dtype=np.float32), np.array([0.75, 1.0, 0.95], dtype=np.float32)

    draw_3d_tube(ring2, radius=0.038, col_fn=ring2_color, shininess=72.0, glow=0.06)

    # 4. Central 3D Golden Nucleus Sphere + 2 Orbiting 3D Particles
    splat_sphere(
        np.array([0.0, 0.0, 0.02], dtype=np.float32),
        0.165,
        np.array([0.96, 0.62, 0.08], dtype=np.float32),
        np.array([1.0, 0.96, 0.82], dtype=np.float32),
        shininess=80.0,
        glow=0.12,
    )
    # Particle on Ring 1 (front-right)
    p_orb1 = ring1[int(steps_ring * 0.12)]
    splat_sphere(
        p_orb1,
        0.088,
        np.array([0.98, 0.70, 0.12], dtype=np.float32),
        np.array([1.0, 0.98, 0.88], dtype=np.float32),
        shininess=90.0,
        glow=0.12,
    )
    # Particle on Ring 2 (top-left)
    p_orb2 = ring2[int(steps_ring * 0.40)]
    splat_sphere(
        p_orb2,
        0.082,
        np.array([0.08, 0.76, 0.68], dtype=np.float32),
        np.array([0.85, 1.0, 0.98], dtype=np.float32),
        shininess=90.0,
        glow=0.12,
    )

    rgba_u8 = np.clip(col_buf * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(rgba_u8, mode="RGBA")


def find_font(bold=True, size=120):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\seguisb.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
    ]
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


def draw_wordmark(icon_img, mode="light"):
    W, H = 1850, 420
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    icon = icon_img.resize((350, 350), Image.Resampling.LANCZOS)
    canvas.paste(icon, (26, 35), icon)

    draw = ImageDraw.Draw(canvas, "RGBA")
    font_main = find_font(bold=True, size=138)
    font_sub = find_font(bold=False, size=34)

    if mode == "light":
        col_fis = (49, 46, 129, 255)
        col_vis = (2, 132, 199, 255)
        col_sub = (71, 85, 105, 255)
    else:
        col_fis = (241, 245, 249, 255)
        col_vis = (56, 189, 248, 255)
        col_sub = (148, 163, 184, 255)

    x0, y0 = 405, 96
    draw.text((x0, y0), "FisMat ", font=font_main, fill=col_fis)
    bbox = draw.textbbox((x0, y0), "FisMat ", font=font_main)
    x1 = bbox[2]
    draw.text((x1, y0), "Visual", font=font_main, fill=col_vis)
    draw.text((x0 + 4, y0 + 174), "APP SUITE  •  FÍSICA & MATEMÁTICA INTERATIVA", font=font_sub, fill=col_sub)
    return canvas


def main():
    icon_1024 = render_3d_emblem(1024)
    icon_1024.save(os.path.join(OUT_DIR, "fismatvisual-icon.png"), "PNG")
    icon_1024.resize((512, 512), Image.Resampling.LANCZOS).save(os.path.join(OUT_DIR, "fismatvisual-icon-512.png"), "PNG")
    icon_1024.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(OUT_DIR, "fismatvisual-icon-256.png"), "PNG")
    icon_1024.resize((64, 64), Image.Resampling.LANCZOS).save(os.path.join(OUT_DIR, "fismatvisual-favicon.png"), "PNG")
    icon_1024.resize((32, 32), Image.Resampling.LANCZOS).save(os.path.join(OUT_DIR, "fismatvisual-favicon-32.png"), "PNG")
    icon_1024.save(
        os.path.join(OUT_DIR, "fismatvisual-favicon.ico"),
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    draw_wordmark(icon_1024, "light").save(os.path.join(OUT_DIR, "fismatvisual-logo-light.png"), "PNG")
    draw_wordmark(icon_1024, "dark").save(os.path.join(OUT_DIR, "fismatvisual-logo-dark.png"), "PNG")
    print("Logos 3D e favicon gerados com sucesso!")


if __name__ == "__main__":
    main()

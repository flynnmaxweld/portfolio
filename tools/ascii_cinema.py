#!/usr/bin/env python3
"""
Cinematic ASCII Topographic & Solar Wave Generator
Pure Python 3 (no external dependencies).

Usage:
  python tools/ascii_cinema.py           # Run live 30fps ANSI truecolor animation
  python tools/ascii_cinema.py --static  # Render a single composed frame
"""

import math
import os
import shutil
import sys
import time

GLYPHS = "  .,·:;~=+*#%@"

# Warm editorial palette: deep ink -> warm stone -> terracotta -> sunlit amber
PALETTE = [
    (58, 53, 48),     # soft ink
    (138, 129, 120),  # warm stone
    (166, 75, 42),    # terracotta (#A64B2A)
    (222, 168, 139),  # sunlit amber (#DEA88B)
]


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def sample_color(intensity: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, intensity)) * (len(PALETTE) - 1)
    idx = min(len(PALETTE) - 2, int(t))
    frac = t - idx
    c1, c2 = PALETTE[idx], PALETTE[idx + 1]
    return (
        int(lerp(c1[0], c2[0], frac)),
        int(lerp(c1[1], c2[1], frac)),
        int(lerp(c1[2], c2[2], frac)),
    )


def render_frame(cols: int, rows: int, t: float) -> str:
    lines = []
    aspect = (cols / max(1, rows)) * 0.5

    for r in range(rows):
        ny = r / max(1, rows)
        row_chars = []
        last_rgb = None

        for c in range(cols):
            nx = c / max(1, cols)
            px = (nx - 0.5) * aspect
            py = ny - 0.5

            # Layered interference waves + radial solar pulse
            dist = math.hypot(px, py)
            wave1 = math.sin(px * 4.5 + t * 1.1) * math.cos(py * 3.8 - t * 0.8)
            wave2 = math.sin(dist * 9.0 - t * 1.9) * 0.5
            sweep = math.sin((nx * 1.3 - ny * 0.9) * math.pi + t * 0.7) * 0.35

            intensity = (wave1 * 0.45 + wave2 * 0.35 + sweep * 0.3 + 0.55)
            intensity = max(0.0, min(1.0, intensity))

            g_idx = min(len(GLYPHS) - 1, int(intensity * (len(GLYPHS) - 1)))
            ch = GLYPHS[g_idx]

            if ch == " ":
                row_chars.append(" ")
            else:
                rgb = sample_color(intensity)
                if rgb != last_rgb:
                    row_chars.append(f"\x1b[38;2;{rgb[0]};{rgb[1]};{rgb[2]}m{ch}")
                    last_rgb = rgb
                else:
                    row_chars.append(ch)

        lines.append("".join(row_chars) + "\x1b[0m")
    return "\n".join(lines)


def main() -> None:
    if os.name == "nt":
        os.system("")  # Enable ANSI escape sequences on Windows

    static_mode = "--static" in sys.argv
    term = shutil.get_terminal_size((80, 24))
    cols = max(40, min(120, term.columns))
    rows = max(16, min(36, term.lines - 2))

    if static_mode:
        print(render_frame(cols, rows, t=1.25))
        return

    sys.stdout.write("\x1b[?25l\x1b[2J")  # Hide cursor, clear screen
    start = time.perf_counter()
    try:
        while True:
            t = time.perf_counter() - start
            frame = render_frame(cols, rows, t)
            sys.stdout.write("\x1b[H" + frame)
            sys.stdout.flush()
            time.sleep(1 / 30)
    except KeyboardInterrupt:
        pass
    finally:
        sys.stdout.write("\x1b[0m\x1b[?25h\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()

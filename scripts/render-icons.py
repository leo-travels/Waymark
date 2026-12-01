#!/usr/bin/env python3
"""Rasterize the Waymark icon. No third-party image libraries."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"
GREEN = (30, 74, 56)
CREAM = (246, 241, 231)


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, size: int, pixels: bytes) -> None:
    raw = bytearray()
    stride = size * 4
    for y in range(size):
        raw.append(0)
        raw.extend(pixels[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def coverage_circle(x: float, y: float, cx: float, cy: float, radius: float, width: float) -> float:
    distance = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
    outer = radius + width / 2
    inner = radius - width / 2
    if distance > outer + 0.75 or distance < inner - 0.75:
        return 0.0
    if inner + 0.75 <= distance <= outer - 0.75:
        return 1.0
    if distance >= radius:
        return max(0.0, min(1.0, outer + 0.75 - distance))
    return max(0.0, min(1.0, distance - (inner - 0.75)))


def coverage_triangle(x: float, y: float, ax: float, ay: float, bx: float, by: float, cx: float, cy: float) -> float:
    samples = ((-0.35, -0.35), (0.35, -0.35), (-0.35, 0.35), (0.35, 0.35))
    hits = 0
    for ox, oy in samples:
        px, py = x + ox, y + oy
        d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by)
        d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy)
        d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay)
        negative = d1 < 0 or d2 < 0 or d3 < 0
        positive = d1 > 0 or d2 > 0 or d3 > 0
        if not (negative and positive):
            hits += 1
    return hits / len(samples)


def render(size: int, scale: float) -> bytes:
    pixels = bytearray(size * size * 4)
    cx = (size - 1) / 2
    cy = (size - 1) / 2
    radius = size * 0.30 * scale
    width = max(2.0, size * 0.045 * scale)
    top = (cx, cy - size * 0.16 * scale)
    left = (cx - size * 0.15 * scale, cy + size * 0.12 * scale)
    right = (cx + size * 0.15 * scale, cy + size * 0.12 * scale)
    for y in range(size):
        for x in range(size):
            ring = coverage_circle(x, y, cx, cy, radius, width)
            triangle = coverage_triangle(x, y, *top, *left, *right)
            cover = max(ring, triangle)
            red = int(GREEN[0] * (1 - cover) + CREAM[0] * cover)
            green = int(GREEN[1] * (1 - cover) + CREAM[1] * cover)
            blue = int(GREEN[2] * (1 - cover) + CREAM[2] * cover)
            offset = (y * size + x) * 4
            pixels[offset : offset + 4] = bytes((red, green, blue, 255))
    return bytes(pixels)


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    favicon = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#1e4a38"/>
  <circle cx="32" cy="32" r="18" fill="none" stroke="#f6f1e7" stroke-width="3"/>
  <path d="M32 20 L43 38 H21 Z" fill="#f6f1e7"/>
</svg>
"""
    (ROOT / "favicon.svg").write_text(favicon, encoding="utf-8")
    for name, size, scale in (
        ("pwa-192.png", 192, 1),
        ("pwa-512.png", 512, 1),
        ("apple-touch-icon.png", 180, 1),
        ("pwa-512-maskable.png", 512, 0.72),
    ):
        write_png(ROOT / name, size, render(size, scale))
        print(name)


if __name__ == "__main__":
    main()

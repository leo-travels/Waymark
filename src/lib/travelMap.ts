export type MapCamera = {
  x: number;
  y: number;
  scale: number;
};

export const HOME_CAMERA: MapCamera = { x: 0, y: 0, scale: 1 };

export type Bounds = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function cameraForPoint(px: number, py: number, width: number, height: number, scale: number): MapCamera {
  return { scale, x: width / 2 - scale * px, y: height / 2 - scale * py };
}

export function cameraForBounds(
  bounds: Bounds,
  width: number,
  height: number,
  options?: { padding?: number; minScale?: number; maxScale?: number },
): MapCamera {
  const padding = options?.padding ?? 32;
  const minScale = options?.minScale ?? 1;
  const maxScale = options?.maxScale ?? 16;
  const bw = Math.max(bounds.x1 - bounds.x0, 12);
  const bh = Math.max(bounds.y1 - bounds.y0, 12);
  const availableW = Math.max(width - padding * 2, 16);
  const availableH = Math.max(height - padding * 2, 16);
  const scale = clamp(Math.min(availableW / bw, availableH / bh), minScale, maxScale);
  const cx = (bounds.x0 + bounds.x1) / 2;
  const cy = (bounds.y0 + bounds.y1) / 2;
  return cameraForPoint(cx, cy, width, height, scale);
}

export function zoomCamera(
  camera: MapCamera,
  focalX: number,
  focalY: number,
  nextScale: number,
  minScale = 1,
  maxScale = 18,
): MapCamera {
  const scale = clamp(nextScale, minScale, maxScale);
  const px = (focalX - camera.x) / camera.scale;
  const py = (focalY - camera.y) / camera.scale;
  return { scale, x: focalX - scale * px, y: focalY - scale * py };
}

export function panCamera(camera: MapCamera, dx: number, dy: number): MapCamera {
  return { x: camera.x + dx, y: camera.y + dy, scale: camera.scale };
}

export type ProjectedPart = [number, number][];

export function projectRoute(
  lines: [number, number][][],
  project: (lon: number, lat: number) => [number, number] | null,
  maxJump: number,
): { parts: ProjectedPart[]; bounds: Bounds | null } {
  const parts: ProjectedPart[] = [];
  let bounds: Bounds | null = null;
  const include = (x: number, y: number) => {
    const current = bounds;
    if (!current) {
      bounds = { x0: x, y0: y, x1: x, y1: y };
      return;
    }
    current.x0 = Math.min(current.x0, x);
    current.y0 = Math.min(current.y0, y);
    current.x1 = Math.max(current.x1, x);
    current.y1 = Math.max(current.y1, y);
  };
  for (const line of lines) {
    let current: ProjectedPart = [];
    const flush = () => {
      if (current.length >= 2) parts.push(current);
      current = [];
    };
    for (const [lon, lat] of line) {
      const next = project(lon, lat);
      if (!next) {
        flush();
        continue;
      }
      const previous = current.length > 0 ? current[current.length - 1] : null;
      if (previous && Math.hypot(next[0] - previous[0], next[1] - previous[1]) > maxJump) flush();
      current.push(next);
      include(next[0], next[1]);
    }
    flush();
  }
  return { parts, bounds };
}

export function partsToPath(parts: readonly ProjectedPart[]): string {
  let d = "";
  for (const part of parts) {
    const first = part[0];
    if (!first || part.length < 2) continue;
    d += `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
    for (let index = 1; index < part.length; index += 1) {
      const point = part[index];
      if (!point) continue;
      d += `L${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
    }
  }
  return d;
}

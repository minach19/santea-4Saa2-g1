/** Volumes de base construits par calcul : aucun fichier 3D à charger. */
export type Vec3 = [number, number, number];
export interface Geometry {
  positions: number[];
  normals: number[];
  indices: number[];
}

const TAU = Math.PI * 2;
const unit = ([x, y, z]: Vec3): Vec3 => {
  const n = Math.hypot(x, y, z) || 1;
  return [x / n, y / n, z / n];
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Solide de révolution autour de Y ; les arêtes vives du profil restent nettes. */
export function lathe(profile: [number, number][], segments = 64): Geometry {
  const g: Geometry = { positions: [], normals: [], indices: [] };
  const dirs = profile.slice(1).map(([r, y], i) => unit([y - profile[i][1], -(r - profile[i][0]), 0]));
  dirs.forEach((d, i) => {
    const smooth = (o: Vec3 | undefined) => (o && o[0] * d[0] + o[1] * d[1] > 0.75 ? unit([d[0] + o[0], d[1] + o[1], 0]) : d);
    const ends: [number, number, Vec3][] = [[...profile[i], smooth(dirs[i - 1])], [...profile[i + 1], smooth(dirs[i + 1])]];
    const base = g.positions.length / 3;
    for (const [r, y, n] of ends) {
      for (let s = 0; s <= segments; s++) {
        const c = Math.cos((s / segments) * TAU), z = Math.sin((s / segments) * TAU);
        g.positions.push(r * c, y, r * z);
        g.normals.push(n[0] * c, n[1], n[0] * z);
      }
    }
    for (let s = 0; s < segments; s++) {
      const a = base + s, b = a + segments + 1;
      g.indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  });
  return g;
}

export const sphere = (radius: number, detail = 24): Geometry =>
  lathe(range(detail + 1).map((i) => [radius * Math.sin((i / detail) * Math.PI), -radius * Math.cos((i / detail) * Math.PI)]), detail * 2);

/** Cylindre à bords arrondis. */
export function pill(radius: number, height: number, bevel: number, segments = 48): Geometry {
  const h = height / 2 - bevel, r = radius - bevel, q = Math.PI / 2;
  const arc = (from: number, y: number) => range(9).map((i): [number, number] => [r + bevel * Math.cos(from + (i / 8) * q), y + bevel * Math.sin(from + (i / 8) * q)]);
  return lathe([[0, -height / 2], ...arc(-q, -h), ...arc(0, h), [0, height / 2]], segments);
}

/** Surface paramétrée, normales par différences finies. */
export function surface(f: (u: number, v: number) => Vec3, nu: number, nv: number): Geometry {
  const g: Geometry = { positions: [], normals: [], indices: [] }, e = 1e-3;
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = Math.min(1 - 2 * e, Math.max(2 * e, j / nv));
      const a = f(u - e, v), b = f(u + e, v), c = f(u, v - e), d = f(u, v + e);
      const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      g.positions.push(...f(u, j / nv));
      g.normals.push(...unit([p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]));
      if (i < nu && j < nv) {
        const k = i * (nv + 1) + j, l = k + nv + 1;
        g.indices.push(k, l, k + 1, k + 1, l, l + 1);
      }
    }
  }
  return g;
}

export function box(w: number, h: number, d: number, r: number): Geometry {
  const g: Geometry = { positions: [], normals: [], indices: [] }, half = [w / 2, h / 2, d / 2], steps = 5;
  const grid = (m: number) => [...range(steps + 1).map((i) => -m + (r * i) / steps), ...range(steps + 1).map((i) => m - r + (r * i) / steps)];
  for (const axis of [0, 1, 2]) {
    for (const side of [-1, 1]) {
      const a = (axis + 1) % 3, b = (axis + 2) % 3, us = grid(half[a]), vs = grid(half[b]), base = g.positions.length / 3;
      for (const u of us) {
        for (const v of vs) {
          const p = [0, 0, 0];
          p[axis] = side * half[axis]; p[a] = u; p[b] = v;
          const core = p.map((x, i) => Math.max(-half[i] + r, Math.min(half[i] - r, x)));
          const n = unit([p[0] - core[0], p[1] - core[1], p[2] - core[2]]);
          g.positions.push(core[0] + n[0] * r, core[1] + n[1] * r, core[2] + n[2] * r);
          g.normals.push(...n);
        }
      }
      for (let i = 0; i < us.length - 1; i++) {
        for (let j = 0; j < vs.length - 1; j++) {
          const k = base + i * vs.length + j, l = k + vs.length;
          g.indices.push(...(side > 0 ? [k, l, k + 1, k + 1, l, l + 1] : [k, k + 1, l, k + 1, l + 1, l]));
        }
      }
    }
  }
  return g;
}

export const torus = (R: number, r: number): Geometry =>
  surface((u, v) => [(R + r * Math.cos(v * TAU)) * Math.cos(u * TAU), (R + r * Math.cos(v * TAU)) * Math.sin(u * TAU), r * Math.sin(v * TAU)], 40, 16);

/** Cylindre entre deux points. */
export function rod(from: Vec3, to: Vec3, radius: number): Geometry {
  const d: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], w = unit(d);
  const s = unit(Math.abs(w[1]) < 0.9 ? [-w[2], 0, w[0]] : [0, w[2], -w[1]]);
  const t: Vec3 = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]];
  return surface((u, v) => {
    const c = Math.cos(u * TAU) * radius, z = Math.sin(u * TAU) * radius;
    return [from[0] + d[0] * v + s[0] * c + t[0] * z, from[1] + d[1] * v + s[1] * c + t[1] * z, from[2] + d[2] * v + s[2] * c + t[2] * z];
  }, 12, 1);
}

/** Déplace, tourne (Z puis X puis Y, en radians) et met à l'échelle. */
export function place(g: Geometry, move: Vec3, turn: Vec3 = [0, 0, 0], scale = 1): Geometry {
  const [cx, cy, cz] = turn.map(Math.cos), [sx, sy, sz] = turn.map(Math.sin);
  const spin = (x: number, y: number, z: number): Vec3 => {
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    return [x * cy + z * sy, y, z * cy - x * sy];
  };
  const map = (l: number[], f: (p: Vec3) => Vec3) => range(l.length / 3).flatMap((i) => f(spin(l[i * 3], l[i * 3 + 1], l[i * 3 + 2])));
  return { positions: map(g.positions, (p) => [p[0] * scale + move[0], p[1] * scale + move[1], p[2] * scale + move[2]]), normals: map(g.normals, (n) => n), indices: g.indices };
}

export function merge(list: Geometry[]): Geometry {
  const out: Geometry = { positions: [], normals: [], indices: [] };
  for (const g of list) {
    const base = out.positions.length / 3;
    for (const i of g.indices) out.indices.push(base + i);
    for (const p of g.positions) out.positions.push(p);
    for (const n of g.normals) out.normals.push(n);
  }
  return out;
}

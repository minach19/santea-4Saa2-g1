import { Geometry, Vec3, box, lathe, merge, pill, place, rod, sphere, surface, torus } from './geometry';

export interface Part {
  geometry: Geometry;
  color: string;
  /** 1 = opaque ; en dessous, verre. */
  alpha?: number;
  /** Lumière propre, 0 à 1, fixe ou selon le temps (s). */
  glow?: number | ((t: number) => number);
  /** Déplacement et échelle selon le temps (s). */
  motion?: (t: number) => { move?: Vec3; scale?: number };
}
export interface Model {
  parts: Part[];
  /** Demi-largeur et demi-hauteur à cadrer. */
  extent: [number, number];
  /** Inclinaison de base (x, y, z). */
  tilt: Vec3;
  /** Tourne sans arrêt autour de son axe (rad/s) ; sinon l'objet se balance. */
  spin?: number;
}

const TEAL = '#1FC7B4', CYAN = '#4FD6EE', BLUE = '#4C93FF', GREEN = '#35CF77', AMBER = '#F7AE2B', VIOLET = '#9B7BFF', WHITE = '#F1FAFC', NAVY = '#17475C';
const TAU = Math.PI * 2;

/** Double hélice : deux brins et leurs paires. */
function dna(length: number, turns: number): Model {
  const strand = (phase: number) => (v: number): Vec3 => [Math.cos(v * turns * TAU + phase) * 0.62, (v - 0.5) * length, Math.sin(v * turns * TAU + phase) * 0.62];
  const tube = (phase: number) =>
    surface((v, u) => {
      const c = strand(phase)(v), a = v * turns * TAU + phase, k = (length / (turns * TAU * 0.62)), n = Math.hypot(1, k);
      const out: Vec3 = [Math.cos(a), 0, Math.sin(a)], side: Vec3 = [Math.sin(a) * (k / n), 1 / n, -Math.cos(a) * (k / n)];
      const p = Math.cos(u * TAU) * 0.085, q = Math.sin(u * TAU) * 0.085;
      return [c[0] + out[0] * p + side[0] * q, c[1] + side[1] * q, c[2] + out[2] * p + side[2] * q];
    }, Math.round(turns * 44), 12);
  const pairs = Math.round(turns * 9), left: Geometry[] = [], right: Geometry[] = [], knots: Geometry[] = [];
  for (let i = 0; i < pairs; i++) {
    const v = (i + 0.5) / pairs, a = strand(0)(v), b = strand(Math.PI)(v), m: Vec3 = [0, a[1], 0];
    left.push(rod(a, m, 0.048)); right.push(rod(m, b, 0.048));
    knots.push(place(sphere(0.125, 10), a), place(sphere(0.125, 10), b));
  }
  return { extent: [0.85, length / 2 + 0.1], tilt: [0.12, 0, -0.42], spin: 0.55, parts: [
    { geometry: tube(0), color: TEAL }, { geometry: tube(Math.PI), color: CYAN }, { geometry: merge(left), color: WHITE }, { geometry: merge(right), color: BLUE }, { geometry: merge(knots), color: WHITE },
  ] };
}

function flask(): Model {
  const inside = (y: number) => (y > 0.28 ? 0.26 : 0.26 + ((0.28 - y) / 1.08) * 0.66);
  const wall: [number, number][] = [[0, -0.92], [0.78, -0.92], [0.86, -0.91], [0.92, -0.87], [0.945, -0.81], [0.93, -0.74], [0.38, 0.2], [0.33, 0.3], [0.305, 0.4], [0.3, 0.5], [0.3, 0.98]];
  const bubble = (x: number, z: number, r: number, delay: number): Part => ({
    geometry: sphere(r, 12), color: WHITE, alpha: 0.5, glow: 0.35,
    motion: (t) => { const k = (t * 0.32 + delay) % 1, y = -0.72 + k * 1.5; return { move: [x * inside(y), y, z * inside(y)], scale: Math.sin(k * Math.PI) }; },
  });
  return { extent: [1, 1.12], tilt: [0.2, 0, 0.14], parts: [
    { geometry: lathe([[0, -0.86], [0.76, -0.86], [0.84, -0.83], [0.87, -0.77], [0.85, -0.71], [0.53, -0.17], [0, -0.17]]), color: TEAL, alpha: 0.86, glow: 0.16 },
    bubble(0.35, 0.2, 0.075, 0), bubble(-0.4, 0.1, 0.055, 0.35), bubble(0.05, -0.35, 0.065, 0.62), bubble(-0.1, 0.4, 0.045, 0.82),
    { geometry: lathe(wall), color: '#CFF6FF', alpha: 0.13 },
    { geometry: place(torus(0.32, 0.055), [0, 0.99, 0], [Math.PI / 2, 0, 0]), color: WHITE },
  ] };
}

function calendar(): Model {
  const tiles: Geometry[] = [];
  let today: Geometry | null = null;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const g = place(box(0.27, 0.23, 0.08, 0.035), [-0.57 + c * 0.38, 0.13 - r * 0.33, 0.19]);
    if (r === 1 && c === 2) today = g; else if (r !== 2 || c < 3) tiles.push(g);
  }
  return { extent: [1.05, 1.08], tilt: [0.16, -0.42, 0.04], parts: [
    { geometry: place(box(1.8, 1.62, 0.32, 0.13), [0, -0.1, 0]), color: WHITE },
    { geometry: place(box(1.86, 0.46, 0.38, 0.13), [0, 0.6, 0]), color: BLUE },
    { geometry: merge(tiles), color: '#A9C9F5' },
    { geometry: today as unknown as Geometry, color: TEAL, glow: (t) => 0.25 + 0.2 * Math.sin(t * 2.2) },
    { geometry: merge([-0.5, 0.5].map((x) => place(pill(0.065, 0.42, 0.06, 24), [x, 0.84, 0]))), color: CYAN },
  ] };
}

function heart(): Model {
  const skin = surface((u, v) => {
    const a = u * TAU, k = Math.sin(v * Math.PI) ** 0.86, s = Math.sin(a);
    return [(16 * s ** 3 * k) / 16, ((13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k + 2) / 16, Math.cos(v * Math.PI) * 0.52];
  }, 96, 48);
  const beat = (t: number) => { const k = t % 1.25; return Math.exp(-((k - 0.12) ** 2) / 0.004) + 0.55 * Math.exp(-((k - 0.36) ** 2) / 0.006); };
  return { extent: [1.12, 1.08], tilt: [0.08, -0.3, 0], parts: [
    { geometry: skin, color: GREEN, glow: (t) => 0.1 + 0.16 * beat(t), motion: (t) => ({ scale: 1 + 0.07 * beat(t) }) },
    { geometry: place(torus(1.22, 0.022), [0, 0, 0], [1.25, 0, 0.3]), color: CYAN, glow: 0.4 },
  ] };
}

function apple(): Model {
  const profile = Array.from({ length: 49 }, (_, i): [number, number] => {
    const a = (i / 48) * Math.PI, r = Math.sin(a) * (0.93 - 0.1 * Math.cos(a)), y = -Math.cos(a) * 0.86;
    return [r, y > 0 ? y - 0.36 * Math.exp(-((r / 0.27) ** 2)) : y * 0.94 + 0.24 * Math.exp(-((r / 0.36) ** 2))];
  });
  const leaf = surface((u, v) => { const w = Math.sin(Math.PI * u) * 0.2, x = (v - 0.5) * 2; return [u * 0.72, x * w * 0.9, 0.12 * Math.sin(u * Math.PI) + Math.abs(x) * 0.07]; }, 24, 12);
  return { extent: [1.05, 1.18], tilt: [0.32, 0, 0.1], parts: [
    { geometry: place(lathe(profile, 64), [0, -0.16, 0]), color: AMBER },
    { geometry: rod([0, 0.3, 0], [0.09, 0.98, 0], 0.045), color: '#8A5A2B' },
    { geometry: place(leaf, [0.06, 0.74, 0], [-0.5, 0, 0.42]), color: GREEN },
  ] };
}

function dumbbell(): Model {
  const along = (g: Geometry, x: number) => place(g, [x, 0, 0], [0, 0, Math.PI / 2]);
  const both = (g: Geometry, x: number) => merge([along(g, x), along(g, -x)]);
  return { extent: [1.18, 0.8], tilt: [0.3, -0.62, 0.34], parts: [
    { geometry: along(pill(0.1, 2.2, 0.05), 0), color: WHITE },
    { geometry: both(pill(0.68, 0.26, 0.07), 0.6), color: VIOLET },
    { geometry: both(pill(0.5, 0.2, 0.06), 0.85), color: '#7355E0' },
  ] };
}

function capsule(): Model {
  const cap = (sign: number) => lathe(sign > 0
    ? [[0.4, 0], [0.4, 0.5], ...Array.from({ length: 13 }, (_, i): [number, number] => [0.4 * Math.cos((i / 12) * (Math.PI / 2)), 0.5 + 0.4 * Math.sin((i / 12) * (Math.PI / 2))])]
    : [...Array.from({ length: 13 }, (_, i): [number, number] => [0.4 * Math.sin((i / 12) * (Math.PI / 2)), -0.5 - 0.4 * Math.cos((i / 12) * (Math.PI / 2))]), [0.4, 0]]);
  const float = (d: number) => (t: number) => ({ move: [0, 0.05 * Math.sin(t * 1.4 + d), 0] as Vec3 });
  return { extent: [1.1, 1.05], tilt: [0.15, 0, -0.62], parts: [
    { geometry: cap(1), color: CYAN }, { geometry: cap(-1), color: WHITE },
    { geometry: place(torus(0.402, 0.014), [0, 0, 0], [Math.PI / 2, 0, 0]), color: NAVY },
    { geometry: place(pill(0.3, 0.16, 0.06), [0.78, 0.3, 0.1], [1.1, 0, 0.5]), color: TEAL, motion: float(0) },
    { geometry: place(pill(0.23, 0.14, 0.05), [-0.74, -0.32, 0.25], [0.9, 0, -0.5]), color: WHITE, motion: float(2) },
  ] };
}

function people(): Model {
  const bust = (x: number, z: number, s: number) => merge([
    place(sphere(0.34, 22), [x, 0.44 * s, z], [0, 0, 0], s),
    place(lathe([[0, -0.78], [0.62, -0.78], [0.68, -0.72], [0.66, -0.5], [0.56, -0.26], [0.38, -0.09], [0.18, -0.02], [0, 0]]), [x, 0.04 * s, z], [0, 0, 0], s),
  ]);
  return { extent: [1.2, 0.95], tilt: [0.12, -0.25, 0], parts: [
    { geometry: bust(0.02, 0.3, 1), color: CYAN }, { geometry: bust(-0.72, -0.35, 0.8), color: TEAL }, { geometry: bust(0.76, -0.35, 0.8), color: WHITE },
  ] };
}

function servers(): Model {
  const rows = [0.62, 0, -0.62];
  return { extent: [1.05, 1.02], tilt: [0.28, -0.6, 0], parts: [
    { geometry: merge(rows.map((y) => place(box(1.7, 0.5, 1.1, 0.12), [0, y, 0]))), color: NAVY },
    { geometry: merge(rows.map((y) => place(box(0.74, 0.07, 0.05, 0.02), [0.36, y, 0.56]))), color: CYAN, glow: 0.35 },
    ...rows.flatMap((y, i) => [0, 1].map((k): Part => ({ geometry: place(sphere(0.062, 12), [-0.62 + k * 0.22, y, 0.56]), color: k ? AMBER : GREEN, glow: (t) => 0.45 + 0.45 * Math.sin(t * (2 + i) + k * 2) }))),
  ] };
}

const MODELS: Readonly<Record<string, () => Model>> = {
  accueil: () => dna(2.5, 1.35), analyses: flask, rendezvous: calendar, sante: heart, nutrition: apple, coaching: dumbbell,
  pharmacie: capsule, utilisateurs: people, dossier: people, supervision: servers, connexion: () => ({ ...dna(5.4, 2.7), extent: [2.85, 1.95], tilt: [0.12, 0, -1.12] }),
};
export const modelFor = (id: string): Model => (MODELS[id] ?? MODELS['accueil'])();

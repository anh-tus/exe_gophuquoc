/**
 * Geometry for the stylised island map.
 *
 * The outline is hand-simplified from approximate coordinates. It is for choosing
 * an area, not for navigation; the UI labels it as illustrative.
 */
/** `reach` and `nudge` place the label away from its point so labels never overlap. */
export type Area = { name: string; lat: number; lon: number; side: 'left' | 'right'; reach: number; nudge: number };

export const AREAS: Area[] = [
  { name: 'Dương Đông', lat: 10.214, lon: 103.961, side: 'left', reach: 34, nudge: 0 },
  { name: 'Bãi Trường', lat: 10.163, lon: 103.972, side: 'left', reach: 34, nudge: 14 },
  { name: 'Bãi Sao', lat: 10.052, lon: 104.036, side: 'right', reach: 20, nudge: -14 },
  { name: 'Mũi Ông Đội', lat: 10.006, lon: 104.044, side: 'left', reach: 58, nudge: 48 },
  { name: 'An Thới', lat: 10.022, lon: 104.013, side: 'left', reach: 34, nudge: -4 },
];

/** A service may name more than one place, such as "Dương Đông & Toàn đảo". */
export const inArea = (place: string, area: string) => !area || place.includes(area);

export const MAP = { width: 420, height: 560 };
const WEST = 103.75;
const NORTH = 10.475;

export const project = (lat: number, lon: number): [number, number] => [(lon - WEST) * 984, (NORTH - lat) * 1000];

const COAST: Array<[number, number]> = [
  [10.372, 103.836], [10.392, 103.858], [10.4, 103.89], [10.418, 103.925], [10.438, 103.962], [10.447, 104.0], [10.436, 104.035],
  [10.421, 104.064], [10.392, 104.084], [10.352, 104.083], [10.312, 104.08], [10.27, 104.078], [10.228, 104.07], [10.186, 104.054],
  [10.15, 104.044], [10.118, 104.05], [10.084, 104.046], [10.055, 104.04], [10.034, 104.037], [10.012, 104.053], [10.001, 104.046],
  [10.012, 104.026], [10.012, 104.008], [10.034, 104.003], [10.066, 103.997], [10.108, 103.986], [10.152, 103.973], [10.19, 103.963],
  [10.216, 103.954], [10.246, 103.94], [10.272, 103.918], [10.292, 103.892], [10.31, 103.868], [10.33, 103.856], [10.352, 103.85],
];

/** Closed Catmull-Rom curve through the points, written as cubic Béziers. */
function smooth(points: Array<[number, number]>): string {
  const at = (index: number) => points[(index + points.length) % points.length];
  const f = (value: number) => value.toFixed(1);
  let path = `M${f(points[0][0])} ${f(points[0][1])}`;
  points.forEach((_, index) => {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    path += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  });
  return `${path}Z`;
}

export const ISLAND_PATH = smooth(COAST.map(([lat, lon]) => project(lat, lon)));
/** Forested hills of the north and the central ridge. */
export const HILL_PATHS = [
  [[10.41, 103.95], [10.42, 104.0], [10.395, 104.045], [10.34, 104.05], [10.3, 104.02], [10.325, 103.965], [10.37, 103.93]],
  [[10.28, 104.03], [10.25, 104.05], [10.19, 104.03], [10.17, 104.012], [10.22, 104.005]],
].map((ring) => smooth(ring.map(([lat, lon]) => project(lat, lon))));
/** The An Thới archipelago, largest islet first. */
export const ISLETS = [[9.962, 104.017, 9, 13], [9.985, 104.03, 4, 5], [9.94, 104.0, 5, 4], [9.935, 104.034, 4, 6]].map(([lat, lon, rx, ry]) => {
  const [cx, cy] = project(lat, lon);
  return { cx, cy, rx, ry };
});

import type { YearReviewVisitMap } from "@/lib/year-review";

type Point = { x: number; y: number };

// The outline and the catalog markers share one projection, centred on 26° E.
const project = (lon: number, lat: number): Point => ({
  x: 236 + (lon - 26) * 50 * Math.cos((lat * Math.PI) / 180),
  y: 20 + (70.1 - lat) * 50,
});

const outline = (vertices: [number, number][]) =>
  vertices
    .map(([lon, lat]) => {
      const { x, y } = project(lon, lat);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

export const finland = outline([
  [20.55, 69.06],
  [20.75, 69.04],
  [21, 69.23],
  [21.28, 69.31],
  [21.64, 69.27],
  [21.82, 69.15],
  [22.45, 68.98],
  [23.06, 68.68],
  [23.64, 68.7],
  [24.03, 68.8],
  [24.88, 68.56],
  [25.19, 68.82],
  [25.68, 68.89],
  [25.81, 69.29],
  [26.46, 69.94],
  [27.01, 70.09],
  [27.72, 70.06],
  [28.13, 69.82],
  [28.85, 69.68],
  [29.24, 69.68],
  [29.34, 69.47],
  [28.82, 69.11],
  [28.43, 68.91],
  [28.46, 68.54],
  [28.82, 68.19],
  [29.34, 68.08],
  [29.57, 67.48],
  [30, 67.13],
  [29.08, 66.94],
  [29.59, 66.35],
  [29.98, 65.72],
  [29.71, 65.56],
  [29.66, 65.26],
  [29.9, 65.08],
  [29.58, 64.78],
  [30.07, 64.61],
  [30.59, 64.23],
  [30.19, 63.96],
  [30.53, 63.74],
  [30.48, 63.47],
  [31.26, 63.23],
  [31.59, 62.91],
  [31.16, 62.49],
  [30.14, 61.86],
  [29.62, 61.56],
  [28.82, 61.13],
  [27.81, 60.55],
  [27.43, 60.47],
  [27.12, 60.58],
  [26.91, 60.42],
  [26.63, 60.5],
  [26.45, 60.35],
  [26.13, 60.43],
  [25.94, 60.24],
  [25.68, 60.31],
  [25.42, 60.17],
  [25.22, 60.22],
  [25.04, 60.13],
  [24.83, 60.16],
  [24.57, 60.08],
  [24.41, 59.98],
  [24.29, 60.07],
  [23.98, 59.99],
  [23.67, 59.93],
  [23.46, 59.96],
  [22.89, 59.81],
  [23.19, 60.04],
  [22.92, 60.2],
  [22.63, 60.05],
  [22.44, 60.23],
  [22.28, 60.4],
  [21.92, 60.34],
  [21.68, 60.58],
  [21.43, 60.49],
  [21.31, 60.81],
  [21.42, 61.08],
  [21.5, 61.28],
  [21.43, 61.54],
  [21.62, 61.68],
  [21.33, 61.99],
  [21.34, 62.24],
  [21.13, 62.45],
  [21.18, 62.76],
  [21.55, 63.03],
  [21.48, 63.19],
  [21.91, 63.27],
  [22.29, 63.32],
  [22.19, 63.53],
  [22.7, 63.69],
  [22.96, 63.88],
  [23.45, 64.05],
  [23.86, 64.13],
  [24.14, 64.41],
  [24.5, 64.68],
  [24.82, 64.84],
  [25.43, 64.93],
  [25.28, 65.07],
  [25.35, 65.33],
  [25.14, 65.55],
  [24.71, 65.64],
  [24.53, 65.78],
  [24.15, 65.79],
  [23.94, 66.17],
  [23.65, 66.45],
  [24, 66.8],
  [23.57, 67.17],
  [23.48, 67.49],
  [23.67, 67.81],
  [23.31, 68.13],
  [22.83, 68.38],
  [22.35, 68.47],
  [21.68, 68.57],
  [21.18, 68.75],
]);
export const islands = [
  outline([
    [19.52, 60.23],
    [19.85, 60.38],
    [20.24, 60.32],
    [20.14, 60.03],
    [19.91, 60.11],
    [19.73, 60.02],
  ]),
  outline([
    [21.34, 60.14],
    [21.76, 60.23],
    [22.06, 60.08],
    [21.65, 59.98],
  ]),
  outline([
    [24.47, 65.02],
    [24.75, 65.07],
    [25.03, 64.96],
    [24.7, 64.92],
  ]),
  outline([
    [21.02, 63.2],
    [21.18, 63.32],
    [21.4, 63.26],
    [21.24, 63.12],
  ]),
];

export const locate = ({ point }: YearReviewVisitMap["destinations"][number]) =>
  point && point.lat >= 59.5 && point.lat <= 70.2 && point.lon >= 19 && point.lon <= 32
    ? project(point.lon, point.lat)
    : null;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Find the busiest small area without changing the map scale for sparse years.
export const getInset = (points: (Point | null)[]) => {
  const cells = new Map<string, { center: Point; count: number }>();
  for (const point of points) {
    if (!point) continue;
    const key = `${Math.floor(point.x / 16)}:${Math.floor(point.y / 16)}`;
    const cell = cells.get(key) ?? { center: point, count: 0 };
    cell.count++;
    cells.set(key, cell);
  }
  const busiest = [...cells.values()].sort((a, b) => b.count - a.count)[0];
  if (!busiest || busiest.count < 4) return null;
  const center = busiest.center;
  return {
    center,
    points: points.map((point) =>
      point && distance(point, center) <= 16
        ? { x: 89 + (point.x - center.x) * 4.5, y: 225 + (point.y - center.y) * 4.5 }
        : null,
    ),
  };
};

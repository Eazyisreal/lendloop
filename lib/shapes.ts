import type { Category } from "./labels";

/** Silhouettes on a 96 x 96 grid. `cut` is the part painted back in the panel colour. */
type Shape = { solid: string; cut?: string };

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const drill: Shape = {
  solid:
    "M14 22h40q4 0 4 4v18q0 4-4 4H14q-6 0-6-6V28q0-6 6-6zM56 27h12v16H56zM66 33h24v4H66zM15 46h17l5 26H20zM16 70h28q3 0 3 3v10q0 3-3 3H16q-3 0-3-3V73q0-3 3-3zM33 46h8q0 10-6 12z",
  cut: "M15 29h4v12h-4zM23 29h4v12h-4zM31 29h4v12h-4z",
};
const saw: Shape = {
  solid:
    "M4 40 66 26v36l-6-5-4 4-5-6-4 4-5-6-4 4-5-6-4 4-5-6-4 4-5-6-4 2zM62 22h16q12 0 12 12v24q0 12-12 12H62z",
  cut: "M71 33h5q4 0 4 4v18q0 4-4 4h-5z",
};
const hammer: Shape = {
  solid: "M16 14h12v4h30q20 0 24 20-10-8-22-6v4H28v4H16zM41 34h13l2 48q0 6-6 6h-5q-6 0-6-6z",
};
const spanner: Shape = {
  solid: "M36 8v20l12 8 12-8V8a22 22 0 0 1-4 40v32a8 8 0 0 1-16 0V48a22 22 0 0 1-4-40z",
  cut: circle(48, 79, 3.5),
};
const screwdriver: Shape = {
  solid: "M42 6h12q6 0 6 6v24l-5 8H41l-5-8V12q0-6 6-6zM45 42h6v36h-6zM43 76h10l-2 14h-6z",
  cut: "M43 13h3v20h-3zM50 13h3v20h-3z",
};
const ladder: Shape = {
  solid: "M26 6h8v84h-8zM62 6h8v84h-8zM30 16h36v7H30zM30 34h36v7H30zM30 52h36v7H30zM30 70h36v7H30z",
};
const spade: Shape = {
  solid: "M36 6h24q4 0 4 4v10q0 4-12 4v28h16v16q0 14-20 22-20-8-20-22V52h16V24q-12 0-12-4V10q0-4 4-4z",
  cut: "M40 12h16v6H40z",
};
const rake: Shape = {
  solid:
    "M45 4h6v60h-6zM18 60h60v8H18zM18 66h5v20h-5zM29 66h5v20h-5zM40 66h5v20h-5zM51 66h5v20h-5zM62 66h5v20h-5zM73 66h5v20h-5z",
};
const mower: Shape = {
  solid: `M4 14h18v6h-9l20 34h-8L4 20zM36 34h26v18H36zM42 28h14v8H42zM26 50h46q6 0 8 7l3 13H18z${circle(28, 74, 11)}${circle(72, 74, 11)}`,
  cut: `${circle(28, 74, 4)}${circle(72, 74, 4)}`,
};
const pan: Shape = {
  solid: `${circle(36, 54, 28)}M58 34 84 14q6-4 9 1t-3 9L64 44z`,
  cut: circle(88, 18, 2),
};
const mixer: Shape = {
  solid:
    "M20 14h50q14 0 14 13T70 40H36v32h44q6 0 6 6v8H12v-8q0-6 6-6h2V40q-8 0-8-13t8-13zM60 38h6v14h-6zM44 50h38q-1 20-19 20T44 50z",
  cut: circle(72, 27, 4),
};
const tent: Shape = {
  solid: "M45 14 41 8h5l2 3 2-3h5l-4 6 43 68H2z",
  cut: "M48 40 62 82H34z",
};
const toolbox: Shape = {
  solid:
    "M34 16h28q7 0 7 7v11h15q6 0 6 6v38q0 6-6 6H12q-6 0-6-6V40q0-6 6-6h15V23q0-7 7-7z",
  cut: "M36 25h24v9H36zM6 54h34v4H6zM56 54h34v4H56zM45 50h6v12h-6z",
};

const BY_NAME: [RegExp, Shape][] = [
  [/screwdriver/i, screwdriver],
  [/drill/i, drill],
  [/saw\b/i, saw],
  [/hammer|mallet/i, hammer],
  [/spanner|wrench/i, spanner],
  [/ladder/i, ladder],
  [/mower/i, mower],
  [/rake/i, rake],
  [/spade|shovel/i, spade],
  [/mixer|blender/i, mixer],
  [/\bpan\b|skillet|wok/i, pan],
  [/tent\b/i, tent],
];

const BY_CATEGORY: Record<Category, Shape> = {
  "power-tools": drill,
  "hand-tools": spanner,
  garden: spade,
  kitchen: pan,
  camping: tent,
  other: toolbox,
};

/** Draws the tool that was named, or a typical one from its category. */
export function shapeFor(name: string, category: Category): Shape {
  return BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ?? BY_CATEGORY[category];
}

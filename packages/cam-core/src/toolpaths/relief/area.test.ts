import type {
  FlipAxis,
  Model,
  Operation,
  PocketStrategy,
  Point,
  ProjectDocument,
  ReliefFinishOperation,
  ReliefRoughOperation,
  RoughingBoundary,
  Shape,
  Tool,
} from "@furrow/document";
import {
  ballEndMill,
  DRAWING_ID,
  endMill,
  fullDocument,
  reliefFinish,
  reliefRough,
} from "@furrow/document/fixtures";
import { describe, expect, it, vi } from "vitest";
import { polygonPath } from "../../geometry/path";
import { modelFlatFaces } from "../../scene/flat-faces";
import { flipPoint2 } from "../../scene/sides";
import type { Vec3 } from "../../scene/stock";
import { generateToolpath, toolpathInputs, toolpathKey } from "../generate";
import { expectFeedsAboveModel, expectNoLinkThroughStock, placed, rect } from "../link-test-utils";
import { type Toolpath, ToolpathBuilder } from "../toolpath";
import { CentreArea, chainRuns, linkInside, samplesInside, shapesArea } from "./area";
import { edgeLaps } from "./finish";
import { clipLine } from "./waterline";

const SIZE = 30;
const DEPTH = 10;
const FLOOR = -8;
const SAFE_Z = 5;

/** The rim's height at `x`: a wave between 0 and -2. */
const wave = (x: number) => -1 + Math.cos((x * Math.PI) / 10);

/** A 30 × 30 × 10 box: a 6 mm wide rim, wavy along X, round a flat floor 8 mm down. */
const BOX = placed(SIZE, SIZE, DEPTH);
const boxMesh = (() => {
  const triangles: number[] = rect(0, 0, SIZE, SIZE, FLOOR);
  const strip = (x0: number, x1: number, y0: number, y1: number) => {
    for (let x = x0; x < x1 - 1e-9; x += 0.5) {
      const [a, b] = [wave(x), wave(x + 0.5)];
      triangles.push(x, y0, a, x + 0.5, y0, b, x + 0.5, y1, b);
      triangles.push(x, y0, a, x + 0.5, y1, b, x, y1, a);
    }
  };
  strip(0, SIZE, 0, 6);
  strip(0, SIZE, 24, SIZE);
  strip(0, 6, 6, 24);
  strip(24, SIZE, 6, 24);
  return new Float32Array(triangles);
})();

/** A flat model at the bottom of its box, so every area is cleared to the same depth. */
const flatMesh = new Float32Array([...rect(0, 0, SIZE, SIZE, -4), ...rect(0, 0, 0.01, 0.01, 0)]);

/** The same, reaching its bottom, where holding tabs stand. */
const deepMesh = new Float32Array([
  ...rect(0, 0, SIZE, SIZE, -DEPTH),
  ...rect(0, 0, 0.01, 0.01, 0),
]);

const square = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

const AREAS: Record<string, Point[][]> = {
  ring: [square(0, 0, SIZE, SIZE), square(6, 6, 24, 24)],
  concave: [
    [
      [3, 3],
      [27, 3],
      [27, 12],
      [14, 10],
      [12, 27],
      [3, 27],
    ],
  ],
  separate: [square(2, 2, 10, 12), square(18, 15, 28, 27)],
  // 1 mm apart, less than either tool.
  gap: [square(2, 2, 14.5, 28), square(15.5, 2, 28, 28)],
};

function shapeOf(rings: Point[][], id = "00000000-0000-4000-8000-0000000000a1"): Shape {
  return {
    id,
    name: "Area",
    layer: "0",
    drawingId: DRAWING_ID,
    paths: rings.map((ring) => polygonPath(ring)),
  };
}

const SHAPES: RoughingBoundary = { type: "shapes" };
const rougher: Tool = { ...endMill, diameter: 3, stepDown: 2, fluteLength: 20 };
const ball: Tool = { ...ballEndMill, diameter: 2, stepDown: 2, fluteLength: 20 };

const rough = (strategy: PocketStrategy, changes = {}): ReliefRoughOperation => ({
  ...reliefRough,
  tool: rougher,
  params: {
    ...reliefRough.params,
    modelId: BOX.id,
    strategy,
    stockToLeave: 0.2,
    boundary: SHAPES,
    ...changes,
  },
});
const finish = (
  strategy: ReliefFinishOperation["params"]["strategy"],
  changes = {},
): ReliefFinishOperation => ({
  ...reliefFinish,
  tool: ball,
  params: {
    ...reliefFinish.params,
    modelId: BOX.id,
    strategy,
    stepOver: 30,
    boundary: SHAPES,
    ...changes,
  },
});

const STRATEGIES: Record<string, (changes?: object) => Operation> = {
  offset: (changes) => rough({ type: "offset" }, changes),
  peel: (changes) => rough({ type: "peel", start: "centre" }, changes),
  linear: (changes) => rough({ type: "linear", angle: 45 }, changes),
  parallel: (changes) => finish({ type: "parallel", angle: 30, direction: "zigzag" }, changes),
  spiral: (changes) => finish({ type: "spiral", start: "outside" }, changes),
  waterline: (changes) => finish({ type: "waterline", stepDown: 1, fillShallow: false }, changes),
  filled: (changes) => finish({ type: "waterline", stepDown: 1, fillShallow: true }, changes),
};

function project(operations: Operation[], shapes: Shape[], models: Model[] = [BOX]) {
  const doc = fullDocument();
  return {
    ...doc,
    machine: null,
    stock: {
      ...doc.stock,
      width: SIZE,
      height: SIZE,
      thickness: 12,
      touchOff: null,
      twoSided: null,
      tabs: null,
    },
    models,
    geometry: shapes,
    operations: operations.map((operation) => ({
      ...operation,
      targets: shapes.map(({ id }) => ({ shapeId: id, paths: null })),
    })),
  } as ProjectDocument;
}

function cut(document: ProjectDocument, mesh: Float32Array, index = 0): Toolpath {
  const input = toolpathInputs(document)[index];
  if (!input) throw new Error("no input");
  return generateToolpath(input, { mesh: () => mesh });
}

/** How far `p` is outside the area of `rings` (even-odd), 0 inside: not the code under test. */
function outsideBy([x, y]: Point, rings: Point[][]): number {
  let inside = false;
  let nearest = Infinity;
  for (const ring of rings) {
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length] as Point;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    });
  }
  return inside ? 0 : nearest;
}

/** The furthest outside `rings` any feed takes the tool's centre, or a rapid below the safe height. */
function strays({ moves }: Toolpath, rings: Point[][]): number {
  let worst = 0;
  moves.forEach(({ kind, to }, i) => {
    const from = moves[i - 1]?.to ?? to;
    if (kind === "rapid" && from[2] >= SAFE_Z && to[2] >= SAFE_Z) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.1));
    for (let k = 0; k <= steps; k++) {
      const at = (j: 0 | 1) => from[j] + ((to[j] - from[j]) * k) / steps;
      worst = Math.max(worst, outsideBy([at(0), at(1)], rings));
    }
  });
  return worst;
}

const feeds = ({ moves }: Toolpath) => moves.filter(({ kind }) => kind === "feed");

/** Points along every feed, 0.2 mm apart at most. */
function cutPoints({ moves }: Toolpath): Vec3[] {
  return moves.flatMap(({ kind, to }, i) => {
    const from = moves[i - 1]?.to ?? to;
    if (kind !== "feed") return [];
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.2));
    return Array.from({ length: steps + 1 }, (_, k): Vec3 => {
      const at = (j: 0 | 1 | 2) => from[j] + ((to[j] - from[j]) * k) / steps;
      // A plunge starts above the stock: what counts is where it ends.
      return [at(0), at(1), steps === 1 ? to[2] : at(2)];
    });
  });
}

/** What rounding and the offsets' arcs may take the tool's centre outside the area. */
const TOLERANCE = 0.02;

describe("3D operations within shapes (#699)", () => {
  for (const [name, rings] of Object.entries(AREAS)) {
    for (const [strategy, operation] of Object.entries(STRATEGIES)) {
      it.each([false, true])(`${strategy} stays in the ${name} (rest: %s)`, (rest) => {
        // Waterline needs walls, the others something to clear everywhere.
        const mesh = strategy === "waterline" ? boxMesh : flatMesh;
        // Clears some of the area, so a rest operation has gaps to cross.
        const before = {
          ...rough({ type: "offset" }, { stepOver: 60 }),
          id: "00000000-0000-4000-8000-0000000000b1",
          tool: { ...rougher, diameter: 5 },
        };
        const operations = rest ? [before, operation({ rest })] : [operation()];
        const toolpath = cut(project(operations, [shapeOf(rings)]), mesh, operations.length - 1);
        // A waterline may have no wall in an area, and a rest operation nothing left.
        if (!rest && strategy !== "waterline") expect(feeds(toolpath).length).toBeGreaterThan(0);
        expect(strays(toolpath, rings)).toBeLessThan(TOLERANCE);
      });
    }
  }

  for (const [name, rings] of Object.entries(AREAS)) {
    it.each(Object.keys(STRATEGIES))(`%s never cuts into the model in the ${name}`, (strategy) => {
      const operation = (STRATEGIES[strategy] as () => Operation)();
      const toolpath = cut(project([operation], [shapeOf(rings)]), boxMesh);
      // The rim's flat strips meet in creases: what passes cut between cells.
      expectFeedsAboveModel(toolpath, operation.tool, BOX, boxMesh, 0.03);
    });

    it.each(["offset", "peel", "linear"])(
      `%s links cut no deeper than a level in the ${name}`,
      (strategy) => {
        const operation = (STRATEGIES[strategy] as () => Operation)();
        const toolpath = cut(project([operation], [shapeOf(rings)]), deepMesh);
        expect(feeds(toolpath).length).toBeGreaterThan(0);
        expectNoLinkThroughStock(toolpath, operation.tool, SIZE, SIZE);
      },
    );
  }

  // 28 facets are 0.09 mm off the circle fitted to them, which may be 0.1 mm off at most.
  describe.each([28, 64, 180])("of a disc's outline less its flat half, in %i facets", (facets) => {
    // Its left half a dome, its right half flat: both drawings follow the right half's edge,
    // the outline as a circle and the level as the mesh's facets.
    const point = (i: number): Point => [
      15 + 14 * Math.cos((2 * Math.PI * i) / facets),
      15 + 14 * Math.sin((2 * Math.PI * i) / facets),
    ];
    const disc = new Float32Array(
      Array.from({ length: facets }, (_, i) => {
        const [a, b] = [point(i), point(i + 1)];
        const flat = (a[0] + b[0]) / 2 > 15;
        return [15, 15, flat ? -3 : 0, ...a, flat ? -3 : -5, ...b, flat ? -3 : -5];
      }).flat(),
    );
    const model: Model = {
      ...BOX,
      bounds: { min: [1, 1, -5], max: [29, 29, 0] },
      placement: { ...BOX.placement, depth: 5, position: [1, 1] },
    };
    const { levels, outline } = modelFlatFaces(disc, model);
    const shape = { ...shapeOf([]), paths: [...outline, ...(levels[0]?.paths ?? [])] };

    it("is one area, without slivers along the edge they share", () => {
      expect(levels).toHaveLength(1);
      expect(shapesArea([shape], { min: [1, 1], max: [29, 29] }).rings).toHaveLength(1);
    });

    it.each(Object.keys(STRATEGIES))("%s cuts nothing in the flat half", (strategy) => {
      const operation = (STRATEGIES[strategy] as () => Operation)();
      const toolpath = cut(project([operation], [shape], [model]), disc);
      expect(feeds(toolpath).length).toBeGreaterThan(0);
      const furthest = Math.max(...cutPoints(toolpath).map(([x]) => x));
      expect(furthest).toBeLessThan(15 + TOLERANCE);
    });
  });

  it.each(["offset", "peel", "linear", "parallel", "spiral", "filled"])(
    "%s clears what a larger tool left, without cutting into the model",
    (strategy) => {
      const before = {
        ...rough({ type: "offset" }, { stockToLeave: 0.5 }),
        id: "00000000-0000-4000-8000-0000000000b1",
        tool: { ...rougher, diameter: 12 },
      };
      const operation = (STRATEGIES[strategy] as (changes: object) => Operation)({ rest: true });
      const document = project([before, operation], [shapeOf([square(3, 3, 27, 27)])]);
      const toolpath = cut(document, boxMesh, 1);
      expect(feeds(toolpath).length).toBeGreaterThan(0);
      expectFeedsAboveModel(toolpath, operation.tool, BOX, boxMesh, 0.03);
    },
  );

  it("follows walls with waterline, and only inside the area", () => {
    const rings = [square(3, 3, 15, 15)];
    const document = project(
      [finish({ type: "waterline", stepDown: 1, fillShallow: false })],
      [shapeOf(rings)],
    );
    const toolpath = cut(document, boxMesh);
    expect(feeds(toolpath).length).toBeGreaterThan(0);
    expect(strays(toolpath, rings)).toBeLessThan(TOLERANCE);
  });

  it.each(["parallel", "spiral"])("%s finishes the whole rim, not the floor", (strategy) => {
    const rings = AREAS.ring as Point[][];
    const operation = (STRATEGIES[strategy] as () => Operation)();
    const toolpath = cut(project([operation], [shapeOf(rings)]), boxMesh);
    for (const { to } of toolpath.moves) {
      // The ball's tip stays on the rim, whose lowest point is -2, though the floor is beside it.
      expect(to[2]).toBeGreaterThan(-2.05);
    }
    // Some pass comes within a step-over of every point of the rim, its edges included.
    const points = cutPoints(toolpath);
    for (let x = 0; x <= SIZE; x += 1.5) {
      for (let y = 0; y <= SIZE; y += 1.5) {
        if (outsideBy([x, y], rings) > 0) continue;
        const nearest = Math.min(...points.map(([px, py]) => Math.hypot(px - x, py - y)));
        expect(nearest).toBeLessThan(0.62);
      }
    }
  });

  it.each(["linear", "parallel", "spiral"])("%s cuts an arm between two passes", (strategy) => {
    // An arm 0.2 mm wide, narrower than the passes are apart.
    const rings = [square(5, 10.1, 25, 10.3)];
    const operation = (STRATEGIES[strategy] as () => Operation)();
    const toolpath = cut(project([operation], [shapeOf(rings)]), flatMesh);
    const xs = feeds(toolpath).map(({ to }) => to[0]);
    expect(Math.min(...xs)).toBeCloseTo(5);
    expect(Math.max(...xs)).toBeCloseTo(25);
    expect(strays(toolpath, rings)).toBeLessThan(TOLERANCE);
  });

  it("clears one side of a hole before the other, instead of crossing it on every row", () => {
    const parallel = finish({ type: "parallel", angle: 0, direction: "zigzag" });
    const { moves } = cut(project([parallel], [shapeOf(AREAS.ring as Point[][])]), flatMesh);
    const entries = moves.filter(
      ({ kind, to }, i) =>
        kind === "rapid" && to[2] >= SAFE_Z && (moves[i - 1]?.to[2] ?? 0) < SAFE_Z,
    );
    expect(entries.length).toBeLessThan(8);
  });

  it("is cut off at the model's outline", () => {
    const shape = shapeOf([square(-10, -10, 8, 8)]);
    const toolpath = cut(project([rough({ type: "offset" })], [shape]), flatMesh);
    expect(feeds(toolpath).length).toBeGreaterThan(0);
    expect(strays(toolpath, [square(0, 0, 8, 8)])).toBeLessThan(TOLERANCE);
  });

  it.each(Object.keys(STRATEGIES))("%s cuts nothing without an area on the model", (strategy) => {
    const operation = (STRATEGIES[strategy] as () => Operation)();
    const empty = { code: "toolpath.boundaryEmpty" };
    const off = cut(project([operation], [shapeOf([square(40, 40, 50, 50)])]), flatMesh);
    expect(off).toEqual({ moves: [], warnings: [empty] });

    const path = { ...polygonPath(square(2, 2, 8, 8)), closed: false };
    const open = cut(project([operation], [{ ...shapeOf([]), paths: [path] }]), flatMesh);
    expect(open).toEqual({
      moves: [],
      warnings: [{ code: "toolpath.skippedOpenBoundary", values: { count: 1 } }, empty],
    });
  });

  it("recomputes when the shapes move, not when the stock is resized", () => {
    const document = project([rough({ type: "offset" })], [shapeOf(AREAS.concave as Point[][])]);
    const key = (doc: ProjectDocument) => toolpathInputs(doc).map(toolpathKey);
    const moved = { ...document, geometry: [shapeOf([square(1, 1, 9, 9)])] };
    expect(key(moved)).not.toEqual(key(document));
    expect(key({ ...document, stock: { ...document.stock, width: 90 } })).toEqual(key(document));
  });

  it.each<FlipAxis>(["x", "y"])("turns the shapes over with the stock about %s", (flipAxis) => {
    for (const operation of [
      rough({ type: "offset" }),
      finish({ type: "spiral", start: "outside" }),
    ]) {
      const rings = [square(2, 3, 10, 12)];
      const document = project([{ ...operation, stockSide: "bottom" }], [shapeOf(rings)]);
      document.stock.twoSided = { flipAxis, partingDepth: 6, lineUp: null } as never;
      const toolpath = cut(document, flatMesh);
      const flip = { width: SIZE, height: SIZE, thickness: 12, axis: flipAxis };
      const flipped = rings.map((ring) => ring.map((point) => flipPoint2(flip, point)));
      expect(feeds(toolpath).length).toBeGreaterThan(0);
      expect(strays(toolpath, flipped)).toBeLessThan(TOLERANCE);
    }
  });

  it.each(["offset", "linear", "parallel", "spiral"])("%s leaves the touch-off pad", (strategy) => {
    const operation = (STRATEGIES[strategy] as () => Operation)();
    const rings = [square(2, 2, 28, 28)];
    const document = project([operation], [shapeOf(rings)]);
    document.stock.zOrigin = "stock_top";
    document.stock.touchOff = { x: 15, y: 15, diameter: 6, toolChange: null };
    const toolpath = cut(document, flatMesh);
    expect(feeds(toolpath).length).toBeGreaterThan(0);
    expect(strays(toolpath, rings)).toBeLessThan(TOLERANCE);
    for (const [x, y, z] of cutPoints(toolpath)) {
      if (Math.hypot(x - 15, y - 15) < 2.9) expect(z).toBeGreaterThan(-0.01);
    }
  });

  it.each(["offset", "linear", "parallel", "spiral"])("%s leaves a holding tab", (strategy) => {
    const operation = (STRATEGIES[strategy] as () => Operation)();
    const model = { ...BOX, placement: { ...BOX.placement, position: [10, 10] as Point } };
    const rings = [square(10, 10, 40, 40)];
    const document = project([operation], [shapeOf(rings)], [model]);
    Object.assign(document.stock, { width: 50, height: 50, thickness: 10 });
    const at = (tabs: typeof document.stock.tabs) => {
      document.stock.tabs = tabs;
      const beside = cutPoints(cut(document, deepMesh)).filter(
        ([x, y]) => x < 10.5 && Math.abs(y - 25) < 3,
      );
      return Math.min(...beside.map(([, , z]) => z));
    };
    expect(at(null)).toBeLessThan(-9);
    // The tab stands from the stock's bottom up to 2 mm below its top.
    const tabs = { width: 8, thickness: 8, fullHeight: false, positions: [[10, 25] as Point] };
    expect(at(tabs)).toBeGreaterThan(-2.01);
  });

  it("warns of another model only where the tool reaches it from the area", () => {
    const other: Model = {
      ...BOX,
      id: "00000000-0000-4000-8000-0000000000c1",
      bounds: { min: [0, 0, 0], max: [6, 6, 5] },
      placement: { ...BOX.placement, depth: 5, position: [12, 12] },
    };
    const at = (rings: Point[][], models: Model[]) =>
      project([rough({ type: "offset" })], [shapeOf(rings)], models);
    const warnings = (rings: Point[][]) => cut(at(rings, [BOX, other]), flatMesh).warnings;
    const reaches = { code: "toolpath.reachesOtherModel" };
    expect(warnings(AREAS.ring as Point[][])).not.toContainEqual(reaches);
    expect(warnings([square(0, 0, 11, 30)])).toContainEqual(reaches);

    // A model too far away for any area recomputes nothing.
    const key = (x: number) => {
      const far = { ...other, placement: { ...other.placement, position: [x, 0] as Point } };
      return toolpathInputs(at(AREAS.ring as Point[][], [BOX, far])).map(toolpathKey);
    };
    expect(key(60)).toEqual(key(50));
  });

  describe("with Ramp on", () => {
    const circle = (x: number, y: number, r: number): Point[] =>
      Array.from({ length: 48 }, (_, i) => {
        const angle = (2 * Math.PI * i) / 48;
        return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
      });
    const RAMPED: Record<string, Point[][]> = {
      circles: [circle(7, 7, 5), circle(22, 22, 5)],
      "0.4 mm ring": [circle(15, 15, 10), circle(15, 15, 9.6)],
    };
    const ramped = { ...rougher, plungeAngle: 5 };
    /** Feeds that go straight down into stock: everything above a level is cut before it. */
    const plunges = ({ moves }: Toolpath) =>
      moves.filter(({ kind, to }, i) => {
        const from = moves[i - 1]?.to;
        if (!from || kind !== "feed" || from[2] > 1e-6 || from[2] - to[2] < 0.01) return false;
        return Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-6;
      });

    for (const [name, rings] of Object.entries(RAMPED)) {
      it.each([0, 45] as const)(
        `linear roughing never plunges in the ${name}, at %i degrees`,
        (angle) => {
          const operation = rough({ type: "linear", angle }, { ramp: true });
          const toolpath = cut(
            project([{ ...operation, tool: ramped }], [shapeOf(rings)]),
            flatMesh,
          );
          expect(feeds(toolpath).length).toBeGreaterThan(0);
          expect(plunges(toolpath)).toEqual([]);
          expect(strays(toolpath, rings)).toBeLessThan(TOLERANCE);
          expectNoLinkThroughStock(toolpath, ramped, SIZE, SIZE);
        },
      );
    }

    it("never cuts into the model from where it ramps", () => {
      const rings = RAMPED["0.4 mm ring"] as Point[][];
      const operation = rough({ type: "linear", angle: 45 }, { ramp: true });
      const toolpath = cut(project([{ ...operation, tool: ramped }], [shapeOf(rings)]), boxMesh);
      expect(feeds(toolpath).length).toBeGreaterThan(0);
      expectFeedsAboveModel(toolpath, ramped, BOX, boxMesh, 0.03);
    });
  });

  // Down along X, from the stock top to the model's bottom.
  const slopeMesh = new Float32Array([
    ...[0, 0, 0, SIZE, 0, -DEPTH, SIZE, SIZE, -DEPTH],
    ...[0, 0, 0, SIZE, SIZE, -DEPTH, 0, SIZE, 0],
  ]);

  it.each<[string, Operation]>([
    ["parallel", finish({ type: "parallel", angle: 0, direction: "zigzag" })],
    ["parallel at 30 degrees", finish({ type: "parallel", angle: 30, direction: "zigzag" })],
    ["spiral", finish({ type: "spiral", start: "outside" })],
    ["linear", rough({ type: "linear", angle: 0 })],
    ["linear at 45 degrees", rough({ type: "linear", angle: 45 })],
  ])("%s follows the model below the parting plane on all its edges", (_, operation) => {
    const document = project([operation], [shapeOf([square(0, 0, SIZE, SIZE)])]);
    document.stock.twoSided = { flipAxis: "x", partingDepth: 5, lineUp: null } as never;
    const points = cutPoints(cut(document, slopeMesh));
    const on: Record<string, (x: number, y: number) => boolean> = {
      "the highest X": (x, y) => x > SIZE - 1e-3 && y > 2 && y < SIZE - 2,
      "the highest Y": (x, y) => y > SIZE - 1e-3 && x > 25 && x < 28,
      "the lowest Y": (x, y) => y < 1e-3 && x > 25 && x < 28,
    };
    for (const [edge, isOn] of Object.entries(on)) {
      // The lowest along each millimetre: roughing cuts its upper levels there too.
      const lowest = new Map<string, number>();
      for (const [x, y, z] of points) {
        if (!isOn(x, y)) continue;
        const at = `${Math.floor(x + 1e-6)} ${Math.floor(y + 1e-6)}`;
        lowest.set(at, Math.min(lowest.get(at) ?? 0, z));
      }
      expect(lowest.size, edge).toBeGreaterThan(1);
      expect(Math.max(...lowest.values()), edge).toBeLessThan(-7);
    }
  });

  describe("without holding tabs", () => {
    const model = { ...BOX, placement: { ...BOX.placement, position: [15, 15] as Point } };
    const warns = (rings: Point[][], width = 60) => {
      const document = project([rough({ type: "offset" })], [shapeOf(rings)], [model]);
      Object.assign(document.stock, { width, height: 60, thickness: DEPTH });
      return cut(document, deepMesh).warnings.some(({ code }) => code === "toolpath.noHoldingTabs");
    };

    it("doesn't warn where the area can't cut anything free", () => {
      expect(warns([square(25, 25, 35, 35)])).toBe(false);
    });

    it("warns where the tool reaches the model's outline, or goes round something", () => {
      // 1 mm inside the outline, less than the tool's radius.
      expect(warns([square(16, 25, 35, 35)])).toBe(true);
      expect(warns([square(20, 20, 40, 40), square(25, 25, 35, 35)])).toBe(true);
      // The tool closes the 2 mm gap of a C.
      const c: Point[] = [
        [20, 20],
        [40, 20],
        [40, 29],
        [35, 29],
        [35, 25],
        [25, 25],
        [25, 35],
        [35, 35],
        [35, 31],
        [40, 31],
        [40, 40],
        [20, 40],
      ];
      expect(warns([c])).toBe(true);
      // The stock ends inside the model's outline, where the tool cuts through its edge.
      expect(warns([square(25, 25, 35, 35)], 36)).toBe(true);
    });
  });
});

describe("shapesArea", () => {
  it("takes closed paths even-odd, across shapes, whatever their winding", () => {
    const outline = { min: [0, 0] as Point, max: [30, 30] as Point };
    const { rings } = shapesArea(
      [shapeOf([square(0, 0, 30, 30)]), shapeOf([square(6, 6, 24, 24)], DRAWING_ID)],
      outline,
    );
    const area = new CentreArea(rings);
    expect(area.covers([3, 3], [27, 3])).toBe(true);
    expect(area.covers([3, 15], [27, 15])).toBe(false);
    expect(area.covers([15, 15], [15, 15])).toBe(false);
  });
});

describe("CentreArea", () => {
  const ring = new CentreArea([square(0, 0, 30, 30), [...square(10, 10, 20, 20)].reverse()]);

  it("finds the stretches of a move inside, edges included", () => {
    const [a, b, ...others] = ring.inside([-10, 15], [40, 15]);
    expect(others).toEqual([]);
    expect(a?.map((t) => t * 50 - 10)).toEqual([expect.closeTo(0), expect.closeTo(10)]);
    expect(b?.map((t) => t * 50 - 10)).toEqual([expect.closeTo(20), expect.closeTo(30)]);
    expect(ring.covers([0, 0], [30, 0])).toBe(true);
    expect(ring.covers([10, 10], [20, 10])).toBe(true);
    // Through two corners of the hole.
    expect(ring.covers([5, 5], [25, 25])).toBe(false);
    expect(ring.inside([40, 0], [40, 30])).toEqual([]);
  });

  it("looks at no edges for a move above or below it", () => {
    const circle = Array.from({ length: 4000 }, (_, i): Point => {
      const angle = (2 * Math.PI * i) / 4000;
      return [100 + 5 * Math.cos(angle), 100 + 5 * Math.sin(angle)];
    });
    const area = new CentreArea([circle]);
    const { bandsBetween } = area as unknown as {
      bandsBetween: (y0: number, y1: number) => unknown[];
    };
    for (const y of [50, 94, 106, 150]) {
      expect(bandsBetween.call(area, y, y)).toEqual([]);
      expect(area.inside([99, y], [101, y])).toEqual([]);
    }
  });

  it("gives the samples between which a pass is inside", () => {
    expect(samplesInside(ring, [0, 15], [30, 15], 31)).toEqual([
      [0, 10],
      [20, 30],
    ]);
    expect(samplesInside(null, [0, 15], [30, 15], 31)).toEqual([[0, 30]]);
  });

  it("links straight, round a corner or not at all", () => {
    expect(linkInside(ring, [5, 5], [25, 5])).toEqual([[25, 5]]);
    expect(linkInside(ring, [5, 15], [19, 5])).toEqual([
      [5, 5],
      [19, 5],
    ]);
    expect(linkInside(ring, [5, 15], [25, 15])).toBeNull();
  });
});

describe("edgeLaps", () => {
  /** How many times the tool enters round a circle of `count` sides with nothing left at `gaps`. */
  function entries(count: number, gaps: Point[], radius: number) {
    const ring = Array.from({ length: count }, (_, i): Point => {
      const angle = (2 * Math.PI * i) / count;
      return [15 + 8 * Math.cos(angle), 15 + 8 * Math.sin(angle)];
    });
    const remaining = (x: number, y: number) =>
      gaps.every(([gx, gy]) => Math.hypot(x - gx, y - gy) > radius);
    const builder = new ToolpathBuilder(SAFE_Z, 1);
    const travel = vi.spyOn(builder, "travel");
    edgeLaps(builder, ball, {
      grid: { columns: 300, rows: 300, cellWidth: 0.1, cellHeight: 0.1, angle: 0, origin: [0, 0] },
      floor: -4,
      dropper: { dropPoint: () => -4 },
      restDropper: { remaining },
      within: new CentreArea([ring]),
    } as never);
    return travel.mock.calls.length;
  }

  it.each([48, 5000])("joins short gaps anywhere on an edge of %i sides", (count) => {
    const closing: Point = [23, 15];
    const opposite: Point = [7, 15];
    // Narrower than the tool, where the edge closes, on a corner.
    expect(entries(count, [closing], 0.4)).toBe(1);
    expect(entries(count, [opposite], 0.4)).toBe(1);
    expect(entries(count, [closing, opposite], 0.4)).toBe(1);
    // Wider than the tool.
    expect(entries(count, [closing, opposite], 2)).toBe(2);
  });
});

describe("clipLine", () => {
  it("joins the ends of a closed contour too long to pass as arguments", () => {
    const count = 200_000;
    const points = Array.from({ length: count }, (_, i): [number, number] => {
      const angle = (2 * Math.PI * i) / count;
      return [10 * Math.cos(angle), 10 * Math.sin(angle)];
    });
    // All but its bottom, so the part up to there has most of the points.
    const area = new CentreArea([square(-20, -9.5, 20, 20)]);
    const parts = clipLine({ points, closed: true }, area);
    expect(parts).toHaveLength(1);
    expect(parts[0]?.closed).toBe(false);
    expect(parts[0]?.points[0]?.[1]).toBeCloseTo(-9.5);
    expect(parts[0]?.points.at(-1)?.[1]).toBeCloseTo(-9.5);
  });
});

describe("chainRuns", () => {
  it("follows each run to one it overlaps in the next row", () => {
    const run = (row: number, first: number, last: number) => ({ row, first, last });
    const rows = [
      [run(0, 0, 9)],
      [run(1, 0, 2), run(1, 7, 9)],
      [run(2, 0, 2), run(2, 7, 9)],
      [run(3, 0, 9)],
    ];
    const order = chainRuns(rows).map(({ row, first }) => [row, first]);
    expect(order).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [1, 7],
      [2, 7],
    ]);
  });
});

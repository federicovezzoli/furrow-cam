import type {
  Operation,
  PocketParams,
  PocketStrategy,
  Point,
  ProfileOperation,
  ProjectDocument,
  Shape,
} from "@furrow/document";
import { DRAWING_ID, drill, fullDocument } from "@furrow/document/fixtures";
import { describe, expect, it } from "vitest";
import { difference, intersection, offset } from "../../geometry/clipper";
import { flipPoint2 } from "../../scene/sides";
import { generateToolpath, toolpathInputs, toolpathKey } from "../generate";
import {
  cutsAt,
  distanceToSegment,
  island,
  pocketOperation,
  pocketTool,
  polygonShape,
  rectangle,
  type Segment,
  square,
} from "../link-test-utils";
import type { Toolpath } from "../toolpath";
import { openSides, type ProfileOutline } from "./open-sides";
import { pocketToolpath } from "./pocket";

const RADIUS = pocketTool.diameter / 2;
const options = { safeZ: 5, entryClearance: 1 };

/** The part of #672, and its recess open on the left, top and bottom. */
const part = rectangle("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", 15, 15, 160, 56.5);
const recess = rectangle("1b2c3d4e-5f6a-4b7c-8d8e-0f1a2b3c4d5e", 15, 15, 50, 56.5);

const around = (...shapes: Shape[]): ProfileOutline => ({ shapes, opens: true });

function clear(
  outlines: ProfileOutline[],
  shapes: Shape[] = [recess],
  params: Partial<PocketParams> = {},
): Toolpath {
  return pocketToolpath(pocketOperation(params, shapes), shapes, options, null, outlines);
}

/** The smallest and largest X and Y the tool centre cuts at full depth. */
function extent(toolpath: Toolpath): number[] {
  const points = cutsAt(toolpath, -6).flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function expectExtent(toolpath: Toolpath, expected: number[]) {
  for (const [i, value] of extent(toolpath).entries()) {
    expect(Math.abs(value - (expected[i] as number))).toBeLessThan(0.05);
  }
}

/** How near any cut at full depth comes to `point`. */
const nearest = (toolpath: Toolpath, point: Point) =>
  Math.min(...cutsAt(toolpath, -6).map((cut) => distanceToSegment(point, cut)));

/** Points every `step` millimetres along the straight from `a` to `b`, ends included. */
function between(a: Point, b: Point, step = 0.5): Point[] {
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
  return Array.from(
    { length: count + 1 },
    (_, i): Point => [a[0] + ((b[0] - a[0]) * i) / count, a[1] + ((b[1] - a[1]) * i) / count],
  );
}

const STRATEGIES: PocketStrategy[] = [
  { type: "offset" },
  { type: "linear", angle: 0 },
  { type: "linear", angle: 45 },
  { type: "peel", start: "centre" },
  { type: "peel", start: "outside" },
];

describe.each(STRATEGIES.map((strategy) => [Object.values(strategy).join(" "), strategy] as const))(
  "pocketToolpath with sides on a profile's outline and %s clearing (#672)",
  (_, strategy) => {
    it("clears a radius past the open sides and up to the wall", () => {
      const toolpath = clear([around(part)], [recess], { strategy });
      expectExtent(toolpath, [15, 15, 62, 71.5]);
      // The tool centre gets to the open sides, so its edge a radius past them.
      for (const point of [
        ...between([15, 15], [15, 71.5]),
        ...between([15, 15], [62, 15]),
        ...between([15, 71.5], [62, 71.5]),
      ]) {
        expect(nearest(toolpath, point)).toBeLessThan(0.05);
      }
      expect(toolpath.warnings).toEqual([]);
    });

    it("finishes only the wall, with no lap along the open sides", () => {
      const params = { strategy, allowance: 0.5, finishPass: true };
      const toolpath = clear([around(part)], [recess], params);
      // A finish lap along the open sides would be an allowance past them.
      const past = cutsAt(toolpath, -6).filter((cut) =>
        cut.every(([x, y]) => x < 14.8 || y < 14.8 || y > 71.7),
      );
      const length = past.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
      // Only where the tool rounds the wall's ends.
      expect(length).toBeLessThan(2);
      for (const point of between([62, 15], [62, 71.5])) {
        expect(nearest(toolpath, point)).toBeLessThan(0.05);
      }
    });
  },
);

describe("a pocket with sides on a profile's outline (#672)", () => {
  it("is open where a side is within tolerance of the outline, on either side of it", () => {
    for (const off of [-0.001, 0.001]) {
      const drawn = rectangle(recess.id, 15 + off, 15 + off, 50 - off, 56.5 - 2 * off);
      expectExtent(clear([around(part)], [drawn]), [15, 15, 62, 71.5]);
    }
  });

  it("keeps the direction of milling on the wall it finishes", () => {
    for (const direction of ["climb", "conventional"] as const) {
      const toolpath = clear([around(part)], [recess], {
        direction,
        allowance: 0.5,
        finishPass: true,
      });
      const wall = cutsAt(toolpath, -6).filter(([a, b]) =>
        [a, b].every(([x]) => Math.abs(x - 62) < 1e-2),
      );
      expect(wall.length).toBeGreaterThan(0);
      for (const [a, b] of wall) {
        expect(Math.sign(b[1] - a[1])).toBe(direction === "climb" ? 1 : -1);
      }
    }
  });

  it("leaves a pocket no side of which is on the outline as it is", () => {
    const params = { allowance: 0.5, finishPass: true };
    const elsewhere = [
      // Wholly inside, with a thin wall; with an island; off the part; across its edge; at a corner.
      [rectangle(recess.id, 16, 16, 50, 54.5)],
      [rectangle(recess.id, 80, 20, 40, 40), rectangle(island.id, 95, 35, 10, 10)],
      [rectangle(recess.id, 200, 15, 50, 50)],
      [rectangle(recess.id, 5, 30, 40, 30)],
      [
        polygonShape(recess.id, [
          [15, 40],
          [40, 20],
          [65, 40],
          [40, 60],
        ]),
      ],
      // Next to the part: the side on its outline is the part's wall.
      [rectangle(recess.id, 175, 15, 50, 56.5)],
    ];
    for (const shapes of elsewhere) {
      expect(clear([around(part)], shapes, params)).toEqual(clear([], shapes, params));
    }
  });

  it("leaves its islands as they are", () => {
    const post = rectangle(island.id, 30, 35, 10, 10);
    const toolpath = clear([around(part)], [recess, post], { allowance: 0.5, finishPass: true });
    const offPost = ([x, y]: Point) =>
      Math.hypot(Math.max(0, 30 - x, x - 40), Math.max(0, 35 - y, y - 45));
    const distances = cutsAt(toolpath, -6).flatMap(([a, b]) => between(a, b).map(offPost));
    expect(Math.min(...distances)).toBeCloseTo(RADIUS, 1);
    // Past the open sides at the wall's ends only, which the finish lap rounds.
    expectExtent(toolpath, [15, 14.5, 62.05, 72]);
  });

  it("never cuts into the part round an inward corner", () => {
    // A step in the top edge: the recess's top side runs into the step's wall at x = 60.
    const stepped = polygonShape(part.id, [
      [0, 0],
      [100, 0],
      [100, 60],
      [60, 60],
      [60, 40],
      [0, 40],
    ]);
    const low = rectangle(recess.id, 10, 10, 60, 30);
    const params = { allowance: 0.5, finishPass: true };
    const toolpath = clear([around(stepped)], [low], params);
    expect(nearest(toolpath, [30, 40])).toBeLessThan(0.05);
    // Above the recess, the part starts at x = 60.
    const offStep = ([x, y]: Point) => Math.hypot(Math.max(0, 60 - x), Math.max(0, 40 - y));
    const distances = cutsAt(toolpath, -6).flatMap(([a, b]) => between(a, b, 0.1).map(offStep));
    expect(Math.min(...distances)).toBeGreaterThan(RADIUS - 0.03);
  });

  it("never cuts into the part round a rounded corner, whose arcs may be split differently", () => {
    /** The part's end: a half circle of radius 20 round (20, 20), the arc ending at `to`. */
    const round = (id: string, right: number): Shape => ({
      id,
      name: "Round",
      layer: "0",
      drawingId: DRAWING_ID,
      paths: [
        {
          start: [right, 0],
          segments: [
            { kind: "line", to: [right, 40] },
            { kind: "line", to: [20, 40] },
            ...(right > 50
              ? [
                  {
                    kind: "arc" as const,
                    to: [0, 20] as Point,
                    center: [20, 20] as Point,
                    clockwise: false,
                  },
                ]
              : [
                  {
                    kind: "arc" as const,
                    to: [8, 4] as Point,
                    center: [20, 20] as Point,
                    clockwise: false,
                  },
                ]),
            { kind: "arc", to: [20, 0], center: [20, 20], clockwise: false },
          ],
          closed: true,
        },
      ],
    });
    const toolpath = clear([around(round(part.id, 100))], [round(recess.id, 40)]);
    expectExtent(toolpath, [0, 0, 37, 40]);
    for (let angle = 95; angle <= 265; angle += 5) {
      const at = (angle * Math.PI) / 180;
      const point: Point = [20 + 20 * Math.cos(at), 20 + 20 * Math.sin(at)];
      expect(nearest(toolpath, point)).toBeLessThan(0.06);
    }
  });

  it("is open at any angle, taking nothing thicker than the tolerance off the part", () => {
    for (let degrees = 5; degrees < 360; degrees += 25) {
      const [cos, sin] = [Math.cos, Math.sin].map((f) => f((degrees * Math.PI) / 180)) as Point;
      const turn = (corners: Point[]) =>
        corners.map(([x, y]): Point => [x * cos - y * sin, x * sin + y * cos]);
      // The wall ends at a sharp corner of the part on one side, a blunt one on the other.
      const outline = turn([
        [0, 0],
        [100, 0],
        [100, 40],
        [0, 40],
      ]);
      const drawn = turn([
        [0, 0],
        [30, 0],
        [70, 40],
        [0, 40],
      ]);
      const shape = polygonShape(recess.id, drawn);
      const outlines = [around(polygonShape(part.id, outline))];
      const toolpath = clear(outlines, [shape]);
      for (const point of turn([...between([0, 0], [0, 40]), ...between([0, 0], [20, 0])])) {
        expect(nearest(toolpath, point)).toBeLessThan(0.05);
      }
      const { area } = openSides([drawn], outlines, { radius: RADIUS, allowance: 0 }, 0.01, false);
      const taken = intersection(area, difference([outline], [drawn]));
      expect(offset(taken, -0.0115, { join: "miter" })).toEqual([]);
    }
  });

  it("stays out of the parts next to it", () => {
    // 4 mm from the recess's left side, less than the tool's radius and diameter past it.
    const neighbour = rectangle(island.id, 1, 15, 12, 56.5);
    for (const opens of [true, false]) {
      const toolpath = clear([around(part), { shapes: [neighbour], opens }]);
      expectExtent(toolpath, [16, 15, 62, 71.5]);
    }
  });

  it("is open on a hole the profile cuts out, unless it peels from it", () => {
    // A recess round a 20 mm hole.
    const around20 = [rectangle(recess.id, 25, 25, 50, 50), island];
    const toOutline = (strategy: PocketStrategy) => {
      const toolpath = clear([around(square, island)], around20, { strategy });
      expect(toolpath.warnings).toEqual([]);
      return Math.min(
        ...cutsAt(toolpath, -6).flatMap(([a, b]: Segment) =>
          between(a, b).map(([x, y]) => Math.hypot(x - 50, y - 50)),
        ),
      );
    };
    expect(toOutline({ type: "offset" })).toBeCloseTo(10, 1);
    expect(toOutline({ type: "peel", start: "inside" })).toBeCloseTo(13, 1);
  });

  it("finishes up to an open side a part nearer than the allowance keeps clearing from", () => {
    for (const gap of [0.03, 0.5]) {
      const neighbour = rectangle(island.id, 2, 15, 13 - gap, 56.5);
      const toolpath = clear([around(part), around(neighbour)], [recess], {
        allowance: 1,
        finishPass: true,
      });
      for (const point of between([15, 20], [15, 66])) {
        expect(nearest(toolpath, point)).toBeLessThanOrEqual(RADIUS);
      }
      // Against the neighbour, not into it.
      const offNeighbour = ([x, y]: Point) =>
        Math.hypot(Math.max(0, x - (15 - gap)), Math.max(0, 15 - y, y - 71.5));
      const distances = cutsAt(toolpath, -6).flatMap(([a, b]) =>
        between(a, b, 0.1).map(offNeighbour),
      );
      expect(Math.min(...distances)).toBeGreaterThan(RADIUS - 0.03);
    }
  });

  describe("finishes up to an open side next to a slanted edge, near it at one end only", () => {
    /** Fails if anything cut without the outlines at `points` no longer is with them. */
    const expectStillCut = (
      outlines: ProfileOutline[],
      drawn: Shape,
      allowance: number,
      points: Point[],
    ) => {
      const params = { allowance, finishPass: true };
      const closed = clear([], [drawn], params);
      const open = clear(outlines, [drawn], params);
      const cut = points.filter((point) => nearest(closed, point) <= RADIUS + 1e-3);
      expect(cut.length).toBeGreaterThan(0);
      for (const point of cut) expect(nearest(open, point)).toBeLessThan(RADIUS + 0.02);
    };

    it.each([
      [0.3, 1],
      [0.5, 1],
      [0.5, 4],
      [1, 4],
      [1, 12],
    ])("of another part, with an allowance of %s and a gap up to %s", (allowance, gap) => {
      const neighbour = polygonShape(island.id, [
        [-30, 15],
        [14.9, 15],
        [15 - gap, 71.5],
        [-30, 71.5],
      ]);
      const outlines = [around(part), around(neighbour)];
      expectStillCut(outlines, recess, allowance, between([15, 18.5], [15, 68]));
    });

    it.each([
      [0.3, 2],
      [1, 2],
      [1, 4],
      [1, 6],
    ])("of the part, with an allowance of %s and a rise of %s", (allowance, rise) => {
      // Above the open top side, the part leans back over it from x = 60.
      const leaning = polygonShape(part.id, [
        [0, 0],
        [100, 0],
        [100, 80],
        [10, 80],
        [10, 40 + rise],
        [60, 40],
        [0, 40],
      ]);
      const below = rectangle(recess.id, 5, 10, 55, 30);
      const points = [39.98, 39.5, 39].flatMap((y) => between([8, y], [57, y]));
      expectStillCut([around(leaning)], below, allowance, points);
    });
  });

  it("peels from the islands of pockets that would grow into one, as drawn", () => {
    const base = rectangle(part.id, 0, 0, 150, 60);
    // 5 mm apart, both open on the bottom edge.
    const pockets = [
      rectangle(recess.id, 10, 0, 50, 45),
      rectangle(island.id, 30, 18, 8, 8),
      rectangle(square.id, 65, 0, 50, 45),
      rectangle("2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f", 85, 18, 8, 8),
    ];
    const strategy: PocketStrategy = { type: "peel", start: "inside" };
    expect(clear([around(base)], pockets, { strategy })).toEqual(clear([], pockets, { strategy }));
    // Also when another pocket, without an island, is already left out.
    const more = [...pockets, rectangle("3d4e5f6a-7b8c-4d9e-8f0a-2b3c4d5e6f7a", 125, 20, 15, 15)];
    const toolpath = clear([around(base)], more, { strategy });
    expect(toolpath.moves.length).toBeGreaterThan(0);
    expect(toolpath).toEqual(clear([], more, { strategy }));
  });

  it("clears past open sides when peeling from islands, whatever other pockets lack one", () => {
    const base = rectangle(part.id, 0, 0, 200, 80);
    const pocket = [rectangle(recess.id, 10, 0, 50, 45), rectangle(island.id, 30, 18, 8, 8)];
    const without = rectangle(square.id, 120, 30, 30, 30);
    const toolpath = clear([around(base)], [...pocket, without], {
      strategy: { type: "peel", start: "inside" },
    });
    expect(toolpath.warnings).toEqual([{ code: "toolpath.peelIsland" }]);
    expect(nearest(toolpath, [35, 0])).toBeLessThan(0.05);
  });

  it("doesn't grow past a thin rib of the part, nor warn of what is there", () => {
    const slotted = polygonShape(part.id, [
      [0, 0],
      [100, 0],
      [100, 50],
      [52, 50],
      [52, 10],
      [51, 10],
      [51, 50],
      [50, 50],
      [50, 10],
      [49, 10],
      [49, 50],
      [0, 50],
    ]);
    const beside = rectangle(recess.id, 20, 15, 29, 30);
    expect(clear([around(slotted)], [beside]).warnings).toEqual([]);
  });

  // With every region checked against all the walls, this took over 20 s.
  it("takes no time over a pocket of many areas", () => {
    const cells = Array.from({ length: 400 }, (_, i) => {
      const [x, y] = [(i % 20) * 10 + 5, Math.floor(i / 20) * 10 + 5];
      const corners = Array.from({ length: 24 }, (_, k): [number, number] => {
        const angle = (k * Math.PI) / 12;
        return [x + 4 * Math.cos(angle), y + 4 * Math.sin(angle)];
      });
      return polygonShape(recess.id, corners);
    });
    cells[0] = rectangle(recess.id, 0, 1, 9, 8);
    const base = rectangle(part.id, 0, 0, 200, 200);
    const toolpath = clear([around(base)], cells, { allowance: 0.2, finishPass: true });
    expect(nearest(toolpath, [0, 5])).toBeLessThan(0.05);
  }, 5000);

  it("clears a recess narrower than the tool from outside the part", () => {
    const narrow = rectangle(recess.id, 15, 15, 5, 56.5);
    expect(clear([], [narrow]).warnings).toEqual([{ code: "toolpath.pathsTooSmall" }]);
    const toolpath = clear([around(part)], [narrow]);
    expect(toolpath.warnings).toEqual([]);
    expectExtent(toolpath, [15, 15, 17, 71.5]);
  });
});

describe("generateToolpath of a pocket next to an outside profile (#672)", () => {
  const fixture = fullDocument().operations.find(
    (operation): operation is ProfileOperation => operation.type === "profile",
  ) as ProfileOperation;
  const profile = (
    params: Partial<ProfileOperation["params"]> = {},
    overrides: Partial<ProfileOperation> = {},
  ): ProfileOperation => ({
    ...fixture,
    tool: pocketTool,
    enabled: true,
    stockSide: "top",
    targets: [{ shapeId: part.id, paths: null }],
    ...overrides,
    params: {
      ...fixture.params,
      side: "outside",
      depth: 18,
      tabs: null,
      startPoints: [],
      cornerOvercuts: null,
      ...params,
    },
  });
  const size = { width: 200, height: 120, thickness: 18 };
  const document = (operations: Operation[]): ProjectDocument => {
    const doc = fullDocument();
    return {
      ...doc,
      stock: {
        ...doc.stock,
        ...size,
        touchOff: null,
        twoSided: { flipAxis: "x", partingDepth: 9, lineUp: null },
        tabs: null,
      },
      geometry: [part, recess],
      models: [],
      fonts: [],
      operations,
    };
  };
  const input = (cut: ProfileOperation, pocket: Operation = pocketOperation({}, [recess])) =>
    toolpathInputs(document([pocket, cut]))[0] as ReturnType<typeof toolpathInputs>[number];
  const OPEN = [15, 15, 62, 71.5];
  const CLOSED = [18, 18, 62, 68.5];

  it("opens its sides, the profile as deep as the pocket or deeper", () => {
    expectExtent(generateToolpath(input(profile())), OPEN);
    expectExtent(generateToolpath(input(profile({ depth: 6 }))), OPEN);
  });

  it("ignores the profiles when it doesn't clear past its open sides", () => {
    const off = pocketOperation({ pastOpenSides: false }, [recess]);
    const alone = input(profile({}, { enabled: false }), off);
    expect(input(profile(), off).outlines).toEqual([]);
    expect(toolpathKey(input(profile(), off))).toBe(toolpathKey(alone));
    expectExtent(generateToolpath(input(profile(), off)), CLOSED);
  });

  it("opens them when both cut through the stock, whichever goes further past it", () => {
    const through = input(profile({ depth: 18.2 }), pocketOperation({ depth: 18.5 }, [recess]));
    expect(through.outlines.map(({ opens }) => opens)).toEqual([true]);
  });

  it("takes only the shapes near the pocket, shallow profiles' too", () => {
    const beside = rectangle(island.id, 1, 15, 12, 56.5);
    const far = rectangle(square.id, 180, 90, 10, 10);
    const inputOf = (cut: ProfileOperation, geometry: Shape[]) =>
      toolpathInputs({
        ...document([pocketOperation({}, [recess]), cut]),
        geometry,
      })[0] as ReturnType<typeof toolpathInputs>[number];
    const targets = [part, beside, far].map(({ id }) => ({ shapeId: id, paths: null }));
    const all = inputOf(profile({ depth: 2 }, { targets }), [part, recess, beside, far]);
    expect(all.outlines).toEqual([{ shapes: [part, beside], opens: false }]);
    const moved = rectangle(square.id, 185, 95, 10, 10);
    expect(
      toolpathKey(inputOf(profile({ depth: 2 }, { targets }), [part, recess, beside, moved])),
    ).toBe(toolpathKey(all));
    const alone = [{ shapeId: far.id, paths: null }];
    expect(inputOf(profile({}, { targets: alone }), [recess, far]).outlines).toEqual([]);
  });

  it("does so on the bottom side, as seen from below", () => {
    const pocket: Operation = { ...pocketOperation({}, [recess]), stockSide: "bottom" };
    const toolpath = generateToolpath(input(profile({}, { stockSide: "bottom" }), pocket));
    const flip = { ...size, axis: "x" as const };
    const [x0, y1] = flipPoint2(flip, [15, 15]);
    const [x1, y0] = flipPoint2(flip, [62, 71.5]);
    expectExtent(toolpath, [x0, y0, x1, y1]);
  });

  it("leaves them closed next to any other profile", () => {
    for (const other of [
      profile({ depth: 5 }),
      profile({ side: "on", allowance: 0, finishPass: false }),
      profile({ side: "inside" }),
      profile({}, { enabled: false }),
      profile({}, { stockSide: "bottom" }),
      // It cuts nothing.
      profile({}, { tool: drill }),
    ]) {
      expectExtent(generateToolpath(input(other)), CLOSED);
    }
  });

  it("has a key that changes only with what opens its sides", () => {
    const key = toolpathKey(input(profile()));
    expect(toolpathKey(input(profile({ depth: 12, direction: "conventional" })))).toBe(key);
    expect(toolpathKey(input(profile({ depth: 5 })))).not.toBe(key);
    expect(toolpathKey(input(profile({}, { enabled: false })))).not.toBe(key);
    const on = pocketOperation({ side: "on" }, [recess]);
    expect(input(profile(), on).outlines).toEqual([]);
  });
});

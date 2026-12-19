import type { FinishingStrategy, Model, ReliefFinishOperation, Tool } from "@furrow/document";
import { ballEndMill, endMill, vBit } from "@furrow/document/fixtures";
import { describe, expect, it } from "vitest";
import { simulateCuts } from "../../simulation/simulation";
import {
  expectFeedsAboveModel,
  finishing,
  PYRAMID,
  placed,
  pyramidMesh,
  rect,
  reliefOptions,
  SAMPLING,
  STEP,
  segmentsOf,
  stepMesh,
} from "../link-test-utils";
import type { Toolpath } from "../toolpath";
import { RELIEF_TOLERANCE, type ReliefFinishOptions, runSteps } from "./finish";
import { reliefFinishSteps } from "./finishing";
import { runsWhere, ShallowArea, shallowAreaSteps } from "./shallow";

// Waterline finishing that also fills the shallow areas between contours
// (#700, ADR-0101).

const waterline = (stepDown: number, fillShallow = true) =>
  ({ type: "waterline", stepDown, fillShallow }) as const;

function finish(
  tool: Tool,
  strategy: FinishingStrategy,
  model: Model,
  mesh: Float32Array,
  params: Partial<ReliefFinishOperation["params"]> = {},
  options: Partial<ReliefFinishOptions> = {},
): Toolpath {
  return runSteps(
    reliefFinishSteps(finishing(tool, strategy, params), model, mesh, {
      ...reliefOptions,
      ...options,
    }),
  );
}

/** The moves filling adds: those after the contours, which are the same without it. */
function fillMoves(
  tool: Tool,
  stepDown: number,
  model: Model,
  mesh: Float32Array,
  params: Partial<ReliefFinishOperation["params"]> = {},
  options: Partial<ReliefFinishOptions> = {},
) {
  const contours = finish(tool, waterline(stepDown, false), model, mesh, params, options).moves;
  const { moves } = finish(tool, waterline(stepDown), model, mesh, params, options);
  // But for the last, the retract.
  const shared = contours.length - 1;
  expect(moves.slice(0, shared)).toEqual(contours.slice(0, shared));
  return moves.slice(shared);
}

const ball: Tool = { ...ballEndMill, diameter: 3 };

/** A ramp `width` long down along X to 20 mm deep (or `depth`), 20 mm along Y, the low edge at the outline. */
function ramp(width: number, depth = 20): [Model, Float32Array] {
  return [
    placed(width, 20, depth),
    new Float32Array([
      ...[0, 0, 0, width, 0, -depth, width, 20, -depth],
      ...[0, 0, 0, width, 20, -depth, 0, 20, 0],
    ]),
  ];
}

/** The most left above a 20 mm ramp `width` long, within 1.5 mm of its low edge, on a 0.1 mm grid. */
function leftNearLowEdge(toolpath: Toolpath, tool: Tool, width: number) {
  const columns = Math.round(width / 0.1);
  const { heights } = simulateCuts(
    { width, height: 20, thickness: 20 },
    [{ tool, segments: segmentsOf(toolpath) }],
    { columns, rows: 200, cellWidth: 0.1, cellHeight: 0.1 },
  );
  let worst = 0;
  for (let row = 0; row < 200; row++) {
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5) * 0.1;
      if (x < width - 1.5) continue;
      worst = Math.max(worst, (heights[row * columns + column] as number) + (20 * x) / width);
    }
  }
  return worst;
}

/** A 30 × 30 bump 10 mm high, 12 mm in radius, flat at its top and foot and 53° in between, on a flat floor. */
const SIZE = 30;
const HEIGHT = 10;
const RADIUS = 12;
const BUMP = placed(SIZE, SIZE, HEIGHT);
const bumpAt = (x: number, y: number) => {
  const r = Math.min(RADIUS, Math.hypot(x - SIZE / 2, y - SIZE / 2));
  return (-HEIGHT * (1 - Math.cos((Math.PI * r) / RADIUS))) / 2;
};
const bumpMesh = (() => {
  const triangles: number[] = [];
  const cell = 0.25;
  const at = (i: number, j: number) => [i * cell, j * cell, bumpAt(i * cell, j * cell)];
  for (let i = 0; i < SIZE / cell; i++) {
    for (let j = 0; j < SIZE / cell; j++) {
      triangles.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1));
      triangles.push(...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    }
  }
  return new Float32Array(triangles);
})();

describe("waterline filling shallow areas", () => {
  for (const [stepDown, stepOver] of [
    [0.5, 10],
    [0.3, 20],
    [1, 20],
  ] as const) {
    it(`leaves no more than the scallops of a ${stepDown} mm step-down and ${stepOver}% step-over`, () => {
      const left = (fillShallow: boolean) => {
        const strategy = waterline(stepDown, fillShallow);
        const toolpath = finish(ball, strategy, BUMP, bumpMesh, { stepOver });
        const cells = SIZE / 0.1;
        const { heights } = simulateCuts(
          { width: SIZE, height: SIZE, thickness: 20 },
          [{ tool: ball, segments: segmentsOf(toolpath) }],
          { columns: cells, rows: cells, cellWidth: 0.1, cellHeight: 0.1 },
        );
        // The worst left over the limit for each place's slope.
        let over = -Infinity;
        let untouched = 0;
        const radius = ball.diameter / 2;
        const spacing = (ball.diameter * stepOver) / 100;
        // On a face, neither contours nor passes are further apart than this
        // along it; the bump's crest, 2.9 mm in radius or more, curves away
        // from the tool, as if it were a smaller one.
        const apart = Math.hypot(spacing, stepDown);
        const crest = (2 * RADIUS ** 2) / (HEIGHT * Math.PI ** 2);
        const scallop = (apart ** 2 / 8) * (1 / radius + 1 / crest);
        for (let row = 0; row < cells; row++) {
          for (let column = 0; column < cells; column++) {
            const [x, y] = [(column + 0.5) * 0.1, (row + 0.5) * 0.1];
            const z = bumpAt(x, y);
            const height = heights[row * cells + column] as number;
            if (z < -0.1 && height > -1e-6) untouched++;
            const r = Math.min(RADIUS, Math.hypot(x - SIZE / 2, y - SIZE / 2));
            const slope = ((HEIGHT * Math.PI) / (2 * RADIUS)) * Math.sin((Math.PI * r) / RADIUS);
            // Measured straight up, with what merging moves and cells add.
            const limit = scallop * Math.hypot(1, slope) + RELIEF_TOLERANCE + 0.1 * slope;
            over = Math.max(over, height - z - limit);
          }
        }
        return { over, untouched };
      };
      const filled = left(true);
      expect(filled.untouched).toBe(0);
      expect(filled.over).toBeLessThanOrEqual(0);
      expect(left(false).over).toBeGreaterThan(0.1);
    }, 30_000);
  }

  for (const [label, tool, tolerance] of [
    ["a ball end mill", ballEndMill, 0.005],
    ["a flat end mill", endMill, SAMPLING],
    ["a V-bit", { ...vBit, diameter: 12 }, SAMPLING],
  ] as const) {
    it(`never feeds below the model, with ${label}`, () => {
      for (const [model, mesh] of [
        [PYRAMID, pyramidMesh],
        [STEP, stepMesh],
        ramp(10, 6),
      ] as const) {
        const toolpath = finish(tool, waterline(1), model, mesh);
        expectFeedsAboveModel(toolpath, tool, model, mesh, tolerance);
      }
    }, 20_000);
  }

  it("covers a flat top and a flat floor, up to the model's edges", () => {
    // The plateau at -4 and the floor at -10, a wall between them.
    const moves = fillMoves(endMill, 1, STEP, stepMesh);
    const feeds = moves.filter(({ kind }) => kind === "feed").map(({ to }) => to);
    for (const z of [-4, -10]) {
      const ys = feeds.filter((to) => Math.abs(to[2] - z) < 1e-3).map(([, y]) => y);
      expect(Math.min(...ys)).toBeLessThan(0.1);
      expect(Math.max(...ys)).toBeGreaterThan(9.9);
    }
  });

  it("adds only laps round the model's outline to a model with no shallow areas", () => {
    // A ramp a V-bit follows with its tip, sloping more than the step-down over the step-over.
    const tool = { ...vBit, diameter: 6 };
    const moves = fillMoves(tool, 0.5, ...ramp(10, 10), { stepOver: 20 });
    const onOutline = ([x, y]: readonly number[]) =>
      [0, 10].some((v) => Math.abs((x as number) - v) < 1e-6) ||
      [0, 20].some((v) => Math.abs((y as number) - v) < 1e-6);
    const feeds = moves.filter(({ kind }, i) => kind === "feed" && moves[i - 1]);
    expect(feeds.length).toBeGreaterThan(0);
    for (const { to } of feeds) expect(onOutline(to)).toBe(true);
  });

  describe("laps the model's outline (#712, ADR-0102)", () => {
    const parallel = { type: "parallel", angle: 0, direction: "zigzag" } as const;

    it.each([
      ["a 45° ramp, at 30% step-over", 20, 30],
      ["a 69° ramp, still steep at 10% step-over", 7.5, 10],
    ] as const)(
      "leaves no more at its low edge than parallel passes, on %s",
      (_, width, stepOver) => {
        const [model, mesh] = ramp(width);
        const left = (strategy: FinishingStrategy) =>
          leftNearLowEdge(finish(ball, strategy, model, mesh, { stepOver }), ball, width);
        const filled = left(waterline(0.5));
        expect(filled).toBeLessThanOrEqual(left(parallel));
        expect(filled).toBeLessThan(left(waterline(0.5, false)) - 0.1);
      },
      60_000,
    );

    it.each([
      ["a margin", { type: "margin", distance: 3 }, [-5, -5, 25, 25]],
      ["the whole stock", { type: "stock" }, [-5, -5, 25, 25]],
      [
        "a margin, the stock's edge at the outline",
        { type: "margin", distance: 3 },
        [0, 0, 20, 20],
      ],
      ["the whole stock, its edge at the outline", { type: "stock" }, [0, 0, 20, 20]],
    ] as const)(
      "needs no laps within %s",
      (_, boundary, [x0, y0, x1, y1]) => {
        const [model, mesh] = ramp(20);
        const stock = { min: [x0, y0] as [number, number], max: [x1, y1] as [number, number] };
        const left = (strategy: FinishingStrategy) =>
          leftNearLowEdge(
            finish(ball, strategy, model, mesh, { stepOver: 30, boundary }, { stock }),
            ball,
            20,
          );
        expect(left(waterline(0.5))).toBeLessThanOrEqual(left(parallel));
      },
      60_000,
    );

    it("laps a model past the stock's edge without feeding below it", () => {
      const [model, mesh] = ramp(20);
      const stock = { min: [-5, -5] as [number, number], max: [18, 25] as [number, number] };
      const toolpath = finish(ball, waterline(0.5), model, mesh, { stepOver: 30 }, { stock });
      expectFeedsAboveModel(toolpath, ball, model, mesh, 0.005);
      expect(leftNearLowEdge(toolpath, ball, 20)).toBeLessThan(0.6);
    }, 30_000);

    it("laps only where material is left, with rest machining", () => {
      const [model, mesh] = ramp(20);
      const first = finish(ball, waterline(0.5), model, mesh, { stepOver: 30 });
      const rest = { cuts: [{ tool: ball, segments: segmentsOf(first) }], stock: null };
      const again = finish(
        ball,
        waterline(0.5),
        model,
        mesh,
        { stepOver: 30, rest: true },
        { rest },
      );
      expect(again.moves.length).toBeLessThan(first.moves.length / 10);
    }, 30_000);
  });

  it("retracts between separate shallow areas, however near", () => {
    // Two terraces joined by a 45° slope from x = 1 to 5: steep, as the
    // step-down is less than the 0.9 mm step-over. The first is narrow enough
    // for the second to start within the links' two diameters of its end.
    const model = placed(15, 2, 8);
    const mesh = new Float32Array([
      ...rect(0, 0, 1, 2, -2),
      ...[1, 0, -2, 5, 0, -6, 5, 2, -6],
      ...[1, 0, -2, 5, 2, -6, 1, 2, -2],
      ...rect(5, 0, 15, 2, -6),
      ...rect(0, 0, 0.01, 0.01, 0),
    ]);
    const moves = fillMoves(ball, 0.5, model, mesh, { stepOver: 30 });
    const sides = new Set<string>();
    let apart = Infinity;
    let end: [number, number, number] | null = null;
    for (const [i, { kind, to }] of moves.entries()) {
      const from = moves[i - 1]?.to;
      if (!from) continue;
      if (kind === "rapid") {
        if (to[2] > from[2]) end = from;
        continue;
      }
      // The laps round the model's outline cross the slope on purpose (ADR-0102).
      const lap = [0, 2].some((y) => Math.abs(from[1] - y) < 1e-6 && Math.abs(to[1] - y) < 1e-6);
      if (lap) continue;
      // The plunge into the second area, from where the tool left the first.
      if (end && end[0] < 3 && to[0] > 3) {
        apart = Math.min(apart, Math.hypot(to[0] - end[0], to[1] - end[1]));
      }
      const steps = Math.max(1, Math.ceil(Math.abs(to[0] - from[0]) / 0.05));
      for (let k = 0; k <= steps; k++) {
        const x = from[0] + ((to[0] - from[0]) * k) / steps;
        // Never over the middle of the slope, whatever the moves' lengths.
        expect(x > 3 && x < 4.4).toBe(false);
        sides.add(x < 3 ? "first" : "second");
      }
    }
    expect([...sides].sort()).toEqual(["first", "second"]);
    // Near enough to stay down for, but for the slope.
    expect(apart).toBeLessThan(2 * ball.diameter);
  });

  it("fills nothing the same finishing left, with rest machining", () => {
    const first = finish(ball, waterline(0.5), BUMP, bumpMesh);
    const rest = { cuts: [{ tool: ball, segments: segmentsOf(first) }], stock: null };
    const again = finish(ball, waterline(0.5), BUMP, bumpMesh, { rest: true }, { rest });
    expect(again.moves.length).toBeLessThan(first.moves.length / 10);
  }, 30_000);

  it("only fills what earlier operations left, with rest machining", () => {
    // The floor is finished but for y over 5.
    const segments: number[] = [];
    for (let y = 0; y <= 3; y += 0.5) segments.push(13.5, y, -10, 20, y, -10);
    const rest = { cuts: [{ tool: endMill, segments: new Float32Array(segments) }], stock: null };
    const moves = fillMoves(endMill, 1, STEP, stepMesh, { rest: true }, { rest });
    const ys = moves
      .filter(({ kind, to }) => kind === "feed" && Math.abs(to[2] + 10) < 1e-3)
      .map(({ to }) => to[1]);
    expect(Math.min(...ys)).toBeGreaterThan(2);
    expect(Math.max(...ys)).toBeGreaterThan(9.9);
  });

  it.each([false, true])(
    "passes over shapes' shallow areas, and laps the whole of their edges (rest: %s)",
    (rest) => {
      // A strip over the top of the bump, steeper than 0.5 mm over 0.6 mm from
      // 2.6 to 9.4 mm out. The ball touches it there with its centre 0.96 mm
      // further out, so from 3.6 to 10.4 mm, less the 0.6 mm grown.
      const [y0, y1] = [14.03, 16.03];
      const rings: [number, number][][] = [
        [
          [1.03, y0],
          [28.97, y0],
          [28.97, y1],
          [1.03, y1],
        ],
      ];
      const params = { boundary: { type: "shapes" } as const, stepOver: 20, rest };
      const uncut = { cuts: [], stock: null };
      const options = { rings, rest: rest ? uncut : null };
      const moves = fillMoves(ball, 0.5, BUMP, bumpMesh, params, options);
      const lapped = new Set<string>();
      let inner = 0;
      for (const [i, { kind, to }] of moves.entries()) {
        const from = moves[i - 1]?.to;
        if (!from || kind !== "feed") continue;
        const edge = [y0, y1].find(
          (y) => Math.abs(from[1] - y) < 1e-6 && Math.abs(to[1] - y) < 1e-6,
        );
        const steps = Math.max(1, Math.ceil(Math.abs(to[0] - from[0]) / 0.1));
        for (let k = 0; k <= steps; k++) {
          const x = from[0] + ((to[0] - from[0]) * k) / steps;
          if (edge !== undefined) {
            lapped.add(`${edge} ${Math.floor(x)}`);
            continue;
          }
          const out = Math.abs(x - SIZE / 2);
          expect(out > 4.5 && out < 9.4).toBe(false);
          if (out < 4.5) inner = Math.max(inner, out);
        }
      }
      // Passes go a step-over past the 3.6 mm where it gets steep.
      expect(inner).toBeGreaterThan(4.1);
      // Both long edges, every millimetre of them, steep or not.
      expect(lapped.size).toBe(2 * 28);
    },
    30_000,
  );

  it.each([
    ["wide", 0.5, 30, 5, 14.95],
    ["wide, with contours far apart", 1, 50, 5, 14.95],
    ["narrower than the contours are apart", 0.5, 30, 8.3, 8.45],
  ] as const)(
    "reaches steep edges that run along the contours, of an area that is %s",
    (_, stepDown, stepOver, x0, x1) => {
      // A 45° ramp down along X, all of it steep, between edges along Y.
      const ramp = placed(20, 20, 20);
      const mesh = new Float32Array([
        ...[0, 0, 0, 20, 0, -20, 20, 20, -20],
        ...[0, 0, 0, 20, 20, -20, 0, 20, 0],
      ]);
      const rings: [number, number][][] = [
        [
          [x0, 4],
          [x1, 4],
          [x1, 16],
          [x0, 16],
        ],
      ];
      const params = { boundary: { type: "shapes" } as const, stepOver };
      const toolpath = finish(ball, waterline(stepDown), ramp, mesh, params, { rings });
      for (const x of [x0, x1]) {
        const ys = toolpath.moves.flatMap(({ kind, to }, i) => {
          const from = toolpath.moves[i - 1]?.to;
          const along = from && Math.abs(from[0] - x) < 1e-6 && Math.abs(to[0] - x) < 1e-6;
          return kind === "feed" && along ? [from[1], to[1]] : [];
        });
        expect(Math.min(...ys)).toBeCloseTo(4);
        expect(Math.max(...ys)).toBeCloseTo(16);
      }
      expectFeedsAboveModel(toolpath, ball, ramp, mesh, 0.005);
    },
  );

  it("reports progress that never goes back, throughout the fill", () => {
    const steps = reliefFinishSteps(
      finishing(ball, waterline(0.5), { stepOver: 10 }),
      BUMP,
      bumpMesh,
      reliefOptions,
    );
    const progress: number[] = [];
    for (let step = steps.next(); !step.done; step = steps.next()) progress.push(step.value);
    for (const [i, value] of progress.entries()) {
      expect(value).toBeGreaterThanOrEqual((progress[i - 1] ?? 0) - 1e-12);
    }
    expect(progress.at(-1)).toBeCloseTo(1);
    // A step for each of the passes, so it can be cancelled between them.
    expect(progress.filter((value) => value > 0.9).length).toBeGreaterThan(50);
  });
});

describe("shallowAreaSteps", () => {
  // A slope of 1 in 1 but for cell 10, where it turns: flat by central differences.
  const grid = { columns: 21, rows: 3, cellWidth: 1, cellHeight: 1 };
  const tips = Array.from({ length: 63 }, (_, i) => -Math.abs((i % 21) - 10));
  const columnsOf = (beyond: boolean) => {
    const options = { slope: 0.5, grow: 2, beyond };
    const area = runSteps(shallowAreaSteps(tips, grid, options, 0, 1));
    return { area, runs: runsWhere((column) => area.has(column, 1), 0, 20) };
  };

  it("grows the shallow cells, and not past them", () => {
    const { area, runs } = columnsOf(false);
    expect(runs).toEqual([[8, 12]]);
    expect(area.covers([8.5, 1.5], [12.5, 1.5])).toBe(true);
    expect(area.covers([8.5, 1.5], [13.5, 1.5])).toBe(false);
    expect(area.link(null, [8.5, 1.5], [12.5, 1.5], 4)).toEqual([[12.5, 1.5]]);
    expect(area.link(null, [8.5, 1.5], [12.5, 1.5], 3)).toBeNull();
  });

  it("links nothing across a steep part, however short the way", () => {
    // Flat but for a wall between columns 9 and 10, and grown by nothing.
    const step = Array.from({ length: 63 }, (_, i) => (i % 21 < 10 ? 0 : -5));
    const options = { slope: 0.5, grow: 0, beyond: false };
    const area = runSteps(shallowAreaSteps(step, grid, options, 0, 1));
    expect(runsWhere((column) => area.has(column, 1), 0, 20)).toEqual([
      [0, 8],
      [11, 20],
    ]);
    expect(area.link(null, [8.5, 0.5], [11.5, 0.5], 100)).toBeNull();
    expect(area.link(null, [8.5, 0.5], [11.5, 2.5], 100)).toBeNull();
    expect(area.link(null, [8.5, 0.5], [7.5, 2.5], 100)).toEqual([[7.5, 2.5]]);
  });

  it("counts the whole way round a corner towards a link's length", () => {
    // An L: 4 mm along the bottom row, then 4 mm up the last column.
    const size = { columns: 5, rows: 5, cellWidth: 1, cellHeight: 1 };
    const cells = Uint8Array.from({ length: 25 }, (_, i) => (i < 5 || i % 5 === 4 ? 1 : 0));
    const area = new ShallowArea(cells, size, false);
    // 5.7 mm straight there, 8 mm round the corner.
    expect(area.link(null, [0.5, 0.5], [4.5, 4.5], 6)).toBeNull();
    expect(area.link(null, [0.5, 0.5], [4.5, 4.5], 8)).toEqual([
      [4.5, 0.5],
      [4.5, 4.5],
    ]);
  });

  it("goes on past the grid, over the floor there", () => {
    const { area } = columnsOf(true);
    expect(area.has(-5, 1)).toBe(true);
    expect(area.has(1, 1)).toBe(true);
  });
});

describe("runsWhere", () => {
  it("finds each run, to both ends", () => {
    const on = [1, 1, 0, 1, 0, 0, 1];
    expect(runsWhere((i) => on[i] === 1, 0, 6)).toEqual([
      [0, 1],
      [3, 3],
      [6, 6],
    ]);
    expect(runsWhere(() => false, 0, 6)).toEqual([]);
  });
});

import type { Model, Point, ReliefRoughOperation, Tool, TouchOffDisc } from "@furrow/document";
import type { Rect } from "../../geometry/bounds";
import { difference, intersection, offset, type Polygon } from "../../geometry/clipper";
import { DEFAULT_CHORD_TOLERANCE } from "../../geometry/flatten";
import { type Flip, modelView } from "../../scene/sides";
import type { Vec3 } from "../../scene/stock";
import { cutterProfile } from "../../simulation/simulation";
import type { ToolpathMessage } from "../messages";
import { type Descent, depthLevels, descend, Track } from "../passes";
import { LevelClearing } from "../pocket/pocket";
import { type Toolpath, ToolpathBuilder, type ToolpathMove } from "../toolpath";
import {
  type CentreArea,
  chainRuns,
  linkInside,
  type RingSamples,
  type RowRun,
  ringSamples,
  ringStops,
} from "./area";
import { heightContours, simplifyContour } from "./contours";
import {
  coarsenedWarning,
  type FlatDisc,
  gridArea,
  type HoldingTab,
  liftHeight,
  MAX_RELIEF_CELLS,
  modelHeightsSteps,
  NO_AREA_WARNING,
  outlineSpan,
  padDiscs,
  RELIEF_TOLERANCE,
  REST_MATERIAL,
  REST_MIN_WIDTH,
  type ReliefCache,
  type ReliefGrid,
  RestDropper,
  type RestOptions,
  type RestStock,
  reachModel,
  reliefCellSize,
  reliefFloor,
  reliefGrid,
  remainingRuns,
  restCellSize,
  restCoarsenedWarning,
  restCover,
  restStockSteps,
  ringRuns,
  roughingArea,
  rowRuns,
  simplifyHeights,
  ToolDropper,
  tabDiscs,
  toPassFrame,
  toStock,
  widened,
} from "./finish";

/**
 * 3D roughing (PRD-0005 S5, ADR-0030, ADR-0033): the material above a model,
 * offset by the stock to leave, cleared in Z levels.
 */

export type ReliefRoughOptions = {
  /** Retract height above the stock top. */
  safeZ: number;
  /** Height above the stock top where rapids down stop and feeding starts, capped at `safeZ`. */
  entryClearance: number;
  /** The stock seen from above, for the `stock` and `margin` boundaries. */
  stock: Rect | null;
  /** For the `shapes` boundary, the area's rings (`shapesArea`) in this side's stock coordinates. */
  rings?: readonly Polygon[];
  /** The stock's bottom, below which nothing is cut; `null` for no limit. */
  stockBottom?: number | null;
  /** A two-sided project's parting plane, below which this side cuts nothing around the model (ADR-0063); `null` for none. */
  parting?: number | null;
  /** On the bottom side, the flip to its stock coordinates; `null` on the top. */
  flip?: Flip | null;
  /** Chord tolerance for curves and offsets, in millimetres. */
  tolerance?: number;
  /** Model heightmaps kept between toolpaths. */
  cache?: ReliefCache;
  /** For rest machining (#118), what the earlier operations cut; `null` to cut everything. */
  rest?: RestOptions | null;
  /** The touch-off pad, an island at every level (#147); `null` for none. */
  touchOff?: TouchOffDisc | null;
  /** The holding tabs to leave, islands below their top (#357, #616). */
  tabs?: readonly HoldingTab[];
};

/** Share of the progress the model heightmap takes; the levels take the rest. */
const HEIGHTMAP_SHARE = 0.4;

/** Of `HEIGHTMAP_SHARE`, what the rest stock takes, for rest operations. */
const REST_SHARE = 0.25;

/**
 * The toolpath of a 3D roughing operation, in stock coordinates, yielding
 * the fraction done as it goes so a worker can report progress and stop
 * between steps.
 *
 * The model is rasterised with a margin of the stock to leave and the tool
 * radius around it, and offset by the stock to leave in every direction, as
 * for finishing. Levels go down from the stock top in equal steps no deeper
 * than the tool's step-down, to the model's bottom plus the stock to leave,
 * or the stock's bottom if that is higher. The tool's centre covers the
 * boundary's `roughingArea`.
 *
 * - Linear: straight passes at the strategy's angle, one step-over apart,
 *   at each level, the tool rising over the model where it is higher than
 *   the level (`rasterLevels`).
 * - Offset and peel: at each level, the cells of the offset model above it
 *   are islands, and the boundary less the islands is cleared like a pocket
 *   with the strategy, which keeps the tool a radius away from them. Lower
 *   levels only clear less, so the tool crosses what the level above cleared
 *   at that level's height.
 *
 *
 * With `rest` (S8), the stock the earlier operations left is simulated over
 * the grid and all the tool reaches from the area, and only material more
 * than `REST_MATERIAL` above a level, and wider than `REST_MIN_WIDTH`, is
 * cut: linear passes skip the samples
 * where the tool meets none, rapiding over the gaps, and pockets are cleared
 * only within reach of it.
 */
export function* reliefRoughSteps(
  operation: ReliefRoughOperation,
  model: Model,
  positions: Float32Array,
  {
    safeZ,
    entryClearance,
    stock,
    rings = [],
    stockBottom = null,
    parting = null,
    flip = null,
    tolerance = DEFAULT_CHORD_TOLERANCE,
    cache,
    rest = null,
    touchOff = null,
    tabs = [],
  }: ReliefRoughOptions,
): Generator<number, Toolpath> {
  const { params } = operation;
  const { tool } = operation;
  const { strategy } = params;
  const warnings: ToolpathMessage[] = [];
  const wanted = reliefCellSize(tool);
  const radius = tool.diameter / 2;
  // Walls grow out by the stock to leave, and a tool centred outside the grid
  // mustn't reach them: the grid has room for both, and a cell more.
  const margin = params.stockToLeave + radius + wanted;
  const angle = strategy.type === "linear" ? strategy.angle : 0;
  const view = modelView(model, flip, parting);
  const grid = reliefGrid(view, angle, wanted, MAX_RELIEF_CELLS, margin);
  if (!grid) {
    return { moves: [], warnings: [NO_AREA_WARNING] };
  }
  if (grid.coarsened) warnings.push(coarsenedWarning(grid, wanted));
  const floor = reliefFloor(grid.base + params.stockToLeave, stockBottom, warnings);
  if (!(floor < 0)) {
    warnings.push({ code: "toolpath.roughNothing" });
    return { moves: [], warnings };
  }
  if (-floor > tool.fluteLength) warnings.push({ code: "toolpath.depthExceedsFlutes" });
  // Past the grid, no part of the model: the tool goes no lower than its cells there.
  const outsideFloor = Math.max(floor, grid.outside + params.stockToLeave);

  const heightsSteps = modelHeightsSteps(view, positions, grid, params.stockToLeave, cache);
  let heights: Float32Array;
  for (let step = heightsSteps.next(); ; step = heightsSteps.next()) {
    if (step.done) {
      heights = step.value;
      break;
    }
    yield (rest ? HEIGHTMAP_SHARE - REST_SHARE : HEIGHTMAP_SHARE) * step.value;
  }
  const tabsOnModel = reachModel(tabs, grid, heights);
  const area = roughingArea(params.boundary, view, stock, radius, rings);
  const within = params.boundary.type === "shapes" ? rings : null;
  if (!area) {
    warnings.push({ code: "toolpath.marginOffStock" });
    return { moves: [], warnings };
  }
  const restStock = rest
    ? yield* restStockSteps(
        grid,
        rest,
        stockBottom ?? grid.base,
        HEIGHTMAP_SHARE - REST_SHARE,
        HEIGHTMAP_SHARE,
        restCover(area, rest.stock, radius + wanted + 2 * restCellSize(grid)),
      )
    : null;
  if (restStock?.grid.coarsened) warnings.push(restCoarsenedWarning(restStock.grid));
  // Down to the cells outside the model first, so a level clears them flat (ADR-0063).
  const levels =
    outsideFloor > floor && outsideFloor < 0
      ? [
          ...depthLevels(-outsideFloor, tool.stepDown),
          ...depthLevels(outsideFloor - floor, tool.stepDown).map((z) => z + outsideFloor),
        ]
      : depthLevels(-floor, tool.stepDown);
  const progress = (i: number) =>
    HEIGHTMAP_SHARE + ((1 - HEIGHTMAP_SHARE) * (i + 1)) / levels.length;

  if (strategy.type === "linear") {
    const moves = yield* rasterLevels(tool, grid, heights, area, levels, floor, outsideFloor, {
      restStock,
      within: within && gridArea(within, grid),
      discs: [...padDiscs(touchOff, grid), ...tabDiscs(tabsOnModel, grid)],
      safeZ,
      entryClearance,
      ramp: params.ramp,
      stepOver: params.stepOver,
      progress,
    });
    return { moves, warnings };
  }

  // Grown by the radius, so the pocket's tool centre reaches the edges.
  const boundary: Polygon = [
    [area.min[0] - radius, area.min[1] - radius],
    [area.max[0] + radius, area.min[1] - radius],
    [area.max[0] + radius, area.max[1] + radius],
    [area.min[0] - radius, area.max[1] + radius],
  ];
  const clearing = new LevelClearing(
    tool,
    {
      strategy,
      direction: params.direction,
      stepOver: params.stepOver,
      allowance: 0,
      ramp: params.ramp,
    },
    { safeZ, entryClearance, tolerance },
  );
  // The pad stays at the stock top: an island at every level, on its outside.
  const pad = touchOff && padPolygon(touchOff, tolerance);
  // Outlines are simplified within a cell and grown by two, so they still
  // hold every cell above the level: offsetting each step of a staircase
  // along the cells is slow.
  const simplification = Math.max(grid.cellWidth, grid.cellHeight);
  // Below `outsideFloor`, the tool's centre stays over the model (ADR-0063).
  const overModel =
    outsideFloor > floor
      ? offset(
          heightContours(heights, grid, -Infinity, grid.origin).map((ring) =>
            simplifyContour(ring, simplification),
          ),
          radius + 2 * simplification,
          { join: "miter", arcTolerance: tolerance },
        )
      : [];
  // The same warning from many levels is said once.
  const skipped = new Map<string, ToolpathMessage>();
  for (const [i, z] of levels.entries()) {
    const contours = heightContours(heights, grid, z, grid.origin).map((ring) =>
      simplifyContour(ring, simplification),
    );
    const islands = offset(contours, 2 * simplification, {
      join: "miter",
      arcTolerance: tolerance,
    });
    if (pad) islands.push(pad);
    for (const tab of tabsOnModel) if (z < tab.top) islands.push(tabPolygon(tab));
    // Islands may reach past the boundary; the pits inside them are cleared too.
    const around = z < outsideFloor ? intersection([boundary], overModel) : [boundary];
    let cleared = difference(around, islands);
    /** The part of `area` the tool's centre covers. Growing the shapes by the
     * radius instead would let it into their gaps and corners narrower than the tool. */
    const centres = (area: Polygon[]) => {
      const inset = offset(area, -radius, { arcTolerance: tolerance });
      return within ? intersection(inset, [...within]) : inset;
    };
    if (restStock) {
      // Only within reach of what is left that the tool can reach (the
      // pocket keeps its centre a radius inside), slivers narrower than
      // `REST_MIN_WIDTH` aside; a radius more brings the centre to it.
      const coarse = Math.max(restStock.grid.cellWidth, restStock.grid.cellHeight);
      const contours = heightContours(
        restStock.heights,
        restStock.grid,
        z + REST_MATERIAL,
        restStock.grid.origin,
      );
      const reachable = offset(centres(cleared), radius, { arcTolerance: tolerance });
      const left = intersection(
        contours.map((ring) => simplifyContour(ring, coarse)),
        reachable,
      );
      const opened = offset(left, -REST_MIN_WIDTH / 2, { arcTolerance: tolerance });
      const reach = offset(opened, REST_MIN_WIDTH / 2 + 2 * radius, { arcTolerance: tolerance });
      cleared = intersection(cleared, reach);
    }
    const said = within ? clearing.clear(centres(cleared), z, true) : clearing.clear(cleared, z);
    for (const warning of said) skipped.set(JSON.stringify(warning), warning);
    yield progress(i);
  }
  return { moves: clearing.finish(), warnings: [...warnings, ...skipped.values()] };
}

/** A holding tab as the rectangle it covers, counter-clockwise. */
function tabPolygon({ from, to, width }: HoldingTab): Polygon {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  // Half the width across the strip.
  const nx = (-(to[1] - from[1]) / length) * (width / 2);
  const ny = ((to[0] - from[0]) / length) * (width / 2);
  return [
    [from[0] - nx, from[1] - ny],
    [to[0] - nx, to[1] - ny],
    [to[0] + nx, to[1] + ny],
    [from[0] + nx, from[1] + ny],
  ];
}

/**
 * The touch-off pad as a polygon around it, counter-clockwise, its sides
 * within `tolerance` of the circle and outside it, so a tool kept a radius
 * from the polygon never reaches the pad.
 */
export function padPolygon({ x, y, diameter }: TouchOffDisc, tolerance: number): Polygon {
  const r = diameter / 2;
  const sides = Math.max(16, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - tolerance / r))));
  const corner = r / Math.cos(Math.PI / sides);
  return Array.from({ length: sides }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides;
    return [x + corner * Math.cos(angle), y + corner * Math.sin(angle)];
  });
}

/**
 * One pass in the grid, straight along a row or a lap along the area's edge:
 * the tip dropped onto the model at each sample.
 */
type RasterPass = {
  /** Where sample `i` is: along a row, at column centres, inside the grid or not. */
  sample: (i: number) => Point;
  /** For a lap (ADR-0099), always cut the same way, after the rows: its samples. `null` for a row. */
  ring: RingSamples | null;
  /** The lowest the tip may go at each sample. */
  tips: Float64Array;
  /** For rest machining along a row, the tip dropped onto the stock left at each sample. */
  stockTips: Float64Array | null;
};

type RasterOptions = {
  /** For the `shapes` boundary, the part of the area the tool's centre covers, in the grid's coordinates. */
  within: CentreArea | null;
  /** The stock the earlier operations left, for rest machining; `null` to cut everything. */
  restStock: RestStock | null;
  /** The touch-off pad in the grid's coordinates, which the tool rides over. */
  discs: FlatDisc[];
  safeZ: number;
  entryClearance: number;
  ramp: boolean;
  /** Percentage of the tool's diameter. */
  stepOver: number;
  /** The progress after level `i`. */
  progress: (i: number) => number;
};

/** Where the tool is cutting, in the grid's coordinates. */
type Cutting = { u: number; v: number; z: number };

/** Below this, a height is as low as another: `float32` heights round. */
const SAME_HEIGHT = 1e-6;

/**
 * Linear roughing: at each of `levels`, straight passes along the grid's rows
 * (the strategy's angle), one step-over apart at most, the tool's centre
 * covering `area`. Along a pass the tool cuts at the level, or rides on the
 * model where the tool dropped onto it is higher, so it never cuts below the
 * offset model (the tool is dropped widened by a sample's spacing, so the
 * moves between samples are clear too); where the level above already cut
 * as low as this one would,
 * the pass is trimmed. Passes zig-zag, linked by straight moves that ride on
 * the model too, unless the next pass is more than two tool diameters away
 * or the way there leaves `within`: then the tool retracts and enters again.
 * Within shapes (ADR-0099), each pass is cut only where it is inside them,
 * and each level ends with a lap along the area's edges, which passes a
 * step-over apart may stop short of. Each entry comes down over the
 * stock to where the level above cut and goes down from there, ramping along
 * the pass where it runs flat for long enough, or else, within shapes, along
 * the area's edge nearby (`edgeRamp`).
 */
function* rasterLevels(
  tool: Tool,
  grid: ReliefGrid,
  heights: Float32Array,
  area: Rect,
  levels: number[],
  floor: number,
  outsideFloor: number,
  { restStock, within, discs, safeZ, entryClearance, ramp, stepOver, progress }: RasterOptions,
): Generator<number, ToolpathMove[]> {
  const { columns, rows, cellWidth, cellHeight } = grid;
  // Samples are a cell apart, and links no further: between two of them the
  // tool mustn't meet what neither saw.
  const step = Math.max(cellWidth, cellHeight);
  const dropper = new ToolDropper(
    heights,
    grid,
    widened(cutterProfile(tool), step),
    discs,
    outsideFloor,
  );
  const restDropper = restStock ? new RestDropper(restStock, grid, cutterProfile(tool)) : null;
  const rect: [number, number][] = [
    [area.min[0], area.min[1]],
    [area.max[0], area.min[1]],
    [area.max[0], area.max[1]],
    [area.min[0], area.max[1]],
  ];
  const corners = rect.map((corner): [number, number] => {
    const [u, v] = toPassFrame(grid.angle, corner);
    return [u - grid.origin[0], v - grid.origin[1]];
  });
  const vs = corners.map(([, v]) => v);
  // Rows of cells, inside the grid or past it, whose centres are in the area.
  const firstRow = Math.ceil(Math.min(...vs) / cellHeight - 0.5 - 1e-9);
  const lastRow = Math.floor(Math.max(...vs) / cellHeight - 0.5 + 1e-9);
  const spacing = (tool.diameter * stepOver) / 100;
  const rowsApart = Math.max(1, Math.floor(spacing / cellHeight + 1e-9));
  const count = Math.ceil((lastRow - firstRow) / rowsApart) + 1;

  // Where the tool may go doesn't depend on the level: dropped once per pass.
  // Past the grid, no part of the model is in reach (its margin).
  const passes: RasterPass[] = [];
  const runsByRow: RowRun[][] = [];
  let lastLine: number | null = null;
  for (let line = 0; line < count; line++) {
    const row =
      firstRow + (count > 1 ? Math.round((line * (lastRow - firstRow)) / (count - 1)) : 0);
    if (row === lastLine) continue;
    lastLine = row;
    const v = (row + 0.5) * cellHeight;
    const span = outlineSpan(corners, v);
    if (!span) continue;
    const first = Math.ceil(span[0] / cellWidth - 0.5 - 1e-9);
    const last = Math.floor(span[1] / cellWidth - 0.5 + 1e-9);
    runsByRow.push(rowRuns(within, grid, row, first, last));
  }
  for (const { row, first, last } of chainRuns(runsByRow)) {
    const v = (row + 0.5) * cellHeight;
    const tips = new Float64Array(last - first + 1).fill(outsideFloor);
    const from = Math.max(first, 0);
    const to = Math.min(last, columns - 1);
    if (row >= 0 && row < rows && from <= to) {
      const inside = tips.subarray(from - first, to - first + 1).fill(floor);
      dropper.dropLine(v, from, to, inside);
    }
    // The pad may be past the grid, where the pass still goes.
    dropper.dropDiscs(v, first, last, tips);
    // Only stock more than `REST_MATERIAL` above the pass counts, so the tool
    // dropped onto it starts there, which spares scanning most cells. The
    // stock left is simulated over the whole area, past the grid too.
    const stockTips = restDropper ? tips.map((tip) => tip + REST_MATERIAL) : null;
    if (stockTips) restDropper?.dropLine(v, first, last, stockTips);
    passes.push({
      sample: (i) => [(first + i + 0.5) * cellWidth, v],
      ring: null,
      tips,
      stockTips,
    });
  }
  const spacingAtMost = Math.min(cellWidth, cellHeight);
  for (const polygon of within?.rings ?? []) {
    const ring = ringSamples(polygon, spacingAtMost);
    const { points } = ring;
    const tips = Float64Array.from(points, ([u, v]) => dropper.dropPoint(u, v, floor, 0, true));
    passes.push({
      sample: (i) => points[i % points.length] as Point,
      ring,
      tips,
      stockTips: null,
    });
  }

  const builder = new ToolpathBuilder(safeZ, entryClearance);
  const descent: Descent = {
    builder,
    plungeRate: tool.plungeRate,
    rampRun:
      ramp && tool.plungeAngle < 90 ? 1 / Math.tan((tool.plungeAngle * Math.PI) / 180) : null,
    minRampLength: tool.diameter / 2,
  };
  const maxLink = 2 * tool.diameter;
  const at = (u: number, v: number, z: number): Vec3 => [...toStock(grid, u, v), z];
  /** Feeds straight between two points at `z`, or over the model where it is higher. */
  function feedLink(from: Cutting, to: Cutting, z: number) {
    const du = to.u - from.u;
    const dv = to.v - from.v;
    const steps = Math.max(1, Math.ceil(Math.hypot(du, dv) / Math.min(cellWidth, cellHeight)));
    const heights = new Float64Array(steps + 1);
    heights[0] = from.z;
    for (let k = 1; k < steps; k++) {
      const [u, v] = [from.u + (du * k) / steps, from.v + (dv * k) / steps];
      // Past the grid, only the pad is in reach.
      heights[k] = Math.max(z, dropper.dropPoint(u, v, floor));
    }
    heights[steps] = to.z;
    for (const k of simplifyHeights(heights, RELIEF_TOLERANCE)) {
      if (k === 0) continue;
      const [u, v] = [from.u + (du * k) / steps, from.v + (dv * k) / steps];
      builder.feed(at(u, v, heights[k] as number), tool.feedRate);
    }
  }
  /** Feeds along `link` (`linkInside`) to its end at `endZ`, at `z` or over the model on the way. */
  function followLink(link: Point[], from: Cutting, endZ: number, z: number) {
    for (const [i, [u, v]] of link.entries()) {
      const last = i === link.length - 1;
      const to = { u, v, z: last ? endZ : Math.max(z, dropper.dropPoint(u, v, floor)) };
      feedLink(from, to, z);
      from = to;
    }
  }
  /** Feeds along a run of a pass: heights `cuts` at `points`, straight between `stops`. */
  function cutRun(cuts: number[], points: Point[], stops: number[]) {
    for (const [k, end] of stops.slice(1).entries()) {
      const start = stops[k] as number;
      for (const i of simplifyHeights(cuts.slice(start, end + 1), RELIEF_TOLERANCE)) {
        const [u, v] = points[start + i] as Point;
        builder.feed(at(u, v, cuts[start + i] as number), tool.feedRate);
      }
    }
  }
  /**
   * For a pass that starts at `start` with no room to ramp down to `z`, from
   * `top`: the nearest stretch of the area's edges, where the tool may go as
   * low, that is long enough, and the way from its start to the pass inside
   * the area. `null` without one near enough.
   */
  function edgeRamp(start: Point, z: number, top: number): { path: Point[]; link: Point[] } | null {
    const { rampRun, minRampLength } = descent;
    if (rampRun === null || top - z < SAME_HEIGHT) return null;
    // As far along as a ramp down and back goes.
    const enough = Math.max(minRampLength, ((top - z) * rampRun) / 2);
    const near = passes.flatMap(({ ring, tips }) =>
      (ring?.points ?? []).flatMap(([u, v], i) => {
        const distance = Math.hypot(u - start[0], v - start[1]);
        const clear = distance <= maxLink && (tips[i] as number) <= z;
        return ring && clear ? [{ points: ring.points, tips, i, distance }] : [];
      }),
    );
    near.sort((a, b) => a.distance - b.distance);
    for (const { points, tips, i } of near) {
      const count = points.length;
      for (const way of [1, count - 1]) {
        const path = [points[i] as Point];
        let length = 0;
        for (let k = 1; k <= count && length < enough; k++) {
          const next = (i + k * way) % count;
          if ((tips[next] as number) > z) break;
          const [u, v] = path.at(-1) as Point;
          const point = points[next] as Point;
          length += Math.hypot(point[0] - u, point[1] - v);
          path.push(point);
        }
        const link = length >= minRampLength && linkInside(within, path[0] as Point, start);
        if (link) return { path, link };
      }
    }
    return null;
  }

  // Gaps narrower than the tool aren't worth leaving the cut for.
  const gap = Math.ceil(tool.diameter / cellWidth);
  let above = 0;
  for (const [level, z] of levels.entries()) {
    let previous: Cutting | null = null;
    let zigzag = false;
    for (const { sample, ring, tips, stockTips } of passes) {
      const reversed = zigzag && !ring;
      // Where the level above cut no lower than this one will, nothing is
      // left; nor where the earlier operations left nothing above the cut.
      const left = (i: number) =>
        (tips[i] as number) < above - SAME_HEIGHT && uncut(i, Math.max(z, tips[i] as number));
      const uncut = (i: number, cut: number) => {
        if (stockTips) return (stockTips[i] as number) > cut + REST_MATERIAL;
        return restDropper?.remaining(...sample(i), cut) ?? true;
      };
      let runs: [number, number][];
      if (ring) runs = ringRuns(left, ring, tool.diameter);
      else if (restDropper) runs = remainingRuns(left, tips.length, gap);
      else {
        let start = 0;
        while (start < tips.length && !left(start)) start++;
        let end = tips.length - 1;
        while (end >= start && !left(end)) end--;
        runs = start <= end ? [[start, end]] : [];
      }
      if (runs.length === 0) continue;
      // A lap's samples go on past its end from the first.
      const cutAt = (i: number) => Math.max(z, tips[i % tips.length] as number);
      // Samples in the order the tool cuts them.
      const order = (i: number) => (reversed ? tips.length - 1 - i : i);
      if (reversed) {
        runs = runs
          .map(([a, b]): [number, number] => [tips.length - 1 - b, tips.length - 1 - a])
          .reverse();
      }
      const pointAt = (k: number) => sample(order(k));
      for (const [index, [a, b]] of runs.entries()) {
        const cuts = Array.from({ length: b - a + 1 }, (_, i) => cutAt(order(a + i)));
        const points = cuts.map((_, i) => pointAt(a + i));
        const stops = ring ? ringStops(ring, a, b).map((i) => i - a) : [0, b - a];
        const start = points[0] as Point;
        const [startU, startV] = start;
        const [endU, endV] = points.at(-1) as Point;
        const startZ = cuts[0] as number;
        const link =
          index === 0 &&
          previous &&
          Math.hypot(startU - previous.u, startV - previous.v) <= maxLink &&
          linkInside(within, [previous.u, previous.v], start);
        if (link && previous) {
          // Straight to the next pass, or round a corner, riding on the model.
          followLink(link, previous, startZ, z);
          cutRun(cuts, points, stops);
          previous = { u: endU, v: endV, z: cuts.at(-1) as number };
          continue;
        }
        // Ramps along the start of the pass where it cuts at the level, or
        // along the area's edge nearby where that is too short.
        let flat = 1;
        while (flat < cuts.length && cuts[flat] === z) flat++;
        const run = startZ === z ? points.slice(0, flat) : [start];
        const ramp =
          within && new Track(run).length < descent.minRampLength
            ? edgeRamp(start, startZ, above)
            : null;
        if (index > 0 && !ring && !ramp) {
          // Across the gap, clear of what is left there.
          const before = runs[index - 1]?.[1] as number;
          const [beforeU, beforeV] = pointAt(before);
          const lift = liftHeight(
            (restDropper as RestDropper).highestUnder(beforeU, startU, beforeV),
            cutAt,
            order(before),
            order(a),
            builder.clearance,
            safeZ,
          );
          const [x, y] = toStock(grid, beforeU, beforeV);
          builder.rapid([x, y, lift]);
        }
        // Over the stock, down to what the level above (or an earlier
        // operation) cut, then into this one.
        const path = ramp?.path ?? run;
        const [entryU, entryV] = path[0] as Point;
        // What the earlier operations left under the whole tool there.
        const restTop = restDropper ? restDropper.highestUnder(entryU, entryU, entryV) : null;
        const [x, y] = toStock(grid, entryU, entryV);
        const top = Math.max(startZ, restTop === null ? above : Math.min(above, restTop));
        const entry =
          restTop === null
            ? builder.clearance
            : Math.min(builder.clearance, restTop + builder.clearance);
        if (index === 0 || ring || ramp) builder.travel(x, y);
        else builder.rapid([x, y, builder.position?.[2] ?? safeZ]);
        builder.rapid([x, y, Math.max(entry, top)]);
        builder.feed([x, y, top], tool.plungeRate);
        const along = path.map(([u, v]) => toStock(grid, u, v));
        descend(descent, along, top, startZ);
        if (ramp) followLink(ramp.link, { u: entryU, v: entryV, z: startZ }, startZ, startZ);
        cutRun(cuts, points, stops);
        previous = { u: endU, v: endV, z: cuts.at(-1) as number };
      }
      if (!ring) zigzag = !zigzag;
    }
    above = z;
    yield progress(level);
  }
  builder.retract();
  return builder.moves;
}

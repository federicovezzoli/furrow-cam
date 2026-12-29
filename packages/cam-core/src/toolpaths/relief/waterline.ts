import type { FinishingStrategy, ReliefFinishOperation } from "@furrow/document";
import type { HeightmapGrid } from "../../simulation/simulation";
import { depthLevels } from "../passes";
import { type Toolpath, ToolpathBuilder } from "../toolpath";
import { CentreArea, chainRuns } from "./area";
import {
  edgeLaps,
  FINISH_SETUP_SHARE,
  type FinishSetup,
  finishingBoundary,
  finishingDiameter,
  passesSteps,
  passRows,
  RELIEF_TOLERANCE,
  type ReliefFinishOptions,
  reachesPastModel,
  remainingRuns,
  rowRuns,
  runSteps,
  ToolDropper,
  toStock,
  widened,
} from "./finish";
import { runsWhere, shallowAreaSteps } from "./shallow";

/**
 * Waterline finishing (#130, PRD-0005 S10, ADR-0039): contours at constant
 * Z around the model, the tool's centre where it just touches the model
 * offset by the stock to leave.
 */

/** How far a tip may be above a level and still count as at it: `float32` heights round. */
export const AT_LEVEL = 1e-5;

/** Rows of tips dropped between two progress reports. */
const ROWS_PER_STEP = 32;

/** Of the progress after the setup, what the map of tip heights takes: little next to the contours' checks. */
const TIPS_SHARE = 0.2;

/** Of the progress after the setup, what finding and filling the shallow areas takes, for `fillShallow`. */
const FILL_SHARE = 0.2;

/** Of `FILL_SHARE`, what finding them takes. */
const FIND_SHARE = 0.3;

/**
 * How far past its radius the tool is checked when contour points and moves
 * are made safe, so they keep a real clearance rather than touching the
 * model exactly (and rounding into it in `float32` G-code coordinates).
 */
const CLEARANCE = 0.001;

/** How many times a move between contour points is halved, at most, to keep it clear of the model. */
const SAFETY_SPLITS = 6;

/** Halvings that bring a move between contour points clear of the model. */
const SAFETY_HALVINGS = 12;

/**
 * Drops of the tool, at most, that place a contour point on a steep side of
 * a square, clear of the model. Each is a full drop, most of waterline
 * finishing's work, so the search stops once the point is clear with the
 * tool within `SAFETY_LIFT` below the level (on a side steep enough to be
 * checked, within twice that of the contour), or within `SAFETY_SPAN` of the
 * side (0.003 mm at `RELIEF_CELL_SIZE`) of it: both well inside
 * `RELIEF_TOLERANCE`.
 */
const SAFETY_STEPS = 12;
const SAFETY_LIFT = 0.002;
const SAFETY_SPAN = 1 / 32;

/** Contour points placed between two progress reports of `isoLinesSteps`. */
const POINTS_PER_STEP = 256;

/**
 * The tool dropped onto the model at the centre of every cell of the setup's
 * grid, row by row: the lowest its tip may go there. Yields the progress
 * scaled into `[from, to]`.
 */
export function* tipHeightsSteps(
  { grid, dropper, floor }: Pick<FinishSetup, "grid" | "dropper" | "floor">,
  from = 0,
  to = 1,
): Generator<number, Float64Array> {
  const { columns, rows, cellHeight } = grid;
  const tips = new Float64Array(columns * rows);
  const line = new Float64Array(columns);
  for (let row = 0; row < rows; row++) {
    line.fill(floor);
    dropper.dropLine((row + 0.5) * cellHeight, 0, columns - 1, line);
    tips.set(line, row * columns);
    if ((row + 1) % ROWS_PER_STEP === 0) yield from + ((to - from) * (row + 1)) / rows;
  }
  return tips;
}

/**
 * The tool dropped onto the model as it is (`exact`) and widened by
 * `CLEARANCE` (`widened`): contour points are placed clear of the widened
 * one, so the moves between them, checked against the exact one, only sag
 * into the model where cells are coarse.
 */
export type SafetyTools = { exact: ToolDropper; widened: ToolDropper };

/** Squares of cell centres a block of `SquareBlocks` holds along each side. */
const BLOCK = 16;

/**
 * The lowest and highest of the values at the corners of each block of
 * squares between cell centres, `BLOCK` squares a side, row by row and
 * `across` blocks to a row: a contour only crosses blocks it is between.
 */
export type SquareBlocks = { across: number; low: Float64Array; high: Float64Array };

export function squareBlocks(
  values: ArrayLike<number>,
  { columns, rows }: HeightmapGrid,
): SquareBlocks {
  const across = Math.max(1, Math.ceil((columns - 1) / BLOCK));
  const down = Math.max(1, Math.ceil((rows - 1) / BLOCK));
  const low = new Float64Array(across * down).fill(Infinity);
  const high = new Float64Array(across * down).fill(-Infinity);
  // A cell on a block's edge is a corner of the squares on both sides of it.
  const update = (block: number, value: number) => {
    if (value < (low[block] as number)) low[block] = value;
    if (value > (high[block] as number)) high[block] = value;
  };
  for (let row = 0; row < rows; row++) {
    const above = Math.min(down - 1, Math.floor(row / BLOCK));
    const below = Math.max(0, Math.ceil(row / BLOCK) - 1);
    for (let column = 0; column < columns; column++) {
      const value = values[row * columns + column] as number;
      const right = Math.min(across - 1, Math.floor(column / BLOCK));
      const left = Math.max(0, Math.ceil(column / BLOCK) - 1);
      update(above * across + right, value);
      if (left !== right) update(above * across + left, value);
      if (below !== above) {
        update(below * across + right, value);
        if (left !== right) update(below * across + left, value);
      }
    }
  }
  return { across, low, high };
}

/** A contour in grid coordinates: closed, or open where it meets the grid's edge. */
export type IsoLine = { points: [number, number][]; closed: boolean };

/**
 * The contours where `values`, sampled at the centres of `grid`'s cells,
 * cross `level`, traced with marching squares between the centres: each
 * point is where the values, interpolated along a side of a square, reach
 * the level. Contours run with the values above the level on their right,
 * and leave the grid open at its edge. Where a square's opposite corners
 * are above, its centre (their mean) decides whether they join.
 *
 * With `tools`, each point is checked: where the tool there would reach
 * above `level`, it moves back along its side towards the cell below the
 * level until it doesn't, so the tool at `level` never cuts into the model
 * at a point.
 */
export function isoLines(
  values: ArrayLike<number>,
  grid: HeightmapGrid,
  level: number,
  tools: SafetyTools | null = null,
  blocks: SquareBlocks = squareBlocks(values, grid),
): IsoLine[] {
  return runSteps(isoLinesSteps(values, grid, level, tools, blocks));
}

/**
 * `isoLines`, yielding the fraction of the contour points placed every
 * `POINTS_PER_STEP` of them: checking them against the tool is most of
 * waterline finishing's work.
 */
export function* isoLinesSteps(
  values: ArrayLike<number>,
  grid: HeightmapGrid,
  level: number,
  tools: SafetyTools | null = null,
  blocks: SquareBlocks = squareBlocks(values, grid),
): Generator<number, IsoLine[]> {
  const { columns, rows, cellWidth, cellHeight } = grid;
  const step = Math.min(cellWidth, cellHeight);
  const threshold = level + AT_LEVEL;
  const above = (cell: number) => (values[cell] as number) > level + AT_LEVEL;
  /** The cells at either end of the side `id` of a square: from a cell to the next one right (even) or up (odd). */
  const ends = (id: number) => {
    const p = id >> 1;
    return [p, id & 1 ? p + columns : p + 1] as const;
  };
  // Between cells less than half a cell apart in height, the tool's height
  // is near enough straight that the contour needs no check there.
  const steep = (id: number) => {
    const [p, q] = ends(id);
    return Math.abs((values[q] as number) - (values[p] as number)) >= step / 2;
  };
  /** Whether the tool at `[x, y]` stays at or below the level: widened by `CLEARANCE`, or exactly. */
  const clear = (x: number, y: number, exactly = false) =>
    !tools ||
    // From the level up: cells below it can't decide, and are skipped.
    (exactly ? tools.exact : tools.widened).dropPoint(x, y, threshold) <= threshold;
  /** Where the contour crosses the side `id` of a square. */
  const point = (id: number): [number, number] => {
    const [p, q] = ends(id);
    const vp = values[p] as number;
    const vq = values[q] as number;
    const t = Math.min(1, Math.max(0, (level + AT_LEVEL - vp) / (vq - vp)));
    const px = ((p % columns) + 0.5) * cellWidth;
    const py = (Math.floor(p / columns) + 0.5) * cellHeight;
    const qx = ((q % columns) + 0.5) * cellWidth;
    const qy = (Math.floor(q / columns) + 0.5) * cellHeight;
    const at = (s: number): [number, number] => [px + (qx - px) * s, py + (qy - py) * s];
    if (!tools || !steep(id)) return at(t);
    // How far the widened tool at `s` reaches above the level, whose root
    // is searched for by false position (the Illinois variant), ending on
    // the safe side. Lower than the safe end it needn't tell.
    const lift = (s: number) => tools.widened.dropPoint(...at(s), threshold + liftLow) - threshold;
    // The cell below the level is safe, and the other one isn't: their tips
    // are among `values`, so the search starts between them with no drop.
    let low = vp <= threshold ? 0 : 1;
    let liftLow = Math.min(0, (low === 0 ? vp : vq) - threshold);
    let high = 1 - low;
    let liftHigh = (high === 0 ? vp : vq) - threshold;
    // Aimed a little below the level, so guesses mostly land on the safe side.
    const aim = -SAFETY_LIFT / 2;
    // Which end the last guess replaced: the other one's lift halves when it is replaced twice.
    let kept = 0;
    for (let i = 0; i < SAFETY_STEPS && Math.abs(high - low) > SAFETY_SPAN; i++) {
      const guess = low + ((high - low) * (liftLow - aim)) / (liftLow - liftHigh);
      // A guess at either end of the bracket or past it would not narrow it.
      const s =
        guess > Math.min(low, high) && guess < Math.max(low, high) ? guess : (low + high) / 2;
      const lifted = lift(s);
      if (lifted <= 0) {
        low = s;
        liftLow = lifted;
        if (-lifted <= SAFETY_LIFT) break;
        if (kept === 1) liftHigh /= 2;
        kept = 1;
      } else {
        high = s;
        liftHigh = lifted;
        if (kept === -1) liftLow /= 2;
        kept = -1;
      }
    }
    return at(low);
  };

  // Each square's sides, counter-clockwise from its bottom-left cell, and the
  // segments joining where the contour enters (from below the level to above)
  // to where it leaves.
  const next = new Map<number, number>();
  const sides = [0, 0, 0, 0];
  const corners = [0, 0, 0, 0];
  const isAbove = [false, false, false, false];
  for (let block = 0; block < blocks.low.length; block++) {
    if (
      !((blocks.low[block] as number) <= threshold && (blocks.high[block] as number) > threshold)
    ) {
      continue;
    }
    const firstRow = Math.floor(block / blocks.across) * BLOCK;
    const firstColumn = (block % blocks.across) * BLOCK;
    const lastRow = Math.min(rows - 1, firstRow + BLOCK);
    const lastColumn = Math.min(columns - 1, firstColumn + BLOCK);
    for (let row = firstRow; row < lastRow; row++) {
      for (let column = firstColumn; column < lastColumn; column++) {
        const a = row * columns + column;
        corners[0] = a;
        corners[1] = a + 1;
        corners[2] = a + columns + 1;
        corners[3] = a + columns;
        let count = 0;
        for (let k = 0; k < 4; k++) {
          isAbove[k] = above(corners[k] as number);
          if (isAbove[k]) count++;
        }
        if (count === 0 || count === 4) continue;
        sides[0] = 2 * a;
        sides[1] = 2 * (a + 1) + 1;
        sides[2] = 2 * (a + columns);
        sides[3] = 2 * a + 1;
        const crossings = count === 2 && isAbove[0] === isAbove[2] ? 4 : 2;
        const join =
          crossings === 4 &&
          corners.reduce((sum, cell) => sum + (values[cell] as number), 0) / 4 > level + AT_LEVEL;
        for (let k = 0; k < 4; k++) {
          if (isAbove[k] || !isAbove[(k + 1) % 4]) continue;
          // Entering at side k; leaving at the next side counter-clockwise
          // where the corners go from above to below, or the previous one
          // when a saddle's corners above join through its centre.
          let exit = -1;
          if (crossings === 2) {
            for (let j = 1; j < 4; j++) {
              const side = (k + j) % 4;
              if (isAbove[side] && !isAbove[(side + 1) % 4]) exit = side;
            }
          } else {
            exit = join ? (k + 3) % 4 : (k + 1) % 4;
          }
          next.set(sides[k] as number, sides[exit] as number);
        }
      }
    }
  }

  const lines: IsoLine[] = [];
  /**
   * Points to add between `a` and `b` on a steep side, in order, where the
   * straight move between them would sag into the model (around a sharp
   * corner, by up to a cell's length squared over four times the tool's
   * radius): each halving's middle, where it isn't clear, moved away from
   * the model (on the move's left) until it is, then both halves again, a
   * few times over.
   */
  const between = (a: [number, number], b: [number, number], depth = 0): [number, number][] => {
    const middle: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (depth >= SAFETY_SPLITS || !(length > 0) || clear(...middle, true)) return [];
    const left: [number, number] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    const at = (s: number): [number, number] => [middle[0] + left[0] * s, middle[1] + left[1] * s];
    let low = 0;
    let high = step;
    if (!clear(...at(high))) return [];
    for (let i = 0; i < SAFETY_HALVINGS; i++) {
      const s = (low + high) / 2;
      if (clear(...at(s))) high = s;
      else low = s;
    }
    const moved = at(high);
    return [...between(a, moved, depth + 1), moved, ...between(moved, b, depth + 1)];
  };
  const total = next.size;
  let placed = 0;
  /** Placed one more point, every `POINTS_PER_STEP` of which is a step. */
  const counted = () => ++placed % POINTS_PER_STEP === 0;
  function* walk(start: number, closed: boolean): Generator<number, void> {
    const ids = [start];
    let id = start;
    for (let to = next.get(id); to !== undefined; to = next.get(id)) {
      next.delete(id);
      id = to;
      if (closed && id === start) break;
      ids.push(id);
    }
    const located: [number, number][] = [];
    for (const id of ids) {
      located.push(point(id));
      // An open contour has a point more than the sides it starts from.
      if (counted()) yield Math.min(1, placed / total);
    }
    const points: [number, number][] = [];
    for (let i = 0; i < ids.length; i++) {
      const a = located[i] as [number, number];
      points.push(a);
      const j = i + 1 < ids.length ? i + 1 : closed ? 0 : -1;
      if (j < 0 || !tools || !(steep(ids[i] as number) || steep(ids[j] as number))) continue;
      points.push(...between(a, located[j] as [number, number]));
    }
    lines.push({ points: mergeStraight(points, closed), closed });
  }
  const entered = new Set(next.values());
  for (const start of [...next.keys()]) {
    if (!entered.has(start) && next.has(start)) yield* walk(start, false);
  }
  for (const start of [...next.keys()]) {
    if (next.has(start)) yield* walk(start, true);
  }
  return lines;
}

/** `points` without those on a straight line between their neighbours. */
export function mergeStraight(points: [number, number][], closed: boolean): [number, number][] {
  if (points.length < 3) return points;
  const kept: [number, number][] = [];
  const count = points.length;
  for (let i = 0; i < count; i++) {
    const isEnd = !closed && (i === 0 || i === count - 1);
    const [ax, ay] = points[(i + count - 1) % count] as [number, number];
    const [bx, by] = points[i] as [number, number];
    const [cx, cy] = points[(i + 1) % count] as [number, number];
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    const dot = (bx - ax) * (cx - bx) + (by - ay) * (cy - by);
    if (isEnd || Math.abs(cross) > 1e-12 || dot <= 0) kept.push(points[i] as [number, number]);
  }
  return kept.length >= 2 ? kept : points;
}

/**
 * The parts of `line` inside `area`, running the same way, or the line itself
 * if all of it is. Each lies on it, so it is as clear of the model.
 */
export function clipLine(line: IsoLine, area: CentreArea): IsoLine[] {
  const [start] = line.points;
  if (!start) return [];
  const points = line.closed ? [...line.points, start] : line.points;
  const parts: [number, number][][] = [];
  // Whether the last part reaches the end of the segment before, and goes on.
  let open = false;
  let whole = true;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as [number, number];
    const b = points[i] as [number, number];
    const at = (t: number): [number, number] =>
      t === 0 ? a : t === 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const runs = area.inside(a, b);
    if (runs.length !== 1 || runs[0]?.[0] !== 0 || runs[0][1] !== 1) whole = false;
    let reachesEnd = false;
    for (const [from, to] of runs) {
      if (open && from === 0) parts.at(-1)?.push(at(to));
      else parts.push([at(from), at(to)]);
      open = false;
      reachesEnd = to === 1;
    }
    open = reachesEnd;
  }
  if (whole) return [line];
  // A closed line's last part goes on as its first where it starts inside.
  const first = parts[0];
  const last = parts.at(-1);
  if (line.closed && open && first && last && first !== last && first[0] === start) {
    // Not `push`, whose arguments a long contour would overflow the stack with.
    parts[parts.length - 1] = last.concat(first.slice(1));
    parts.shift();
  }
  // Where a contour runs along the area's edge, rounding leaves specks of it.
  const length = (points: [number, number][]) =>
    points.reduce((sum, [u, v], i) => {
      const [pu, pv] = points[i - 1] ?? [u, v];
      return sum + Math.hypot(u - pu, v - pv);
    }, 0);
  return parts
    .filter((points) => length(points) > RELIEF_TOLERANCE)
    .map((points) => ({ points, closed: false }));
}

/** `points` with points added along each straight move, no more than `spacing` apart. */
function densify(points: [number, number][], spacing: number): [number, number][] {
  const dense: [number, number][] = points.slice(0, 1);
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] as [number, number];
    const [bx, by] = points[i] as [number, number];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / spacing));
    for (let k = 1; k <= steps; k++) {
      dense.push([ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps]);
    }
  }
  return dense;
}

/**
 * Waterline finishing over `setup`, whose grid is along the stock's axes,
 * in stock coordinates, yielding the fraction done from
 * `FINISH_SETUP_SHARE` on.
 *
 * The tool is dropped at every cell into a map of tip heights. At levels
 * from the stock top down to the floor, in equal steps no deeper than the
 * strategy's step-down, the tool's centre follows the contours where that
 * map crosses the level (`isoLines`), the model on its right (climb milling
 * with a clockwise spindle). Contours are cut from the top down, each level
 * from the nearest contour to the next; a closed one starts at its point
 * nearest the tool. The tool feeds straight to the next contour when it is
 * no more than two tool diameters away and the move stays clear of the
 * model; otherwise it retracts, and enters with a rapid down to the entry
 * clearance and a plunge.
 *
 * With rest machining, a contour is only cut where the tool there meets
 * more than `REST_MATERIAL` of the stock left, retracting across the gaps.
 *
 * With `fillShallow` (ADR-0101), zig-zag passes along X a step-over apart
 * come after the contours, where those are further apart than that
 * (`shallowAreaSteps`), cut as parallel ones are. The tool stays down between
 * two only within the same shallow area, for up to two tool diameters. Laps
 * along the area's edges come last (`edgeLaps`), on steep parts too: contours
 * stop short of an edge that runs along them. They go round shapes, or with
 * the model boundary, round the model's outline (ADR-0102).
 */
export function* waterlineSteps(
  operation: ReliefFinishOperation,
  setup: FinishSetup,
  strategy: Extract<FinishingStrategy, { type: "waterline" }>,
  { safeZ, entryClearance }: Pick<ReliefFinishOptions, "safeZ" | "entryClearance">,
): Generator<number, Toolpath> {
  const {
    grid,
    area,
    within,
    heights,
    profile,
    discs,
    dropper,
    floor,
    outside,
    restDropper,
    warnings,
  } = setup;
  const { tool, params } = operation;
  const share = 1 - FINISH_SETUP_SHARE;
  const levelsShare = 1 - TIPS_SHARE - (strategy.fillShallow ? FILL_SHARE : 0);
  // Past the model's outline, the grid may reach further than the area.
  const beyond = reachesPastModel(finishingBoundary(params));
  const contoured = beyond ? new CentreArea([area]) : within;
  const tips = yield* tipHeightsSteps(
    { grid, dropper, floor },
    FINISH_SETUP_SHARE,
    FINISH_SETUP_SHARE + TIPS_SHARE * share,
  );
  const checker = new ToolDropper(heights, grid, widened(profile, CLEARANCE), discs, outside);
  const builder = new ToolpathBuilder(safeZ, entryClearance);
  const step = Math.min(grid.cellWidth, grid.cellHeight);
  const maxLink = 2 * finishingDiameter(tool);
  // Gaps narrower than the tool aren't worth leaving the cut for.
  const gap = Math.ceil(finishingDiameter(tool) / step);
  let previous: [number, number, number] | null = null;

  const toStock3 = ([u, v, z]: [number, number, number]): [number, number, number] => [
    ...toStock(grid, u, v),
    z,
  ];
  /** Whether a straight feed from `a` to `b` stays clear of the model, in grid coordinates. */
  const clear = (a: [number, number, number], b: [number, number, number]) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length > maxLink) return false;
    if (within && !within.covers([a[0], a[1]], [b[0], b[1]])) return false;
    const steps = Math.max(1, Math.ceil(length / step));
    for (let k = 1; k < steps; k++) {
      const s = k / steps;
      const z = a[2] + (b[2] - a[2]) * s;
      const tip = checker.dropPoint(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, floor);
      if (tip > z + AT_LEVEL) return false;
    }
    return true;
  };

  const levels = depthLevels(-floor, strategy.stepDown);
  const blocks = squareBlocks(tips, grid);
  /** Where the progress of level `index` starts, done the fraction `done` of it. */
  const atLevel = (index: number, done: number) =>
    FINISH_SETUP_SHARE + share * (TIPS_SHARE + (levelsShare * (index + done)) / levels.length);
  for (const [index, z] of levels.entries()) {
    const contourSteps = isoLinesSteps(tips, grid, z, { exact: dropper, widened: checker }, blocks);
    let placing = contourSteps.next();
    for (; !placing.done; placing = contourSteps.next()) yield atLevel(index, placing.value);
    const contours = placing.value;
    const lines = contoured ? contours.flatMap((line) => clipLine(line, contoured)) : contours;
    while (lines.length > 0) {
      // The nearest contour next; a closed one from its nearest point.
      const [u0, v0] = previous ?? [0, 0];
      let best = 0;
      let bestPoint = 0;
      let bestDistance = Infinity;
      for (const [i, line] of lines.entries()) {
        const candidates = line.closed ? line.points.length : 1;
        for (let k = 0; k < candidates; k++) {
          const [u, v] = line.points[k] as [number, number];
          const distance = Math.hypot(u - u0, v - v0);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = i;
            bestPoint = k;
          }
        }
      }
      const [line] = lines.splice(best, 1) as [IsoLine];
      const points = line.closed
        ? [...line.points.slice(bestPoint), ...line.points.slice(0, bestPoint + 1)]
        : line.points;
      // For rest machining, every cell along the contour is checked, not
      // only the corners left after merging.
      const path = (restDropper ? densify(points, step) : points).map(
        ([u, v]): [number, number, number] => [u, v, z],
      );
      const runs: [number, number][] = restDropper
        ? remainingRuns(
            (i) => restDropper.remaining(...(path[i] as [number, number, number])),
            path.length,
            gap,
          )
        : [[0, path.length - 1]];
      for (const [a, b] of runs) {
        const start = path[a] as [number, number, number];
        if (previous && clear(previous, start)) {
          builder.feed(toStock3(start), tool.feedRate);
        } else {
          const [x, y] = toStock(grid, start[0], start[1]);
          builder.travel(x, y);
          builder.rapid([x, y, Math.max(builder.clearance, z)]);
          builder.feed([x, y, z], tool.plungeRate);
        }
        const run = path.slice(a, b + 1);
        const kept = restDropper
          ? mergeStraight(
              run.map(([u, v]): [number, number] => [u, v]),
              false,
            ).map(([u, v]): [number, number, number] => [u, v, z])
          : run;
        for (const point of kept.slice(1)) builder.feed(toStock3(point), tool.feedRate);
        previous = path[b] as [number, number, number];
      }
    }
    yield atLevel(index, 1);
  }
  if (strategy.fillShallow) {
    const spacing = (finishingDiameter(tool) * params.stepOver) / 100;
    const start = 1 - share * FILL_SHARE;
    const found = start + share * FILL_SHARE * FIND_SHARE;
    const shallow = yield* shallowAreaSteps(
      tips,
      grid,
      { slope: strategy.stepDown / spacing, grow: spacing, beyond },
      start,
      found,
    );
    const rows = passRows(operation, setup).map(({ row, first, last }) =>
      rowRuns(within, grid, row, first, last).flatMap((run) =>
        runsWhere((column) => shallow.has(column, row), run.first, run.last).map(([a, b]) => ({
          row,
          first: a,
          last: b,
        })),
      ),
    );
    const drop = (row: number, first: number, last: number, out: Float64Array) => {
      if (row >= 0 && row < grid.rows && first >= 0 && last < grid.columns) {
        out.set(tips.subarray(row * grid.columns + first, row * grid.columns + last + 1));
        return;
      }
      out.fill(floor);
      dropper.dropLine((row + 0.5) * grid.cellHeight, first, last, out);
    };
    yield* passesSteps(
      builder,
      tool,
      setup,
      chainRuns(rows),
      { zigzag: true, drop, link: (from, to) => shallow.link(within, from, to, maxLink) },
      { safeZ, from: found, to: 1 },
    );
    // With the model boundary, the area's edges are the model's outline,
    // where contours along them stop up to a step-over short too (ADR-0102).
    const lapped = params.boundary.type === "model" ? new CentreArea([area]) : within;
    edgeLaps(builder, tool, { ...setup, within: lapped });
  }
  builder.retract();
  return { moves: builder.moves, warnings };
}

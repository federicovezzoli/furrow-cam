import type { Point } from "@furrow/document";
import type { HeightmapGrid } from "../../simulation/simulation";
import { type CentreArea, linkInside } from "./area";

/** Rows between two progress reports. */
const ROWS_PER_STEP = 256;

/**
 * Where waterline finishing adds passes between its contours (#700,
 * ADR-0101), as cells of its grid: where the tool's tip heights slope too
 * gently, grown by a step-over (`shallowAreaSteps`).
 */
export class ShallowArea {
  /** `beyond`: whether the cells past the grid, a flat floor, are in it too. */
  constructor(
    private readonly cells: Uint8Array,
    private readonly grid: HeightmapGrid,
    private readonly beyond: boolean,
  ) {}

  has(column: number, row: number): boolean {
    const { columns, rows } = this.grid;
    if (this.beyond && (column < 0 || column >= columns || row < 0 || row >= rows)) return true;
    // A point on the grid's edge is in the cell beside it.
    const c = Math.min(columns - 1, Math.max(0, column));
    const r = Math.min(rows - 1, Math.max(0, row));
    return this.cells[r * columns + c] === 1;
  }

  private contains([u, v]: Point): boolean {
    return this.has(Math.floor(u / this.grid.cellWidth), Math.floor(v / this.grid.cellHeight));
  }

  /** Whether the straight move from `a` to `b` stays inside, checked every half cell. */
  covers(a: Point, b: Point): boolean {
    const spacing = Math.min(this.grid.cellWidth, this.grid.cellHeight) / 2;
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / spacing));
    for (let k = 0; k <= steps; k++) {
      const s = k / steps;
      if (!this.contains([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s])) return false;
    }
    return true;
  }

  /**
   * `linkInside` both this area and `within`, going no further than
   * `longest` in all: so never across a steep area to another shallow one.
   */
  link(within: CentreArea | null, from: Point, to: Point, longest: number): Point[] | null {
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > longest) return null;
    const both = {
      covers: (a: Point, b: Point) => this.covers(a, b) && (!within || within.covers(a, b)),
    };
    const link = linkInside(both, from, to);
    let length = 0;
    let last = from;
    for (const point of link ?? []) {
      length += Math.hypot(point[0] - last[0], point[1] - last[1]);
      last = point;
    }
    return length <= longest ? link : null;
  }
}

/** The runs of whole numbers from `first` to `last` that `test` holds for. */
export function runsWhere(
  test: (i: number) => boolean,
  first: number,
  last: number,
): [number, number][] {
  const runs: [number, number][] = [];
  let start: number | null = null;
  for (let i = first; i <= last + 1; i++) {
    const inside = i <= last && test(i);
    if (inside) start ??= i;
    else if (start !== null) {
      runs.push([start, i - 1]);
      start = null;
    }
  }
  return runs;
}

/**
 * The cells where `tips`, the tip heights at `grid`'s cells, rise or fall
 * less than `slope` (a height over a distance), grown by at least `grow`
 * millimetres every way. Contours further apart than `grow` there leave
 * ridges, and growing covers any steeper part too low for one to cross it.
 * With `beyond`, the area goes on past the grid, over a flat floor. Yields
 * the progress scaled into `[from, to]`.
 */
export function* shallowAreaSteps(
  tips: ArrayLike<number>,
  grid: HeightmapGrid,
  { slope, grow, beyond }: { slope: number; grow: number; beyond: boolean },
  from: number,
  to: number,
): Generator<number, ShallowArea> {
  const { columns, rows, cellWidth, cellHeight } = grid;
  const cells = new Uint8Array(columns * rows);
  const tip = (column: number, row: number) => tips[row * columns + column] as number;
  // The slope, growing along rows, then along columns.
  const total = 2 * rows + columns;
  const progress = (done: number) => from + ((to - from) * done) / total;
  for (let row = 0; row < rows; row++) {
    const down = Math.max(0, row - 1);
    const up = Math.min(rows - 1, row + 1);
    for (let column = 0; column < columns; column++) {
      const left = Math.max(0, column - 1);
      const right = Math.min(columns - 1, column + 1);
      const du = (tip(right, row) - tip(left, row)) / ((right - left) * cellWidth);
      const dv = (tip(column, up) - tip(column, down)) / ((up - down) * cellHeight);
      if (Math.hypot(du, dv) < slope) cells[row * columns + column] = 1;
    }
    if ((row + 1) % ROWS_PER_STEP === 0) yield progress(row + 1);
  }
  const across = Math.ceil(grow / cellWidth);
  for (let row = 0; row < rows; row++) {
    growLine(cells, row * columns, 1, columns, across, beyond);
    if ((row + 1) % ROWS_PER_STEP === 0) yield progress(rows + row + 1);
  }
  const along = Math.ceil(grow / cellHeight);
  for (let column = 0; column < columns; column++) {
    growLine(cells, column, columns, rows, along, beyond);
    if ((column + 1) % ROWS_PER_STEP === 0) yield progress(2 * rows + column + 1);
  }
  return new ShallowArea(cells, grid, beyond);
}

/**
 * Sets the cells within `reach` of one already set, on the line of `count`
 * from `start`, `stride` apart; of its ends too with `beyond`.
 */
function growLine(
  cells: Uint8Array,
  start: number,
  stride: number,
  count: number,
  reach: number,
  beyond: boolean,
) {
  // Cells set on the way forward are 2, so the way back doesn't grow them again.
  let last = beyond ? -1 : -Infinity;
  for (let i = 0; i < count; i++) {
    const cell = start + i * stride;
    if (cells[cell] === 1) last = i;
    else if (i - last <= reach) cells[cell] = 2;
  }
  let next = beyond ? count : Infinity;
  for (let i = count - 1; i >= 0; i--) {
    const cell = start + i * stride;
    if (cells[cell] === 1) next = i;
    else if (cells[cell] === 2 || next - i <= reach) cells[cell] = 1;
  }
}

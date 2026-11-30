import type { Point, Shape } from "@furrow/document";
import type { Rect } from "../../geometry/bounds";
import { DRILL_DIAMETER_TOLERANCE } from "../../geometry/circle";
import {
  clipToRect,
  intersection,
  offset,
  type Polygon,
  signedArea,
  union,
} from "../../geometry/clipper";
import { DEFAULT_CHORD_TOLERANCE, flattenPath } from "../../geometry/flatten";
import type { ToolpathMessage } from "../messages";
import { distanceToSegment } from "../passes";
import { opening } from "../pocket/cut";

/** How far off the area's edge, in millimetres, a point still counts as on it. */
const ON_EDGE = 1e-6;

/** Crossings this close together along a move, as a share of it, are one. */
const SAME_CROSSING = 1e-12;

/**
 * Parts of the area no wider than twice this, in millimetres, are left out:
 * two shapes may follow the same curve with different lines, which leaves
 * slivers between them. A model's outline may be a circle fitted to facets
 * that a level keeps (`modelFlatFaces`), never more than twice this apart.
 */
const SLIVER = DRILL_DIAMETER_TOLERANCE / 2;

/** Said when the shapes bounding a 3D operation enclose no part of its model. */
export const NO_SHAPES_AREA_WARNING: ToolpathMessage = { code: "toolpath.boundaryEmpty" };

/**
 * The area the closed paths of `shapes` enclose (even-odd) within `outline`,
 * the model's (ADR-0099): clean rings without slivers, none where it is
 * empty. Warns of the paths that enclose nothing.
 */
export function shapesArea(
  shapes: readonly Shape[],
  outline: Rect,
): { rings: Polygon[]; warnings: ToolpathMessage[] } {
  const closed: Polygon[] = [];
  let open = 0;
  for (const { paths } of shapes) {
    for (const path of paths) {
      if (path.closed && path.segments.length > 0) {
        closed.push(flattenPath(path, DEFAULT_CHORD_TOLERANCE).slice(0, -1));
      } else open++;
    }
  }
  return {
    // United again: clipping to the outline may leave edges that touch.
    rings: opening(union(clipToRect(union(closed, "evenOdd"), outline)), SLIVER),
    warnings: open > 0 ? [{ code: "toolpath.skippedOpenBoundary", values: { count: open } }] : [],
  };
}

/** The rectangle around `rings`, or `null` without any. */
export function ringsRect(rings: readonly Polygon[]): Rect | null {
  let rect: Rect | null = null;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      rect = rect
        ? {
            min: [Math.min(rect.min[0], x), Math.min(rect.min[1], y)],
            max: [Math.max(rect.max[0], x), Math.max(rect.max[1], y)],
          }
        : { min: [x, y], max: [x, y] };
    }
  }
  return rect;
}

/** Whether a tool of `radius`, its centre in the area of `rings`, reaches `footprint`. */
export function reachesFootprint(
  rings: readonly Polygon[],
  radius: number,
  { min, max }: Rect,
): boolean {
  // Growing the footprint instead of a detailed area is much quicker.
  const reach = offset([[min, [max[0], min[1]], max, [min[0], max[1]]]], radius);
  return intersection([...rings], reach).length > 0;
}

/**
 * Whether a tool of `radius`, its centre in the area of `rings`, can cut
 * something free: it reaches the edge of `around`, or goes all the way round
 * something inside it. Otherwise what it leaves stays in one piece.
 */
export function canCutFree(rings: readonly Polygon[], radius: number, around: Rect): boolean {
  const rect = ringsRect(rings);
  if (!rect) return false;
  const reach = radius + ON_EDGE;
  const reachesEdge = ([0, 1] as const).some(
    (i) => rect.min[i] - reach <= around.min[i] || rect.max[i] + reach >= around.max[i],
  );
  // shortcut: seconds in the worker on a wavy outline of 20,000 points,
  // simplify the rings first if drawings get that detailed.
  return reachesEdge || offset([...rings], radius).some((ring) => signedArea(ring) < 0);
}

/** Points along a closed ring, its corners among them. */
export type RingSamples = {
  points: Point[];
  /** How far along the ring each point is, and the first again at its end. */
  along: number[];
  /** Which points are corners: the way between two is straight. */
  corners: number[];
};

/** Points along `ring`, at most `spacing` apart. */
export function ringSamples(ring: Polygon, spacing: number): RingSamples {
  const points: Point[] = [];
  const along: number[] = [];
  const corners: number[] = [];
  let length = 0;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length] as Point;
    const side = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(side / spacing));
    corners.push(points.length);
    for (let k = 0; k < steps; k++) {
      points.push([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
      along.push(length + (side * k) / steps);
    }
    length += side;
  }
  along.push(length);
  return { points, along, corners };
}

/**
 * Samples `first` and `last` of a ring, numbered on past its end, and the
 * corners between them: the way from each to the next is straight.
 */
export function ringStops({ points, corners }: RingSamples, first: number, last: number): number[] {
  const between = [...corners, ...corners.map((i) => i + points.length)].filter(
    (i) => i > first && i < last,
  );
  return [first, ...between, last];
}

type Edge = { a: Point; b: Point };

/**
 * What the tool's centre may cover of a 3D operation bounded by shapes
 * (ADR-0099), its edges included, for straight moves: where each is inside.
 * Edges are filed in bands across Y, so a move only looks at those it passes.
 */
export class CentreArea {
  private readonly bands: Edge[][] = [];
  private readonly low: number;
  private readonly bandHeight: number;

  /** `rings` are clean (`shapesArea`), in the coordinates of the moves. */
  constructor(readonly rings: readonly Polygon[]) {
    const edges = rings.flatMap((ring) =>
      ring.map((a, i): Edge => ({ a, b: ring[(i + 1) % ring.length] as Point })),
    );
    const rect = ringsRect(rings) ?? { min: [0, 0], max: [0, 0] };
    this.low = rect.min[1];
    const count = Math.max(1, Math.ceil(Math.sqrt(edges.length)));
    this.bandHeight = Math.max((rect.max[1] - rect.min[1]) / count, ON_EDGE);
    for (let i = 0; i < count; i++) this.bands.push([]);
    for (const edge of edges) {
      for (const band of this.bandsBetween(edge.a[1], edge.b[1])) band.push(edge);
    }
  }

  /**
   * The stretches of the straight move from `a` to `b` inside the area, as
   * shares of it from 0 to 1, in order and apart. A move that goes nowhere
   * is all inside or not at all.
   */
  inside(a: Point, b: Point): [number, number][] {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    if (length < ON_EDGE) return this.contains(a) ? [[0, 1]] : [];
    const cuts = [0, 1];
    const cut = (t: number) => {
      if (t > 0 && t < 1) cuts.push(t);
    };
    /** How far `p` is to the left of the move's line. */
    const off = (p: Point) => (dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / length;
    const along = (p: Point) => ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (length * length);
    const edges = new Set(this.bandsBetween(a[1], b[1]).flat());
    for (const edge of edges) {
      const c = off(edge.a);
      const d = off(edge.b);
      // Only where the move crosses an edge, or passes one's end, can it go in or out.
      if (Math.abs(c) <= ON_EDGE) cut(along(edge.a));
      if (Math.abs(d) <= ON_EDGE) cut(along(edge.b));
      if (c * d < 0) {
        const s = c / (c - d);
        const tc = along(edge.a);
        cut(tc + (along(edge.b) - tc) * s);
      }
    }
    cuts.sort((s, t) => s - t);
    const runs: [number, number][] = [];
    for (let i = 1; i < cuts.length; i++) {
      const from = cuts[i - 1] as number;
      const to = cuts[i] as number;
      if (to - from <= SAME_CROSSING) continue;
      const middle = (from + to) / 2;
      if (!this.contains([a[0] + dx * middle, a[1] + dy * middle])) continue;
      const last = runs.at(-1);
      if (last && from - last[1] <= SAME_CROSSING) last[1] = to;
      else runs.push([from, to]);
    }
    return runs;
  }

  /** Whether the straight move from `a` to `b` stays inside the area. */
  covers(a: Point, b: Point): boolean {
    const [run, ...others] = this.inside(a, b);
    if (!run || others.length > 0) return false;
    const slack = ON_EDGE / Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), ON_EDGE);
    return run[0] <= slack && run[1] >= 1 - slack;
  }

  private contains(point: Point): boolean {
    const [x, y] = point;
    let inside = false;
    for (const { a, b } of new Set(this.bandsBetween(y, y).flat())) {
      if (distanceToSegment(point, a, b) <= ON_EDGE) return true;
      if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) {
        inside = !inside;
      }
    }
    return inside;
  }

  /** The bands a stretch from `y0` to `y1` passes, and any it comes within `ON_EDGE` of. */
  private bandsBetween(y0: number, y1: number): Edge[][] {
    const band = (y: number) => Math.floor((y - this.low) / this.bandHeight);
    const first = Math.max(0, band(Math.min(y0, y1) - ON_EDGE));
    const last = Math.min(this.bands.length - 1, band(Math.max(y0, y1) + ON_EDGE));
    // A negative end would count from the last band.
    return this.bands.slice(first, Math.max(0, last + 1));
  }
}

/**
 * The runs of samples `0` to `count - 1`, evenly spread from `from` to `to`,
 * between which the tool stays inside `area`: all of them without one.
 */
export function samplesInside(
  area: CentreArea | null,
  from: Point,
  to: Point,
  count: number,
): [number, number][] {
  if (!area) return [[0, count - 1]];
  return area.inside(from, to).flatMap(([start, end]): [number, number][] => {
    const first = Math.max(0, Math.ceil(start * (count - 1) - 1e-9));
    const last = Math.floor(end * (count - 1) + 1e-9);
    return first <= last ? [[first, last]] : [];
  });
}

/**
 * The points a tool staying down feeds to from `from` to get to `to` without
 * leaving `area`: straight there, or else round one corner along X and Y,
 * which gets past a side that curves in. `null` if neither does.
 */
export function linkInside(
  area: Pick<CentreArea, "covers"> | null,
  from: Point,
  to: Point,
): Point[] | null {
  if (!area || area.covers(from, to)) return [to];
  for (const corner of [
    [to[0], from[1]],
    [from[0], to[1]],
  ] as Point[]) {
    if (area.covers(from, corner) && area.covers(corner, to)) return [corner, to];
  }
  return null;
}

/** Part of a row of passes, from column `first` to `last`. */
export type RowRun = { row: number; first: number; last: number };

/**
 * The runs of `rows`, each row's in order, so each is followed by one it
 * overlaps in the next row where there is one left: zig-zag passes clear one
 * side of a hole before the other, rather than crossing it on every row. The
 * rows' own order when each has one run.
 */
export function chainRuns(rows: readonly RowRun[][]): RowRun[] {
  const left = rows.map((runs) => [...runs]);
  const ordered: RowRun[] = [];
  for (let start = 0; start < left.length; start++) {
    for (let run = left[start]?.shift(); run; run = left[start]?.shift()) {
      let current: RowRun | undefined = run;
      for (let next = start + 1; current; next++) {
        ordered.push(current);
        const { first, last }: RowRun = current;
        const runs = left[next] ?? [];
        const index = runs.findIndex((other) => other.first <= last && other.last >= first);
        current = index === -1 ? undefined : runs.splice(index, 1)[0];
      }
    }
  }
  return ordered;
}

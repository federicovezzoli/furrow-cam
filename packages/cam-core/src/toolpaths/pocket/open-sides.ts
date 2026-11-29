import { distance, GEOMETRY_TOLERANCE, type Point, type Shape } from "@furrow/document";
import {
  containmentIn,
  difference,
  intersection,
  nest,
  offset,
  type Polygon,
  union,
} from "../../geometry/clipper";
import { bounds, inBox, Track } from "../passes";
import { closedLoops } from "../tabs";
import type { Ring } from "./cut";

// A pocket's sides on an outside profile's outline are open (ADR-0098).

/** The paths an outside profile on the pocket's side of the stock cuts around. */
export type ProfileOutline = {
  shapes: Shape[];
  /** Whether the profile cuts at least as deep as the pocket, so a side on its outline is open. */
  opens: boolean;
};

export type OpenedArea = {
  /** The pocket's area, grown past its open sides. */
  area: Polygon[];
  /**
   * A thin band just outside the pocket's other sides, its walls, and the
   * part where it is too near an open side for clearing to get past it;
   * `null` when no side is open.
   */
  walls: Polygon[] | null;
};

/**
 * How far apart a side and an outline still match: each may be drawn a little
 * off and its curves flattened differently. Twice that, so a side that far
 * off still leaves a strip.
 */
const matchReach = (tolerance: number) => 2 * (tolerance + GEOMETRY_TOLERANCE);

/**
 * The area inside the rings `closed` (even-odd), grown by `radius` plus
 * `allowance` past its sides on an opening outline and never into the inside
 * of any of `outlines`. `keepIslands` leaves the pocket's islands as they are.
 */
export function openSides(
  closed: Polygon[],
  outlines: readonly ProfileOutline[],
  { radius, allowance }: { radius: number; allowance: number },
  tolerance: number,
  keepIslands: boolean,
): OpenedArea {
  const unchanged = { area: closed, walls: null };
  const insides = (kept: readonly ProfileOutline[]) =>
    union(kept.flatMap(({ shapes }) => union(closedLoops(shapes, tolerance), "evenOdd")));
  const opening = insides(outlines.filter(({ opens }) => opens));
  if (closed.length === 0 || opening.length === 0) return unchanged;
  const part = insides(outlines);
  const pocket = union(closed, "evenOdd");
  const islands = keepIslands ? nest(pocket).flatMap(({ holes }) => holes) : [];
  const offThePart = (area: Polygon[]) => difference(difference(area, part), islands);

  const reach = matchReach(tolerance);
  // Mitred: round joins would be as coarse as the band is thin.
  const mitred = { join: "miter", arcTolerance: tolerance } as const;
  const rim = difference(offset(pocket, reach, mitred), pocket);
  // Just outside both the pocket and the part: its open sides. A side that
  // only crosses or touches the outline leaves a speck.
  const strips = offThePart(intersection(rim, offset(opening, reach, mitred))).filter((ring) => {
    const { minX, minY, maxX, maxY } = bounds(ring);
    return Math.hypot(maxX - minX, maxY - minY) > 10 * reach;
  });
  if (strips.length === 0) return unchanged;

  const around = offset(strips, 2 * reach, mitred);
  const round = { arcTolerance: tolerance };
  // Without what is past a thin part of the part, which the pocket doesn't reach.
  const growth = nest(offThePart(offset(strips, radius + allowance, round)))
    .map(({ outer, holes }) => [outer, ...holes])
    .filter((rings) => intersection(rings, strips).length > 0)
    .flat();
  const apart = union([...pocket, ...growth]);
  // Fills the slit, up to `reach` wide, that a side drawn a little inside the
  // outline leaves, and nothing thicker. Mitred, so the corners where the
  // walls end stay where they are.
  const half = reach / 2;
  const slits = intersection(offset(offset(apart, half, mitred), -half, mitred), around);
  const area = union([...apart, ...slits]);
  // Clearing stays the allowance off these, so short of an open side this near: the finish lap gets there.
  const blocking = difference(intersection(part, offset(strips, allowance + reach, round)), area);
  return { area, walls: union([...difference(rim, around), ...blocking]) };
}

/**
 * Gives the stretches of rings where a tool of `radius` cuts `walls`, in
 * cutting direction: a whole ring as it is, the others open, made of whole
 * segments. Made once for
 * all of a pocket's regions, since the walls are those of all of them.
 */
export function alongWalls(
  walls: Polygon[],
  radius: number,
  tolerance: number,
): (rings: Ring[]) => Ring[] {
  const reach = radius + matchReach(tolerance);
  const zone = offset(walls, reach, { arcTolerance: tolerance }).map((ring) => ({
    box: bounds(ring),
    containment: containmentIn(ring),
  }));
  const inZone = (point: Point) =>
    zone.filter(({ box, containment }) => inBox(point, box, 0) && containment(point) !== "outside")
      .length %
      2 ===
    1;
  const stretchesOf = (ring: Ring): Ring[] => {
    const { loop } = ring;
    const count = loop.length - 1;
    // Kept whole if it is near a wall anywhere: one along a slanted part next
    // to an open side may be so at one end only.
    const kept = Array.from({ length: count }, (_, i) => {
      const [a, b] = [loop[i] as Point, loop[i + 1] as Point];
      const samples = Math.max(1, Math.ceil(distance(a, b) / (radius / 8)));
      return Array.from({ length: samples }, (_, k) => (k + 0.5) / samples).some((t) =>
        inZone([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]),
      );
    });
    const first = kept.indexOf(false);
    if (first < 0) return [ring];
    // From a segment left out, so no stretch wraps past the start.
    const stretches: Point[][] = [];
    let stretch: Point[] | null = null;
    for (let k = 1; k <= count; k++) {
      const i = (first + k) % count;
      if (!kept[i]) {
        stretch = null;
        continue;
      }
      if (!stretch) {
        stretch = [loop[i] as Point];
        stretches.push(stretch);
      }
      stretch.push(loop[i + 1] as Point);
    }
    return stretches
      .map((points) => ({ loop: points, track: new Track(points) }))
      .filter(({ track }) => track.length > tolerance);
  };
  return (rings) => rings.flatMap(stretchesOf);
}

/** Whether `ring` ends where it starts, unlike a stretch of one. */
export function isLap({ loop }: Ring): boolean {
  return distance(loop[0] as Point, loop.at(-1) as Point) === 0;
}

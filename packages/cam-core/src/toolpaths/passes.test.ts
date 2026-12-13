import { describe, expect, it } from "vitest";
import { descend, Track } from "./passes";
import { ToolpathBuilder } from "./toolpath";

describe("Track", () => {
  const open = new Track([
    [0, 0],
    [10, 0],
    [10, 5],
  ]);
  const closed = new Track([
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ]);

  it("ends an open track on its last point", () => {
    expect(open.pointAt(15)).toEqual([10, 5]);
    expect([...open.walk(0, 15)].at(-1)).toEqual([[10, 5], 15]);
    expect([...open.walk(12, 3)]).toEqual([[[10, 5], 3]]);
  });

  it("wraps around a closed track", () => {
    expect(closed.pointAt(40)).toEqual([0, 0]);
    expect(closed.pointAt(45)).toEqual([5, 0]);
    expect(closed.pointAt(-5)).toEqual([0, 5]);
    expect([...closed.walk(35, 10)].map(([point]) => point)).toEqual([
      [0, 0],
      [5, 0],
    ]);
  });
});

describe("descend", () => {
  it("ramps exactly the plunge angle's run along a path shorter than half of it", () => {
    const builder = new ToolpathBuilder(5, 1);
    builder.rapid([0, 0, 0]);
    const rampRun = 1 / Math.tan((3 * Math.PI) / 180);
    const path: [number, number][] = [
      [0, 0],
      [43.7, 0],
    ];
    descend({ builder, plungeRate: 300, rampRun, minRampLength: 1 }, path, 0, -4.8);
    let length = 0;
    let previous: [number, number, number] = [0, 0, 0];
    for (const { to } of builder.moves.slice(1)) {
      length += Math.hypot(to[0] - previous[0], to[1] - previous[1]);
      previous = to;
    }
    expect(length).toBeCloseTo(4.8 * rampRun, 6);
    expect(previous).toEqual([0, 0, -4.8]);
    expect(Math.max(...builder.moves.map(({ to }) => to[0]))).toBeLessThan(43.7);
  });
});

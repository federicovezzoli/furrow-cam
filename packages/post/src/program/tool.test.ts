import { ballEndMill, drill, endMill, taperedBallEndMill, vBit } from "@furrow/document/fixtures";
import { describe, expect, it } from "vitest";
import { parseGcode, toolCommentLabel } from "../read-back/read-back";
import { GcodeWriter } from "./gcode-writer";
import { sameBit, toolLabel, toolShapeComment } from "./tool";

describe("toolShapeComment (ADR-0042)", () => {
  it("gives each tool type's cutter shape, leaving out fields that don't apply", () => {
    expect(toolShapeComment(endMill)).toEqual(["(Furrow tool: type=flat_end_mill diameter=6.35)"]);
    expect(toolShapeComment(ballEndMill)).toEqual(["(Furrow tool: type=ball_end_mill diameter=3)"]);
    expect(toolShapeComment(drill)).toEqual(["(Furrow tool: type=drill diameter=6)"]);
    expect(toolShapeComment({ ...vBit, diameter: 12, tipDiameter: 0.2 })).toEqual([
      "(Furrow tool: type=v_bit diameter=12 vAngle=60 tipDiameter=0.2)",
    ]);
    // Too long for one line (#718): wrapped between fields.
    expect(toolShapeComment(taperedBallEndMill)).toEqual([
      "(Furrow tool: type=tapered_ball_end_mill diameter=1.535 tipDiameter=0.5)",
      "(taperAngle=1.5)",
    ]);
  });

  it("uses the post's number formatting", () => {
    expect(
      toolShapeComment({ ...vBit, diameter: 3.175, vAngle: 89.99999, tipDiameter: 0.1 }),
    ).toEqual(["(Furrow tool: type=v_bit diameter=3.175 vAngle=90 tipDiameter=0.1)"]);
  });
});

describe("sameBit", () => {
  it("ignores cutting data, which doesn't change the bit", () => {
    expect(sameBit(endMill, { ...endMill, spindleRpm: 12000, feedRate: 900, notes: "x" })).toBe(
      true,
    );
  });

  it("tells bits apart by any of their shape or name", () => {
    expect(sameBit(endMill, { ...endMill, diameter: 3.175 })).toBe(false);
    expect(sameBit(endMill, { ...endMill, cutDirection: "downcut" })).toBe(false);
    expect(sameBit(endMill, { ...endMill, name: "Another" })).toBe(false);
    expect(sameBit(taperedBallEndMill, { ...taperedBallEndMill, taperAngle: 3.5 })).toBe(false);
  });
});

describe("toolLabel", () => {
  it("gives the name and the diameter", () => {
    expect(toolLabel({ ...endMill, name: "Flat", diameter: 1 / 3 })).toBe("Flat, 0.333 mm");
  });
});

describe("toolCommentLabel (#718)", () => {
  it("is what the first line of a long tool's wrapped comment says", () => {
    const tool = {
      ...endMill,
      name: "1/4 inch 2-flute upcut spiral end mill, Amana 46170-K long reach",
    };
    const out = new GcodeWriter([0, 0, 0]);
    out.comment(`Tool: ${toolLabel(tool)}`);
    const [first, second] = parseGcode(out.toString());
    expect(second?.comment).toBeDefined();
    expect(first?.comment).toBe(`Tool: ${toolCommentLabel(tool)}`);
  });
});

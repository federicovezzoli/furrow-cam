// @vitest-environment jsdom
import { playbackPath } from "@furrow/cam-core";
import { createProjectDocument } from "@furrow/document";
import { endMill, fullDocument } from "@furrow/document/fixtures";
import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { usePlayback } from "../../hooks/use-playback";
import { createMemoryHost } from "../../lib/memory-host";
import { createPlaybackStore } from "../../stores/playback-store";
import { renderWorkspace } from "../../test-render";
import { SimulatorViewport } from "./simulator-viewport";

type Playback = ReturnType<typeof usePlayback>;
type Program = NonNullable<Playback["program"]>;

const mocked = vi.hoisted(() => ({ playback: null as unknown }));
vi.mock("../../hooks/use-playback", async (original) => ({
  ...(await original<typeof import("../../hooks/use-playback")>()),
  usePlayback: () => mocked.playback,
}));
// No WebGL in jsdom.
vi.mock("@react-three/fiber", async (original) => ({
  ...(await original<typeof import("@react-three/fiber")>()),
  Canvas: () => null,
}));

const warning = (line: number) => ({ line, code: "unsupported" as const, word: `A${line}` });
// Each as `playedProgram` makes it.
const program: Program = {
  gcode: "G0 X10\nG1 X20\nG1 X30\nM5\n",
  blocks: [],
  moveLines: Uint32Array.of(1),
  warnings: [1, 2, 3, 4].map(warning),
  failure: null,
};
/** The program shown can't be read: no moves and no warnings. */
const unreadable: Program = {
  ...program,
  moveLines: new Uint32Array(),
  warnings: [],
  failure: { line: 4, reason: "unreadable" },
};
/** The bottom side's program, over a top side's with a warning. */
const topWarned: Program = {
  ...program,
  warnings: [{ ...warning(9), side: "top" }, ...program.warnings],
};
/** The bottom side's program, over a top side's that can't be read. */
const topUnreadable: Program = {
  ...program,
  failure: { line: 9, reason: "unreadable", side: "top" },
};
const path = playbackPath([{ tool: endMill, segments: Float32Array.of(0, 0, 0, 10, 0, 0) }]);

let playback: Playback;
beforeEach(() => {
  playback = {
    store: createPlaybackStore(),
    path,
    parts: [],
    side: "top",
    stock: null,
    heightmap: null,
    updates: { subscribe: () => () => {} },
    error: null,
    pending: false,
    program,
  };
  mocked.playback = playback;
});

function render(document = createProjectDocument()) {
  renderWorkspace(<SimulatorViewport />, createMemoryHost({ document }));
}

const UNREADABLE = "The program can't be simulated past line 4: it isn't G-code";
const TOP_UNREADABLE = "The top side's program can't be simulated past line 9: it isn't G-code";
const TOP_WARNING = "Top side, line 9: A9 isn't simulated";
const timeline = () =>
  document.querySelector('p[aria-live="off"]')?.textContent ?? "no timeline status";
const panel = () => within(screen.getByRole("list", { name: "Program warnings" }));
const toggle = () => fireEvent.click(screen.getByRole("button", { name: "Show program" }));

describe("SimulatorViewport's program messages (#703)", () => {
  it("lists warnings only in the panel, leaving the timeline its distance", () => {
    render();
    expect(timeline()).toBe(" 0 mm / 10 mm");
    expect(panel().getAllByRole("button")).toHaveLength(4);
    expect(panel().getByRole("button", { name: "Line 4: A4 isn't simulated" })).toBeTruthy();
  });

  it("moves warnings to the timeline while the panel is hidden", () => {
    render();
    toggle();
    expect(screen.queryByRole("list", { name: "Program warnings" })).toBeNull();
    for (const text of ["Line 1: A1", "Line 3: A3", "1 more warning in the program"])
      expect(timeline()).toContain(text);
    expect(timeline()).not.toContain("Line 4: A4");
    toggle();
    expect(timeline()).toBe(" 0 mm / 10 mm");
    expect(panel().getAllByRole("button")).toHaveLength(4);
  });

  it("shows a read failure in one place, linked to its line in the panel", () => {
    playback.program = unreadable;
    playback.path = playbackPath([]);
    render();
    expect(panel().getByRole("button", { name: UNREADABLE })).toBeTruthy();
    expect(timeline()).not.toContain(UNREADABLE);
    toggle();
    expect(timeline()).toContain(UNREADABLE);
  });

  it.each([
    ["warning", topWarned, TOP_WARNING],
    ["read failure", topUnreadable, TOP_UNREADABLE],
  ])("shows the top side's %s in one place, without a link", (_, played, text) => {
    playback.program = played;
    playback.side = "bottom";
    render(fullDocument());
    // The top side's program isn't the one shown.
    expect(panel().getByText(text).tagName).toBe("P");
    expect(panel().getAllByRole("button")).toHaveLength(4);
    expect(timeline()).toContain("Bottom side, seen from below.");
    expect(timeline()).not.toContain(text);
    toggle();
    expect(timeline()).toContain(text);
  });

  it("says in the timeline why there is no program, with the panel switched on", () => {
    playback.program = {
      ...program,
      gcode: "",
      warnings: [],
      failure: { error: "The post failed" },
    };
    render();
    expect(screen.queryByRole("complementary", { name: "Program" })).toBeNull();
    expect(timeline()).toContain("Simulation failed: The post failed");
  });

  it("keeps the timeline's other statuses, with the panel open or hidden", () => {
    playback.program = unreadable;
    playback.path = playbackPath([]);
    playback.error = "The sweep failed";
    render(fullDocument());
    const others = ["Top side only:", "Simulation failed: The sweep failed"];
    for (const text of others) expect(timeline()).toContain(text);
    expect(timeline()).not.toContain(UNREADABLE);
    toggle();
    for (const text of [...others, UNREADABLE]) expect(timeline()).toContain(text);
  });
});

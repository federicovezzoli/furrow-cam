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
const program: Program = {
  gcode: "G0 X10\nG1 X20\nG1 X30\nM5\n",
  blocks: [],
  moveLines: Uint32Array.of(1),
  warnings: [{ ...warning(9), side: "top" }, warning(1), warning(2), warning(3)],
  failure: { line: 4, reason: "unreadable" },
};
const path = playbackPath([{ tool: endMill, segments: Float32Array.of(0, 0, 0, 10, 0, 0) }]);

let playback: Playback;
beforeEach(() => {
  playback = {
    store: createPlaybackStore(),
    path,
    parts: [],
    side: "bottom",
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
const TOP = "Top side, line 9: A9 isn't simulated";
const timeline = () =>
  document.querySelector('p[aria-live="off"]')?.textContent ?? "no timeline status";
const toggle = () => fireEvent.click(screen.getByRole("button", { name: "Show program" }));

describe("SimulatorViewport's program messages (#703)", () => {
  it("lists them only in the panel, leaving the timeline its distance", () => {
    playback.side = "top";
    render();
    expect(timeline()).toBe(" 0 mm / 10 mm");
    const list = within(screen.getByRole("list", { name: "Program warnings" }));
    expect(list.getAllByRole("listitem")).toHaveLength(5);
    expect(list.getByRole("button", { name: UNREADABLE })).toBeTruthy();
    expect(list.getByRole("button", { name: "Line 3: A3 isn't simulated" })).toBeTruthy();
    // The top side's program isn't the one shown.
    expect(list.getByText(TOP).tagName).toBe("P");
  });

  it("moves them to the timeline while the panel is hidden", () => {
    render();
    toggle();
    expect(screen.queryByRole("list", { name: "Program warnings" })).toBeNull();
    for (const text of [UNREADABLE, TOP, "Line 2: A2", "1 more warning in the program"])
      expect(timeline()).toContain(text);
    expect(timeline()).not.toContain("Line 3: A3");
    toggle();
    expect(timeline()).not.toContain("simulated");
    expect(screen.getAllByText(UNREADABLE)).toHaveLength(1);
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
    playback.side = "top";
    playback.error = "The sweep failed";
    render(fullDocument());
    const others = ["Top side only:", "Simulation failed: The sweep failed"];
    for (const text of others) expect(timeline()).toContain(text);
    expect(timeline()).not.toContain(UNREADABLE);
    toggle();
    for (const text of [...others, UNREADABLE]) expect(timeline()).toContain(text);
  });
});

// @vitest-environment jsdom
import type { ProjectDocument, Tool } from "@furrow/document";
import {
  fullDocument,
  model,
  OPERATION_ID,
  reliefFinish,
  reliefRough,
  SQUARE_ID,
  vBit,
} from "@furrow/document/fixtures";
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createMemoryHost } from "../lib/memory-host";
import { useDocumentStoreApi, useWorkspaceStoreApi } from "../providers/workspace-stores";
import type { DocumentStore } from "../stores/document-store";
import {
  autoPlaceTabs,
  defaultEngraveParams,
  defaultPocketParams,
  moveTab,
  setStartPlunge,
} from "../stores/operation-actions";
import type { WorkspaceStore } from "../stores/workspace-store";
import { renderWorkspace } from "../test-render";
import { OperationProperties } from "./operation-properties";

let store: DocumentStore;
let workspace: WorkspaceStore;

function Store() {
  store = useDocumentStoreApi();
  workspace = useWorkspaceStoreApi();
  return null;
}

/** `fullDocument` with its profile turned into a pocket. */
function withPocket(): ProjectDocument {
  const doc = fullDocument();
  const [profile] = doc.operations;
  if (profile?.type !== "profile") throw new Error("The fixture has no profile");
  const { params: _, ...rest } = profile;
  return {
    ...doc,
    operations: [{ ...rest, type: "pocket", name: "Pocket", params: defaultPocketParams(doc) }],
  };
}

/** `fullDocument` in millimetres, with its profile turned into an engraving with `tool`. */
function withEngraving(tool: Tool): ProjectDocument {
  const doc = fullDocument();
  const [profile] = doc.operations;
  if (profile?.type !== "profile") throw new Error("The fixture has no profile");
  const { params: _, ...rest } = profile;
  return {
    ...doc,
    units: "mm",
    operations: [
      { ...rest, tool, type: "engrave", name: "Engrave", params: defaultEngraveParams(doc) },
    ],
  };
}

describe("OperationProperties", () => {
  it("fills waterline's shallow areas, a step-over apart, unless turned off (#700)", () => {
    const finish = {
      ...reliefFinish,
      params: { ...reliefFinish.params, boundary: { type: "stock" as const } },
    };
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={finish.id} />
      </>,
      createMemoryHost({
        document: { ...fullDocument(), units: "mm", models: [model], operations: [finish] },
      }),
    );
    const params = () => {
      const [operation] = store.getState().document.operations;
      if (operation?.type !== "relief_finish") throw new Error("not a 3D finish");
      return operation.params;
    };
    const commit = (id: string, value: string) => {
      const input = document.getElementById(id) as HTMLInputElement;
      fireEvent.change(input, { target: { value } });
      fireEvent.keyDown(input, { key: "Enter" });
    };
    fireEvent.change(document.getElementById("relief-strategy") as HTMLElement, {
      target: { value: "waterline" },
    });
    expect(params().strategy).toEqual({ type: "waterline", stepDown: 0.5, fillShallow: true });
    commit("relief-step-over", "15");
    expect(params().stepOver).toBe(15);
    expect(screen.queryByText(/stay on its outline/)).toBeNull();

    fireEvent.click(screen.getByLabelText("Finish shallow areas"));
    expect(params().strategy).toEqual({ type: "waterline", stepDown: 0.5, fillShallow: false });
    expect(document.getElementById("relief-step-over")).toBeNull();
    expect(screen.getByText(/gentle slopes can also be left uncut/)).toBeTruthy();
    expect(screen.getByText(/stay on its outline/)).toBeTruthy();
    // Changing the step-down keeps it off.
    commit("relief-step-down", "0.25");
    expect(params().strategy).toEqual({ type: "waterline", stepDown: 0.25, fillShallow: false });
  });

  it("chamfers with a V-bit to a width instead of a depth (#554)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: withEngraving(vBit) }),
    );
    const params = () => {
      const [engraving] = store.getState().document.operations;
      if (engraving?.type !== "engrave") throw new Error("not an engraving");
      return engraving.params;
    };
    const position = screen.getByLabelText("Position") as HTMLSelectElement;
    expect([...position.options].map((option) => option.value)).toEqual([
      "on",
      "inside",
      "outside",
      "chamfer",
    ]);
    fireEvent.change(position, { target: { value: "chamfer" } });
    expect(params()).toMatchObject({ side: "chamfer", width: 1 });
    expect(document.getElementById("engrave-depth")).toBeNull();
    const width = document.getElementById("engrave-chamfer") as HTMLInputElement;
    expect(screen.getByText("Chamfer width")).toBeTruthy();
    expect(width.value).toBe("1");
    fireEvent.change(width, { target: { value: "2" } });
    fireEvent.keyDown(width, { key: "Enter" });
    expect(params().width).toBe(2);
  });

  it("tapers an engraving on the line in and out (#555)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: withEngraving(vBit) }),
    );
    const taper = () => {
      const [engraving] = store.getState().document.operations;
      if (engraving?.type !== "engrave") throw new Error("not an engraving");
      return engraving.params.taper;
    };
    expect(document.getElementById("engrave-taper-start")).toBeNull();
    fireEvent.click(screen.getByLabelText("Taper in and out (fluting)"));
    expect(taper()).toEqual({ start: 10, end: 10 });
    const end = document.getElementById("engrave-taper-end") as HTMLInputElement;
    fireEvent.change(end, { target: { value: "25" } });
    fireEvent.keyDown(end, { key: "Enter" });
    expect(taper()).toEqual({ start: 10, end: 25 });
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "outside" } });
    expect(document.getElementById("engrave-taper")).toBeNull();
  });

  it("offers no chamfer for other bits (#554)", () => {
    renderWorkspace(
      <OperationProperties operationId={OPERATION_ID} />,
      createMemoryHost({ document: withEngraving(fullDocument().operations[0]?.tool as Tool) }),
    );
    const options = [...(screen.getByLabelText("Position") as HTMLSelectElement).options];
    expect(options.map((option) => option.value)).toEqual(["on", "inside", "outside"]);
  });

  it("sets the side of the paths a pocket clears (#386)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: withPocket() }),
    );
    fireEvent.change(screen.getByLabelText("Side"), { target: { value: "outside" } });
    const [pocket] = store.getState().document.operations;
    expect(pocket?.type === "pocket" && pocket.params.side).toBe("outside");
  });

  it("clears past a new pocket's open sides, unless turned off (#672)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: withPocket() }),
    );
    const past = screen.getByLabelText("Clear past open sides") as HTMLInputElement;
    expect(past.checked).toBe(true);
    fireEvent.click(past);
    const [pocket] = store.getState().document.operations;
    expect(pocket?.type === "pocket" && pocket.params.pastOpenSides).toBe(false);
    // Only an inside pocket has open sides.
    fireEvent.change(screen.getByLabelText("Side"), { target: { value: "on" } });
    expect(screen.queryByLabelText("Clear past open sides")).toBeNull();
  });

  it("sets what 3D finishing covers, with a margin (#396)", () => {
    const doc = { ...fullDocument(), models: [model], operations: [reliefFinish] };
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={reliefFinish.id} />
      </>,
      createMemoryHost({ document: doc }),
    );
    fireEvent.change(screen.getByLabelText("Cover"), { target: { value: "margin" } });
    const [finish] = store.getState().document.operations;
    expect(finish?.type === "relief_finish" && finish.params.boundary).toEqual({
      type: "margin",
      distance: 5,
    });
    expect(screen.getByText("Margin")).toBeTruthy();
  });

  it.each([
    [reliefRough, "Clear"],
    [reliefFinish, "Cover"],
  ])("limits a 3D operation to the selected shapes (#699): $name", (operation, label) => {
    const full = fullDocument();
    const OPEN_ID = "00000000-0000-4000-8000-0000000000a1";
    const open = full.geometry
      .filter(({ id }) => id === SQUARE_ID)
      .map((shape) => ({
        ...shape,
        id: OPEN_ID,
        paths: shape.paths.map((path) => ({ ...path, closed: false })),
      }));
    const doc = {
      ...full,
      geometry: [...full.geometry, ...open],
      models: [model],
      operations: [operation],
    };
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={operation.id} />
      </>,
      createMemoryHost({ document: doc }),
    );
    const current = () => {
      const [first] = store.getState().document.operations;
      if (first?.type !== operation.type) throw new Error("not the 3D operation");
      return { boundary: first.params.boundary, targets: first.targets };
    };
    const pick = (value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });

    const tip = /select closed shapes around it, then pick “Selected shapes”/;
    expect(screen.getByText(tip)).toBeTruthy();

    // Nothing selected: says what to select, and changes nothing.
    pick("shapes");
    expect(screen.getByRole("alert").textContent).toContain("Select closed paths");
    expect(current()).toEqual({ boundary: { type: "model" }, targets: [] });

    act(() => workspace.getState().selectPaths([{ shapeId: SQUARE_ID, path: 0 }]));
    pick("shapes");
    const bounded = {
      boundary: { type: "shapes" },
      targets: [{ shapeId: SQUARE_ID, paths: null }],
    };
    expect(current()).toEqual(bounded);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(model.fileName)).toBeTruthy();
    expect(screen.getByText("Use selected")).toBeTruthy();
    expect(screen.queryByText(tip)).toBeNull();

    // An open path encloses nothing: says so, and keeps the shapes.
    act(() => workspace.getState().selectPaths([{ shapeId: OPEN_ID, path: 0 }]));
    fireEvent.click(screen.getByText("Use selected"));
    expect(screen.getByRole("alert").textContent).toContain("Select closed paths");
    expect(current()).toEqual(bounded);

    pick("stock");
    expect(screen.getByText(tip)).toBeTruthy();
    expect(current()).toEqual({ boundary: { type: "stock" }, targets: [] });
    expect(screen.queryByText("Use selected")).toBeNull();
    act(() => store.getState().undo());
    expect(current()).toEqual(bounded);
  });

  it("edits start points in the viewport, ending tab editing (#426)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: fullDocument() }),
    );
    workspace.getState().selectOperation(OPERATION_ID);
    workspace.getState().setView("orbit");
    expect(screen.getByText("1 start point")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit start points" }));
    expect(workspace.getState()).toMatchObject({ editing: "startPoints", view: "top" });
    expect(screen.getByText(/Click a path to add a start point/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit in viewport" }));
    expect(workspace.getState().editing).toBe("tabs");
    expect(screen.queryByText(/Click a path to add a start point/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit start points" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(workspace.getState().editing).toBeNull();
  });

  it("counts the tabs already on each contour, and follows them (#618)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: fullDocument() }),
    );
    const count = () => window.document.getElementById("profile-tab-count") as HTMLInputElement;
    const before = count().value;
    act(() => {
      autoPlaceTabs(store, OPERATION_ID, { count: 7 });
    });
    expect(count().value).toBe("7");
    // A typed count survives a tab being moved.
    fireEvent.change(count(), { target: { value: "5" } });
    fireEvent.blur(count());
    act(() => {
      moveTab(store, OPERATION_ID, 0, [1, 1]);
    });
    expect(count().value).toBe("5");
    act(() => {
      store.getState().undo();
      store.getState().undo();
    });
    expect(count().value).toBe(before);
  });

  it("counts plunge points, and keeps them and tabs apart (#427)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: fullDocument() }),
    );
    workspace.getState().selectOperation(OPERATION_ID);
    // The fixture's profile has tabs, so start points take no plunge points.
    fireEvent.click(screen.getByRole("button", { name: "Edit start points" }));
    expect(screen.queryByText(/click away from the paths/)).toBeNull();
    fireEvent.click(screen.getByLabelText("Holding tabs"));
    expect(screen.getByText(/click away from the paths/)).toBeTruthy();
    act(() => setStartPlunge(store, OPERATION_ID, 0, [-10, 50]));
    expect(screen.getByText("1 start point · 1 with a plunge point")).toBeTruthy();
    expect(screen.getByLabelText("Holding tabs")).toHaveProperty("disabled", true);
    expect(screen.getByText("Not with plunge points.")).toBeTruthy();
  });

  it("places a drill's holes in the viewport (#429)", () => {
    const doc = fullDocument();
    const [profile] = doc.operations;
    if (profile?.type !== "profile") throw new Error("The fixture has no profile");
    const { params: _, ...rest } = profile;
    doc.operations = [
      {
        ...rest,
        type: "drill",
        targets: [{ shapeId: SQUARE_ID, paths: null }],
        params: { depth: 5, peck: false, stepOver: 40, pins: false, points: [[10, 20]] },
      },
    ];
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: doc }),
    );
    workspace.getState().selectOperation(OPERATION_ID);
    expect(screen.getByText("1 placed hole")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Place holes" }));
    expect(workspace.getState()).toMatchObject({ editing: "holes", view: "top" });
    expect(screen.getByText(/Click to place a hole/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(workspace.getState().editing).toBeNull();
    // With placed holes, the drill's last shape can go too.
    fireEvent.click(screen.getByRole("button", { name: /^Remove / }));
    expect(store.getState().document.operations[0]?.targets).toEqual([]);
  });

  it("turns corner overcuts off and on, and off on the line (#428)", () => {
    renderWorkspace(
      <>
        <Store />
        <OperationProperties operationId={OPERATION_ID} />
      </>,
      createMemoryHost({ document: fullDocument() }),
    );
    const overcuts = () => {
      const [profile] = store.getState().document.operations;
      return profile?.type === "profile" ? profile.params.cornerOvercuts : undefined;
    };
    workspace.getState().selectOperation(OPERATION_ID);
    fireEvent.click(screen.getByRole("button", { name: "Edit overcuts" }));
    expect(workspace.getState()).toMatchObject({ editing: "overcuts", view: "top" });
    expect(screen.getByText(/Click an overcut to leave it out/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Corner overcuts"));
    expect(workspace.getState().editing).toBeNull();
    expect(overcuts()).toBeNull();
    fireEvent.click(screen.getByLabelText("Corner overcuts"));
    expect(overcuts()).toEqual({ maxAngle: 90, excluded: [] });
    fireEvent.change(screen.getByLabelText("Side"), { target: { value: "on" } });
    expect(overcuts()).toBeNull();
    expect(screen.getByText("Needs an inside or outside profile.")).toBeTruthy();
  });
});

describe("OperationProperties: hidden objects (ADR-0080)", () => {
  it("says an operation is off while all it cuts is hidden, rather than computing", () => {
    const document = fullDocument();
    renderWorkspace(
      <OperationProperties operationId={OPERATION_ID} />,
      createMemoryHost({
        document: { ...document, drawings: document.drawings.map((d) => ({ ...d, hidden: true })) },
      }),
    );
    expect(screen.getByText(/something it cuts is hidden/)).toBeTruthy();
    expect(screen.queryByText("Computing toolpath…")).toBeNull();
  });
});

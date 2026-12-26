import type { ModelFlatFaces } from "@furrow/cam-core";
import { fullDocument, model } from "@furrow/document/fixtures";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDocumentStore, type DocumentStore } from "../stores/document-store";
import { moveModel } from "../stores/model-actions";
import { setFlipAxis, setTwoSided } from "../stores/stock-actions";
import { drawingsFromModel } from "./model-drawings";

const worker = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("./model-import", async (original) => ({
  ...(await original<typeof import("./model-import")>()),
  runMeshWorker: worker.run,
}));

const square = {
  start: [0, 0] as [number, number],
  segments: [
    [10, 0],
    [10, 10],
    [0, 10],
  ].map((to) => ({ kind: "line" as const, to: to as [number, number] })),
  closed: true,
};
const FOUND: ModelFlatFaces = { levels: [{ z: -6, paths: [square] }], outline: [square] };
const meshes = { get: async () => new ArrayBuffer(8), put: vi.fn(), discard: vi.fn() };

let store: DocumentStore;
beforeEach(() => {
  store = createDocumentStore({ ...fullDocument(), models: [model] });
  worker.run.mockReset();
});

describe("drawingsFromModel", () => {
  it("adds the levels and the outline as one drawing named after the model", async () => {
    worker.run.mockResolvedValue({ kind: "faces", id: 0, ...FOUND });
    const result = await drawingsFromModel(model.id, "Outline", { meshes, document: store });
    expect(result).toMatchObject({ ok: true, levels: 1 });
    const { drawings, geometry } = store.getState().document;
    const id = result.ok ? result.id : "";
    expect(drawings.find((d) => d.id === id)?.name).toBe(model.fileName);
    expect(geometry.filter((s) => s.drawingId === id).map(({ layer }) => layer)).toEqual([
      "Z -0.2362 in",
      "Outline",
    ]);
  });

  it("adds nothing if the model moved while the worker ran", async () => {
    worker.run.mockImplementation(async () => {
      moveModel(store, model.id, [5, 0]);
      return { kind: "faces", id: 0, ...FOUND };
    });
    const before = store.getState().document.drawings.length;
    expect(await drawingsFromModel(model.id, "Outline", { meshes, document: store })).toEqual({
      ok: false,
      error: { code: "workspace.modelChanged" },
    });
    expect(store.getState().document.drawings).toHaveLength(before);
  });

  it("says so when the model has nothing to draw", async () => {
    worker.run.mockResolvedValue({ kind: "faces", id: 0, levels: [], outline: [] });
    expect(await drawingsFromModel(model.id, "Outline", { meshes, document: store })).toEqual({
      ok: false,
      error: { code: "workspace.noModelFaces" },
    });
  });

  it("draws the bottom side's faces as one undo step named for that side", async () => {
    worker.run.mockResolvedValue({ kind: "faces", id: 0, ...FOUND });
    const before = store.getState().past.length;
    const result = await drawingsFromModel(model.id, "Outline", {
      meshes,
      document: store,
      side: "bottom",
      name: "part.stl, bottom",
    });
    expect(result).toMatchObject({ ok: true, levels: 1 });
    expect(worker.run.mock.calls[0]?.[0]).toMatchObject({
      kind: "faces",
      flip: { width: 300, height: 200, thickness: 18, axis: "x" },
    });
    expect(store.getState().past).toHaveLength(before + 1);
    const id = result.ok ? result.id : "";
    const { drawings, geometry } = store.getState().document;
    expect(drawings.find((d) => d.id === id)?.name).toBe("part.stl, bottom");
    // Shapes are stored as the worker returns them, in the top side's coordinates.
    expect(geometry.find((s) => s.drawingId === id)?.paths).toEqual([square]);
  });

  it("asks the worker for the top side, unflipped, by default", async () => {
    worker.run.mockResolvedValue({ kind: "faces", id: 0, ...FOUND });
    await drawingsFromModel(model.id, "Outline", { meshes, document: store, name: "unused" });
    expect(worker.run.mock.calls[0]?.[0]).not.toHaveProperty("flip");
    expect(store.getState().document.drawings.at(-1)?.name).toBe(model.fileName);
  });

  it("adds nothing if the stock was turned over another way while the worker ran", async () => {
    worker.run.mockImplementation(async () => {
      setFlipAxis(store, "y");
      return { kind: "faces", id: 0, ...FOUND };
    });
    const before = store.getState().document.drawings.length;
    const result = await drawingsFromModel(model.id, "Outline", {
      meshes,
      document: store,
      side: "bottom",
    });
    expect(result).toEqual({ ok: false, error: { code: "workspace.modelChanged" } });
    expect(store.getState().document.drawings).toHaveLength(before);
  });

  it("says so when the bottom side has nothing to draw", async () => {
    worker.run.mockResolvedValue({ kind: "faces", id: 0, levels: [], outline: [] });
    const result = await drawingsFromModel(model.id, "Outline", {
      meshes,
      document: store,
      side: "bottom",
    });
    expect(result).toEqual({ ok: false, error: { code: "workspace.noModelFacesBottom" } });
  });

  it("draws no bottom side in a one-sided project", async () => {
    setTwoSided(store, false);
    const result = await drawingsFromModel(model.id, "Outline", {
      meshes,
      document: store,
      side: "bottom",
    });
    expect(result).toEqual({ ok: false, error: { code: "workspace.modelDrawingsFailed" } });
    expect(worker.run).not.toHaveBeenCalled();
  });
});

import type { Flip } from "@furrow/cam-core";
import type { Message, Stock, StockSide } from "@furrow/document";
import type { DocumentStore } from "../stores/document-store";
import { addModelDrawing } from "../stores/geometry-actions";
import { gestureDone, MeshImportError, runMeshWorker } from "./model-import";
import type { WorkspaceHost } from "./workspace-host";

const FAILED: Message = { code: "workspace.modelDrawingsFailed" };

/** A two-sided stock's bottom side's flip, or `null` if it has only a top side. */
function stockFlip({ width, height, thickness, twoSided }: Stock): Flip | null {
  return twoSided ? { width, height, thickness, axis: twoSided.flipAxis } : null;
}

/**
 * Makes a drawing of model `modelId`'s flat levels and outline (ADR-0094),
 * found in a mesh worker of its own, and adds it as one undo step where the
 * model lies; the outline goes on the layer `outlineLayer`. On a two-sided
 * project's bottom `side` (ADR-0103) it draws the faces looking down,
 * measured from the bottom face, and is named `name`; else after the
 * model's file. Returns the new drawing's id and how many levels it has, or
 * why there is none: the model has no face looking that way, it or the
 * stock's flip changed while the worker ran, or its mesh couldn't be read.
 */
export async function drawingsFromModel(
  modelId: string,
  outlineLayer: string,
  {
    meshes,
    document,
    side = "top",
    name,
  }: {
    meshes: WorkspaceHost["meshes"];
    document: DocumentStore;
    side?: StockSide;
    name?: string;
  },
): Promise<{ ok: true; id: string; levels: number } | { ok: false; error: Message }> {
  const { models, stock } = document.getState().document;
  const model = models.find(({ id }) => id === modelId);
  if (!model) return { ok: false, error: FAILED };
  const flip = side === "bottom" ? stockFlip(stock) : null;
  if (side === "bottom" && !flip) return { ok: false, error: FAILED };
  try {
    const bytes = await meshes.get(model.sha256);
    const { bounds, placement, faces } = model;
    const found = await runMeshWorker(
      {
        kind: "faces",
        id: 0,
        bytes,
        model: { bounds, placement, ...(faces && { faces }) },
        ...(flip && { flip }),
      },
      [bytes],
      FAILED,
    );
    if (found.kind !== "faces") return { ok: false, error: FAILED };
    // An undo step of its own, after any gesture still open, as `storeModel` does.
    await gestureDone(document);
    // Moved, turned or removed meanwhile, or another document loaded (Immer makes a changed model a
    // new object): the outlines would be in the wrong place.
    // The bottom side's outlines also depend on the stock's size and flip axis.
    const current = document.getState().document;
    const now = current.models.find(({ id }) => id === modelId);
    const turned = flip && JSON.stringify(stockFlip(current.stock)) !== JSON.stringify(flip);
    if (now !== model || turned) return { ok: false, error: { code: "workspace.modelChanged" } };
    const id = addModelDrawing(
      document,
      model.fileName,
      found,
      outlineLayer,
      flip ? name : undefined,
    );
    if (!id) {
      return {
        ok: false,
        error: { code: flip ? "workspace.noModelFacesBottom" : "workspace.noModelFaces" },
      };
    }
    return { ok: true, id, levels: found.levels.length };
  } catch (error) {
    if (!(error instanceof MeshImportError)) console.error(error);
    return { ok: false, error: error instanceof MeshImportError ? error.detail : FAILED };
  }
}
